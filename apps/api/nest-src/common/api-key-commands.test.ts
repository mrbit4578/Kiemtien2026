/**
 * Test x-api-key — key hợp lệ phải chạy được publish/revoke/approve/delete,
 * nhưng vẫn đi qua ĐỦ consent (A1) và role guard (A2); key sai/không có chủ
 * sở hữu bị chặn.
 *
 * Dùng Postgres thật, chạy đúng thứ tự như production:
 *   request (header X-API-Key) → ApiKeyGuard → WorkspaceRoleGuard (nếu có) → handler.
 *
 * Chạy: DATABASE_URL=... npx tsx --test nest-src/common/api-key-commands.test.ts
 */
import { describe, it, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { Reflector } from '@nestjs/core'
import { PrismaClient } from '@prisma/client'
import { AuditLogService } from '../audit/audit.service'
import { ContentController } from '../content/content.controller'
import { ConnectionsController } from '../connections/connections.controller'
import { ApiKeyGuard } from './api-key.guard'
import { WorkspaceRoleGuard } from './workspace-role.guard'

const DATABASE_URL = process.env.DATABASE_URL
const prisma = new PrismaClient()
const reflector = new Reflector()

const TAG = `xkey-${Date.now()}`
const WS = `${TAG}-ws`
const OWNER = `${TAG}-owner`
const MEMBER = `${TAG}-member`
const OWNER_KEY = `${TAG}-owner-key`
const MEMBER_KEY = `${TAG}-member-key`
const ORPHAN_KEY = `${TAG}-orphan-key`
const PROVIDER = 'github' // connector không có endpoint revoke → no-op, test offline
const SCOPES = ['repo']
const CURRENT_POLICY_VERSION = '2024-01'

const ENV_VALUE = [
  `owner:${OWNER_KEY}:${WS}`,
  `member:${MEMBER_KEY}:${WS}:${MEMBER}`,
  `orphan:${ORPHAN_KEY}:${WS}-khong-ton-tai`,
].join(',')

const suite = DATABASE_URL ? describe : describe.skip

const contentCtrl = new ContentController(prisma as never, new AuditLogService(prisma as never))
const connectionsCtrl = new ConnectionsController(
  prisma as never,
  new AuditLogService(prisma as never),
)

/**
 * Chạy đúng chuỗi guard của Nest cho một request mang header X-API-Key.
 * Trả về session mà controller sẽ nhận.
 */
async function apiRequest(key: string | undefined, roleHandler?: { fn: unknown; cls: unknown }) {
  process.env.INTEGRATION_API_KEYS = ENV_VALUE
  const req: any = { headers: key ? { 'x-api-key': key } : {}, session: {} }
  const ctx = {
    getHandler: () => roleHandler?.fn ?? (() => undefined),
    getClass: () => roleHandler?.cls ?? Object,
    switchToHttp: () => ({ getRequest: () => req }),
  } as never
  await new ApiKeyGuard(prisma as never).canActivate(ctx)
  if (roleHandler) {
    await new WorkspaceRoleGuard(reflector, prisma as never).canActivate(ctx)
  }
  return req.session as { workspaceId?: string; userId?: string; role?: string }
}

function statusOf(err: unknown): number | undefined {
  return (err as { getStatus?: () => number })?.getStatus?.()
}

suite('x-api-key — lệnh qua integration key vẫn qua consent + role guard', () => {
  before(async () => {
    await cleanup()
    for (const id of [OWNER, MEMBER]) {
      await prisma.user.create({ data: { id, emailHash: `${id}@test.local`, displayName: id } })
    }
    await prisma.workspace.create({ data: { id: WS, ownerId: OWNER, name: 'X-API-Key WS' } })
    await prisma.workspaceMember.create({ data: { workspaceId: WS, userId: OWNER, role: 'owner' } })
    await prisma.workspaceMember.create({ data: { workspaceId: WS, userId: MEMBER, role: 'member' } })
  })

  after(async () => {
    await cleanup()
    await prisma.$disconnect()
  })

  beforeEach(async () => {
    await reset()
  })

  async function cleanup() {
    await prisma.job.deleteMany({ where: { workspaceId: WS } })
    await prisma.contentItem.deleteMany({ where: { workspaceId: WS } })
    await prisma.connection.deleteMany({ where: { workspaceId: WS } })
    await prisma.consent.deleteMany({ where: { userId: { in: [OWNER, MEMBER] } } })
    await prisma.auditLog.deleteMany({ where: { workspaceId: WS } })
    await prisma.workspaceMember.deleteMany({ where: { workspaceId: WS } })
    await prisma.workspace.deleteMany({ where: { id: WS } })
    await prisma.user.deleteMany({ where: { id: { in: [OWNER, MEMBER] } } })
  }

  /**
   * Reset dữ liệu cho 1 case. Chỉ OWNER có consent — member cố ý thiếu consent
   * để chứng minh key của member không mượn được consent của owner.
   */
  async function reset() {
    await prisma.job.deleteMany({ where: { workspaceId: WS } })
    await prisma.contentItem.deleteMany({ where: { workspaceId: WS } })
    await prisma.connection.deleteMany({ where: { workspaceId: WS } })
    await prisma.consent.deleteMany({ where: { userId: { in: [OWNER, MEMBER] } } })
    await prisma.contentItem.create({
      data: { id: `${TAG}-content`, workspaceId: WS, caption: 'xkey', approvalStatus: 'approved', status: 'approved' },
    })
    await prisma.contentItem.create({
      data: { id: `${TAG}-pending`, workspaceId: WS, caption: 'xkey-pending', status: 'pending_approval' },
    })
    await prisma.connection.create({
      data: {
        id: `${TAG}-conn`,
        workspaceId: WS,
        provider: PROVIDER,
        providerUserId: `${TAG}-remote`,
        encryptedAccessToken: 'x',
        expiresAt: new Date(Date.now() + 86_400_000),
        scopesJson: SCOPES,
        status: 'active',
      },
    })
    await prisma.consent.create({
      data: {
        id: `${TAG}-consent-owner`,
        userId: OWNER,
        provider: PROVIDER,
        purpose: 'publish',
        scopesJson: SCOPES,
        policyVersion: CURRENT_POLICY_VERSION,
        ipHash: 'test',
      },
    })
  }

  it('key của owner → resolve ra owner + role owner trong session', async () => {
    const session = await apiRequest(OWNER_KEY)
    assert.equal(session.workspaceId, WS)
    assert.equal(session.userId, OWNER)
    assert.equal(session.role, 'owner')
  })

  it('publish qua key của owner (có consent) → chạy được, tạo job', async () => {
    const session = await apiRequest(OWNER_KEY)
    const res = (await contentCtrl.publish(
      `${TAG}-content`,
      { connectionId: `${TAG}-conn` },
      session,
      { ip: '127.0.0.1' } as never,
    )) as { queued?: boolean; jobId?: string }
    assert.equal(res.queued, true)
    const job = await prisma.job.findUnique({ where: { id: res.jobId! } })
    assert.equal(job?.workspaceId, WS)
  })

  it('publish qua key của member (không consent) → 403 CONSENT_REQUIRED', async () => {
    const session = await apiRequest(MEMBER_KEY)
    await assert.rejects(
      contentCtrl.publish(
        `${TAG}-content`,
        { connectionId: `${TAG}-conn` },
        session,
        { ip: '127.0.0.1' } as never,
      ),
      (err) => statusOf(err) === 403,
    )
    assert.equal(
      await prisma.job.count({ where: { workspaceId: WS } }),
      0,
      'không được tạo job khi thiếu consent',
    )
  })

  it('approve qua key của owner → 200, content được approve', async () => {
    const session = await apiRequest(OWNER_KEY, { fn: contentCtrl.approve, cls: ContentController })
    const res = (await contentCtrl.approve(
      `${TAG}-pending`,
      { approved: true },
      session,
      { ip: '127.0.0.1' } as never,
    )) as { approvalStatus: string }
    assert.equal(res.approvalStatus, 'approved')
  })

  it('approve qua key của member → 403 (role guard không bị bỏ qua)', async () => {
    await assert.rejects(
      apiRequest(MEMBER_KEY, { fn: contentCtrl.approve, cls: ContentController }),
      (err) => statusOf(err) === 403,
    )
    assert.equal(
      (await prisma.contentItem.findUnique({ where: { id: `${TAG}-pending` } }))?.approvalStatus,
      'pending',
    )
  })

  it('delete qua key của owner → 200 xoá thật; member → 403, còn nguyên', async () => {
    await assert.rejects(
      apiRequest(MEMBER_KEY, { fn: contentCtrl.deleteContent, cls: ContentController }),
      (err) => statusOf(err) === 403,
    )
    assert.ok(await prisma.contentItem.findUnique({ where: { id: `${TAG}-pending` } }), 'member không xoá được')

    const session = await apiRequest(OWNER_KEY, {
      fn: contentCtrl.deleteContent,
      cls: ContentController,
    })
    await contentCtrl.deleteContent(`${TAG}-pending`, session, { ip: '127.0.0.1' } as never)
    assert.equal(await prisma.contentItem.findUnique({ where: { id: `${TAG}-pending` } }), null)
  })

  it('revoke qua key của owner → 200, connection bị revoke', async () => {
    const session = await apiRequest(OWNER_KEY, {
      fn: connectionsCtrl.revoke,
      cls: ConnectionsController,
    })
    const res = (await connectionsCtrl.revoke(`${TAG}-conn`, session, {
      ip: '127.0.0.1',
    } as never)) as { revoked: boolean }
    assert.equal(res.revoked, true)
    assert.equal(
      (await prisma.connection.findUnique({ where: { id: `${TAG}-conn` } }))?.status,
      'revoked',
    )
  })

  it('revoke qua key của member → 403, connection giữ nguyên active', async () => {
    await assert.rejects(
      apiRequest(MEMBER_KEY, { fn: connectionsCtrl.revoke, cls: ConnectionsController }),
      (err) => statusOf(err) === 403,
    )
    assert.equal(
      (await prisma.connection.findUnique({ where: { id: `${TAG}-conn` } }))?.status,
      'active',
    )
  })

  it('key sai → 401 ngay ở ApiKeyGuard, không chạm handler', async () => {
    await assert.rejects(
      apiRequest('khong-dung-key', { fn: contentCtrl.deleteContent, cls: ContentController }),
      (err) => statusOf(err) === 401,
    )
    assert.ok(await prisma.contentItem.findUnique({ where: { id: `${TAG}-pending` } }))
  })

  it('key không có chủ sở hữu (workspace không tồn tại) → 401', async () => {
    await assert.rejects(
      apiRequest(ORPHAN_KEY, { fn: contentCtrl.deleteContent, cls: ContentController }),
      (err) => statusOf(err) === 401,
    )
  })

  it('không có header X-API-Key → không tiêm danh tính, controller fail-closed 401', async () => {
    const session = await apiRequest(undefined)
    assert.deepEqual(session, {})
    await assert.rejects(
      async () => contentCtrl.deleteContent(`${TAG}-pending`, session, { ip: '127.0.0.1' } as never),
      (err) => statusOf(err) === 401,
    )
  })
})
