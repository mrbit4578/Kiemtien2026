// ─── Core Domain Types ───────────────────────────────────────────────────────

export type Provider = 'google' | 'facebook' | 'instagram' | 'tiktok' | 'github' | 'canva'

export type ReviewStatus = 'approved' | 'pending_review' | 'not_supported'

export type ConnectionStatus = 'active' | 'reauth_required' | 'revoked' | 'error'

export type ContentStatus = 'draft' | 'pending_approval' | 'approved' | 'published' | 'failed'

export type JobStatus = 'pending' | 'running' | 'done' | 'failed' | 'dead_letter'

export type Plan = 'free' | 'pro' | 'team'

// ─── OAuth ────────────────────────────────────────────────────────────────────

export interface OAuthStartInput {
  workspaceId: string
  redirectUri: string
  scopes?: string[]
  state: string
}

export interface OAuthCallbackInput {
  code: string
  state: string
  redirectUri: string
  codeVerifier: string
}

export interface TokenSet {
  accessToken: string
  refreshToken?: string
  expiresAt: Date
  scopes: string[]
  tokenType: string
}

export interface ProviderIdentity {
  providerUserId: string
  displayName: string
  email?: string
  profileUrl?: string
}

// ─── Permission Manifest ──────────────────────────────────────────────────────

export interface PermissionManifest {
  provider: Provider
  scopes: ScopeEntry[]
  reviewStatus: ReviewStatus
  requiredForMvp: boolean
  notes?: string
}

export interface ScopeEntry {
  scope: string
  purpose: string
  dataRetentionDays: number
  sensitivityLevel: 'basic' | 'sensitive' | 'restricted'
}

// ─── Connector Interface ──────────────────────────────────────────────────────

export interface Connection {
  id: string
  workspaceId: string
  provider: Provider
  providerUserId: string
  encryptedAccessToken: string
  encryptedRefreshToken?: string
  expiresAt: Date
  scopesJson: string[]
  status: ConnectionStatus
  lastError?: string
  createdAt: Date
}

/** Privacy levels TikTok có thể trả trong creator_info.privacy_level_options. */
export type TikTokPrivacyLevel =
  | 'PUBLIC_TO_EVERYONE'
  | 'MUTUAL_FOLLOW_FRIENDS'
  | 'FOLLOWER_OF_CREATOR'
  | 'SELF_ONLY'

/**
 * Lựa chọn Direct Post do chính creator chọn trên UI cho từng bài.
 * Không có mặc định privacy/interaction/disclosure/music ở tầng connector:
 * thiếu hoặc chưa xác nhận thì TikTok publish phải fail-closed.
 */
export interface TikTokPublishOptions {
  privacyLevel: TikTokPrivacyLevel
  allowComment: boolean
  allowDuet: boolean
  allowStitch: boolean
  /** Commercial content disclosure toggle (mặc định tắt trên UI). */
  commercialContent: boolean
  /** Your Brand / promotional content — chỉ khi commercialContent=true. */
  brandOrganic: boolean
  /** Branded Content / paid partnership — không được dùng với SELF_ONLY. */
  brandContent: boolean
  /** Creator đã tick Music Usage Confirmation ngay trước nút đăng. */
  musicUsageConfirmed: boolean
}

/** Kết quả chuẩn hóa từ POST /v2/post/publish/creator_info/query/. */
export interface TikTokCreatorInfo {
  creatorAvatarUrl?: string
  creatorUsername?: string
  creatorNickname?: string
  privacyLevelOptions: TikTokPrivacyLevel[]
  commentDisabled: boolean
  duetDisabled: boolean
  stitchDisabled: boolean
  maxVideoPostDurationSec?: number
}

export interface PublishInput {
  connection: Connection
  caption: string
  mediaUrls: string[]
  scheduledAt?: Date
  /** Bắt buộc khi connection.provider='tiktok' (Direct Post UX). */
  tiktok?: TikTokPublishOptions
  /**
   * Loại media đã được probe trước (song song với mediaUrls).
   * Worker điền sau khi kiểm tra content-type của từng URL; connector dùng để
   * chọn đúng tham số Instagram (image_url vs video_url + REELS). Không có thì
   * connector tự đoán theo đuôi file.
   */
  mediaKinds?: MediaKind[]
}

/** Loại media cho publish: ảnh hoặc video. */
export type MediaKind = 'image' | 'video'

const VIDEO_EXTENSIONS = new Set(['mp4', 'mov', 'm4v', 'webm'])

/**
 * Đoán loại media theo đuôi file trong URL (bỏ query string và fragment).
 * Không chắc chắn 100% — worker nên probe content-type thật qua probeMediaUrl;
 * đây chỉ là fallback nhanh phía connector.
 */
export function detectMediaKind(url: string): MediaKind {
  const clean = url.split('?')[0].split('#')[0]
  const ext = clean.slice(clean.lastIndexOf('.') + 1).toLowerCase()
  return VIDEO_EXTENSIONS.has(ext) ? 'video' : 'image'
}

export interface PublishResult {
  platformPostId: string
  url?: string
  status: 'published' | 'pending' | 'private'
  warning?: string
}
