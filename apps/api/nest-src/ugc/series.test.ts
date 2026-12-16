import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { actorInput, actorPatch, input, seriesInput } from './dto'
import { assertUsable, messagesFor, parseDays, projectData } from './series'
import { profile, week } from './test-fixtures'

const actor = { ...profile, id: 'a', workspaceId: 'ws', createdAt: new Date(), updatedAt: new Date() }
const plan = { id: 'plan', topic: 'Đèn bàn', provider: 'test', model: 'text' }
const valid = () => parseDays(JSON.stringify({ days: week() }))

describe('UGC — hồ sơ và đầu vào', () => {
  it('từ chối khoảng trắng, trường lạ, URL nguy hiểm và trạng thái sai', () => {
    for (const patch of [
      { name: '  ' }, { workspaceId: 'another' }, { appearance: null }, { status: 'live' },
      { referenceUrl: 'javascript:alert(1)' }, { referenceUrl: 'https://abc:xyz@example.org/' },
      { voiceStyle: 'a\nb' }, { anchorPrompt: 'x'.repeat(501) },
    ]) assert.throws(() => input(actorInput, { ...profile, ...patch }))
    assert.throws(() => input(actorPatch, {}))
    assert.deepEqual(input(actorPatch, { seed: null }), { seed: null })
  })

  it('người thật chưa đồng ý được lưu nhưng chưa được dùng', () => {
    assert.throws(() => input(actorInput, { ...profile, realPerson: true }))
    assert.throws(() => input(actorInput, { ...profile, consentStatus: 'obtained' }))
    const pending = input(actorInput, { ...profile, realPerson: true, consentStatus: 'none' })
    assert.throws(() => assertUsable({ ...actor, ...pending }), /đồng ý/)
    assert.throws(() => assertUsable({ ...actor, status: 'archived' }), /lưu trữ/)
  })

  it('yêu cầu xác nhận AI riêng, từ chối key và workspace do client gửi', () => {
    const data = { actorId: 'a', topic: 'Đèn bàn' }
    for (const extra of [{}, { confirmAi: 'true' }, { confirmAi: true, apiKey: 'x' }, { confirmAi: true, workspaceId: 'ws' }]) {
      assert.throws(() => input(seriesInput, { ...data, ...extra }))
    }
    assert.deepEqual(JSON.parse(messagesFor(actor, data.topic)[1].content), { topic: data.topic, voiceStyle: actor.voiceStyle })
  })
})

describe('UGC — hợp đồng cho cả tuần', () => {
  it('chấp nhận JSON trong code fence và sắp đúng 1–7', () => {
    const result = parseDays('```json\n' + JSON.stringify({ days: week().reverse() }) + '\n```')
    assert.deepEqual(result.map((d) => d.day), [1, 2, 3, 4, 5, 6, 7])
  })

  it('phân biệt đơn vị tiền với từ tiếng Việt bắt đầu bằng đ', () => {
    const days = week()
    days[0].hook = 'Bạn cần kiểm tra 3 điều nào trước khi chọn đèn?'
    assert.equal(parseDays(JSON.stringify({ days }))[0].hook, days[0].hook)
    days[0].solution = 'Mua ngay với 199000 đ.'
    assert.throws(() => parseDays(JSON.stringify({ days })), /giá/)
  })

  it('từ chối JSON bị cắt, thiếu ngày hoặc dư ngày', () => {
    for (const s of ['', '{', '{}', JSON.stringify({ days: week().slice(0, 6) }), JSON.stringify({ days: week().concat(week()) })]) {
      assert.throws(() => parseDays(s), /AI/)
    }
  })

  const cases: [string, Record<string, unknown>][] = [
    ['ngày trùng', { day: 2 }], ['ngày ngoài phạm vi', { day: 8 }],
    ['hook trùng', { hook: week()[1].hook.toUpperCase() }],
    ['góc trùng', { angle: 'ngày 1 • Màu ánh sáng' }],
    ['quá ngắn', { seconds: 14 }], ['quá dài', { seconds: 36 }],
    ['CTA sai', { cta: 'Tìm hiểu thêm nhé.' }], ['giá', { solution: 'Chỉ còn 99k.' }],
    ['testimonial', { solution: 'Tôi đã thử và rất thích.' }], ['kết quả', { problem: 'Tiết kiệm 50%.' }],
    ['URL', { frame: 'Xem https://example.org' }], ['sai số câu', { solution: 'Câu này. Câu kia.' }],
    ['hashtag trùng', { hashtags: ['#a', '#b', '#c', '#d', '#A'] }],
    ['thiếu hashtag', { hashtags: ['#a'] }],
    ['claim rủi ro cao', { claims: [{ field: 'solution', risk: 'high' }] }],
    ['tự gắn xác minh', { claims: [{ field: 'problem', risk: 'low', confidence: 'confirmed' }] }],
  ]
  for (const [name, patch] of cases) {
    it('từ chối ' + name, () => {
      const days = week()
      Object.assign(days[0], patch)
      assert.throws(() => parseDays(JSON.stringify({ days })), /AI|Ngày/)
    })
  }

  it('giữ đồng nhất nhân vật, nhịp thoại, caption, quyền và dấu kiểm chứng', () => {
    for (const day of valid()) {
      const project = projectData(actor, plan, day)
      const brief = JSON.parse(project.briefJson)
      assert.equal(project.stage, 'script')
      assert.equal(project.seriesDay, day.day)
      assert.equal(project.contentItemId, undefined)
      for (const prompt of [brief.firstFramePrompt, brief.motionPrompt]) {
        for (const key of ['9:16', profile.seed, profile.appearance, profile.anchorPrompt]) assert.ok(prompt.includes(key))
      }
      assert.ok(brief.motionPrompt.includes(profile.voiceStyle))
      assert.match(project.script, /Hook .+\n.+Problem \[C1\] \[CHƯA XÁC MINH\].+\n.+Solution .+\n.+CTA /)
      assert.deepEqual(project.caption.split('\n'), [day.hook, '[CHƯA XÁC MINH] ' + day.problem,
        day.solution, day.cta, day.hashtags.join(' ')])
      assert.match(project.publishNotes, /Nhãn AI.*\nKhai báo thương mại/)
      assert.equal((project.assets.create as any).status, 'pending')
      assert.equal((project.claims.create as any[])[0].confidence, 'unverified')
      assert.deepEqual((project.aiEntries.create as any[]).map((e) => e.category), ['A1', 'A3', 'A3'])
    }
  })

  it('không có ảnh hay claim thì không tự bịa hồ sơ, A4 cho hình và giọng người thật', () => {
    const p = projectData({ ...actor, realPerson: true, consentStatus: 'obtained', referenceUrl: null },
      plan, { ...valid()[0], claims: [] })
    assert.equal(p.assets, undefined)
    assert.equal(p.claims, undefined)
    assert.ok((p.aiEntries.create as any[]).slice(1).every((e) =>
      e.category === 'A4' && e.labelRequired && !e.labelApplied && e.realPerson && e.consentStatus === 'obtained'))
  })
})
