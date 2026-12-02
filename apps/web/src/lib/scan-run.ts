/**
 * Trạng thái vòng quét ngách — tách khỏi component để test được bằng node:test.
 *
 * Lý do tồn tại: vòng quét chạy 2–3 phút. Nếu provider trả lỗi (VD: VyceAI 400
 * invalid_request) mà UI vẫn để `scanning = true` thì nút quét bị khoá vĩnh viễn
 * và người dùng không có cách nào thoát ngoài reload trang. runScanTask biến mọi
 * kết cục (thành công / lỗi provider / quá hạn / người dùng huỷ) thành một kết
 * quả đã settle, để component luôn chạy được khối finally và mở lại nút.
 */

export type ScanOutcome<T> =
  | { ok: true; value: T }
  | { ok: false; error: string; cancelled: boolean; timedOut: boolean }

export interface RunScanOptions<T> {
  /** phần việc thật (gọi API agent) */
  task: () => Promise<T>
  /** trần thời gian của cả vòng quét */
  timeoutMs: number
  /** tín hiệu huỷ từ nút Huỷ */
  signal?: AbortSignal
  /** nhãn cho thông báo lỗi timeout */
  label?: string
}

function isAbortError(err: unknown): boolean {
  return (err as { name?: string })?.name === 'AbortError'
}

/**
 * Chạy task với trần thời gian + khả năng huỷ. KHÔNG bao giờ reject:
 * mọi lỗi được trả về dưới dạng { ok: false } để UI luôn thoát trạng thái "đang quét".
 */
export async function runScanTask<T>(opts: RunScanOptions<T>): Promise<ScanOutcome<T>> {
  const label = opts.label ?? 'Vòng quét'
  if (opts.signal?.aborted) {
    return { ok: false, error: 'Đã huỷ vòng quét.', cancelled: true, timedOut: false }
  }

  let timer: ReturnType<typeof setTimeout> | undefined

  const timeout = new Promise<ScanOutcome<T>>((resolve) => {
    timer = setTimeout(
      () =>
        resolve({
          ok: false,
          error: `${label} quá ${Math.round(opts.timeoutMs / 60000)} phút (guard timeout) — hãy bấm quét lại.`,
          cancelled: false,
          timedOut: true,
        }),
      opts.timeoutMs,
    )
  })

  const cancelled = new Promise<ScanOutcome<T>>((resolve) => {
    opts.signal?.addEventListener(
      'abort',
      () => resolve({ ok: false, error: 'Đã huỷ vòng quét.', cancelled: true, timedOut: false }),
      { once: true },
    )
  })

  const work: Promise<ScanOutcome<T>> = opts
    .task()
    .then((value) => ({ ok: true as const, value }))
    .catch((err: unknown) => ({
      ok: false as const,
      error:
        err instanceof Error && err.message
          ? err.message
          : 'Quét ngách thất bại. Hãy thử lại.',
      cancelled: isAbortError(err),
      timedOut: false,
    }))

  try {
    return await Promise.race([work, timeout, cancelled])
  } finally {
    if (timer) clearTimeout(timer)
  }
}

export interface StepLike {
  status: 'pending' | 'running' | 'done' | 'error'
}

/**
 * % tiến độ theo bước: bước xong = 1 phần, bước đang chạy = 0.5 phần.
 * Luôn trong [0, 100] và đơn điệu theo số bước hoàn thành.
 */
export function scanPercent(steps: StepLike[] | null | undefined): number {
  if (!steps || steps.length === 0) return 0
  let credit = 0
  for (const s of steps) {
    if (s.status === 'done') credit += 1
    else if (s.status === 'running') credit += 0.5
  }
  return Math.max(0, Math.min(100, Math.round((credit / steps.length) * 100)))
}

/** 65_000 → "1:05"; 3_725_000 → "1:02:05". */
export function formatElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`
}

/** Còn bao lâu tới trần thời gian (dạng mm:ss), không âm. */
export function formatRemaining(elapsedMs: number, timeoutMs: number): string {
  return formatElapsed(Math.max(0, timeoutMs - elapsedMs))
}

/**
 * Gợi ý hiển thị khi vòng quét chạy lâu: quét thật mất ~2,5 phút nên im lặng
 * hoàn toàn khiến người dùng tưởng treo.
 */
export function scanSlowHint(elapsedMs: number): string | null {
  if (elapsedMs < 90_000) return null
  return 'Vòng quét đang chạy lâu hơn bình thường (trung bình ~2,5 phút). Bạn có thể bấm Huỷ và thử lại.'
}
