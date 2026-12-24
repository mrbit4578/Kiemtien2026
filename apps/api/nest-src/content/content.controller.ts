import { ugcPublishBlockers } from '../ugc/compliance'
import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Session,
  Req,
  HttpCode,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  ConflictException,
  ServiceUnavailableException,
  UseInterceptors,
  UploadedFiles,
  UseGuards,
  Query,
} from '@nestjs/common'
import { FilesInterceptor } from '@nestjs/platform-express'
import {
  IsString,
  IsOptional,
  IsUrl,
  IsDateString,
  IsBoolean,
  MaxLength,
  IsIn,
  ValidateNested,
} from 'class-validator'
import { Type } from 'class-transformer'
import type { Request } from 'express'
import { createHash } from 'crypto'
import { Prisma, PrismaClient } from '@prisma/client'
import { OrhError } from '@orh/shared'
import type { Provider, TikTokPublishOptions, Connection as SharedConnection } from '@orh/shared'
import { isConsentRequired } from '@orh/policy'
import { PrismaService } from '../prisma/prisma.service'
import { AuditLogService } from '../audit/audit.service'
import { requireWorkspaceId } from '../common/session'
import { RequireWorkspaceRole, WorkspaceRoleGuard } from '../common/workspace-role.guard'
import { fetchTimeout } from '../common/safe-fetch'
import { getConnector } from '../common/provider-registry'
import { encrypt } from '@orh/crypto'

/**
 * Luồng content:
 * 1. Tạo content item (draft)
 * 2. Manager approve (approvalStatus = approved)
 * 3. Publish → kiểm tra consent + approval, tạo Job với idempotency key
 *    (KHÔNG publish trực tiếp — PublishWorkerService poll và xử lý)
 */

class CreateContentDto {
  // Draft ở Content Studio không gắn với một kênh cụ thể (TikTok cho ~4000 ký tự,
  // Facebook cho phép rất dài), nên giới hạn ở tầng draft nới rộng.
  // Giới hạn 2200 ký tự của Instagram được kiểm tra riêng ở thời điểm publish
  // (publish-worker.service.ts) để báo lỗi tiếng Việt rõ ràng.
  @IsString()
  @MaxLength(10000)
  caption!: string

  @IsOptional()
  @IsUrl()
  assetUrl?: string

  @IsOptional()
  @IsDateString()
  scheduledAt?: string
}

class ApproveContentDto {
  @IsBoolean()
  approved!: boolean

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string
}

class TikTokPublishOptionsDto implements TikTokPublishOptions {
  @IsIn(['PUBLIC_TO_EVERYONE', 'MUTUAL_FOLLOW_FRIENDS', 'FOLLOWER_OF_CREATOR', 'SELF_ONLY'])
  privacyLevel!: TikTokPublishOptions['privacyLevel']

  @IsBoolean()
  allowComment!: boolean

  @IsBoolean()
  allowDuet!: boolean

  @IsBoolean()
  allowStitch!: boolean

  @IsBoolean()
  commercialContent!: boolean

  @IsBoolean()
  brandOrganic!: boolean

  @IsBoolean()
  brandContent!: boolean

  @IsBoolean()
  musicUsageConfirmed!: boolean
}

class PublishContentDto {
  @IsString()
  connectionId!: string

  /** Bắt buộc khi connection là TikTok; creator tự chọn trên UI, không mặc định. */
  @IsOptional()
  @ValidateNested()
  @Type(() => TikTokPublishOptionsDto)
  tiktok?: TikTokPublishOptionsDto
}

/** Validate Direct Post ở API trước khi tạo job (connector validate lại lần cuối). */
function assertTikTokOptions(provider: string, options?: TikTokPublishOptions): string | null {
  if (provider !== 'tiktok') {
    if (options) throw new BadRequestException('Lựa chọn TikTok chỉ dùng cho connection TikTok.')
    return null
  }
  if (!options?.privacyLevel) {
    throw new BadRequestException('Hãy tải thông tin creator TikTok và tự chọn mức riêng tư trước khi đăng.')
  }
  if (!options.musicUsageConfirmed) {
    throw new BadRequestException('Hãy xác nhận Music Usage Confirmation trước khi đăng TikTok.')
  }
  if (options.commercialContent && !options.brandOrganic && !options.brandContent) {
    throw new BadRequestException('Đã bật khai báo thương mại: hãy chọn Your Brand và/hoặc Branded Content.')
  }
  if (!options.commercialContent && (options.brandOrganic || options.brandContent)) {
    throw new BadRequestException('Khai báo thương mại đang tắt nhưng vẫn chọn Your Brand/Branded Content.')
  }
  if (options.brandContent && options.privacyLevel === 'SELF_ONLY') {
    throw new BadRequestException('Branded Content không được đăng ở chế độ Chỉ mình tôi (SELF_ONLY).')
  }
  return JSON.stringify(options)
}

class UpdateScheduleDto {
  /** ISO datetime string; null = xóa lịch (đăng ngay); undefined = không đổi */
  @IsOptional()
  @IsDateString()
  scheduledAt?: string | null

  /** Link ảnh/video; null = xóa; undefined = không đổi. Instagram bắt buộc phải có. */
  @IsOptional()
  @IsUrl()
  assetUrl?: string | null

  /** Nội dung caption (tối đa 10000 ký tự như draft); undefined = không đổi. */
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  caption?: string
}

/**
 * Guard: consent PHẢI tồn tại và còn hiệu lực trước khi gọi API provider.
 * Ném OrhError CONSENT_REQUIRED nếu chưa đủ consent.
 *
 * Consent thuộc về USER, không phải workspace: lọc theo userId để user B không
 * publish bằng consent của user A trong cùng workspace (fail-closed nếu thiếu).
 */
export async function assertConsent(
  prisma: PrismaClient,
  userId: string,
  provider: string,
  scopes: string[],
): Promise<void> {
  const latest = !userId
    ? null
    : await prisma.consent.findFirst({
        where: { userId, provider, revokedAt: null },
        orderBy: { grantedAt: 'desc' },
      })
  const existing = latest
    ? { ...latest, provider: latest.provider as Provider, revokedAt: latest.revokedAt ?? undefined }
    : undefined
  if (isConsentRequired(existing, scopes)) {
    throw new OrhError(
      'CONSENT_REQUIRED',
      `Chưa có consent hợp lệ cho ${provider}. Hãy kết nối lại tài khoản.`,
      false,
      provider,
    )
  }
}

@Controller('content')
export class ContentController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditLogService,
  ) {}

  /** POST /content — tạo content item mới (draft) */
  @Post()
  async create(@Body() dto: CreateContentDto, @Session() session: any, @Req() req: Request) {
    const workspaceId = requireWorkspaceId(session)
    const item = await this.prisma.contentItem.create({
      data: {
        workspaceId,
        caption: dto.caption,
        assetUrl: dto.assetUrl,
        scheduledAt: dto.scheduledAt ? new Date(dto.scheduledAt) : null,
        status: 'draft',
        approvalStatus: 'pending',
      },
    })
    await this.audit.log({
      workspaceId,
      actorId: workspaceId,
      action: 'content_created',
      entityType: 'content',
      targetId: item.id,
      result: 'success',
      ip: req.ip,
    })
    return item
  }

  /**
   * POST /content/upload-image — upload một hoặc nhiều ảnh từ máy, host lên
   * imgbb, trả về danh sách direct URL để gắn vào assetUrl (Instagram yêu cầu
   * link ảnh trực tiếp; nhiều ảnh → đăng dạng carousel).
   * Cần env IMGBB_API_KEY (key miễn phí tại https://api.imgbb.com) — thiếu thì
   * trả 503 với message tiếng Việt (fail-fast, giống pattern OAuth).
   */
  @Post('upload-image')
  @UseInterceptors(
    FilesInterceptor('files', 10, {
      limits: { fileSize: 10 * 1024 * 1024 },
      fileFilter: (_req, file, cb) => {
        if (file.mimetype?.startsWith('image/')) {
          cb(null, true)
        } else {
          cb(
            new BadRequestException('Chỉ nhận file ảnh (tối đa 10MB mỗi ảnh).'),
            false,
          )
        }
      },
    }),
  )
  @HttpCode(200)
  async uploadImage(
    @UploadedFiles() files: Express.Multer.File[] | undefined,
    @Session() session: any,
  ) {
    requireWorkspaceId(session)
    const apiKey = process.env.IMGBB_API_KEY?.trim()
    if (!apiKey) {
      throw new ServiceUnavailableException(
        'Chưa cấu hình upload ảnh: thiếu biến môi trường IMGBB_API_KEY trên server. ' +
          'Lấy key miễn phí tại https://api.imgbb.com rồi thêm vào Environment Variables ' +
          'của API service và deploy lại.',
      )
    }
    const list = (files ?? []).filter((f) => f?.buffer?.length)
    if (list.length === 0) {
      throw new BadRequestException('Chưa chọn file ảnh.')
    }
    const urls: string[] = []
    for (const file of list) {
      const form = new FormData()
      form.append('key', apiKey)
      form.append('image', file.buffer.toString('base64'))
      let res: Response
      try {
        res = await fetchTimeout('https://api.imgbb.com/1/upload', { method: 'POST', body: form }, 30000)
      } catch (err) {
        throw new ServiceUnavailableException(
          `Upload ảnh thất bại: không kết nối được tới imgbb (${err instanceof Error ? err.message : String(err)}).`,
        )
      }
      const data = (await res.json().catch(() => null)) as {
        data?: { url?: string }
        error?: { message?: string }
      } | null
      if (!res.ok || !data?.data?.url) {
        throw new BadRequestException(
          `imgbb từ chối upload (${data?.error?.message ?? `HTTP ${res.status}`}). Kiểm tra lại IMGBB_API_KEY.`,
        )
      }
      urls.push(data.data.url)
    }
    return { urls }
  }

  /**
   * POST /content/upload-video — upload một hoặc vài video từ máy, host lên
   * Cloudinary (resource_type=video), trả về danh sách direct URL để gắn vào
   * assetUrl (1 video → Instagram đăng Reels, TikTok đăng video).
   * imgbb chỉ chứa được ảnh nên video cần host riêng — Cloudinary có gói miễn
   * phí (25GB) tại https://cloudinary.com.
   * Cần env CLOUDINARY_CLOUD_NAME / CLOUDINARY_API_KEY / CLOUDINARY_API_SECRET
   * — thiếu thì trả 503 với message tiếng Việt (fail-fast, giống pattern OAuth).
   */
  @Post('upload-video')
  @UseInterceptors(
    FilesInterceptor('files', 2, {
      limits: { fileSize: 100 * 1024 * 1024 },
      fileFilter: (_req, file, cb) => {
        if (file.mimetype?.startsWith('video/')) {
          cb(null, true)
        } else {
          cb(
            new BadRequestException('Chỉ nhận file video (MP4/WebM, tối đa 100MB mỗi video).'),
            false,
          )
        }
      },
    }),
  )
  @HttpCode(200)
  async uploadVideo(
    @UploadedFiles() files: Express.Multer.File[] | undefined,
    @Session() session: any,
  ) {
    requireWorkspaceId(session)
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim()
    const apiKey = process.env.CLOUDINARY_API_KEY?.trim()
    const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim()
    if (!cloudName || !apiKey || !apiSecret) {
      throw new ServiceUnavailableException(
        'Chưa cấu hình upload video: thiếu biến môi trường CLOUDINARY_CLOUD_NAME / ' +
          'CLOUDINARY_API_KEY / CLOUDINARY_API_SECRET trên server. Tạo tài khoản miễn phí ' +
          'tại https://cloudinary.com, lấy thông tin ở Dashboard rồi thêm vào ' +
          'Environment Variables của API service và deploy lại.',
      )
    }
    const list = (files ?? []).filter((f) => f?.buffer?.length)
    if (list.length === 0) {
      throw new BadRequestException('Chưa chọn file video.')
    }
    const urls: string[] = []
    for (const file of list) {
      // Signed upload: mọi tham số gửi kèm (trừ file/api_key) đều phải có mặt
      // trong chuỗi ký, xếp theo alphabet: signature = SHA1("folder=...&timestamp=..." + api_secret)
      const timestamp = Math.floor(Date.now() / 1000)
      const signature = createHash('sha1')
        .update(`folder=kiemtien2026&timestamp=${timestamp}${apiSecret}`)
        .digest('hex')
      const form = new FormData()
      form.append('file', new Blob([file.buffer], { type: file.mimetype }), file.originalname || 'video.mp4')
      form.append('api_key', apiKey)
      form.append('timestamp', String(timestamp))
      form.append('signature', signature)
      form.append('folder', 'kiemtien2026')
      let res: Response
      try {
        res = await fetchTimeout(
          `https://api.cloudinary.com/v1_1/${cloudName}/video/upload`,
          { method: 'POST', body: form },
          120000,
        )
      } catch (err) {
        throw new ServiceUnavailableException(
          `Upload video thất bại: không kết nối được tới Cloudinary (${err instanceof Error ? err.message : String(err)}).`,
        )
      }
      const data = (await res.json().catch(() => null)) as {
        secure_url?: string
        error?: { message?: string }
      } | null
      if (!res.ok || !data?.secure_url) {
        throw new BadRequestException(
          `Cloudinary từ chối upload (${data?.error?.message ?? `HTTP ${res.status}`}). Kiểm tra lại thông tin Cloudinary.`,
        )
      }
      urls.push(data.secure_url)
    }
    return { urls }
  }

  /**
   * GET /content/tiktok/creator-info?connectionId=... — creator_info mới nhất
   * để UI hiện nickname tài khoản đích, privacy options động và khóa interaction.
   */
  @Get('tiktok/creator-info')
  async tiktokCreatorInfo(
    @Query('connectionId') connectionId: string,
    @Session() session: any,
  ) {
    const workspaceId = requireWorkspaceId(session)
    if (!connectionId) throw new BadRequestException('Thiếu connectionId.')
    const connection = await this.prisma.connection.findFirst({
      where: { id: connectionId, workspaceId },
    })
    if (!connection) throw new NotFoundException('Không tìm thấy connection.')
    if (connection.provider !== 'tiktok') {
      throw new BadRequestException('Connection này không phải TikTok.')
    }
    if (connection.status !== 'active') {
      throw new BadRequestException(`Connection đang ở trạng thái ${connection.status}.`)
    }
    try {
      await assertConsent(this.prisma, session.userId, connection.provider, connection.scopesJson)
    } catch (err) {
      if (err instanceof OrhError && err.code === 'CONSENT_REQUIRED') {
        throw new ForbiddenException(err.message)
      }
      throw err
    }
    const connector = getConnector('tiktok')
    if (typeof connector.getTikTokCreatorInfo !== 'function') {
      throw new ServiceUnavailableException('TikTok creator info chưa sẵn sàng.')
    }
    const shared: SharedConnection = {
      id: connection.id,
      workspaceId: connection.workspaceId,
      provider: 'tiktok',
      providerUserId: connection.providerUserId,
      encryptedAccessToken: connection.encryptedAccessToken,
      encryptedRefreshToken: connection.encryptedRefreshToken ?? undefined,
      expiresAt: connection.expiresAt,
      scopesJson: connection.scopesJson,
      status: connection.status as SharedConnection['status'],
      createdAt: connection.createdAt,
    }
    try {
      if (shared.expiresAt.getTime() < Date.now()) {
        if (typeof connector.refresh !== 'function') throw new BadRequestException('Token TikTok đã hết hạn. Hãy kết nối lại tài khoản.')
        const refreshed = await connector.refresh(shared)
        shared.encryptedAccessToken = encrypt(refreshed.accessToken)
        if (refreshed.refreshToken) shared.encryptedRefreshToken = encrypt(refreshed.refreshToken)
        shared.expiresAt = refreshed.expiresAt
        await this.prisma.connection.update({
          where: { id: connection.id },
          data: {
            encryptedAccessToken: shared.encryptedAccessToken,
            ...(shared.encryptedRefreshToken ? { encryptedRefreshToken: shared.encryptedRefreshToken } : {}),
            expiresAt: shared.expiresAt,
          },
        })
      }
      return await connector.getTikTokCreatorInfo(shared)
    } catch (err) {
      if (err instanceof OrhError) throw new BadRequestException(err.message)
      throw err
    }
  }

  /** GET /content — danh sách content của workspace (kèm job publish mới nhất để hiện lỗi) */
  @Get()
  async list(@Session() session: any) {
    const workspaceId = requireWorkspaceId(session)
    return this.prisma.contentItem.findMany({
      where: { workspaceId },
      orderBy: { createdAt: 'desc' },
      include: {
        jobs: {
          orderBy: { id: 'desc' },
          take: 1,
          select: { id: true, status: true, lastError: true, connectionId: true, nextRunAt: true },
        },
      },
    })
  }

  /** GET /content/:id — chi tiết content */
  @Get(':id')
  async getOne(@Param('id') id: string, @Session() session: any) {
    const workspaceId = requireWorkspaceId(session)
    const item = await this.prisma.contentItem.findFirst({ where: { id, workspaceId } })
    if (!item) throw new NotFoundException('Không tìm thấy content.')
    return item
  }

  /** POST /content/:id/approve — approve/reject để đủ điều kiện publish */
  @Post(':id/approve')
  @HttpCode(200)
  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole('owner', 'admin')
  async approve(
    @Param('id') id: string,
    @Body() dto: ApproveContentDto,
    @Session() session: any,
    @Req() req: Request,
  ) {
    const workspaceId = requireWorkspaceId(session)
    const item = await this.prisma.contentItem.findFirst({ where: { id, workspaceId } })
    if (!item) throw new NotFoundException('Không tìm thấy content.')
    if (item.status === 'published') {
      throw new BadRequestException('Content đã publish, không thể đổi approval.')
    }

    const updated = await this.prisma.contentItem.update({
      where: { id },
      data: dto.approved
        ? { approvalStatus: 'approved', status: 'approved' }
        : { approvalStatus: 'rejected', status: 'draft' },
    })

    await this.audit.log({
      workspaceId,
      actorId: workspaceId,
      action: dto.approved ? 'content_approved' : 'content_rejected',
      entityType: 'content',
      targetId: id,
      result: 'success',
      metadata: dto.note ? { note: dto.note } : undefined,
      ip: req.ip,
    })

    return updated
  }

  private async assertPublishable(workspaceId: string, item: { id: string; caption: string; approvalStatus: string }) {
    if (item.approvalStatus !== 'approved') {
      throw new BadRequestException('Content chưa được approve, không thể publish.')
    }
    const blockers = await ugcPublishBlockers(this.prisma, workspaceId, item)
    if (blockers.length) throw new BadRequestException(blockers.join(' '))
  }

  /** POST /content/:id/publish — kiểm tra approval + consent, tạo Job idempotent */
  @Post(':id/publish')
  @HttpCode(200)
  async publish(
    @Param('id') id: string,
    @Body() dto: PublishContentDto,
    @Session() session: any,
    @Req() req: Request,
  ) {
    const workspaceId = requireWorkspaceId(session)
    const item = await this.prisma.contentItem.findFirst({ where: { id, workspaceId } })
    if (!item) throw new NotFoundException('Không tìm thấy content.')

    await this.assertPublishable(workspaceId, item)

    const connection = await this.prisma.connection.findFirst({
      where: { id: dto.connectionId, workspaceId },
    })
    if (!connection) throw new NotFoundException('Không tìm thấy connection.')
    if (connection.status !== 'active') {
      throw new BadRequestException(`Connection đang ở trạng thái ${connection.status}.`)
    }

    // Guard 2: consent PHẢI tồn tại trước khi gọi API provider — consent của
    // chính user đang đăng nhập, không phải của bất kỳ ai trong workspace
    try {
      await assertConsent(this.prisma, session.userId, connection.provider, connection.scopesJson)
    } catch (err) {
      if (err instanceof OrhError && err.code === 'CONSENT_REQUIRED') {
        throw new ForbiddenException(err.message)
      }
      throw err
    }

    const publishOptionsJson = assertTikTokOptions(connection.provider, dto.tiktok)
    if (connection.provider === 'tiktok' && item.scheduledAt && item.scheduledAt.getTime() > Date.now() + 60_000) {
      throw new BadRequestException('TikTok Direct Post cần creator xác nhận ngay trước khi đăng; hãy chuyển lịch sang Đăng ngay rồi chọn lại privacy/disclosure và xác nhận nhạc.')
    }

    // Idempotency: 1 content + 1 connection chỉ có 1 job publish
    const idempotencyKey = `publish:${item.id}:${connection.id}`
    try {
      // Job cũ đã thất bại → cho phép "đẩy lại queue" bằng cách reset về pending
      const existing = await this.prisma.job.findUnique({ where: { idempotencyKey } })
      if (existing && (existing.status === 'failed' || existing.status === 'dead_letter')) {
        const reset = await this.prisma.job.update({
          where: { id: existing.id },
          data: { status: 'pending', nextRunAt: null, lastError: null, attempts: 0, publishOptionsJson },
        })
        await this.audit.log({
          workspaceId,
          actorId: workspaceId,
          action: 'content_publish_requeued',
          provider: connection.provider,
          entityType: 'job',
          targetId: reset.id,
          result: 'success',
          metadata: { contentId: item.id, connectionId: connection.id, fromStatus: existing.status },
          ip: req.ip,
        })
        return { id: item.id, queued: true, jobId: reset.id, retried: true }
      }

      const job = await this.prisma.job.create({
        data: {
          connectionId: connection.id,
          contentItemId: item.id,
          idempotencyKey,
          workspaceId,
          status: 'pending',
          nextRunAt: item.scheduledAt,
          publishOptionsJson,
        },
      })

      await this.audit.log({
        workspaceId,
        actorId: workspaceId,
        action: 'content_publish_queued',
        provider: connection.provider,
        entityType: 'job',
        targetId: job.id,
        result: 'success',
        metadata: { contentId: item.id, connectionId: connection.id },
        ip: req.ip,
      })

      return { id: item.id, queued: true, jobId: job.id }
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        // P2002 còn sót: job đang pending/running/done → báo rõ trạng thái thay vì lỗi kỹ thuật
        const existing = await this.prisma.job.findUnique({ where: { idempotencyKey } })
        const statusMsg =
          existing?.status === 'pending' || existing?.status === 'running'
            ? 'Bài đang trong hàng chờ đăng, không cần đẩy lại.'
            : existing?.status === 'done'
              ? 'Bài này đã được đăng rồi.'
              : 'Job publish đã tồn tại, hãy dùng nút Thử lại.'
        throw new ConflictException(statusMsg)
      }
      throw err
    }
  }

  /**
   * POST /content/:id/retry-publish — thử lại job publish đã thất bại.
   * Chỉ áp dụng cho job ở trạng thái cuối 'failed' | 'dead_letter'; đưa về
   * 'pending' để PublishWorkerService xử lý lại (giữ nguyên idempotency key nên
   * không tạo job trùng).
   */
  @Post(':id/retry-publish')
  @HttpCode(200)
  async retryPublish(@Param('id') id: string, @Body() dto: PublishContentDto, @Session() session: any) {
    const workspaceId = requireWorkspaceId(session)
    const item = await this.prisma.contentItem.findFirst({ where: { id, workspaceId } })
    if (!item) throw new NotFoundException('Không tìm thấy content.')
    await this.assertPublishable(workspaceId, item)
    const connection = await this.prisma.connection.findFirst({
      where: { id: dto.connectionId, workspaceId },
    })
    if (!connection) throw new NotFoundException('Không tìm thấy connection.')
    if (connection.status !== 'active') {
      throw new BadRequestException(
        `Connection đang ở trạng thái ${connection.status}. Hãy kết nối lại tài khoản trước khi thử lại.`,
      )
    }
    await assertConsent(this.prisma, session.userId, connection.provider, connection.scopesJson)

    const idempotencyKey = `publish:${item.id}:${connection.id}`
    const job = await this.prisma.job.findUnique({ where: { idempotencyKey } })
    if (!job) throw new NotFoundException('Chưa có job publish cho content này.')
    if (job.status !== 'failed' && job.status !== 'dead_letter') {
      throw new BadRequestException(`Job đang ở trạng thái ${job.status}, không cần thử lại.`)
    }
    // Retry là một lần đăng mới: không tái dùng privacy/disclosure/music
    // confirmation cũ. Creator phải tải creator_info và xác nhận lại.
    const publishOptionsJson = assertTikTokOptions(connection.provider, dto.tiktok)
    if (connection.provider === 'tiktok' && !publishOptionsJson) {
      throw new BadRequestException(
        'Hãy tải thông tin creator TikTok, tự chọn mức riêng tư/disclosure và xác nhận nhạc trước khi thử lại.',
      )
    }
    const updated = await this.prisma.job.update({
      where: { id: job.id },
      data: { status: 'pending', nextRunAt: null, lastError: null, publishOptionsJson },
    })
    await this.prisma.contentItem.update({
      where: { id: item.id },
      data: { status: 'approved' },
    })
    return { id: item.id, jobId: updated.id, queued: true }
  }

  /**
   * PATCH /content/:id — cập nhật content (lịch đăng, media, nội dung caption).
   * - scheduledAt = ISO string → dời lịch sang giờ mới
   * - scheduledAt = null → xóa lịch (đăng ngay khi đẩy queue)
   * - assetUrl = link ảnh/video (Instagram bắt buộc); null = xóa
   * - caption = nội dung mới (trim, không được rỗng, tối đa 10000 ký tự)
   * - không truyền field nào → không đổi
   * Job publish đang 'pending' của content này cũng được cập nhật nextRunAt
   * theo để worker xử lý đúng giờ mới. Không áp dụng cho content đã published.
   */
  @Patch(':id')
  @HttpCode(200)
  async updateContent(
    @Param('id') id: string,
    @Body() dto: UpdateScheduleDto,
    @Session() session: any,
    @Req() req: Request,
  ) {
    const workspaceId = requireWorkspaceId(session)
    const item = await this.prisma.contentItem.findFirst({ where: { id, workspaceId } })
    if (!item) throw new NotFoundException('Không tìm thấy content.')
    if (item.status === 'published') {
      throw new BadRequestException('Content đã xuất bản, không thể sửa.')
    }
    const data: { scheduledAt?: Date | null; assetUrl?: string | null; caption?: string } = {}
    let nextRunAt: Date | null | undefined
    if ('scheduledAt' in dto) {
      nextRunAt = dto.scheduledAt ? new Date(dto.scheduledAt) : null
      data.scheduledAt = nextRunAt
    }
    if ('assetUrl' in dto) {
      data.assetUrl = dto.assetUrl ? dto.assetUrl : null
    }
    if ('caption' in dto) {
      const caption = dto.caption?.trim() ?? ''
      if (!caption) {
        throw new BadRequestException('Nội dung bài viết không được để trống.')
      }
      data.caption = caption
    }
    if (Object.keys(data).length === 0) {
      return item
    }
    // Việc dời lịch không thay đổi bản đã duyệt. Caption hoặc media UGC mới cần duyệt lại.
    const changed = (data.caption !== undefined && data.caption !== item.caption) ||
      (data.assetUrl !== undefined && data.assetUrl !== item.assetUrl)
    const linked = changed && await this.prisma.videoProject.findFirst({
      where: { workspaceId, contentItemId: item.id, seriesPlanId: { not: null } }, select: { id: true },
    })
    const updated = await this.prisma.contentItem.update({
      where: { id: item.id },
      data: linked ? { ...data, status: 'draft', approvalStatus: 'pending' } : data,
    })
    // Đồng bộ job đang chờ: nếu đã có job pending thì đổi nextRunAt theo,
    // để "xóa lịch" có tác dụng ngay cả khi job đã được tạo trước đó.
    if (nextRunAt !== undefined) {
      await this.prisma.job.updateMany({
        where: { contentItemId: item.id, status: 'pending' },
        data: { nextRunAt },
      })
    }
    await this.audit.log({
      workspaceId,
      actorId: workspaceId,
      action: 'content_updated',
      entityType: 'content',
      targetId: item.id,
      result: 'success',
      ip: req.ip,
    })
    return updated
  }

  /**
   * DELETE /content/:id — xóa bài viết khỏi Content Studio.
   * - Xóa luôn các job publish liên quan (pending/failed/dead_letter/done).
   * - Từ chối nếu đang có job 'running' (worker đang xử lý) để tránh
   *   xóa giữa chừng gây trạng thái dở dang.
   * - Bài đã xuất bản: chỉ xóa bản ghi local, bài đăng trên mạng xã hội
   *   vẫn giữ nguyên (UI sẽ cảnh báo trước khi xóa).
   */
  @Delete(':id')
  @HttpCode(200)
  @UseGuards(WorkspaceRoleGuard)
  @RequireWorkspaceRole('owner', 'admin')
  async deleteContent(
    @Param('id') id: string,
    @Session() session: any,
    @Req() req: Request,
  ) {
    const workspaceId = requireWorkspaceId(session)
    const item = await this.prisma.contentItem.findFirst({ where: { id, workspaceId } })
    if (!item) throw new NotFoundException('Không tìm thấy content.')
    const running = await this.prisma.job.count({
      where: { contentItemId: item.id, status: 'running' },
    })
    if (running > 0) {
      throw new ConflictException('Bài viết đang được xử lý, không thể xóa lúc này. Hãy thử lại sau.')
    }
    await this.prisma.$transaction([
      this.prisma.job.deleteMany({ where: { contentItemId: item.id } }),
      this.prisma.videoProject.updateMany({
        where: { workspaceId, contentItemId: item.id, seriesPlanId: { not: null } },
        data: { contentItemId: null },
      }),
      this.prisma.contentItem.delete({ where: { id: item.id } }),
    ])
    await this.audit.log({
      workspaceId,
      actorId: workspaceId,
      action: 'content_deleted',
      entityType: 'content',
      targetId: item.id,
      result: 'success',
      ip: req.ip,
    })
    return { deleted: true, id: item.id }
  }
}
