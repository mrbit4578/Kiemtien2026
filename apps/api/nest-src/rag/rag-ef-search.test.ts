/**
 * Test A4 — `hnsw.ef_search` phải THỰC SỰ có hiệu lực trên connection mới.
 *
 * Bất biến: dense search luôn chạy với ef_search đã cấu hình, kể cả khi connection
 * vừa mở. pgvector chỉ đăng ký GUC `hnsw.ef_search` khi library được nạp vào
 * session; trước đó `SET hnsw.ef_search = 200` KHÔNG báo lỗi mà tạo placeholder
 * rỗng → thiết lập bị bỏ qua âm thầm. Test này là bản sao lỗi đó.
 *
 * Chạy: DATABASE_URL=... npx tsx --test nest-src/rag/rag-ef-search.test.ts
 */
import { describe, it, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { PrismaClient } from '@prisma/client'

const DSN = process.env.DATABASE_URL ?? ''

/** Câu lệnh rag.service.ts dùng: nạp pgvector rồi set LOCAL trong một câu. */
const SET_CONFIG_SQL = `SELECT set_config('hnsw.ef_search', $1, true) AS "efSearch", '[0]'::vector::text AS "pgvectorLoaded"`

function freshClient(): PrismaClient {
  // Mỗi client mới = pool mới = connection mới → GUC chưa được đăng ký.
  return new PrismaClient({ datasources: { db: { url: DSN } }, log: [] })
}

async function showEf(p: PrismaClient): Promise<string> {
  const rows = await p.$queryRawUnsafe<Array<Record<string, unknown>>>('show hnsw.ef_search')
  return String(Object.values(rows[0])[0])
}

describe('A4 — hnsw.ef_search trên connection lạnh (DB thật)', () => {
  let prisma: PrismaClient

  before(async () => {
    assert.ok(DSN, 'cần DATABASE_URL trỏ tới Postgres có pgvector')
    prisma = freshClient()
  })

  after(async () => {
    await prisma.$disconnect()
  })

  it('mặc định pgvector là 40 — mức trả thiếu row khi có filter', async () => {
    const value = await prisma.$transaction(async (tx) => {
      await tx.$queryRawUnsafe(`SELECT '[0]'::vector::text AS v`)
      return showEf(tx as unknown as PrismaClient)
    })
    assert.equal(value, '40')
  })

  it('SET trơn trên connection lạnh là no-op: GUC không vào pg_settings', async () => {
    const cold = freshClient()
    try {
      const before = await cold.$queryRawUnsafe<Array<{ n: bigint }>>(
        `SELECT count(*)::bigint AS n FROM pg_settings WHERE name = 'hnsw.ef_search'`,
      )
      assert.equal(Number(before[0].n), 0, 'tiền đề: GUC chưa đăng ký trên connection lạnh')

      await cold.$transaction(async (tx) => {
        await tx.$executeRawUnsafe('SET LOCAL hnsw.ef_search = 200')
      })

      // Sau SET trơn GUC vẫn không tồn tại → thiết lập bị bỏ qua, không lỗi.
      const afterSet = await cold.$queryRawUnsafe<Array<{ n: bigint }>>(
        `SELECT count(*)::bigint AS n FROM pg_settings WHERE name = 'hnsw.ef_search'`,
      )
      assert.equal(Number(afterSet[0].n), 0, 'SET trơn không đăng ký GUC → ef_search vẫn là 40')
    } finally {
      await cold.$disconnect()
    }
  })

  it('set_config + cast vector nạp pgvector trước → ef_search = 200 có hiệu lực', async () => {
    const cold = freshClient()
    try {
      const value = await cold.$transaction(async (tx) => {
        await tx.$queryRawUnsafe(SET_CONFIG_SQL, '200')
        return showEf(tx as unknown as PrismaClient)
      })
      assert.equal(value, '200')
    } finally {
      await cold.$disconnect()
    }
  })

  it('property: mọi ef_search 1..1000 được áp đúng, không phụ thuộc thứ tự connection', async () => {
    for (const ef of [1, 40, 100, 200, 777, 1000]) {
      const cold = freshClient()
      try {
        const value = await cold.$transaction(async (tx) => {
          await tx.$queryRawUnsafe(SET_CONFIG_SQL, String(ef))
          return showEf(tx as unknown as PrismaClient)
        })
        assert.equal(value, String(ef), `ef_search=${ef} không được áp`)
      } finally {
        await cold.$disconnect()
      }
    }
  })

  it('dense query thật (filter workspace + space) trả đủ top-K với ef_search=200', async () => {
    const row = await prisma.$queryRawUnsafe<
      Array<{ workspaceId: string; embeddingSpace: string; embedding: string }>
    >(
      `SELECT "workspaceId", "embeddingSpace", "embedding"::text AS embedding
       FROM chunks
       WHERE "embedding" IS NOT NULL AND "embeddingSpace" IS NOT NULL
       LIMIT 1`,
    )
    assert.equal(row.length, 1, 'cần dữ liệu chunk có embedding để đo')
    const { workspaceId, embeddingSpace, embedding } = row[0]

    const ids = await prisma.$transaction(async (tx) => {
      await tx.$queryRawUnsafe(SET_CONFIG_SQL, '200')
      const rows = await tx.$queryRawUnsafe<Array<{ id: string }>>(
        `SELECT c."id" FROM "chunks" c
         JOIN "documents" d ON d."id" = c."documentId"
         WHERE c."workspaceId" = $1 AND c."embeddingSpace" = $2
           AND c."embedding" IS NOT NULL AND d."status" = 'ready'
         ORDER BY c."embedding" <=> $3::vector
         LIMIT 8`,
        workspaceId,
        embeddingSpace,
        embedding,
      )
      return rows.map((r) => r.id)
    })
    assert.equal(ids.length, 8, 'ef_search=200 phải trả đủ 8 chunk')
    assert.equal(new Set(ids).size, 8, 'không được trùng chunk')
  })
})
