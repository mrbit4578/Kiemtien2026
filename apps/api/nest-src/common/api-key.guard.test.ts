import { describe, it, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { UnauthorizedException } from '@nestjs/common'
import {
  parseApiKeys,
  apiKeyMatches,
  lookupApiKey,
  resolveApiKeyPrincipal,
  ApiKeyGuard,
} from './api-key.guard'

const OLD_ENV = process.env.INTEGRATION_API_KEYS
afterEach(() => {
  if (OLD_ENV === undefined) delete process.env.INTEGRATION_API_KEYS
  else process.env.INTEGRATION_API_KEYS = OLD_ENV
})

function fakeContext(req: any): any {
  return { switchToHttp: () => ({ getRequest: () => req }) }
}

/** Prisma giả: chỉ 2 bảng mà guard cần, đủ để kiểm fail-closed. */
function fakeDb(state: {
  workspaceExists?: boolean
  ownerId?: string | null
  members?: Record<string, string>
}) {
  const members = state.members ?? {}
  return {
    workspace: {
      findUnique: async () =>
        state.workspaceExists === false
          ? null
          : { ownerId: state.ownerId ?? null },
    },
    workspaceMember: {
      findUnique: async ({ where }: any) => {
        const role = members[where.workspaceId_userId.userId]
        return role ? { role } : null
      },
    },
  } as never
}

const DB_OK = () => fakeDb({ ownerId: 'user-owner', members: { 'user-owner': 'owner' } })

describe('parseApiKeys', () => {
  it('undefined/rỗng → mảng rỗng', () => {
    assert.deepEqual(parseApiKeys(undefined), [])
    assert.deepEqual(parseApiKeys(''), [])
    assert.deepEqual(parseApiKeys('   '), [])
  })

  it('parse đúng 1 entry name:key:workspaceId', () => {
    assert.deepEqual(parseApiKeys('make:abc123:ws_1'), [
      { name: 'make', key: 'abc123', workspaceId: 'ws_1' },
    ])
  })

  it('parse nhiều entry cách nhau dấu phẩy, chịu khoảng trắng', () => {
    assert.deepEqual(parseApiKeys('make:aaa:ws1 , zapier:bbb:ws2'), [
      { name: 'make', key: 'aaa', workspaceId: 'ws1' },
      { name: 'zapier', key: 'bbb', workspaceId: 'ws2' },
    ])
  })

  it('bỏ qua entry sai định dạng thay vì crash', () => {
    assert.deepEqual(parseApiKeys('make:aaa:ws1,xxx,không-đủ,make2::ws3'), [
      { name: 'make', key: 'aaa', workspaceId: 'ws1' },
    ])
  })

  it('parse entry 4 segment name:key:workspaceId:userId (ghim chủ sở hữu)', () => {
    assert.deepEqual(parseApiKeys('cron:bbb:ws2:user-9'), [
      { name: 'cron', key: 'bbb', workspaceId: 'ws2', userId: 'user-9' },
    ])
  })

  it('entry 4 segment nhưng userId rỗng → bỏ qua', () => {
    assert.deepEqual(parseApiKeys('cron:bbb:ws2:'), [])
  })
})

describe('apiKeyMatches', () => {
  it('key trùng → true', () => {
    assert.equal(apiKeyMatches('secret-key', 'secret-key'), true)
  })

  it('key khác → false', () => {
    assert.equal(apiKeyMatches('secret-key', 'secret-keY'), false)
  })

  it('độ dài khác nhau → false (không throw timingSafeEqual)', () => {
    assert.equal(apiKeyMatches('short', 'a-much-longer-presented-key'), false)
  })
})

describe('resolveApiKeyPrincipal', () => {
  it('không ghim userId → lấy owner của workspace + role owner', async () => {
    const p = await resolveApiKeyPrincipal(DB_OK(), {
      name: 'make',
      key: 'k',
      workspaceId: 'ws1',
    })
    assert.deepEqual(p, { workspaceId: 'ws1', userId: 'user-owner', role: 'owner' })
  })

  it('ghim userId là member → đúng role member (không nâng quyền)', async () => {
    const db = fakeDb({ ownerId: 'user-owner', members: { 'user-owner': 'owner', u2: 'member' } })
    const p = await resolveApiKeyPrincipal(db, {
      name: 'cron',
      key: 'k',
      workspaceId: 'ws1',
      userId: 'u2',
    })
    assert.deepEqual(p, { workspaceId: 'ws1', userId: 'u2', role: 'member' })
  })

  it('workspace không tồn tại → 401 (không có chủ sở hữu)', async () => {
    await assert.rejects(
      resolveApiKeyPrincipal(fakeDb({ workspaceExists: false }), {
        name: 'make',
        key: 'k',
        workspaceId: 'ws-x',
      }),
      UnauthorizedException,
    )
  })

  it('workspace không có ownerId → 401', async () => {
    await assert.rejects(
      resolveApiKeyPrincipal(fakeDb({ ownerId: null }), {
        name: 'make',
        key: 'k',
        workspaceId: 'ws1',
      }),
      UnauthorizedException,
    )
  })

  it('ghim userId không thuộc workspace → 401', async () => {
    await assert.rejects(
      resolveApiKeyPrincipal(DB_OK(), {
        name: 'cron',
        key: 'k',
        workspaceId: 'ws1',
        userId: 'nguoi-la',
      }),
      UnauthorizedException,
    )
  })
})

describe('ApiKeyGuard', () => {
  it('không có header X-API-Key → cho qua, không động vào session', async () => {
    process.env.INTEGRATION_API_KEYS = 'make:k1:ws1'
    const guard = new ApiKeyGuard(DB_OK())
    const req: any = { headers: {}, session: {} }
    assert.equal(await guard.canActivate(fakeContext(req)), true)
    assert.deepEqual(req.session, {})
  })

  it('key hợp lệ → tiêm workspaceId + userId + role + apiKeyName', async () => {
    process.env.INTEGRATION_API_KEYS = 'make:deadbeef:ws_42'
    const guard = new ApiKeyGuard(DB_OK())
    const req: any = { headers: { 'x-api-key': 'deadbeef' }, session: {} }
    assert.equal(await guard.canActivate(fakeContext(req)), true)
    assert.equal(req.session.workspaceId, 'ws_42')
    assert.equal(req.session.userId, 'user-owner')
    assert.equal(req.session.role, 'owner')
    assert.equal(req.apiKeyName, 'make')
  })

  it('key hợp lệ ghi đè danh tính session cũ (không trộn cookie + key)', async () => {
    process.env.INTEGRATION_API_KEYS = 'make:deadbeef:ws_42:cron-user'
    const db = fakeDb({ ownerId: 'user-owner', members: { 'user-owner': 'owner', 'cron-user': 'member' } })
    const guard = new ApiKeyGuard(db)
    const req: any = {
      headers: { 'x-api-key': 'deadbeef' },
      session: { workspaceId: 'ws-khac', userId: 'ke-gian', role: 'owner' },
    }
    assert.equal(await guard.canActivate(fakeContext(req)), true)
    assert.equal(req.session.workspaceId, 'ws_42')
    assert.equal(req.session.userId, 'cron-user')
    assert.equal(req.session.role, 'member')
  })

  it('key sai → 401 Unauthorized (fail-closed)', async () => {
    process.env.INTEGRATION_API_KEYS = 'make:deadbeef:ws_42'
    const guard = new ApiKeyGuard(DB_OK())
    const req: any = { headers: { 'x-api-key': 'sai-key' }, session: {} }
    await assert.rejects(guard.canActivate(fakeContext(req)), UnauthorizedException)
  })

  it('có header nhưng server chưa cấu hình key nào → 401', async () => {
    delete process.env.INTEGRATION_API_KEYS
    const guard = new ApiKeyGuard(DB_OK())
    const req: any = { headers: { 'x-api-key': 'deadbeef' }, session: {} }
    await assert.rejects(guard.canActivate(fakeContext(req)), UnauthorizedException)
  })

  it('key hợp lệ nhưng workspace mất owner → 401, session không bị ghi', async () => {
    process.env.INTEGRATION_API_KEYS = 'make:deadbeef:ws_42'
    const guard = new ApiKeyGuard(fakeDb({ ownerId: null }))
    const req: any = { headers: { 'x-api-key': 'deadbeef' }, session: {} }
    await assert.rejects(guard.canActivate(fakeContext(req)), UnauthorizedException)
    assert.deepEqual(req.session, {})
  })
})

describe('lookupApiKey', () => {
  it('tìm đúng entry theo key', () => {
    const entries = parseApiKeys('make:aaa:ws1,zapier:bbb:ws2')
    assert.equal(lookupApiKey(entries, 'bbb')?.name, 'zapier')
    assert.equal(lookupApiKey(entries, 'zzz'), undefined)
  })
})
