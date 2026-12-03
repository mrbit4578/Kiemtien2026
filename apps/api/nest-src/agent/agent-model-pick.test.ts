/**
 * Hồi quy lỗi live 02/12: vòng quét ngách chết ở VyceAI với 400 invalid_request.
 * Nguyên nhân: UI chọn Groq (`openai/gpt-oss-120b`) rồi đổi provider sang VyceAI,
 * model của Groq được gửi nguyên sang gateway khác → gateway từ chối.
 */
import 'reflect-metadata'
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { pickAgentModel } from './agent.service'

const vyce = { models: ['vyce-default', 'vyce-pro'], defaultModel: 'vyce-default' }
const groq = { models: ['openai/gpt-oss-120b', 'llama-3.3-70b'], defaultModel: 'llama-3.3-70b' }

describe('pickAgentModel — model phải thuộc provider đang chạy', () => {
  it('giữ model khi nó thuộc provider', () => {
    assert.equal(pickAgentModel('vyce-pro', vyce, null), 'vyce-pro')
  })

  it('model của provider khác → rơi về defaultModel (đây là lỗi 400 trên production)', () => {
    assert.equal(pickAgentModel('openai/gpt-oss-120b', vyce, null), 'vyce-default')
  })

  it('không chọn model → defaultModel', () => {
    assert.equal(pickAgentModel(undefined, groq, null), 'llama-3.3-70b')
    assert.equal(pickAgentModel('   ', groq, null), 'llama-3.3-70b')
  })

  it('model hợp lệ vẫn dùng đúng, không bị trim sai', () => {
    assert.equal(pickAgentModel('  llama-3.3-70b  ', groq, null), 'llama-3.3-70b')
  })

  it('khi đã fallback sang provider khác: bỏ qua model của UI', () => {
    // UI vẫn đang giữ model của provider chính; gửi nó sang provider dự phòng là 400.
    assert.equal(pickAgentModel('vyce-pro', groq, { from: 'vyce', to: 'groq' }), 'llama-3.3-70b')
  })

  it('defaultModel luôn là giá trị thoả mãn danh sách model của provider', () => {
    for (const meta of [vyce, groq]) {
      assert.ok(meta.models.includes(meta.defaultModel))
    }
  })
})
