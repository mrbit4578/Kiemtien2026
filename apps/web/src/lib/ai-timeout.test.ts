import { after, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { api } from './api'
import {
  sendAiChat,
  sendAgentRun,
  queryRag,
  autoBuildVideoProjectFromSource,
  AGENT_RUN_TIMEOUT_MS,
  CHAT_REQUEST_TIMEOUT_MS,
  RAG_QUERY_TIMEOUT_MS,
} from './hooks'

// Ghi lại trần mà request() truyền cho AbortSignal.timeout, không gọi mạng thật.
const realTimeout = AbortSignal.timeout
const seen: number[] = []
AbortSignal.timeout = ((ms: number) => {
  seen.push(ms)
  return realTimeout(ms)
}) as typeof AbortSignal.timeout

const realFetch = globalThis.fetch
globalThis.fetch = (async () =>
  new Response(JSON.stringify({ content: 'ok', answer: 'ok', turns: 1, steps: [] }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  })) as typeof fetch

after(() => {
  AbortSignal.timeout = realTimeout
  globalThis.fetch = realFetch
})

const ceilingOf = async (fn: () => Promise<unknown>) => {
  seen.length = 0
  await fn()
  assert.equal(seen.length, 1, 'mỗi request phải đặt đúng một trần thời gian')
  return seen[0]
}

describe('Trần thời gian cho các call AI chạy dài', () => {
  it('chat thường có trần riêng, không dùng 20s mặc định', async () => {
    const ms = await ceilingOf(() =>
      sendAiChat('utim', [{ role: 'user', content: 'hi' }], 'claude-opus-5.5', CHAT_REQUEST_TIMEOUT_MS),
    )
    assert.equal(ms, CHAT_REQUEST_TIMEOUT_MS)
    assert.ok(ms > 20_000)
  })

  it('agent mode nhận trần từ call site (8–12 lượt × 90s)', async () => {
    const ms = await ceilingOf(() =>
      sendAgentRun('coarena', [{ role: 'user', content: 'hi' }], undefined, {
        maxTurns: 10,
        timeoutMs: AGENT_RUN_TIMEOUT_MS,
      }),
    )
    assert.equal(ms, AGENT_RUN_TIMEOUT_MS)
    assert.ok(ms >= 12 * 90_000, 'phải phủ 12 lượt × 90s giới hạn phía server')
  })

  it('RAG query có trần riêng', async () => {
    const ms = await ceilingOf(() => queryRag({ query: 'q', strategy: 'agentic' }, RAG_QUERY_TIMEOUT_MS))
    assert.equal(ms, RAG_QUERY_TIMEOUT_MS)
  })

  it('auto-build Video Faceless (LLM sinh brief/kịch bản) có trần riêng', async () => {
    const ms = await ceilingOf(() => autoBuildVideoProjectFromSource({ content: 'một đoạn nội dung nguồn' }))
    assert.equal(ms, CHAT_REQUEST_TIMEOUT_MS)
  })

  it('request không phải AI vẫn giữ trần mặc định 20s', async () => {
    const ms = await ceilingOf(() => api.get('/content/items'))
    assert.equal(ms, 20_000)
  })
})
