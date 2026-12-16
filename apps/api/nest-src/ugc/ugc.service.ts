import {
  BadGatewayException, BadRequestException, ConflictException, HttpException, Injectable, NotFoundException,
} from '@nestjs/common'
import type { UgcActor } from '@prisma/client'
import { AiService, FALLBACK_PRIORITY } from '../ai/ai.service'
import { getProviderMeta } from '../ai/ai.providers'
import { PrismaService } from '../prisma/prisma.service'
import { actorInput, actorPatch, input, seriesInput } from './dto'
import { assertUsable, messagesFor, parseDays, projectData } from './series'

@Injectable()
export class UgcService {
  constructor(private readonly db: PrismaService, private readonly ai: AiService) {}

  async listActors(workspaceId: string, userId: string) {
    const [actors, member] = await Promise.all([
      this.db.ugcActor.findMany({
        where: { workspaceId }, orderBy: { updatedAt: 'desc' }, include: { _count: { select: { plans: true } } },
      }),
      this.db.workspaceMember.findUnique({
        where: { workspaceId_userId: { workspaceId, userId } }, select: { role: true },
      }),
    ])
    return { actors, canManage: ['owner', 'admin'].includes(member?.role) }
  }

  async getActor(workspaceId: string, id: string) {
    const actor = await this.db.ugcActor.findFirst({ where: { workspaceId, id } })
    if (!actor) throw new NotFoundException('Không tìm thấy nhân vật.')
    return actor
  }

  createActor(workspaceId: string, body: unknown) {
    const data = input(actorInput, body)
    return this.db.ugcActor.create({ data: { ...data, workspaceId } })
  }

  async updateActor(workspaceId: string, id: string, body: unknown) {
    const patch = input(actorPatch, body)
    const { createdAt, updatedAt, id: actorId, workspaceId: ws, ...current } = await this.getActor(workspaceId, id)
    const data = input(actorInput, { ...current, ...patch })
    if (current.realPerson !== data.realPerson) {
      throw new BadRequestException('Hãy tạo nhân vật khác để đổi giữa người thật và hư cấu.')
    }
    try {
      return await this.db.ugcActor.update({ where: { id, workspaceId, updatedAt }, data })
    } catch (error) {
      if (error.code === 'P2025') throw new ConflictException('Hồ sơ vừa thay đổi. Hãy tải lại.')
      throw error
    }
  }

  async deleteActor(workspaceId: string, id: string) {
    await this.getActor(workspaceId, id)
    try {
      const result = await this.db.ugcActor.deleteMany({ where: { id, workspaceId, plans: { none: {} } } })
      if (!result.count) throw new ConflictException('Nhân vật đã có series. Hãy lưu trữ để giữ lịch sử.')
      return { ok: true }
    } catch (error) {
      if (error.code === 'P2003') throw new ConflictException('Nhân vật đã có series. Hãy lưu trữ.')
      throw error
    }
  }

  private async generate(actor: UgcActor, topic: string) {
    const connections = await this.db.aiConnection.findMany({
      where: { workspaceId: actor.workspaceId, status: 'active' },
      select: { provider: true }, orderBy: { provider: 'asc' },
    })
    const rank = (id: string) => {
      const i = FALLBACK_PRIORITY.findIndex((p) => p === id)
      return i < 0 ? FALLBACK_PRIORITY.length : i
    }
    const meta = connections.sort((a, b) => rank(a.provider) - rank(b.provider))
      .map((c) => getProviderMeta(c.provider))
      .find((p) => p && p.kind !== 'tinyfish' && p.kind !== 'pollinations')
    if (!meta) throw new BadRequestException('Chưa có AI văn bản hoạt động. Hãy kết nối ở Cài đặt → AI Pro.')
    try {
      return await this.ai.chat(actor.workspaceId, {
        provider: meta.id, maxTokens: 4096, messages: messagesFor(actor, topic),
      })
    } catch (err) {
      const code = err instanceof HttpException ? ` (HTTP ${err.getStatus()})` : ''
      throw new BadGatewayException(`Không tạo được nội dung từ ${meta.name} và các kết nối dự phòng khả dụng${code}. Kiểm tra kết nối hoặc hạn mức. Chưa lưu series.`)
    }
  }

  async createSeries(workspaceId: string, body: unknown) {
    const { actorId, topic } = input(seriesInput, body)
    const actor = await this.getActor(workspaceId, actorId)
    assertUsable(actor)
    // Không giữ transaction trong lúc chờ mạng và không tự thử lại nếu JSON sai.
    const { content, provider, model } = await this.generate(actor, topic)
    const days = parseDays(content)
    return this.db.$transaction(async (tx) => {
      // Hồ sơ hoặc consent có thể đã đổi trong lúc AI chạy.
      const rows = await tx.$queryRaw<{ updatedAt: Date }[]>`
        SELECT "updatedAt" FROM "ugc_actors"
        WHERE id = ${actorId} AND "workspaceId" = ${workspaceId} FOR SHARE
      `
      if (rows[0]?.updatedAt.getTime() !== actor.updatedAt.getTime()) {
        throw new ConflictException('Hồ sơ nhân vật đã thay đổi trong lúc tạo. Chưa lưu series.')
      }
      const plan = await tx.ugcSeriesPlan.create({
        data: { workspaceId, actorId, actorName: actor.name, topic, provider, model },
      })
      const projects = []
      for (const day of days) {
        projects.push(await tx.videoProject.create({
          data: projectData(actor, plan, day),
          select: { id: true, seriesDay: true, stage: true, title: true, angle: true, contentItemId: true },
        }))
      }
      return { ...plan, projects }
    })
  }

  async listSeries(workspaceId: string) {
    const plans = await this.db.ugcSeriesPlan.findMany({
      where: { workspaceId }, orderBy: { createdAt: 'desc' },
      include: {
        projects: {
          where: { workspaceId }, orderBy: { seriesDay: 'asc' },
          select: { id: true, seriesDay: true, stage: true, title: true, angle: true, contentItemId: true },
        },
      },
    })
    const ids = plans.flatMap((p) => p.projects.map((day) => day.contentItemId).filter(Boolean))
    const items = ids.length ? await this.db.contentItem.findMany({
      where: { workspaceId, id: { in: ids } }, select: { id: true, status: true, approvalStatus: true },
    }) : []
    const byId = new Map(items.map((item) => [item.id, item]))
    return plans.map((plan) => ({
      ...plan, projects: plan.projects.map((day) => ({ ...day, content: byId.get(day.contentItemId) ?? null })),
    }))
  }

  async handoff(workspaceId: string, id: string) {
    const p = await this.db.videoProject.findFirst({
      where: { id, workspaceId, seriesPlanId: { not: null } },
      include: { assets: true, claims: { where: { confidence: 'unverified', status: 'open' } } },
    })
    if (!p) throw new NotFoundException('Không tìm thấy ngày trong series.')
    const actor = await this.getActor(workspaceId, p.actorId)
    if (actor.realPerson && actor.consentStatus !== 'obtained') {
      throw new ConflictException('Chưa có đồng ý sử dụng hình ảnh và giọng nói.')
    }
    const brief = JSON.parse(p.briefJson)
    if (!brief?.firstFramePrompt || !brief.motionPrompt || !p.script?.trim() || !p.caption?.trim()) {
      throw new ConflictException('Thiếu prompt, kịch bản hoặc caption. Kiểm tra lại dự án.')
    }
    const ref = brief.actor.referenceUrl
    const rights = p.assets.find((a) => a.sourceUrl === ref && a.assetType === 'image')
    const text = [
      `BẢN NHÁP UGC • NGÀY ${p.seriesDay}/7 • ${brief.durationSec}s`,
      brief.topic, `Góc quay • ${p.angle}`, `Nhân vật • ${brief.actor.name}`,
      `Giọng • ${brief.actor.voiceStyle}`, `AI văn bản • ${brief.generated_by}`,
      ...(ref ? [`Ảnh tham chiếu • ${ref}`, `Quyền ảnh • ${rights?.status ?? 'thiếu hồ sơ'} — chỉ dùng khi cleared`] : []),
      '', 'KỊCH BẢN • CAPCUT', p.script,
      '', 'KHUNG ĐẦU 9:16', brief.firstFramePrompt,
      '', 'CHUYỂN ĐỘNG • SEEDANCE', brief.motionPrompt,
      '', 'CAPTION', p.caption,
      '', 'LƯU Ý ĐĂNG BÀI', p.publishNotes,
      ...p.claims.map((c) => `CHƯA XÁC MINH ${c.scriptCode ?? ''} • ${c.claimText}`),
    ].join('\n')
    return { filename: `ugc-${p.seriesPlanId}-ngay-${p.seriesDay}.txt`, text }
  }
}
