/**
 * API client cho backend NestJS thật.
 * - Base URL lấy từ NEXT_PUBLIC_API_URL (mặc định http://localhost:4000)
 * - Dùng `credentials: 'include'` để gửi session cookie (HttpOnly) của backend
 * - 401 → đưa user về /login (route guard). Không redirect khi đang ở
 *   /login hoặc /register để form hiển thị được lỗi đăng nhập.
 */

/** Base URL của API. Đổi qua biến môi trường NEXT_PUBLIC_API_URL khi deploy. */
export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000'

/** Trần thời gian mặc định của một request (ms). Backend treo → nhánh lỗi, không quay mãi. */
const REQUEST_TIMEOUT_MS = 20_000

/** Các route công khai được phép truy cập khi chưa đăng nhập (không redirect 401 về /login). */
export const PUBLIC_PATHS = [
  '/',
  '/gioi-thieu',
  '/huong-dan',
  '/bang-gia',
  '/faq',
  '/terms',
  '/privacy',
  '/login',
  '/register',
] as const

export function isPublicPath(pathname: string): boolean {
  const clean = pathname.split('?')[0]?.split('#')[0]?.replace(/\/+$/, '') || '/'
  return (
    (PUBLIC_PATHS as readonly string[]).includes(clean) ||
    clean.startsWith('/login/') ||
    clean.startsWith('/register/')
  )
}

export class ApiError extends Error {
  /** HTTP status; 0 = không kết nối được tới server (network error) */
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

function parseJsonSafe(text: string): any {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

async function request<T>(
  path: string,
  method: HttpMethod = 'GET',
  body?: unknown,
  /** true → body là FormData, không set Content-Type để browser tự thêm boundary */
  asForm?: boolean,
  /** huỷ request đang bay (nút Huỷ / unmount) — tránh UI treo chờ mãi */
  signal?: AbortSignal,
  /**
   * Trần thời gian riêng cho request này (ms); bỏ trống → REQUEST_TIMEOUT_MS.
   * Cần cho các endpoint chạy dài (vòng quét ngách 2–3 phút): trần 20s dùng chung
   * sẽ cắt request giữa chừng và UI báo "Máy chủ không phản hồi kịp" sai sự thật.
   */
  timeoutMs?: number,
): Promise<T> {
  let res: Response
  try {
    // Trần thời gian: nếu backend treo, UI phải rơi vào nhánh lỗi có nút thử lại
    // thay vì quay "Đang tải…" mãi. Gọi bên ngoài vẫn truyền signal để huỷ được.
    const timeout = AbortSignal.timeout(timeoutMs ?? REQUEST_TIMEOUT_MS)
    res = await fetch(`${API_BASE_URL}${path}`, {
      method,
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      // Quan trọng: gửi session cookie để backend nhận diện workspace
      credentials: 'include',
      // Không body thì không gửi Content-Type JSON — body rỗng + JSON
      // khiến một số server/proxy trả 400 (vd POST revoke không body).
      headers: asForm || body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body:
        body !== undefined
          ? asForm
            ? (body as BodyInit)
            : JSON.stringify(body)
          : undefined,
    })
  } catch (err) {
    const name = (err as { name?: string })?.name
    if (name === 'AbortError') {
      throw new ApiError(0, 'Đã huỷ yêu cầu.')
    }
    if (name === 'TimeoutError') {
      throw new ApiError(0, 'Máy chủ không phản hồi kịp. Kiểm tra backend rồi bấm thử lại.')
    }
    throw new ApiError(
      0,
      'Không kết nối được tới API. Kiểm tra backend có đang chạy và NEXT_PUBLIC_API_URL.',
    )
  }

  if (res.status === 401) {
    // Chưa đăng nhập / phiên hết hạn → route guard về /login.
    // Không redirect khi đang ở /login hoặc /register để form hiện được lỗi,
    // và không redirect vòng lặp.
    if (typeof window !== 'undefined') {
      if (!isPublicPath(window.location.pathname)) {
        window.location.href = '/login'
      }
    }
    throw new ApiError(401, 'Phiên làm việc hết hạn. Hãy đăng nhập lại.')
  }

  const text = await res.text()
  const data = text ? parseJsonSafe(text) : null

  if (!res.ok) {
    const raw = (data && (data.message ?? data.error)) || `API lỗi ${res.status}`
    const message = Array.isArray(raw) ? raw.join(', ') : String(raw)
    throw new ApiError(res.status, message)
  }

  return data as T
}

export const api = {
  get: <T>(path: string, signal?: AbortSignal) => request<T>(path, 'GET', undefined, false, signal),
  post: <T>(path: string, body?: unknown, signal?: AbortSignal, timeoutMs?: number) =>
    request<T>(path, 'POST', body, false, signal, timeoutMs),
  put: <T>(path: string, body?: unknown) => request<T>(path, 'PUT', body),
  patch: <T>(path: string, body?: unknown) => request<T>(path, 'PATCH', body),
  del: <T>(path: string) => request<T>(path, 'DELETE'),

  /**
   * Upload multipart FormData (ví dụ file tài liệu RAG). Dùng fetch trực tiếp
   * với credentials include, không set Content-Type — browser tự thêm boundary.
   */
  uploadFile: <T>(path: string, formData: FormData) =>
    request<T>(path, 'POST', formData, true),

  /**
   * URL bắt đầu OAuth cho 1 provider.
   * Backend redirect thẳng sang trang authorize của provider (không trả JSON).
   * Dùng bằng cách gán window.location.href = api.oauthStartUrl('google').
   */
  oauthStartUrl: (provider: string) => `${API_BASE_URL}/auth/${provider}/start`,
}
