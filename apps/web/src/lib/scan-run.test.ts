import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  formatElapsed,
  formatRemaining,
  runScanTask,
  scanPercent,
  scanSlowHint,
  type StepLike,
} from './scan-run'
import { ApiError } from './api'

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

describe('runScanTask — lỗi provider không được làm kẹt trạng thái "đang quét"', () => {
  it('provider trả 400 invalid_request → trả ok:false kèm thông báo, không reject', async () => {
    const outcome = await runScanTask({
      timeoutMs: 60_000,
      task: async () => {
        throw new ApiError(
          502,
          'Agent chạy lỗi qua VyceAI: Provider trả lỗi 400: {"error":{"message":"Invalid request."}}',
        )
      },
    })
    assert.equal(outcome.ok, false)
    if (outcome.ok) throw new Error('unreachable')
    assert.match(outcome.error, /VyceAI/)
    assert.match(outcome.error, /400/)
    assert.equal(outcome.cancelled, false)
    assert.equal(outcome.timedOut, false)
  })

  it('task treo mãi → timeout settle đúng hạn (không chờ vô hạn)', async () => {
    const started = Date.now()
    const outcome = await runScanTask({
      timeoutMs: 40,
      label: 'Vòng quét',
      task: () => new Promise<string>(() => {}),
    })
    assert.equal(outcome.ok, false)
    if (outcome.ok) throw new Error('unreachable')
    assert.equal(outcome.timedOut, true)
    assert.match(outcome.error, /quá 0 phút|guard timeout/)
    assert.ok(Date.now() - started < 1_000, 'phải settle ngay sau timeout')
  })

  it('người dùng bấm Huỷ → settle ngay, kết quả đến muộn bị bỏ qua', async () => {
    const ac = new AbortController()
    let taskFinished = false
    const p = runScanTask({
      timeoutMs: 60_000,
      signal: ac.signal,
      task: () => sleep(300).then(() => ((taskFinished = true), 'late')),
    })
    await sleep(20)
    ac.abort()
    const outcome = await p
    assert.equal(outcome.ok, false)
    if (outcome.ok) throw new Error('unreachable')
    assert.equal(outcome.cancelled, true)
    assert.equal(taskFinished, false, 'Huỷ phải settle trước khi task chạy xong')
    await sleep(350)
  })

  it('signal đã abort từ trước → không gọi task', async () => {
    const ac = new AbortController()
    ac.abort()
    let called = false
    const outcome = await runScanTask({
      timeoutMs: 1_000,
      signal: ac.signal,
      task: async () => ((called = true), 'x'),
    })
    assert.equal(called, false)
    assert.equal(outcome.ok, false)
    if (outcome.ok) throw new Error('unreachable')
    assert.equal(outcome.cancelled, true)
  })

  it('thành công → ok:true đúng giá trị', async () => {
    const outcome = await runScanTask({ timeoutMs: 1_000, task: async () => 42 })
    assert.deepEqual(outcome, { ok: true, value: 42 })
  })
})

describe('scanPercent', () => {
  const step = (status: StepLike['status']): StepLike => ({ status })

  it('không có bước → 0', () => {
    assert.equal(scanPercent(null), 0)
    assert.equal(scanPercent([]), 0)
  })

  it('đúng tỷ lệ bước hoàn thành', () => {
    assert.equal(scanPercent([step('done'), step('pending'), step('pending'), step('pending')]), 25)
    assert.equal(scanPercent([step('done'), step('done'), step('pending'), step('pending')]), 50)
    assert.equal(scanPercent([step('done'), step('done'), step('done'), step('running')]), 88)
  })

  it('bước đang chạy tính nửa phần và không bao giờ vượt 100', () => {
    assert.equal(scanPercent([step('running'), step('pending')]), 25)
    assert.equal(scanPercent([step('done'), step('done'), step('done'), step('done')]), 100)
  })

  it('bước lỗi không được tính điểm', () => {
    assert.equal(scanPercent([step('done'), step('error')]), 50)
  })
})

describe('formatElapsed / formatRemaining', () => {
  it('định dạng mm:ss và hh:mm:ss', () => {
    assert.equal(formatElapsed(0), '0:00')
    assert.equal(formatElapsed(65_000), '1:05')
    assert.equal(formatElapsed(3_725_000), '1:02:05')
  })

  it('thời gian còn lại không âm', () => {
    assert.equal(formatRemaining(30_000, 600_000), '9:30')
    assert.equal(formatRemaining(700_000, 600_000), '0:00')
  })
})

describe('scanSlowHint', () => {
  it('im lặng dưới 90 giây, nhắc sau đó', () => {
    assert.equal(scanSlowHint(30_000), null)
    assert.match(String(scanSlowHint(120_000)), /2,5 phút/)
  })
})
