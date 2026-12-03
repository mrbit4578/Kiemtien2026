import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common'
import { timingSafeEqual } from 'crypto'
import { PrismaService } from '../prisma/prisma.service'
import type { WorkspaceRole } from './workspace-role.guard'

export interface ApiKeyEntry {
  name: string
  key: string
  workspaceId: string
  /** User sở hữu key (tùy chọn). Bỏ trống → lấy owner của workspace. */
  userId?: string
}

export interface ApiKeyPrincipal {
  workspaceId: string
  userId: string
  role: WorkspaceRole
}

/**
 * API key cho server-to-server (Make.com, cron ngoài, ...).
 *
 * Bối cảnh: API hiện tại auth bằng session cookie (đăng nhập qua web).
 * Integration chạy headless không giữ session được → dùng header `X-API-Key`.
 *
 * Cấu hình qua env INTEGRATION_API_KEYS, mỗi entry một integration:
 *   INTEGRATION_API_KEYS="make:<key-hex>:<workspaceId>,zapier:<key-hex>:<workspaceId>:<userId>"
 * Tạo key bằng: `openssl rand -hex 32` (key không chứa dấu phẩy/dấu hai chấm).
 * Segment thứ 4 (`userId`) là tùy chọn: ghim key cho một thành viên cụ thể
 * (ví dụ cron chỉ được quyền member). Bỏ trống → key hành động như owner
 * của workspace.
 *
 * Hành vi (fail-closed):
 * - Không có header X-API-Key → cho qua (request đi tiếp flow session như cũ).
 * - Có header + key hợp lệ → resolve key ra CHỦ SỞ HỮU thật trong DB rồi tiêm
 *   `workspaceId`, `userId`, `role` vào session. Nhờ vậy consent (A1) lọc theo
 *   đúng user và role guard (A2) đọc đúng thành viên — API key KHÔNG bỏ qua
 *   lớp kiểm tra nào; key của member vẫn bị 403 ở endpoint owner/admin.
 *   `role` trong session chỉ để trace: WorkspaceRoleGuard luôn đọc lại role
 *   từ DB nên session cũ không thể nâng quyền.
 * - Có header + key sai → 401 ngay (không fallback sang session).
 * - Key đúng nhưng workspace không tồn tại / không có owner / ghim vào user
 *   không thuộc workspace → 401 (không có chủ sở hữu thì không chạy).
 */
export function parseApiKeys(raw: string | undefined): ApiKeyEntry[] {
  if (!raw) return []
  const entries: ApiKeyEntry[] = []
  for (const part of raw.split(',')) {
    const trimmed = part.trim()
    if (!trimmed) continue
    // name:key:workspaceId[:userId] — key sinh bằng hex nên không chứa dấu hai chấm
    const first = trimmed.indexOf(':')
    const second = first === -1 ? -1 : trimmed.indexOf(':', first + 1)
    if (first <= 0 || second <= first + 1 || second === trimmed.length - 1) continue
    const rest = trimmed.slice(second + 1)
    const third = rest.indexOf(':')
    const workspaceId = third === -1 ? rest : rest.slice(0, third)
    const userId = third === -1 ? undefined : rest.slice(third + 1)
    if (!workspaceId) continue
    if (third !== -1 && !userId) continue
    const entry: ApiKeyEntry = {
      name: trimmed.slice(0, first),
      key: trimmed.slice(first + 1, second),
      workspaceId,
    }
    if (userId) entry.userId = userId
    entries.push(entry)
  }
  return entries
}

/** So sánh key bằng timingSafeEqual — chống timing attack, an toàn khi dài khác nhau. */
export function apiKeyMatches(entryKey: string, presented: string): boolean {
  const a = Buffer.from(entryKey, 'utf8')
  const b = Buffer.from(presented, 'utf8')
  return a.length === b.length && timingSafeEqual(a, b)
}

export function lookupApiKey(
  entries: ApiKeyEntry[],
  presented: string,
): ApiKeyEntry | undefined {
  return entries.find((e) => apiKeyMatches(e.key, presented))
}

type ApiKeyDb = Pick<PrismaService, 'workspace' | 'workspaceMember'>

/**
 * Resolve entry → chủ sở hữu thật (userId + role) trong DB.
 * Fail-closed (401) khi không xác định được chủ sở hữu hợp lệ.
 */
export async function resolveApiKeyPrincipal(
  db: ApiKeyDb,
  entry: ApiKeyEntry,
): Promise<ApiKeyPrincipal> {
  const workspace = await db.workspace.findUnique({
    where: { id: entry.workspaceId },
    select: { ownerId: true },
  })
  const userId = entry.userId ?? workspace?.ownerId
  if (!workspace || !userId) {
    throw new UnauthorizedException(
      'API key không có chủ sở hữu hợp lệ trong workspace. Kiểm tra lại INTEGRATION_API_KEYS.',
    )
  }
  const member = await db.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId: entry.workspaceId, userId } },
    select: { role: true },
  })
  if (!member && userId !== workspace.ownerId) {
    throw new UnauthorizedException('API key trỏ tới user không thuộc workspace.')
  }
  return {
    workspaceId: entry.workspaceId,
    userId,
    role: (member?.role as WorkspaceRole | undefined) ?? 'owner',
  }
}

@Injectable()
export class ApiKeyGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {
    const n = parseApiKeys(process.env.INTEGRATION_API_KEYS).length
    if (n > 0) {
      // Chỉ log số lượng, KHÔNG BAO GIỜ log giá trị key.
      console.log(`[api-key] Đã cấu hình ${n} integration API key.`)
    }
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest()
    const header = req.headers?.['x-api-key']
    const presented = Array.isArray(header) ? header[0] : header
    if (!presented || typeof presented !== 'string' || presented.length === 0) {
      return true
    }
    const entry = lookupApiKey(parseApiKeys(process.env.INTEGRATION_API_KEYS), presented)
    if (!entry) {
      throw new UnauthorizedException('API key không hợp lệ.')
    }
    const principal = await resolveApiKeyPrincipal(this.prisma, entry)
    if (!req.session) {
      // Không có session thì không mang được danh tính xuống controller → fail-closed.
      throw new UnauthorizedException('Không tạo được session cho API key.')
    }
    // Ghi đè cả 3 trường: key quyết định danh tính, không trộn với cookie cũ.
    req.session.workspaceId = principal.workspaceId
    req.session.userId = principal.userId
    req.session.role = principal.role
    req.apiKeyName = entry.name
    return true
  }
}
