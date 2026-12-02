import 'reflect-metadata'
import { describe, it, after } from 'node:test'
import assert from 'node:assert/strict'
import { NestFactory } from '@nestjs/core'
import type { INestApplication } from '@nestjs/common'
import { HealthModule } from './health.module'

/**
 * Test thật qua HTTP: boot module health, gọi GET /health và assert 200.
 * Trước khi thêm HealthModule route này trả 404 ("Cannot GET /health").
 */
describe('GET /health', () => {
  let app: INestApplication | null = null

  after(async () => {
    await app?.close()
  })

  it('trả 200 + status ok khi API sống', async () => {
    app = await NestFactory.create(HealthModule, { logger: false })
    await app.listen(0, '127.0.0.1')
    const url = await app.getUrl()
    const res = await fetch(`${url.replace('[::1]', '127.0.0.1')}/health`)
    assert.equal(res.status, 200)
    const body = (await res.json()) as { status?: string; service?: string; uptimeSec?: number }
    assert.equal(body.status, 'ok')
    assert.equal(body.service, 'kiemtien2026-api')
    assert.equal(typeof body.uptimeSec, 'number')
  })

  it('không cache — header no-store', async () => {
    assert.ok(app, 'app đã boot ở test trước')
    const url = await app!.getUrl()
    const res = await fetch(`${url.replace('[::1]', '127.0.0.1')}/health`)
    assert.equal(res.headers.get('cache-control'), 'no-store')
  })
})
