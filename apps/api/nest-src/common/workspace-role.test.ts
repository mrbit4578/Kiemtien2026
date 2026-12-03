/**
 * Test A2 — role guard cho revoke / approve / delete.
 *
 * Kiểm cả hai lớp: (a) metadata decorator thật sự gắn với handler qua Reflector,
 * (b) hành vi endpoint khi guard cho qua. Dùng Postgres thật, không mock Prisma.
 *
 * Chạy: DATABASE_URL=... npx tsx --test nest-src/common/workspace-role.test.ts
 */
import { describe, it, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { Reflector } from '@nestjs/core'
import { ForbiddenException, UnauthorizedException } from '@nestjs/common'
import { PrismaClient } from '@prisma/client'
import { AuditLogService } from '../audit/audit.service'
import { ContentController } from '../content/content.controller'
import { ConnectionsController } from '../connections/connections.controller'
import { WorkspaceRoleGuard, assertWorkspaceRole } from './workspace-role.guard'

const DATABASE_URL = process.env.DATABASE_URL
const prisma = new PrismaClient()

const TAG = `role-a2-${Date.now()}`
const WS = `${TAG}-ws`
const OWNER = `${TAG}-owner`
const MEMBER = `${TAG}-member`
const OUTSIDER = `${TAG}-outsider`
const CONTENT = `${TAG}-content`
const CONNECTION = `${TAG}-conn`

const suite = DATABASE_URL ? describe : describe.skip

const reflector = new Reflector()

/** Chạy chính guard Nest thật với metadata thật của handler. */
function runGuard(handler: unknown, cls: unknown, session: any): Promise<boolean> {
  const guard = new WorkspaceRoleGuard(reflector, prisma as never)
  return guard.canActivate({
    getHandler: () => handler,
    getClass: () => cls,
    switchToHttp: () => ({ getRequest: () => ({ session }) }),
  } as never)
}

function statusOf(err: unknown): number | undefined {
  return (err as { getStatus?: () => number })?.getStatus?.()
}

suite('A2 — role guard (DB thật)', () => {
  before(async () => {
    await prisma.job.deleteMany({ where: { workspaceId: WS } })
    await prisma.contentItem.deleteMany({ where: { workspaceId: WS } })
    await prisma.connection.deleteMany({ where: { workspaceId: WS } })
    await prisma.workspaceMember.deleteMany({ where: { workspaceId: WS } })
    await prisma.auditLog.deleteMany({ where: { workspaceId: WS } })
    await prisma.workspace.deleteMany({ where: { id: WS } })
    await prisma.user.deleteMany({ where: { id: { in: [OWNER, MEMBER, OUTSIDER] } } })
    for (const id of [OWNER, MEMBER, OUTSIDER]) {
      await prisma.user.create({ data: { id, emailHash: `${id}@test.local`, displayName: id } })
    }
    await prisma.workspace.create({ data: { id: WS, ownerId: OWNER, name: 'Role WS' } })
    await prisma.workspaceMember.create({ data: { workspaceId: WS, userId: OWNER, role: 'owner' } })
    await prisma.workspaceMember.create({ data: { workspaceId: WS, userId: MEMBER, role: 'member' } })
  })

  async function resetContent() {
    await prisma.job.deleteMany({ where: { workspaceId: WS } })
    await prisma.connection.deleteMany({ where: { workspaceId: WS } })
    await prisma.contentItem.deleteMany({ where: { workspaceId: WS } })
    await prisma.contentItem.create({
      data: { id: CONTENT, workspaceId: WS, caption: 'role test', status: 'pending_approval' },
    })
    await prisma.connection.create({
      data: {
        id: CONNECTION,
        workspaceId: WS,
        provider: 'github', // connector không có endpoint revoke → no-op, test offline
        providerUserId: `${TAG}-remote`,
        encryptedAccessToken: 'x',
        expiresAt: new Date(Date.now() + 86_400_000),
        scopesJson: [],
        status: 'active',
      },
    })
  }

  after(async () => {
    await prisma.job.deleteMany({ where: { workspaceId: WS } })
    await prisma.contentItem.deleteMany({ where: { workspaceId: WS } })
    await prisma.connection.deleteMany({ where: { workspaceId: WS } })
    await prisma.workspaceMember.deleteMany({ where: { workspaceId: WS } })
    await prisma.auditLog.deleteMany({ where: { workspaceId: WS } })
    await prisma.workspace.deleteMany({ where: { id: WS } })
    await prisma.user.deleteMany({ where: { id: { in: [OWNER, MEMBER, OUTSIDER] } } })
    await prisma.$disconnect()
  })

  it('member gọi revoke → 403 và connection giữ nguyên token', async () => {
    await resetContent()
    const ctrl = new ConnectionsController(prisma as never, new AuditLogService(prisma as never))
    const session = { workspaceId: WS, userId: MEMBER }
    await assert.rejects(runGuard(ctrl.revoke, ConnectionsController, session), (err) => {
      assert.ok(err instanceof ForbiddenException, 'phải là 403 Forbidden')
      assert.equal(statusOf(err), 403)
      return true
    })
    const row = await prisma.connection.findUnique({ where: { id: CONNECTION } })
    assert.equal(row?.status, 'active', 'member không được đổi trạng thái connection')
  })

  it('owner gọi revoke → 200 và connection bị revoke', async () => {
    await resetContent()
    const ctrl = new ConnectionsController(prisma as never, new AuditLogService(prisma as never))
    const session = { workspaceId: WS, userId: OWNER }
    assert.equal(await runGuard(ctrl.revoke, ConnectionsController, session), true)
    const res = (await ctrl.revoke(CONNECTION, session, { ip: '127.0.0.1' } as never)) as {
      revoked: boolean
    }
    assert.equal(res.revoked, true)
    const row = await prisma.connection.findUnique({ where: { id: CONNECTION } })
    assert.equal(row?.status, 'revoked')
  })

  it('member gọi approve → 403; owner approve → 200', async () => {
    await resetContent()
    const ctrl = new ContentController(prisma as never, new AuditLogService(prisma as never))
    const memberSession = { workspaceId: WS, userId: MEMBER }
    await assert.rejects(
      runGuard(ctrl.approve, ContentController, memberSession),
      (err) => statusOf(err) === 403,
    )
    assert.equal(
      (await prisma.contentItem.findUnique({ where: { id: CONTENT } }))?.approvalStatus,
      'pending',
      'member không được approve',
    )

    const ownerSession = { workspaceId: WS, userId: OWNER }
    assert.equal(await runGuard(ctrl.approve, ContentController, ownerSession), true)
    const res = (await ctrl.approve(
      CONTENT,
      { approved: true },
      ownerSession,
      { ip: '127.0.0.1' } as never,
    )) as { approvalStatus: string }
    assert.equal(res.approvalStatus, 'approved')
  })

  it('member gọi delete → 403; owner delete → xoá thật', async () => {
    await resetContent()
    const ctrl = new ContentController(prisma as never, new AuditLogService(prisma as never))
    const memberSession = { workspaceId: WS, userId: MEMBER }
    await assert.rejects(
      runGuard(ctrl.deleteContent, ContentController, memberSession),
      (err) => statusOf(err) === 403,
    )
    assert.ok(await prisma.contentItem.findUnique({ where: { id: CONTENT } }), 'content còn nguyên')

    const ownerSession = { workspaceId: WS, userId: OWNER }
    assert.equal(await runGuard(ctrl.deleteContent, ContentController, ownerSession), true)
    await ctrl.deleteContent(CONTENT, ownerSession, { ip: '127.0.0.1' } as never)
    assert.equal(await prisma.contentItem.findUnique({ where: { id: CONTENT } }), null)
  })

  it('publish không bị chặn theo role (quyết định có chủ đích)', async () => {
    await resetContent()
    const ctrl = new ContentController(prisma as never, new AuditLogService(prisma as never))
    assert.equal(
      await runGuard(ctrl.publish, ContentController, { workspaceId: WS, userId: MEMBER }),
      true,
      'publish giữ nguyên hành vi cũ: mọi thành viên publish được content đã approve',
    )
  })

  it('người ngoài workspace → 403; thiếu userId → 401', async () => {
    await assert.rejects(
      assertWorkspaceRole(prisma as never, { workspaceId: WS, userId: OUTSIDER }, ['owner', 'admin']),
      (err) => err instanceof ForbiddenException && statusOf(err) === 403,
    )
    await assert.rejects(
      assertWorkspaceRole(prisma as never, { workspaceId: WS }, ['owner']),
      (err) => err instanceof UnauthorizedException && statusOf(err) === 401,
    )
  })

  it('handler không gắn metadata → guard cho qua (không phá endpoint cũ)', async () => {
    const ctrl = new ContentController(prisma as never, new AuditLogService(prisma as never))
    assert.equal(await runGuard(ctrl.list, ContentController, { workspaceId: WS, userId: MEMBER }), true)
  })
})

