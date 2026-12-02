/**
 * Hồi quy cho 2 lỗi live của vòng "AI Quét Ngách Tối Ưu" (02/12, provider VyceAI):
 *
 * 1. UI gửi model của provider vừa đổi (Groq `openai/gpt-oss-120b`) sang gateway
 *    VyceAI → 400 invalid_request. Model phải thuộc đúng provider đang chạy,
 *    không khớp thì dùng defaultModel của provider đó.
 * 2. Gateway từ chối payload có `tools` → phải thử lại ĐÚNG 1 lần với payload tối
 *    giản và bật cờ `degraded`; vòng lặp agent phải kết thúc, không kẹt ở Bước 2.
 */
import 'reflect-metadata'
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  OpenAiCompatibleBackend,
  type AgentMessage,
} from './agent-loop'
import type { ToolDefinition } from './tool-registry'

const VYCE_INVALID_BODY = JSON.stringify({
  error: {
    message: 'Invalid request. Please check your input and try again.',
    type: 'invalid_request_error',
    param: null,
    code: 'invalid_request',
  },
  request_id: 'n/a',
})

const tool: ToolDefinition = {
  name: 'web_search',
  description: 'Tìm kiếm web',
  parameters: {
    type: 'object',
    properties: { query: { type: 'string' } },
    required: ['query'],
  } as unknown as ToolDefinition['parameters'],
  execute: async () => 'ok',
}

/** Ghi lại body của từng request, trả response theo kịch bản. */
function mockFetch(responses: Array<{ status: number; body: string }>) {
  const origFetch = globalThis.fetch
  const bodies: any[] = []
  ;(globalThis as any).fetch = async (_url: string, init: any) => {
    bodies.push(init?.body ? JSON.parse(init.body) : null)
    const r = responses[Math.min(bodies.length - 1, responses.length - 1)]
    return new Response(r.body, { status: r.status, headers: { 'Content-Type': 'application/json' } })
  }
  return {
    bodies,
    restore: () => {
      globalThis.fetch = origFetch
    },
  }
}

const okBody = (text: string) =>
  JSON.stringify({ choices: [{ message: { content: text } }] })

describe('OpenAiCompatibleBackend — gateway từ chối payload tools (VyceAI 400)', () => {
  it('thử lại 1 lần không tools và đánh dấu degraded', async () => {
    const mock = mockFetch([
      { status: 400, body: VYCE_INVALID_BODY },
      { status: 200, body: okBody('ngách A') },
    ])
    try {
      const backend = new OpenAiCompatibleBackend('https://api.vyceai.example/v1', 'key', 'vyce-default', 100)
      const turn = await backend.send([{ role: 'user', content: 'quét ngách' }], [tool])

      assert.equal(turn.text, 'ngách A')
      assert.equal(turn.degraded, true, 'phải báo degraded để UI biết không có web_search')
      assert.equal(mock.bodies.length, 2, 'lần 2 phải được gửi lại')
      // Lần đầu có tools, lần hai không — đây là toàn bộ nội dung của bản vá.
      assert.ok(mock.bodies[0].tools, 'request đầu phải có tools')
      assert.equal(mock.bodies[0].tool_choice, 'auto')
      assert.equal(mock.bodies[1].tools, undefined, 'request thứ hai phải bỏ tools')
      assert.equal(mock.bodies[1].tool_choice, undefined)
      // Không bỏ tools khi provider chấp nhận payload đầy đủ.
      assert.equal(mock.bodies[1].model, 'vyce-default')
    } finally {
      mock.restore()
    }
  })

  it('400 không phải lỗi payload (vd sai model) thì báo ngay, không bỏ tools', async () => {
    const mock = mockFetch([
      { status: 400, body: JSON.stringify({ error: { message: 'model_not_found', code: 'model_not_found' } }) },
    ])
    try {
      const backend = new OpenAiCompatibleBackend('https://api.vyceai.example/v1', 'key', 'sai-model', 100)
      await assert.rejects(
        backend.send([{ role: 'user', content: 'hi' }], [tool]),
        /Provider trả lỗi 400/,
      )
      assert.equal(mock.bodies.length, 1, 'không được thử lại mù quáng')
      assert.ok(mock.bodies[0].tools)
    } finally {
      mock.restore()
    }
  })

  it('không có tools thì 400 invalid_request vẫn là lỗi thật (không retry vô hạn)', async () => {
    const mock = mockFetch([{ status: 400, body: VYCE_INVALID_BODY }])
    try {
      const backend = new OpenAiCompatibleBackend('https://api.vyceai.example/v1', 'key', 'm', 100)
      await assert.rejects(
        backend.send([{ role: 'user' as AgentMessage['role'], content: 'hi' }], []),
        /Provider trả lỗi 400/,
      )
      assert.equal(mock.bodies.length, 1)
    } finally {
      mock.restore()
    }
  })
})
