import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { assertWorkspaceRole } from './workspace-role.guard'

function mockPrisma(opts: { memberRole?: string; ownerId?: string }) {
  const created: unknown[] = []
  return {
    created,
    workspaceMember: {
      findUnique: async () => (opts.memberRole ? { role: opts.memberRole } : null),
      create: async (args: unknown) => {
        created.push(args)
        return args
      },
    },
    workspace: {
      findUnique: async () => (opts.ownerId ? { ownerId: opts.ownerId } : null),
    },
  }
}

describe('assertWorkspaceRole', () => {
  it('member đủ role được phép', async () => {
    const prisma = mockPrisma({ memberRole: 'admin' })
    const role = await assertWorkspaceRole(
      prisma as never,
      { workspaceId: 'ws1', userId: 'u1' },
      ['owner', 'admin'],
    )
    assert.equal(role, 'admin')
  })

  it('chủ workspace thiếu dòng member (workspace cũ qua OAuth) vẫn revoke được và được bù member', async () => {
    const prisma = mockPrisma({ ownerId: 'u1' })
    const role = await assertWorkspaceRole(
      prisma as never,
      { workspaceId: 'ws1', userId: 'u1' },
      ['owner', 'admin'],
    )
    assert.equal(role, 'owner')
    assert.equal(prisma.created.length, 1)
  })

  it('người lạ không thuộc workspace bị chặn', async () => {
    const prisma = mockPrisma({ ownerId: 'someone-else' })
    await assert.rejects(
      assertWorkspaceRole(prisma as never, { workspaceId: 'ws1', userId: 'u1' }, ['owner', 'admin']),
    )
  })
})
