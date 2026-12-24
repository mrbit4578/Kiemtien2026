/**
 * Test A3 — chỉ một service được chạy publish worker (docker, service live).
 *
 * Bất biến: khi PUBLISH_WORKER_ENABLED=false thì onModuleInit KHÔNG reset job
 * 'running' về 'pending' và KHÔNG dựng interval poll. Nếu vi phạm, deploy
 * service thứ hai sẽ giành lại job đang publish của service thứ nhất → đăng trùng.
 *
 * Chạy: DATABASE_URL=... npx tsx --test nest-src/content/publish-worker-disabled.test.ts
 */
import { describe, it, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { PrismaClient } from '@prisma/client'
import { AuditLogService } from '../audit/audit.service'
import { PublishWebhookService } from './publish-webhook.service'
import { PublishWorkerService, workerEnabled } from './publish-worker.service'

const DATABASE_URL = process.env.DATABASE_URL
const prisma = new PrismaClient()

const TAG = `worker-a3-${Date.now()}`
const WS = `${TAG}-ws`
const USER = `${TAG}-user`
const JOB = `${TAG}-job`

const suite = DATABASE_URL ? describe : describe.skip

function makeWorker(): PublishWorkerService {
  return new PublishWorkerService(
    prisma as never,
    new AuditLogService(prisma as never),
    new PublishWebhookService(),
  )
}

suite('A3 — PUBLISH_WORKER_ENABLED=false tắt poller', () => {
  before(async () => {
    await prisma.job.deleteMany({ where: { workspaceId: WS } })
    await prisma.workspaceMember.deleteMany({ where: { workspaceId: WS } })
    await prisma.workspace.deleteMany({ where: { id: WS } })
    await prisma.user.deleteMany({ where: { id: USER } })
    await prisma.user.create({ data: { id: USER, emailHash: `${USER}@test.local`, displayName: USER } })
    await prisma.workspace.create({ data: { id: WS, ownerId: USER, name: 'Worker WS' } })
  })

  after(async () => {
    await prisma.job.deleteMany({ where: { workspaceId: WS } })
    await prisma.connection.deleteMany({ where: { workspaceId: WS } })
    await prisma.workspaceMember.deleteMany({ where: { workspaceId: WS } })
    await prisma.workspace.deleteMany({ where: { id: WS } })
    await prisma.user.deleteMany({ where: { id: USER } })
    await prisma.$disconnect()
  })

  it('không reset job running và không tạo interval', async () => {
    await prisma.job.deleteMany({ where: { workspaceId: WS } })
    await prisma.connection.deleteMany({ where: { workspaceId: WS } })
    await prisma.connection.create({
      data: {
        id: `${TAG}-conn`,
        workspaceId: WS,
        provider: 'github',
        providerUserId: `${TAG}-remote`,
        encryptedAccessToken: 'x',
        expiresAt: new Date(Date.now() + 86_400_000),
        scopesJson: [],
        status: 'active',
      },
    })
    await prisma.job.create({
      data: {
        id: JOB,
        connectionId: `${TAG}-conn`,
        workspaceId: WS,
        status: 'running',
        attempts: 1,
        idempotencyKey: `${TAG}-idem`,
      },
    })

    const prev = process.env.PUBLISH_WORKER_ENABLED
    process.env.PUBLISH_WORKER_ENABLED = 'false'
    try {
      const worker = makeWorker()
      await worker.onModuleInit()
      const job = await prisma.job.findUnique({ where: { id: JOB } })
      assert.equal(job?.status, 'running', 'job đang chạy của service khác không được reset')
      assert.equal((worker as unknown as { timer: unknown }).timer, null, 'không được dựng poller')
      worker.onModuleDestroy()
    } finally {
      if (prev === undefined) delete process.env.PUBLISH_WORKER_ENABLED
      else process.env.PUBLISH_WORKER_ENABLED = prev
    }
  })

  it('mặc định (không set) vẫn bật worker — service node giữ nguyên hành vi', () => {
    const prev = process.env.PUBLISH_WORKER_ENABLED
    try {
      delete process.env.PUBLISH_WORKER_ENABLED
      assert.equal(workerEnabled(), true, 'không set biến → worker bật (hành vi cũ)')
      process.env.PUBLISH_WORKER_ENABLED = 'true'
      assert.equal(workerEnabled(), true)
      for (const off of ['false', 'FALSE', 'False']) {
        process.env.PUBLISH_WORKER_ENABLED = off
        assert.equal(workerEnabled(), false, `${off} phải tắt worker`)
      }
    } finally {
      if (prev === undefined) delete process.env.PUBLISH_WORKER_ENABLED
      else process.env.PUBLISH_WORKER_ENABLED = prev
    }
  })

  it('render.yaml: docker (service live) bật worker, node cũ tắt worker', () => {
    const yaml = readFileSync(resolve(__dirname, '../../../../render.yaml'), 'utf8')
    const dockerBlock = yaml.split('name: kiemtien2026-api-docker')[1] ?? ''
    assert.match(dockerBlock, /PUBLISH_WORKER_ENABLED[\s\S]*?value: "true"/)
    const nodeBlock = yaml.split('name: kiemtien2026-api\n')[1]?.split('- type: web')[0] ?? ''
    assert.notEqual(nodeBlock, '', 'phải tách được block service node')
    assert.match(nodeBlock, /PUBLISH_WORKER_ENABLED[\s\S]*?value: "false"/)
  })
})
