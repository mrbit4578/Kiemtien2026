import 'reflect-metadata'
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { getProviderMeta, publicProviderMeta } from './ai.providers'
import { AI_PROVIDER_IDS } from './dto'
import { AiService, FALLBACK_PRIORITY } from './ai.service'

process.env.TOKEN_ENCRYPTION_KEY = 'test-only-key-32-chars-xxxxxxxxx'

const FREE_MODELS = [
  'deepseek-v4.1-flash-1017',
  'gpt-6.2-astra',
  'claude-haiku-5-5',
  'glm-5.3-flash',
]

describe('freemodel provider', () => {
  it('đăng ký đầy đủ: meta + AI_PROVIDER_IDS + supportsChat + fallback', () => {
    const meta = getProviderMeta('freemodel')
    assert.ok(meta, 'có meta')
    assert.equal(meta!.kind, 'openai-compatible')
    assert.equal(meta!.baseUrl, 'https://freemodel.in/v1')
    assert.deepEqual(meta!.models, FREE_MODELS)
    assert.ok(FREE_MODELS.includes(meta!.defaultModel), 'defaultModel thuộc 4 model free')
    assert.ok(
      (AI_PROVIDER_IDS as readonly string[]).includes('freemodel'),
      'có trong AI_PROVIDER_IDS',
    )
    assert.ok(FALLBACK_PRIORITY.includes('freemodel'), 'có trong FALLBACK_PRIORITY')
    const pub = publicProviderMeta().find((p) => p.id === 'freemodel')
    assert.ok(pub, 'có trong public meta')
    assert.equal(pub!.supportsChat, true, 'freemodel có chat model → hiện ở selector chat')
    assert.ok(!('baseUrl' in pub!), 'public meta không lộ baseUrl nội bộ')
  })

  it('chưa kết nối key riêng + có FREEMODEL_API_KEY env → list báo active, getChatKey dùng env', async () => {
    const prev = process.env.FREEMODEL_API_KEY
    process.env.FREEMODEL_API_KEY = 'fm_test_only_not_real'
    try {
      const prisma = {
        aiConnection: {
          findMany: async () => [],
          findUnique: async () => null,
        },
      } as any
      const audit = { log: async () => ({}) } as any
      const svc = new AiService(prisma, audit)

      const list = await svc.list('ws1')
      const fm = list.find((c) => c.provider === 'freemodel')
      assert.ok(fm, 'list có freemodel từ env')
      assert.equal(fm!.status, 'active')
      assert.equal(fm!.keyHint, 'env', 'chỉ hiện keyHint env, không lộ key')

      const key = await svc.getChatKey('ws1', 'freemodel')
      assert.equal(key.apiKey, 'fm_test_only_not_real')
      assert.equal(key.connId, 'env:freemodel')
    } finally {
      if (prev === undefined) delete process.env.FREEMODEL_API_KEY
      else process.env.FREEMODEL_API_KEY = prev
    }
  })

  it('không có env key + chưa kết nối → getChatKey báo chưa kết nối', async () => {
    const prev = process.env.FREEMODEL_API_KEY
    delete process.env.FREEMODEL_API_KEY
    try {
      const prisma = {
        aiConnection: {
          findMany: async () => [],
          findUnique: async () => null,
        },
      } as any
      const audit = { log: async () => ({}) } as any
      const svc = new AiService(prisma, audit)
      await assert.rejects(() => svc.getChatKey('ws1', 'freemodel'), /Chưa kết nối FreeModel/)
      const list = await svc.list('ws1')
      assert.ok(!list.some((c) => c.provider === 'freemodel'), 'list không bịa kết nối')
    } finally {
      if (prev !== undefined) process.env.FREEMODEL_API_KEY = prev
    }
  })

  it('key riêng invalid/disabled + có env → KHÔNG fallback env', async () => {
    const prev = process.env.FREEMODEL_API_KEY
    process.env.FREEMODEL_API_KEY = 'fm_test_only_not_real'
    try {
      for (const status of ['invalid', 'disabled']) {
        const prisma = {
          aiConnection: {
            findMany: async () => [{ provider: 'freemodel', status, keyHint: '••••1234', validatedAt: null, lastUsedAt: null }],
            findUnique: async () => ({ id: 'c1', provider: 'freemodel', status, keyCipher: 'x' }),
          },
        } as any
        const svc = new AiService(prisma, { log: async () => ({}) } as any)
        await assert.rejects(() => svc.getChatKey('ws1', 'freemodel'), /Chưa kết nối FreeModel/)
        const list = await svc.list('ws1')
        assert.equal(list.filter((c) => c.provider === 'freemodel').length, 1, 'không thêm bản env')
        assert.equal(list[0].status, status)
      }
    } finally {
      if (prev === undefined) delete process.env.FREEMODEL_API_KEY
      else process.env.FREEMODEL_API_KEY = prev
    }
  })

  it('model lạ của FreeModel bị chặn 400 trước khi gọi mạng', async () => {
    const prev = process.env.FREEMODEL_API_KEY
    process.env.FREEMODEL_API_KEY = 'fm_test_only_not_real'
    const prevFetch = globalThis.fetch
    let fetched = false
    globalThis.fetch = (async () => { fetched = true; throw new Error('should not fetch') }) as any
    try {
      const prisma = { aiConnection: { findMany: async () => [], findUnique: async () => null } } as any
      const svc = new AiService(prisma, { log: async () => ({}) } as any)
      await assert.rejects(
        () => svc.chat('ws1', { provider: 'freemodel', model: 'gpt-5-ultra', messages: [{ role: 'user', content: 'hi' }] } as any),
        /không thuộc gói Free/,
      )
      assert.equal(fetched, false)
    } finally {
      globalThis.fetch = prevFetch
      if (prev === undefined) delete process.env.FREEMODEL_API_KEY
      else process.env.FREEMODEL_API_KEY = prev
    }
  })

  it('key riêng decrypt lỗi + có env → không dùng env, lỗi gốc được ném', async () => {
    const prev = process.env.FREEMODEL_API_KEY
    process.env.FREEMODEL_API_KEY = 'fm_test_only_not_real'
    const prevFetch = globalThis.fetch
    let fetched = false
    globalThis.fetch = (async () => { fetched = true; throw new Error('should not fetch') }) as any
    try {
      const conn = { id: 'c1', provider: 'freemodel', status: 'active', keyCipher: 'not-a-valid-cipher' }
      const prisma = {
        aiConnection: {
          findMany: async () => [],
          findUnique: async () => conn,
        },
      } as any
      const svc = new AiService(prisma, { log: async () => ({}) } as any)
      await assert.rejects(
        () => svc.chat('ws1', { provider: 'freemodel', messages: [{ role: 'user', content: 'hi' }] } as any),
        /giải mã key/,
      )
      assert.equal(fetched, false)
    } finally {
      globalThis.fetch = prevFetch
      if (prev === undefined) delete process.env.FREEMODEL_API_KEY
      else process.env.FREEMODEL_API_KEY = prev
    }
  })
})
