import 'reflect-metadata'
import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import { randomUUID } from 'node:crypto'
import { Reflector } from '@nestjs/core'
import { BadGatewayException } from '@nestjs/common'
import { AiService } from '../ai/ai.service'
import { AuditLogService } from '../audit/audit.service'
import { PrismaService } from '../prisma/prisma.service'
import { ContentController } from '../content/content.controller'
import { PublishWorkerService } from '../content/publish-worker.service'
import { VideoService } from '../video/video.service'
import { WorkspaceRoleGuard } from '../common/workspace-role.guard'
import { UgcController } from './ugc.controller'
import { UgcService } from './ugc.service'
import { profile, week } from './test-fixtures'

// Chỉ chạy với PostgreSQL cục bộ. Không gửi yêu cầu đến nhà cung cấp.
const local = /^postgres(?:ql)?:\/\/(?:[^@/]+@)?(?:localhost|127\.0\.0\.1)(?::\d+)?\//.test(process.env.DATABASE_URL || '')
const suite = local ? describe : describe.skip

suite('UGC — API, phân quyền, giao dịch trên PostgreSQL', () => {
  const db = new PrismaService()
  const owner = randomUUID()
  const member = randomUUID()
  const ws = randomUUID()
  const other = randomUUID()
  const session = { workspaceId: ws, userId: owner }
  const audit = new AuditLogService(db)
  const ai = new AiService(db, audit)
  const video = new VideoService(db, audit, ai)
  const content = new ContentController(db, audit)
  const api = new UgcController(new UgcService(db, ai))
  const guard = new WorkspaceRoleGuard(new Reflector(), db)
  const calls: string[] = []
  let response = JSON.stringify({ days: week() })
  const connect = (provider: string) => db.aiConnection.create({
    data: { workspaceId: ws, provider, keyCipher: 'offline', keyHint: 'test' },
  })
  const request = (actorId: string) => ({ actorId, topic: 'Đèn đọc sách', confirmAi: true })
  const allowed = (fn: keyof UgcController, principal: unknown) => guard.canActivate({
    getClass: () => UgcController, getHandler: () => api[fn],
    switchToHttp: () => ({ getRequest: () => ({ session: principal }) }),
  } as never)

  before(async () => {
    for (const id of [owner, member]) {
      await db.user.create({ data: { id, displayName: 'test', emailHash: id } })
    }
    for (const id of [ws, other]) {
      await db.workspace.create({ data: { id, ownerId: owner, name: id } })
      await db.workspaceMember.create({ data: { workspaceId: id, userId: owner, role: 'owner' } })
    }
    await db.workspaceMember.create({ data: { workspaceId: ws, userId: member, role: 'member' } })
    // Giữ nguyên AiService.chat và thứ tự fallback. Thay lớp mạng bằng test double.
    Object.assign(ai, {
      decryptConnKey: () => 'offline',
      runSingleProviderChat: async (_ws: string, meta: { id: string }) => {
        calls.push(meta.id)
        if (meta.id !== 'gemini') throw new BadGatewayException('private-provider-error')
        return { provider: meta.id, model: 'offline-text', content: response }
      },
    })
  })

  after(async () => {
    await db.auditLog.deleteMany({ where: { workspaceId: ws } })
    await db.contentItem.deleteMany({ where: { workspaceId: ws } })
    await db.workspaceMember.deleteMany({ where: { userId: { in: [owner, member] } } })
    await db.workspace.deleteMany({ where: { id: { in: [ws, other] } } })
    await db.user.deleteMany({ where: { id: { in: [owner, member] } } })
    await db.$disconnect()
  })

  it('guard thật đọc role từ DB, yêu cầu đăng nhập và chặn member sửa consent', async () => {
    await assert.rejects(allowed('actors', {}), /Thiếu workspace/)
    for (const op of ['create', 'update', 'remove'] as const) {
      assert.ok(await allowed(op, session))
      await assert.rejects(allowed(op, { ...session, userId: member, role: 'owner' }), /owner\/admin/)
    }
    assert.ok(await allowed('createSeries', { ...session, userId: member }))
    await assert.rejects(allowed('series', { workspaceId: other, userId: member }), /không thuộc/)
  })

  it('CRUD đúng workspace, cô lập hồ sơ và từ chối trường lạ', async () => {
    const a = await api.create(session, profile)
    const stranger = { ...session, workspaceId: other }
    assert.throws(() => api.create(session, { ...profile, workspaceId: other }))
    assert.equal((await api.actors(stranger)).actors.length, 0)
    await assert.rejects(api.actor(stranger, a.id), /Không tìm thấy/)
    await assert.rejects(api.update(stranger, a.id, { name: 'X' }), /Không tìm thấy/)
    await assert.rejects(api.remove(stranger, a.id), /Không tìm thấy/)
    await assert.rejects(api.createSeries(stranger, request(a.id)), /Không tìm thấy/)
    const edited = await api.update(session, a.id, { name: 'Mai mới', seed: null, status: 'archived' })
    assert.equal(edited.name, 'Mai mới')
    assert.equal(edited.seed, null)
    await assert.rejects(api.createSeries(session, request(a.id)), /lưu trữ/)
    await api.remove(session, a.id)
    await assert.rejects(api.actor(session, a.id), /Không tìm thấy/)
    assert.deepEqual(calls, [])
  })

  it('không gọi AI khi thiếu consent hoặc thiếu xác nhận, lỗi provider không sinh bản mẫu', async () => {
    const a = await api.create(session, { ...profile, realPerson: true, consentStatus: 'none' })
    await assert.rejects(api.createSeries(session, request(a.id)), /đồng ý/)
    await api.update(session, a.id, { consentStatus: 'obtained' })
    await assert.rejects(api.createSeries(session, { ...request(a.id), confirmAi: false }), /xác nhận/)
    await connect('tinyfish')
    await connect('pollinations')
    await assert.rejects(api.createSeries(session, request(a.id)), /Chưa có AI/)
    await connect('openai')
    await assert.rejects(api.createSeries(session, request(a.id)), (err: Error) =>
      /HTTP 502/.test(err.message) && !err.message.includes('private-provider-error'))
    assert.deepEqual(calls, ['openai'])
    await connect('gemini')
    response = '{"days":[]}'
    await assert.rejects(api.createSeries(session, request(a.id)), /7 ngày/)
    response = JSON.stringify({ days: week() })
    assert.deepEqual(await api.series(session), [])
    assert.equal(await db.videoProject.count({ where: { workspaceId: ws } }), 0)
  })

  it('rollback toàn bộ series khi ghi dự án thứ tư thất bại', async () => {
    const a = await api.create(session, profile)
    let count = 0
    const interrupted = db.$extends({ query: { videoProject: { create({ args, query }) {
      if (++count === 4) throw new Error('fault-at-day-4')
      return query(args)
    } } } })
    const svc = new UgcService(interrupted as unknown as PrismaService, ai)
    await assert.rejects(svc.createSeries(ws, request(a.id)), /fault-at-day-4/)
    assert.equal(count, 4)
    assert.deepEqual(await api.series(session), [])
    assert.equal(await db.videoProject.count({ where: { workspaceId: ws } }), 0)
  })

  it('phát hiện consent bị rút trong khi chờ AI', async () => {
    const a = await api.create(session, { ...profile, realPerson: true, consentStatus: 'obtained' })
    const svc = new UgcService(db, { chat: async () => {
      await api.update(session, a.id, { consentStatus: 'none' })
      return { provider: 'offline', model: 'text', content: response }
    } } as unknown as AiService)
    await assert.rejects(svc.createSeries(ws, request(a.id)), /đã thay đổi/)
    assert.deepEqual(await api.series(session), [])
  })

  it('fallback thật, bảy dự án, ràng buộc DB, trạng thái và gói bàn giao hiện hành', async () => {
    const a = await api.create(session, profile)
    const plan = await api.createSeries(session, request(a.id))
    assert.deepEqual(calls.slice(-2), ['openai', 'gemini'])
    assert.equal(plan.provider, 'gemini')
    assert.equal(plan.projects.length, 7)
    const [day] = plan.projects
    const stranger = { ...session, workspaceId: other }
    assert.deepEqual(await api.series(stranger), [])
    await assert.rejects(api.handoff(stranger, day.id), /Không tìm thấy/)
    await assert.rejects(api.remove(session, a.id), /lưu trữ/)
    await api.update(session, a.id, { anchorPrompt: 'Neo khác' })
    await video.updateProject(ws, day.id, { stage: 'assets', script: 'Bản sửa trong Video Faceless' })
    const output = await api.handoff(session, day.id)
    assert.match(output.text, /Bản sửa trong Video Faceless/)
    assert.match(output.text, /Giữ dáng kính tròn/)
    assert.doesNotMatch(output.text, /Neo khác/)
    assert.match(output.text, /CHƯA XÁC MINH/)
    assert.match(output.filename, /ngay-1.txt$/)
    const list = (await api.series(session))[0].projects
    assert.deepEqual(list.map((d) => d.seriesDay), [1, 2, 3, 4, 5, 6, 7])
    assert.equal(list[0].stage, 'assets')
    for (const row of list) {
      const details = await video.getProject(ws, row.id)
      assert.equal(details.assets[0].status, 'pending')
      assert.equal(details.aiEntries.length, 3)
      assert.equal(details.claims[0].confidence, 'unverified')
      assert.equal(details.contentItemId, null)
    }
    const key = { title: 'Invalid', workspaceId: ws, actorId: a.id, seriesPlanId: plan.id }
    for (const override of [{ seriesDay: 1 }, { seriesDay: 0 }, { seriesDay: 8 },
      { seriesDay: null }, { seriesDay: 1, seriesPlanId: null }]) {
      await assert.rejects(db.videoProject.create({ data: { ...key, ...override } }))
    }
    await assert.rejects(db.ugcSeriesPlan.create({ data: {
      workspaceId: other, actorId: a.id, actorName: 'X', provider: 'mock', model: 'mock', topic: 'X',
    } }))
  })

  it('quyền, nhãn, marker, approval và consent tại lúc giao, xếp job và worker', async () => {
    const a = await api.create(session, { ...profile, realPerson: true, consentStatus: 'obtained' })
    const plan = await api.createSeries(session, request(a.id))
    const id = plan.projects[0].id
    const details = await video.getProject(ws, id)
    assert.equal(details.aiEntries.filter((entry) => entry.category === 'A4').length, 2)
    await assert.rejects(video.updateProject(ws, id, { contentItemId: 'fake' }), /liên kết/)
    await assert.rejects(video.sendToContentStudio(ws, id), /chưa cleared/i)
    await video.setAssetStatus(ws, id, details.assets[0].id, 'cleared')
    await video.setCompliance(ws, id, {
      aiLabelRequired: true, aiLabelApplied: true, commercialDisclosureRequired: true,
      commercialDisclosureApplied: true, musicRights: 'original',
    })
    assert.equal((await video.checkPublishReadiness(ws, id)).ready, false)
    for (const entry of details.aiEntries) {
      if (entry.labelRequired) await video.setAiLabel(ws, id, entry.id, true)
    }
    await video.updateProject(ws, id, { script: details.script.replace('CHƯA XÁC MINH', '') })
    await assert.rejects(video.sendToContentStudio(ws, id), /CHƯA XÁC MINH/)
    await video.updateProject(ws, id, { script: details.script })
    const { contentItemId } = await video.sendToContentStudio(ws, id)
    assert.equal((await video.sendToContentStudio(ws, id)).contentItemId, contentItemId)
    assert.equal(await db.contentItem.count({ where: { workspaceId: ws } }), 1)
    const item = await content.getOne(contentItemId, session)
    assert.equal(item.approvalStatus, 'pending')
    assert.equal(item.status, 'draft')
    const publish = () => content.publish(item.id, { connectionId: 'offline' }, session, {} as never)
    const retry = () => content.retryPublish(item.id, { connectionId: 'offline' }, session)
    await assert.rejects(publish(), /chưa được approve/)
    await assert.rejects(retry(), /chưa được approve/)
    const worker = new PublishWorkerService(db, audit, {} as never)
    const runWorker = (data: typeof item) =>
      (worker as any).publishOnce({ connection: { workspaceId: ws, status: 'active' }, contentItem: data })
    await assert.rejects(runWorker(item), /chưa được approve/)
    const approve = () => content.approve(item.id, { approved: true }, session, {} as never)
    await approve()
    const rescheduled = await content.updateContent(item.id, { scheduledAt: null }, session, {} as never)
    assert.equal(rescheduled.approvalStatus, 'approved')
    const edited = await content.updateContent(item.id, { caption: item.caption.replace('[CHƯA XÁC MINH]', '') }, session, {} as never)
    assert.equal(edited.approvalStatus, 'pending')
    await assert.rejects(retry(), /chưa được approve/)
    await approve()
    await assert.rejects(publish(), /CHƯA XÁC MINH/)
    await content.updateContent(item.id, { caption: item.caption }, session, {} as never)
    await approve()
    const withMedia = await content.updateContent(item.id, { assetUrl: 'https://example.org/asset.mp4' }, session, {} as never)
    assert.equal(withMedia.approvalStatus, 'pending')
    const approved = await approve()
    await video.setAssetStatus(ws, id, details.assets[0].id, 'reject')
    await assert.rejects(publish(), /Ảnh tham chiếu/)
    await assert.rejects(runWorker(approved), /Ảnh tham chiếu/)
    await video.setAssetStatus(ws, id, details.assets[0].id, 'cleared')
    const voice = details.aiEntries.find((entry) => entry.assetName === 'Giọng UGC')
    await video.setAiLabel(ws, id, voice.id, false)
    await assert.rejects(retry(), /AI Register/)
    await assert.rejects(runWorker(approved), /AI Register/)
    await video.setAiLabel(ws, id, voice.id, true)
    const current = (await api.series(session)).find((p) => p.id === plan.id)
    assert.equal(current.projects[0].content.approvalStatus, 'approved')
    await api.update(session, a.id, { consentStatus: 'none' })
    await assert.rejects(api.handoff(session, id), /đồng ý/)
    await assert.rejects(publish(), /đồng ý/)
    await assert.rejects(retry(), /đồng ý/)
    await assert.rejects(runWorker(approved), /đồng ý/)
    assert.equal(await db.job.count({ where: { workspaceId: ws } }), 0)
    await content.deleteContent(item.id, session, {} as never)
    assert.equal((await video.getProject(ws, id)).contentItemId, null)
  })
})
