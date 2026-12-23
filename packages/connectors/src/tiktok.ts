import type { SocialConnector } from './interface';
import { requiredEnv, oauthCallbackUrl } from './env';
import type { Connection, OAuthStartInput, OAuthCallbackInput, TokenSet, ProviderIdentity, PermissionManifest, Provider, PublishInput, PublishResult, MediaKind, TikTokCreatorInfo, TikTokPrivacyLevel, TikTokPublishOptions } from '@orh/shared'
import { buildOAuthUrl, validateRedirectUri } from '@orh/auth'
import { decrypt } from '@orh/crypto'
import { OrhError, detectMediaKind } from '@orh/shared'

/**
 * TikTok connector
 *
 * Login Kit: https://developers.tiktok.com/products/login-kit
 * Content Posting API (Direct Post):
 * https://developers.tiktok.com/docs/en/content-posting-api-reference-direct-post
 *
 * Luồng đăng video trực tiếp (Direct Post):
 * 1. POST /v2/post/publish/video/init/  → nhận publish_id + upload_url
 * 2. PUT từng chunk (10MB) lên upload_url với Content-Range
 * 3. POST /v2/post/publish/status/fetch/ → chờ PUBLISH_COMPLETE
 *
 * QUAN TRỌNG (luật của TikTok, không phải bug code):
 * - Client chưa audit: video BẮT BUỘC ở private viewing mode (SELF_ONLY).
 *   Đăng lên tài khoản public sẽ bị chặn ngay ở bước init với mã
 *   `unaudited_client_can_only_post_to_private_accounts`.
 * - Muốn gỡ giới hạn: client phải qua audit TOS của TikTok.
 * - Token phải có scope `video.publish` — product "Content Posting API" đã được
 *   thêm + bật Direct Post cho cả app Production và Sandbox (2026-09-23),
 *   nên scope authorize mặc định đã gồm video.publish. Token cũ (chỉ có
 *   user.info.basic, cấp trước khi bật product) phải Kết nối lại mới đăng được.
 */

export const TIKTOK_MANIFEST: PermissionManifest = {
  provider: 'tiktok',
  reviewStatus: 'pending_review',
  requiredForMvp: true,
  scopes: [
    {
      scope: 'user.info.basic',
      purpose: 'Thông tin cơ bản tài khoản TikTok',
      dataRetentionDays: 0,
      sensitivityLevel: 'basic',
    },
    {
      scope: 'video.publish',
      purpose: 'Đăng video trực tiếp lên TikTok (Direct Post). App chưa audit → video ở chế độ riêng tư (SELF_ONLY)',
      dataRetentionDays: 0,
      sensitivityLevel: 'sensitive',
    },
  ],
  notes: 'Direct Post: creator_info -> creator tự chọn privacy/interactions/disclosure + xác nhận nhạc -> init -> chunk PUT 10MB -> poll status. Privacy không có mặc định và không lấy từ env; chỉ nhận giá trị nằm trong privacy_level_options mới nhất của creator. App chưa audit có thể bị TikTok giới hạn SELF_ONLY/private account.',
}

const TIKTOK_AUTH_URL = 'https://www.tiktok.com/v2/auth/authorize'
/**
 * Allowlist redirect URI — tính LAZY (lúc gọi) thay vì lúc module load, để
 * luôn dùng API_URL hiện hành và được chuẩn hóa (cắt trailing slash).
 * URI này PHẢI khớp từng ký tự với Redirect URI đã đăng ký trong TikTok
 * Developer Dashboard (Login Kit) — nếu TikTok báo lỗi `redirect_uri` ở
 * trang authorize, nghĩa là dashboard còn lưu URL cũ (ví dụ sau khi đổi
 * domain API service), cần vào dashboard sửa lại, không phải lỗi code.
 */
function allowedRedirectUris(): string[] {
  return [oauthCallbackUrl('tiktok')]
}

const TIKTOK_API_BASE = 'https://open.tiktokapis.com'
/** Kích thước mỗi chunk upload (10MB — đúng ví dụ trong docs TikTok). */
const TIKTOK_CHUNK_SIZE = 10 * 1024 * 1024
/** File <= 64MB: upload 1 chunk duy nhất (chunk_size = cả file). */
const TIKTOK_SINGLE_SHOT_MAX = 64 * 1024 * 1024

/** Mức riêng tư hợp lệ cho Direct Post (khớp @orh/shared). */
export type TiktokPrivacyLevel = TikTokPrivacyLevel

const TIKTOK_PRIVACY_LEVELS: TikTokPrivacyLevel[] = [
  'PUBLIC_TO_EVERYONE',
  'MUTUAL_FOLLOW_FRIENDS',
  'FOLLOWER_OF_CREATOR',
  'SELF_ONLY',
]

/**
 * Validate lựa chọn Direct Post do creator tự chốt trên UI.
 * Fail-closed: không tự suy privacy, không tự bật interaction/disclosure,
 * không đăng khi chưa xác nhận Music Usage Confirmation.
 */
export function validateTikTokPublishOptions(
  options: TikTokPublishOptions | undefined,
  creator?: TikTokCreatorInfo,
): TikTokPublishOptions {
  if (!options || !TIKTOK_PRIVACY_LEVELS.includes(options.privacyLevel)) {
    throw new OrhError(
      'CONTENT_REJECTED',
      'Hãy tải thông tin creator TikTok và tự chọn mức riêng tư trước khi đăng.',
      false,
      'tiktok',
    )
  }
  if (creator && !creator.privacyLevelOptions.includes(options.privacyLevel)) {
    throw new OrhError(
      'CONTENT_REJECTED',
      'Mức riêng tư đã chọn không còn nằm trong lựa chọn TikTok cho phép với tài khoản này. Hãy tải lại thông tin creator và chọn lại.',
      false,
      'tiktok',
    )
  }
  if (![options.allowComment, options.allowDuet, options.allowStitch, options.commercialContent, options.brandOrganic, options.brandContent, options.musicUsageConfirmed].every((v) => typeof v === 'boolean')) {
    throw new OrhError('CONTENT_REJECTED', 'Lựa chọn đăng TikTok không hợp lệ. Hãy chọn lại trên màn hình Direct Post.', false, 'tiktok')
  }
  if (!options.musicUsageConfirmed) {
    throw new OrhError(
      'CONTENT_REJECTED',
      'Hãy xác nhận Music Usage Confirmation trước khi đăng TikTok.',
      false,
      'tiktok',
    )
  }
  if (options.commercialContent && !options.brandOrganic && !options.brandContent) {
    throw new OrhError(
      'CONTENT_REJECTED',
      'Đã bật khai báo nội dung thương mại: hãy chọn Your Brand và/hoặc Branded Content.',
      false,
      'tiktok',
    )
  }
  if (!options.commercialContent && (options.brandOrganic || options.brandContent)) {
    throw new OrhError(
      'CONTENT_REJECTED',
      'Khai báo thương mại đang tắt nhưng vẫn chọn Your Brand/Branded Content. Hãy kiểm tra lại.',
      false,
      'tiktok',
    )
  }
  if (options.brandContent && options.privacyLevel === 'SELF_ONLY') {
    throw new OrhError(
      'CONTENT_REJECTED',
      'Branded Content không được đăng ở chế độ Chỉ mình tôi (SELF_ONLY).',
      false,
      'tiktok',
    )
  }
  return options
}

/**
 * Tính (chunk_size, total_chunk_count) cho TikTok FILE_UPLOAD.
 *
 * Quy tắc rút ra từ thực tế triển khai cộng đồng (docs TikTok không ghi rõ):
 * - total_chunk_count = FLOOR(video_size / chunk_size), KHÔNG phải ceil —
 *   chunk cuối "nuốt" toàn bộ phần dư và được phép lớn hơn chunk_size
 *   (tối đa 128MB theo docs).
 * - Mọi chunk KỂ CẢ chunk cuối phải >= 5MB, trừ khi chỉ có đúng 1 chunk
 *   (upload 1 lần, file <= 64MB).
 *
 * Code cũ dùng Math.ceil: với file 82.7MB → 9 chunk, chunk cuối chỉ ~2.7MB
 * (< 5MB) → TikTok trả "invalid_params: The total chunk count is invalid".
 */
export function planTiktokChunks(videoSize: number): {
  chunkSize: number
  chunkCount: number
} {
  if (videoSize <= TIKTOK_SINGLE_SHOT_MAX) {
    return { chunkSize: videoSize, chunkCount: 1 }
  }
  const chunkSize = TIKTOK_CHUNK_SIZE
  const chunkCount = Math.max(1, Math.floor(videoSize / chunkSize))
  return { chunkSize, chunkCount }
}
/** Giới hạn video cho pipeline TikTok (khớp limit 100MB của endpoint upload-video). */
const TIKTOK_MAX_VIDEO_BYTES = 100 * 1024 * 1024
/** Giới hạn caption của TikTok (2200 ký tự UTF-16). */
const TIKTOK_TITLE_LIMIT = 2200

/** Content-Type cho chunk upload theo đuôi file. */
function chunkContentType(url: string): string {
  const clean = url.split('?')[0].split('#')[0].toLowerCase()
  if (clean.endsWith('.mov')) return 'video/quicktime'
  if (clean.endsWith('.webm')) return 'video/webm'
  return 'video/mp4'
}

export class TikTokConnector implements SocialConnector {
  provider(): Provider { return 'tiktok' }
  manifest(): PermissionManifest { return TIKTOK_MANIFEST }

  authorizationUrl(input: OAuthStartInput & { codeChallenge: string }): string {
    validateRedirectUri(input.redirectUri, allowedRedirectUris())
    return buildOAuthUrl(TIKTOK_AUTH_URL, {
      clientId: requiredEnv('tiktok', 'TIKTOK_CLIENT_KEY'),
      redirectUri: input.redirectUri,
      // Scope video.publish thuộc product "Content Posting API" — đã bật cho cả
      // app Production và Sandbox (Direct Post = ON), nên xin luôn ở đây.
      // Token cũ (chỉ có user.info.basic) phải Kết nối lại mới có quyền mới.
      // QUAN TRỌNG: TikTok yêu cầu các scope phân cách bằng DẤU PHẨY
      // (scope=user.info.basic,video.publish). Nối bằng dấu cách làm TikTok
      // hiểu thành 1 scope lạ duy nhất và chặn cứng trang authorize với lỗi
      // "Something went wrong ... correct the following: scope".
      scopes: input.scopes ?? ['user.info.basic', 'video.publish'],
      scopeSeparator: ',',
      state: input.state,
      codeChallenge: input.codeChallenge,
      extra: { client_key: requiredEnv('tiktok', 'TIKTOK_CLIENT_KEY') },
    })
  }

  async exchangeCode(input: OAuthCallbackInput): Promise<TokenSet> {
    validateRedirectUri(input.redirectUri, allowedRedirectUris())
    const res = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_key: requiredEnv('tiktok', 'TIKTOK_CLIENT_KEY'),
        client_secret: requiredEnv('tiktok', 'TIKTOK_CLIENT_SECRET'),
        code: input.code,
        grant_type: 'authorization_code',
        redirect_uri: input.redirectUri,
        code_verifier: input.codeVerifier,
      }),
    })
    if (!res.ok) throw new OrhError('TRANSIENT_NETWORK_ERROR', 'TikTok token exchange failed.', true, 'tiktok')
    const d = await res.json()
    // TikTok trả token ở TOP-LEVEL (không bọc trong `data` như user/info) —
    // xem https://developers.tiktok.com/docs/en/oauth-user-access-token-management
    // Nếu thiếu access_token thì ném lỗi RÕ RÀNG ngay tại đây, đừng để
    // encrypt(undefined) nổ TypeError rồi bị hiểu nhầm thành lỗi key mã hóa.
    if (!d.access_token) {
      const reason = d.error_description ?? d.error ?? 'không rõ nguyên nhân'
      throw new Error(`TikTok từ chối đổi code lấy token: ${reason}`)
    }
    return {
      accessToken: d.access_token,
      refreshToken: d.refresh_token,
      expiresAt: new Date(Date.now() + (d.expires_in ?? 86400) * 1000),
      scopes: (d.scope ?? '').split(',').filter(Boolean),
      tokenType: 'Bearer',
    }
  }

  /**
   * Refresh access token — TikTok hỗ trợ grant_type=refresh_token.
   * QUAN TRỌNG: TikTok ROTATE refresh token — mỗi lần refresh thành công trả
   * về refresh_token MỚI, token cũ bị vô hiệu ngay. Caller (publish worker)
   * BẮT BUỘC lưu refreshToken mới vào DB, nếu không lần refresh kế tiếp sẽ
   * fail vì dùng token cũ đã bị revoke.
   * Docs: https://developers.tiktok.com/docs/en/oauth-user-access-token-management
   */
  async refresh(connection: Connection): Promise<TokenSet> {
    const refreshToken = connection.encryptedRefreshToken
      ? decrypt(connection.encryptedRefreshToken)
      : undefined
    if (!refreshToken) {
      throw new OrhError('PROVIDER_REAUTH_REQUIRED', 'TikTok: không có refresh token để gia hạn.', false, 'tiktok')
    }
    const res = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_key: requiredEnv('tiktok', 'TIKTOK_CLIENT_KEY'),
        client_secret: requiredEnv('tiktok', 'TIKTOK_CLIENT_SECRET'),
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
      }),
    })
    if (!res.ok) {
      // Refresh token hết hạn/bị revoke → user phải kết nối lại (không retry được)
      throw new OrhError('PROVIDER_REAUTH_REQUIRED', 'TikTok: refresh token không còn hiệu lực, cần kết nối lại.', false, 'tiktok')
    }
    const d = await res.json()
    if (!d.access_token) {
      const reason = d.error_description ?? d.error ?? 'không rõ nguyên nhân'
      throw new OrhError('PROVIDER_REAUTH_REQUIRED', `TikTok từ chối refresh token: ${reason}`, false, 'tiktok')
    }
    return {
      accessToken: d.access_token,
      // Có thể undefined nếu TikTok không rotate lần này — caller giữ token cũ
      refreshToken: d.refresh_token,
      expiresAt: new Date(Date.now() + (d.expires_in ?? 86400) * 1000),
      scopes: (d.scope ?? '').split(',').filter(Boolean),
      tokenType: 'Bearer',
    }
  }

  async getIdentity(connection: Connection): Promise<ProviderIdentity> {
    const token = decrypt(connection.encryptedAccessToken)
    const res = await fetch('https://open.tiktokapis.com/v2/user/info/?fields=display_name,open_id', {
      headers: { Authorization: `Bearer ${token}` },
    })
    if (!res.ok) throw new OrhError('TOKEN_EXPIRED', 'TikTok token invalid.', true, 'tiktok')
    const d = await res.json()
    return {
      providerUserId: d.data?.user?.open_id,
      displayName: d.data?.user?.display_name,
    }
  }

  async revoke(connection: Connection): Promise<void> {
    const token = decrypt(connection.encryptedAccessToken)
    await fetch('https://open.tiktokapis.com/v2/oauth/revoke/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ token }),
    })
  }

  /**
   * Creator info mới nhất cho Direct Post UX: nickname/username để creator
   * xác nhận đúng tài khoản đích, privacy_level_options động (không hardcode
   * lựa chọn trên UI), trạng thái khóa comment/duet/stitch và giới hạn thời lượng.
   */
  async getTikTokCreatorInfo(connection: Connection): Promise<TikTokCreatorInfo> {
    const token = decrypt(connection.encryptedAccessToken)
    let res: Response
    try {
      res = await fetch(`${TIKTOK_API_BASE}/v2/post/publish/creator_info/query/`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json; charset=UTF-8',
        },
        body: JSON.stringify({}),
        signal: AbortSignal.timeout(30000),
      })
    } catch (err) {
      throw new OrhError(
        'TRANSIENT_NETWORK_ERROR',
        `Không tải được thông tin creator TikTok (${err instanceof Error ? err.message : String(err)}).`,
        true,
        'tiktok',
      )
    }
    const d = (await res.json().catch(() => null)) as {
      data?: {
        creator_avatar_url?: string
        creator_username?: string
        creator_nickname?: string
        privacy_level_options?: string[]
        comment_disabled?: boolean
        duet_disabled?: boolean
        stitch_disabled?: boolean
        max_video_post_duration_sec?: number
      }
      error?: { code?: string; message?: string }
    } | null
    if (!res.ok || d?.error?.code !== 'ok' || !d.data) {
      throw tiktokApiError(res.status, d?.error?.code ?? '', d?.error?.message ?? '')
    }
    const privacyLevelOptions = (d.data.privacy_level_options ?? []).filter(
      (v): v is TikTokPrivacyLevel => TIKTOK_PRIVACY_LEVELS.includes(v as TikTokPrivacyLevel),
    )
    if (privacyLevelOptions.length === 0) {
      throw new OrhError('CONTENT_REJECTED', 'TikTok không trả mức riêng tư nào cho tài khoản này. Hãy kiểm tra trạng thái tài khoản rồi tải lại thông tin creator.', false, 'tiktok')
    }
    return {
      creatorAvatarUrl: d.data.creator_avatar_url,
      creatorUsername: d.data.creator_username,
      creatorNickname: d.data.creator_nickname,
      privacyLevelOptions,
      commentDisabled: d.data.comment_disabled === true,
      duetDisabled: d.data.duet_disabled === true,
      stitchDisabled: d.data.stitch_disabled === true,
      maxVideoPostDurationSec: d.data.max_video_post_duration_sec,
    }
  }

  async publish(input: PublishInput): Promise<PublishResult> {
    // TikTok Direct Post: đúng 1 video cho mỗi lần đăng.
    const kinds: MediaKind[] = input.mediaKinds?.length
      ? input.mediaKinds
      : input.mediaUrls.map((u) => detectMediaKind(u))
    const videoIdx = kinds.findIndex((k) => k === 'video')
    if (videoIdx === -1) {
      throw new OrhError(
        'CONTENT_REJECTED',
        'TikTok chỉ đăng được video (MP4/MOV/WebM). Hãy tải video lên rồi đăng lại.',
        false,
        'tiktok',
      )
    }
    const videoUrl = input.mediaUrls[videoIdx]
    // Fail-closed trước mọi network/upload: creator phải tự chọn privacy,
    // disclosure và xác nhận nhạc cho chính bài này.
    const options = validateTikTokPublishOptions(input.tiktok)
    const token = decrypt(input.connection.encryptedAccessToken)
    // Creator info tươi ngay trước init: privacy phải còn được phép và
    // interaction bị creator khóa ở cấp tài khoản thì luôn disable.
    const creator = await this.getTikTokCreatorInfo(input.connection)
    validateTikTokPublishOptions(options, creator)

    // Tải video về server rồi upload chunk lên TikTok (FILE_UPLOAD).
    // PULL_FROM_URL yêu cầu verify quyền sở hữu domain — không dùng được
    // với domain Cloudinary của mình.
    const video = await downloadVideoBytes(videoUrl)
    const title = (input.caption ?? '').slice(0, TIKTOK_TITLE_LIMIT)

    // ── B1: khởi tạo phiên đăng ──────────────────────────────────────
    // total_chunk_count = FLOOR (không phải ceil) — xem planTiktokChunks().
    const { chunkSize, chunkCount: totalChunks } = planTiktokChunks(video.length)
    let initRes: Response
    try {
      initRes = await fetch(`${TIKTOK_API_BASE}/v2/post/publish/video/init/`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json; charset=UTF-8',
        },
        body: JSON.stringify({
          post_info: {
            title,
            // Đúng lựa chọn thủ công của creator, đã đối chiếu creator_info.
            privacy_level: options.privacyLevel,
            disable_duet: creator.duetDisabled || !options.allowDuet,
            disable_comment: creator.commentDisabled || !options.allowComment,
            disable_stitch: creator.stitchDisabled || !options.allowStitch,
            brand_content_toggle: options.commercialContent && options.brandContent,
            brand_organic_toggle: options.commercialContent && options.brandOrganic,
          },
          source_info: {
            source: 'FILE_UPLOAD',
            video_size: video.length,
            chunk_size: chunkSize,
            total_chunk_count: totalChunks,
          },
        }),
        signal: AbortSignal.timeout(30000),
      })
    } catch (err) {
      throw new OrhError(
        'TRANSIENT_NETWORK_ERROR',
        `Không kết nối được tới TikTok (${err instanceof Error ? err.message : String(err)}). Hệ thống sẽ tự thử lại.`,
        true,
        'tiktok',
      )
    }
    const initData = (await initRes.json().catch(() => null)) as {
      data?: { publish_id?: string; upload_url?: string }
      error?: { code?: string; message?: string }
    } | null
    const initErr = initData?.error
    if (!initRes.ok || initErr?.code !== 'ok' || !initData?.data?.publish_id) {
      throw tiktokApiError(initRes.status, initErr?.code ?? '', initErr?.message ?? '')
    }
    const publishId = initData.data.publish_id as string
    const uploadUrl = initData.data.upload_url
    if (!uploadUrl) {
      throw new OrhError('CONTENT_REJECTED', 'TikTok không trả upload_url.', false, 'tiktok')
    }

    // ── B2: upload từng chunk theo thứ tự ─────────────────────────────
    // Chunk cuối "nuốt" toàn bộ phần dư (được phép lớn hơn chunkSize) —
    // phải khớp đúng total_chunk_count đã khai báo ở bước init.
    const contentType = chunkContentType(videoUrl)
    for (let i = 0; i < totalChunks; i++) {
      const start = i * chunkSize
      const end = i === totalChunks - 1 ? video.length - 1 : start + chunkSize - 1
      const chunk = video.subarray(start, end + 1)
      let upRes: Response
      try {
        upRes = await fetch(uploadUrl, {
          method: 'PUT',
          headers: {
            'Content-Type': contentType,
            'Content-Length': String(chunk.length),
            'Content-Range': `bytes ${start}-${end}/${video.length}`,
          },
          // @ts-expect-error undici-types: body nhận Uint8Array/Buffer
          body: chunk,
          signal: AbortSignal.timeout(120000),
        })
      } catch (err) {
        throw new OrhError(
          'TRANSIENT_NETWORK_ERROR',
          `Upload chunk ${i + 1}/${totalChunks} lên TikTok thất bại (${err instanceof Error ? err.message : String(err)}). Hệ thống sẽ tự thử lại.`,
          true,
          'tiktok',
        )
      }
      if (!upRes.ok) {
        if (upRes.status === 429 || upRes.status >= 500) {
          throw new OrhError(
            'TRANSIENT_NETWORK_ERROR',
            `TikTok lỗi khi nhận chunk ${i + 1}/${totalChunks} (HTTP ${upRes.status}). Hệ thống sẽ tự thử lại.`,
            true,
            'tiktok',
          )
        }
        throw new OrhError(
          'CONTENT_REJECTED',
          `TikTok từ chối chunk ${i + 1}/${totalChunks} (HTTP ${upRes.status}).`,
          false,
          'tiktok',
        )
      }
    }

    // ── B3: chờ TikTok xử lý xong ─────────────────────────────────────
    const finalStatus = await waitForPublishComplete(token, publishId)
    if (finalStatus === 'FAILED') {
      throw new OrhError(
        'CONTENT_REJECTED',
        'TikTok xử lý video thất bại (FAILED). Hãy kiểm tra lại định dạng/dung lượng video rồi đăng lại.',
        false,
        'tiktok',
      )
    }
    const isPrivate = options.privacyLevel === 'SELF_ONLY'
    return {
      platformPostId: publishId,
      status: isPrivate ? 'private' : 'published',
      warning:
        finalStatus === 'PUBLISH_COMPLETE'
          ? isPrivate
            ? 'Đã đăng lên TikTok ở chế độ Chỉ mình tôi theo lựa chọn của bạn.'
            : 'Đã đăng lên TikTok theo mức riêng tư bạn đã chọn.'
          : 'Video đã được tải lên TikTok và đang chờ xử lý — hãy kiểm tra trong app TikTok.',
    }
  }
}

/** Tải video về buffer để upload chunk lên TikTok (giới hạn 100MB). */
async function downloadVideoBytes(url: string): Promise<Buffer> {
  let res: Response
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(120000) })
  } catch (err) {
    throw new OrhError(
      'TRANSIENT_NETWORK_ERROR',
      `Không tải được video để đăng TikTok (${err instanceof Error ? err.message : String(err)}). Hệ thống sẽ tự thử lại.`,
      true,
      'tiktok',
    )
  }
  if (!res.ok) {
    throw new OrhError(
      'CONTENT_REJECTED',
      `Không tải được video (HTTP ${res.status}) — link có thể đã hỏng.`,
      false,
      'tiktok',
    )
  }
  const declared = Number(res.headers.get('content-length') ?? '0')
  if (declared > TIKTOK_MAX_VIDEO_BYTES) {
    throw new OrhError(
      'CONTENT_REJECTED',
      `Video quá lớn (${Math.round(declared / 1048576)}MB > 100MB) — pipeline TikTok chỉ nhận tối đa 100MB.`,
      false,
      'tiktok',
    )
  }
  const buf = Buffer.from(await res.arrayBuffer())
  if (buf.length === 0) {
    throw new OrhError('CONTENT_REJECTED', 'Video rỗng (0 byte).', false, 'tiktok')
  }
  if (buf.length > TIKTOK_MAX_VIDEO_BYTES) {
    throw new OrhError(
      'CONTENT_REJECTED',
      `Video quá lớn (${Math.round(buf.length / 1048576)}MB > 100MB) — pipeline TikTok chỉ nhận tối đa 100MB.`,
      false,
      'tiktok',
    )
  }
  return buf
}

/** Map mã lỗi của TikTok Content Posting API sang OrhError. */
function tiktokApiError(httpStatus: number, code: string, message: string): OrhError {
  const msg = message?.trim()
  switch (code) {
    case 'scope_not_authorized':
      return new OrhError(
        'PROVIDER_REAUTH_REQUIRED',
        'TikTok từ chối: token chưa có quyền đăng video (video.publish). Hãy chắc chắn app đã bật product "Content Posting API" + Direct Post trong Developer Portal, rồi vào mục Kết nối → ngắt kết nối TikTok → Kết nối lại để cấp quyền mới, rồi đăng lại.',
        false,
        'tiktok',
      )
    case 'access_token_invalid':
      return new OrhError(
        'TOKEN_EXPIRED',
        'Token TikTok không hợp lệ hoặc đã hết hạn. Hãy ngắt kết nối và Kết nối lại TikTok.',
        true,
        'tiktok',
      )
    case 'unaudited_client_can_only_post_to_private_accounts':
      return new OrhError(
        'PROVIDER_REVIEW_REQUIRED',
        'TikTok từ chối: app chưa qua kiểm duyệt (audit) nên chỉ đăng được lên tài khoản đặt ở chế độ Riêng tư (Private). Hãy vào TikTok → Settings → Privacy → bật Private account rồi thử lại; muốn đăng công khai phải chờ TikTok duyệt app.',
        false,
        'tiktok',
      )
    case 'rate_limit_exceeded':
      return new OrhError(
        'RATE_LIMITED',
        'TikTok giới hạn 6 lượt đăng/phút. Hệ thống sẽ tự thử lại.',
        true,
        'tiktok',
      )
    case 'spam_risk_too_many_posts':
    case 'spam_risk_user_banned_from_posting':
    case 'reached_active_user_cap':
      return new OrhError('CONTENT_REJECTED', `TikTok từ chối đăng (${msg || code}).`, false, 'tiktok')
    default:
      break
  }
  if (httpStatus === 429) {
    return new OrhError('RATE_LIMITED', 'TikTok giới hạn tần suất. Hệ thống sẽ tự thử lại.', true, 'tiktok')
  }
  if (httpStatus >= 500) {
    return new OrhError(
      'TRANSIENT_NETWORK_ERROR',
      `TikTok lỗi server (HTTP ${httpStatus}). Hệ thống sẽ tự thử lại.`,
      true,
      'tiktok',
    )
  }
  return new OrhError(
    'CONTENT_REJECTED',
    `TikTok từ chối đăng (${msg || code || `HTTP ${httpStatus}`}).`,
    false,
    'tiktok',
  )
}

/** Poll trạng thái xử lý video của TikTok (tối đa ~90s). */
async function waitForPublishComplete(token: string, publishId: string): Promise<string> {
  const deadline = Date.now() + 90000
  let status = ''
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 5000))
    let res: Response
    try {
      res = await fetch(`${TIKTOK_API_BASE}/v2/post/publish/status/fetch/`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json; charset=UTF-8',
        },
        body: JSON.stringify({ publish_id: publishId }),
        signal: AbortSignal.timeout(15000),
      })
    } catch {
      continue
    }
    const d = (await res.json().catch(() => null)) as {
      data?: { status?: string }
    } | null
    status = d?.data?.status ?? ''
    if (status === 'PUBLISH_COMPLETE' || status === 'FAILED') return status
  }
  return status || 'PROCESSING'
}
