/**
 * Property test cho A1 — consent phải thuộc về user đang publish.
 *
 * Bất biến: với mọi cấu hình consent của A (hợp lệ / bị revoke / sai provider),
 * user B chỉ được publish khi CHÍNH B có consent còn hiệu lực, đúng policy
 * version và phủ đủ scope. Consent của A không bao giờ mở quyền cho B.
 *
 * Chạy: DATABASE_URL=... npx tsx --test nest-src/content/consent.property.test.ts
 * Cần Postgres thật vì test dùng chính query của content.controller, không mock.
 */
import { describe, it, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { PrismaClient } from '@prisma/client'
import { CURRENT_POLICY_VERSION } from '@orh/policy'
import { OrhError } from '@orh/shared'
import { assertConsent, ContentController } from './content.controller'
import { AuditLogService } from '../audit/audit.service'

const DATABASE_URL = process.env.DATABASE_URL
const prisma = new PrismaClient()

const TAG = `prop-a1-${Date.now()}`
const WS = `${TAG}-ws`
const USER_A = `${TAG}-user-a`
const USER_B = `${TAG}-user-b`
const CONTENT = `${TAG}-content`
const CONNECTION = `${TAG}-conn`

const SCOPES = ['instagram_basic', 'instagram_content_publish']
const PROVIDER = 'instagram'

/** PRNG có seed để lần chạy nào cũng tái hiện được đúng chuỗi case. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

type ConsentShape = 'none' | 'valid' | 'revoked' | 'stale-policy' | 'wrong-provider' | 'missing-scope'

const SHAPES: ConsentShape[] = [
  'none',
  'valid',
  'revoked',
  'stale-policy',
  'wrong-provider',
  'missing-scope',
]

function shapeGrants(shape: ConsentShape): boolean {
  return shape === 'valid'
}

async function seedConsent(userId: string, shape: ConsentShape, idx: number): Promise<void> {
  if (shape === 'none') return
  const provider = shape === 'wrong-provider' ? 'tiktok' : PROVIDER
  const scopes = shape === 'missing-scope' ? [SCOPES[0]] : [...SCOPES]
  const policyVersion = shape === 'stale-policy' ? '2020-01-deprecated' : CURRENT_POLICY_VERSION
  await prisma.consent.create({
    data: {
      id: `${TAG}-consent-${userId}-${idx}`,
      userId,
      provider,
      purpose: 'publish',
      scopesJson: scopes,
      policyVersion,
      revokedAt: shape === 'revoked' ? new Date() : null,
      ipHash: 'test',
    },
  })
}

const suite = DATABASE_URL ? describe : describe.skip

suite('A1 — consent thuộc về user (property, DB thật)', () => {
  before(async () => {
    await prisma.consent.deleteMany({ where: { id: { startsWith: TAG } } })
    await prisma.job.deleteMany({ where: { workspaceId: WS } })
    await prisma.contentItem.deleteMany({ where: { workspaceId: WS } })
    await prisma.connection.deleteMany({ where: { workspaceId: WS } })
    await prisma.workspaceMember.deleteMany({ where: { workspaceId: WS } })
    await prisma.auditLog.deleteMany({ where: { workspaceId: WS } })
    await prisma.workspace.deleteMany({ where: { id: WS } })
    await prisma.user.deleteMany({ where: { id: { in: [USER_A, USER_B] } } })

    for (const [id, email] of [
      [USER_A, `${TAG}-a@test.local`],
      [USER_B, `${TAG}-b@test.local`],
    ]) {
      await prisma.user.create({ data: { id, emailHash: email, displayName: id } })
    }
    await prisma.workspace.create({ data: { id: WS, ownerId: USER_A, name: 'Prop WS' } })
    await prisma.workspaceMember.create({ data: { workspaceId: WS, userId: USER_A, role: 'owner' } })
    await prisma.workspaceMember.create({ data: { workspaceId: WS, userId: USER_B, role: 'member' } })
    await prisma.contentItem.create({
      data: {
        id: CONTENT,
        workspaceId: WS,
        caption: 'property test',
        status: 'approved',
        approvalStatus: 'approved',
      },
    })
    await prisma.connection.create({
      data: {
        id: CONNECTION,
        workspaceId: WS,
        provider: PROVIDER,
        providerUserId: `${TAG}-remote`,
        encryptedAccessToken: 'x',
        expiresAt: new Date(Date.now() + 86_400_000),
        scopesJson: SCOPES,
        status: 'active',
      },
    })
  })

  after(async () => {
    await prisma.consent.deleteMany({ where: { id: { startsWith: TAG } } })
    await prisma.job.deleteMany({ where: { workspaceId: WS } })
    await prisma.contentItem.deleteMany({ where: { workspaceId: WS } })
    await prisma.connection.deleteMany({ where: { workspaceId: WS } })
    await prisma.workspaceMember.deleteMany({ where: { workspaceId: WS } })
    await prisma.auditLog.deleteMany({ where: { workspaceId: WS } })
    await prisma.workspace.deleteMany({ where: { id: WS } })
    await prisma.user.deleteMany({ where: { id: { in: [USER_A, USER_B] } } })
    await prisma.$disconnect()
  })

  it('40 case sinh ngẫu nhiên: quyền của B chỉ phụ thuộc consent của B', async () => {
    const rand = mulberry32(20261202)
    for (let i = 0; i < 40; i++) {
      const shapeA = SHAPES[Math.floor(rand() * SHAPES.length)]
      const shapeB = SHAPES[Math.floor(rand() * SHAPES.length)]

      await prisma.consent.deleteMany({ where: { userId: { in: [USER_A, USER_B] } } })
      await seedConsent(USER_A, shapeA, i)
      await seedConsent(USER_B, shapeB, i)

      const expected = shapeGrants(shapeB)
      let actual: boolean
      try {
        await assertConsent(prisma as never, USER_B, PROVIDER, SCOPES)
        actual = true
      } catch (err) {
        assert.ok(err instanceof OrhError, `case ${i}: lỗi lạ ${String(err)}`)
        assert.equal((err as OrhError).code, 'CONSENT_REQUIRED', `case ${i}: mã lỗi sai`)
        actual = false
      }
      assert.equal(
        actual,
        expected,
        `case ${i}: A=${shapeA} B=${shapeB} → mong đợi ${expected ? 'cho phép' : 'chặn'}`,
      )
    }
  })

  it('B không có consent riêng → 403 CONSENT_REQUIRED (đi qua controller.publish)', async () => {
    await prisma.consent.deleteMany({ where: { userId: { in: [USER_A, USER_B] } } })
    await seedConsent(USER_A, 'valid', 1000)

    const controller = new ContentController(
      prisma as never,
      new AuditLogService(prisma as never),
    )
    const session = { workspaceId: WS, userId: USER_B }
    await assert.rejects(
      controller.publish(
        CONTENT,
        { connectionId: CONNECTION },
        session,
        { ip: '127.0.0.1' } as never,
      ),
      (err: { getStatus?: () => number; message?: string }) => {
        assert.equal(err.getStatus?.(), 403, 'phải là HTTP 403')
        assert.match(String(err.message), /consent/i)
        return true
      },
    )
    assert.equal(
      await prisma.job.count({ where: { workspaceId: WS } }),
      0,
      'không được tạo job khi thiếu consent',
    )
  })

  it('B có consent riêng hợp lệ → publish qua (không hồi quy happy path)', async () => {
    await prisma.consent.deleteMany({ where: { userId: { in: [USER_A, USER_B] } } })
    await seedConsent(USER_B, 'valid', 2000)

    const controller = new ContentController(
      prisma as never,
      new AuditLogService(prisma as never),
    )
    const res = (await controller.publish(
      CONTENT,
      { connectionId: CONNECTION },
      { workspaceId: WS, userId: USER_B },
      { ip: '127.0.0.1' } as never,
    )) as { queued: boolean; jobId: string }
    assert.equal(res.queued, true)
    assert.ok(res.jobId)
  })

  it('thiếu userId trong session → fail-closed, không publish', async () => {
    await assert.rejects(
      assertConsent(prisma as never, '', PROVIDER, SCOPES),
      (err: OrhError) => err.code === 'CONSENT_REQUIRED',
    )
  })
})
