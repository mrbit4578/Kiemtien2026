'use client'

import { useCallback, useEffect, useState } from 'react'
import { api, ApiError } from './api'
import type {
  AnalyticsOverview,
  ApiConnection,
  ApiContentItem,
  PublishQueued,
  TikTokCreatorInfo,
  TikTokPublishOptions,
  AiProviderMeta,
  AiConnectionInfo,
  ChatMessage,
  ChatResponse,
  AgentRunResponse,
  ChatSession,
  ChatSessionDetail,
  ChatHistoryMode,
  ChatHistoryMeta,
  RagDocument,
  RagQueryBody,
  RagQueryResult,
  VideoProjectSummary,
  VideoProjectDetail,
  VideoAsset,
  VideoClaim,
  VideoAiEntry,
  GateState,
  RiskResult,
  PublishReadiness,
  ComplianceState,
  ClaimCheckResult,
  MonetizationOffer,
  MonetizationModel,
  VideoEconomics,
  EconomicsSummary,
  WooStore,
  WooProductList,
} from './types'

function toMessage(err: unknown): string {
  return err instanceof ApiError ? err.message : 'Lỗi không xác định.'
}

/* ─── Analytics ─────────────────────────────────────────────── */

export function useAnalytics() {
  const [data, setData] = useState<AnalyticsOverview | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setData(await api.get<AnalyticsOverview>('/analytics/overview'))
    } catch (err) {
      // 401 đã được api.ts redirect về /settings/connections
      setError(toMessage(err))
      setData(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  return { data, loading, error, refresh }
}

/* ─── Connections ───────────────────────────────────────────── */

export function useConnections() {
  const [connections, setConnections] = useState<ApiConnection[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [unauthorized, setUnauthorized] = useState(false)

  const refresh = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setConnections(await api.get<ApiConnection[]>('/connections'))
      setUnauthorized(false)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setUnauthorized(true)
        setConnections([])
      } else {
        setError(toMessage(err))
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  /** Rút quyền: revoke token ở provider + xóa token trong DB (API thật) */
  const revoke = useCallback(
    async (id: string) => {
      await api.post<{ revoked: boolean; id: string }>(`/connections/${id}/revoke`, {})
      await refresh()
    },
    [refresh],
  )

  /** Bắt đầu OAuth: chuyển trình duyệt sang backend, backend redirect tiếp sang provider */
  const connect = useCallback((provider: string) => {
    window.location.href = api.oauthStartUrl(provider)
  }, [])

  return { connections, loading, error, unauthorized, refresh, revoke, connect }
}

/* ─── Content ───────────────────────────────────────────────── */

export interface CreateContentInput {
  caption: string
  assetUrl?: string
  /** ISO datetime string */
  scheduledAt?: string
}

export function useContent() {
  const [items, setItems] = useState<ApiContentItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setItems(await api.get<ApiContentItem[]>('/content'))
    } catch (err) {
      setError(toMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  const create = useCallback(
    async (input: CreateContentInput) => {
      const item = await api.post<ApiContentItem>('/content', input)
      await refresh()
      return item
    },
    [refresh],
  )

  const approve = useCallback(
    async (id: string, approved: boolean, note?: string) => {
      await api.post<ApiContentItem>(`/content/${id}/approve`, { approved, note })
      await refresh()
    },
    [refresh],
  )

  /**
   * Đẩy vào queue publish. Backend kiểm tra: đã approve + connection active +
   * consent hợp lệ, rồi tạo Job idempotent (worker BullMQ xử lý tiếp).
   */
  const publish = useCallback(
    async (id: string, connectionId: string, tiktok?: TikTokPublishOptions) => {
      const res = await api.post<PublishQueued>(`/content/${id}/publish`, {
        connectionId,
        ...(tiktok ? { tiktok } : {}),
      })
      await refresh()
      return res
    },
    [refresh],
  )

  /**
   * Cập nhật content: lịch đăng, link ảnh-video và/hoặc nội dung caption.
   * scheduledAt = null → xóa lịch (đăng ngay); assetUrl = null → xóa media.
   * caption = nội dung mới (backend trim + từ chối chuỗi rỗng).
   * Backend đồng bộ nextRunAt của job đang pending.
   */
  const updateContent = useCallback(
    async (id: string, input: { scheduledAt?: string | null; assetUrl?: string | null; caption?: string }) => {
      await api.patch<ApiContentItem>(`/content/${id}`, input)
      await refresh()
    },
    [refresh],
  )

  /** Thử lại job publish đã thất bại (giữ idempotency key, chạy ngay). */
  const retryPublish = useCallback(
    async (id: string, connectionId: string, tiktok?: TikTokPublishOptions) => {
      const res = await api.post<PublishQueued>(`/content/${id}/retry-publish`, {
        connectionId,
        ...(tiktok ? { tiktok } : {}),
      })
      await refresh()
      return res
    },
    [refresh],
  )

  /**
   * Upload một hoặc nhiều ảnh từ máy lên host (imgbb) → trả về danh sách
   * direct URL để gắn assetUrl (nhiều ảnh → Instagram đăng carousel).
   * Backend trả 503 nếu chưa cấu hình IMGBB_API_KEY.
   */
  const uploadImages = useCallback(async (files: File[]) => {
    const form = new FormData()
    for (const f of files) form.append('files', f)
    const res = await api.uploadFile<{ urls: string[] }>('/content/upload-image', form)
    return res.urls
  }, [])

  /**
   * Upload một hoặc vài video từ máy lên host (Cloudinary) → trả về danh sách
   * direct URL để gắn assetUrl (1 video → Instagram đăng Reels).
   * Backend trả 503 nếu chưa cấu hình CLOUDINARY_*.
   */
  const uploadVideos = useCallback(async (files: File[]) => {
    const form = new FormData()
    for (const f of files) form.append('files', f)
    const res = await api.uploadFile<{ urls: string[] }>('/content/upload-video', form)
    return res.urls
  }, [])

  /** Xóa 1 bài viết (kèm job publish liên quan). Backend từ chối nếu job đang running. */
  const removeContent = useCallback(
    async (id: string) => {
      await api.del<{ deleted: boolean }>(`/content/${id}`)
      await refresh()
    },
    [refresh],
  )

  /** Xóa nhiều bài viết (gọi tuần tự để backend xử lý từng cái + audit đầy đủ). */
  const removeMany = useCallback(
    async (ids: string[]) => {
      const failed: string[] = []
      for (const id of ids) {
        try {
          await api.del<{ deleted: boolean }>(`/content/${id}`)
        } catch {
          failed.push(id)
        }
      }
      await refresh()
      if (failed.length > 0) {
        throw new Error(`Xóa thất bại ${failed.length}/${ids.length} bài.`)
      }
    },
    [refresh],
  )

  const fetchTikTokCreatorInfo = useCallback(async (connectionId: string) => {
    return api.get<TikTokCreatorInfo>(
      `/content/tiktok/creator-info?connectionId=${encodeURIComponent(connectionId)}`,
    )
  }, [])

  return { items, loading, error, refresh, create, approve, publish, updateContent, retryPublish, fetchTikTokCreatorInfo, uploadImages, uploadVideos, removeContent, removeMany }
}

/* ─── AI Pro ─────────────────────────────────────────────────────────────── */

export function useAiProviders() {
  const [providers, setProviders] = useState<AiProviderMeta[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setProviders(await api.get<AiProviderMeta[]>('/ai/providers'))
    } catch (err) {
      setError(toMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  return { providers, loading, error, refresh }
}

export function useAiConnections() {
  const [connections, setConnections] = useState<AiConnectionInfo[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setConnections(await api.get<AiConnectionInfo[]>('/ai/connections'))
    } catch (err) {
      setError(toMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  /** Validate key ở backend rồi mã hóa & lưu. Ném ApiError với message thân thiện. */
  const connect = useCallback(
    async (provider: string, apiKey: string) => {
      const res = await api.post<AiConnectionInfo>('/ai/connections', { provider, apiKey })
      await refresh()
      return res
    },
    [refresh],
  )

  const remove = useCallback(
    async (provider: string) => {
      await api.del(`/ai/connections/${provider}`)
      await refresh()
    },
    [refresh],
  )

  return { connections, loading, error, refresh, connect, remove }
}

/* ─── Trần thời gian cho các call AI chạy dài ───────────────────────
 * Trần 20s dùng chung của api.ts chỉ đúng cho CRUD. Mọi call AI đều có thể
 * vượt xa: server cho mỗi lượt gọi provider 90s (CHAT_TIMEOUT_MS trong
 * ai.service.ts, PROVIDER_TIMEOUT_MS trong agent-loop.ts) và tự chuyển sang
 * key dự phòng khi provider chính lỗi, còn model reasoning chậm (claude-opus-5.5
 * qua UTIM…) mất 30–60s mỗi lượt. Trần quá ngắn → request bị cắt giữa chừng và
 * UI báo "Máy chủ không phản hồi kịp" trong khi backend vẫn đang chạy.
 * Các trần dưới đây tính theo giới hạn phía server, không theo provider cụ thể.
 */

/** Agent think→act→observe: tối đa 12 lượt (MAX_TURNS_CAP) × 90s + thời gian tool. */
export const AGENT_RUN_TIMEOUT_MS = 20 * 60_000

/** Một lượt chat: 90s cho provider chính + vài lượt thử key dự phòng. */
export const CHAT_REQUEST_TIMEOUT_MS = 5 * 60_000

/** RAG: embed + truy hồi + nhiều bước LLM (mỗi lần gọi provider tới 90s). */
export const RAG_QUERY_TIMEOUT_MS = 3 * 60_000

/** Sinh ảnh trong Video Studio: server chờ tối đa 180s cho mỗi ảnh. */
export const VIDEO_IMAGE_TIMEOUT_MS = 5 * 60_000

/** Voice-batch: server chặn 120s mỗi đoạn, chạy theo lô 8 đoạn. */
export const VIDEO_VOICE_TIMEOUT_MS = 6 * 60_000

/** Canva autofill: autofill 120s + chờ export 180s + tải/đăng ảnh từng trang. */
export const CANVA_TIMEOUT_MS = 8 * 60_000

/** Gửi chat tới provider đã kết nối. */
export async function sendAiChat(
  provider: string,
  messages: ChatMessage[],
  model?: string,
  timeoutMs?: number,
): Promise<ChatResponse> {
  // Chỉ gửi role+content: các meta UI (agentMeta/ragMeta) khiến provider
  // validate schema strict (ExperientialLabs) báo lỗi "property ... should not exist".
  const clean = messages.map((m) => ({ role: m.role, content: m.content }))
  return api.post<ChatResponse>('/ai/chat', { provider, messages: clean, model }, undefined, timeoutMs)
}

/** Chạy agent think→act→observe qua provider đã kết nối. */
export async function sendAgentRun(
  provider: string,
  messages: ChatMessage[],
  model?: string,
  opts?: {
    maxTurns?: number
    tools?: string[]
    maxTokens?: number
    outputMode?: 'content' | 'json'
    /** huỷ request đang bay (nút Huỷ) — tránh UI kẹt chờ */
    signal?: AbortSignal
    /** trần thời gian riêng (ms) — bỏ trống dùng mặc định 20s của api.ts */
    timeoutMs?: number
  },
): Promise<AgentRunResponse> {
  // Chỉ gửi role+content — xem chú thích ở sendAiChat.
  const clean = messages.map((m) => ({ role: m.role, content: m.content }))
  const { signal, timeoutMs, ...body } = opts ?? {}
  return api.post<AgentRunResponse>(
    '/ai/agent/run',
    { provider, messages: clean, model, ...body },
    signal,
    timeoutMs,
  )
}

/* ─── Nhật ký chat AI Pro ─────────────────────────────────────────── */

export async function listChatSessions(): Promise<ChatSession[]> {
  return api.get<ChatSession[]>('/ai/chat/sessions')
}

export async function createChatSession(body: {
  provider: string
  model?: string
  mode?: ChatHistoryMode
  title?: string
}): Promise<ChatSession> {
  return api.post<ChatSession>('/ai/chat/sessions', body)
}

export async function getChatSession(id: string): Promise<ChatSessionDetail> {
  return api.get<ChatSessionDetail>(`/ai/chat/sessions/${id}`)
}

export async function appendChatMessages(
  id: string,
  messages: Array<{ role: 'user' | 'assistant' | 'system'; content: string; meta?: ChatHistoryMeta }>,
): Promise<{ ok: boolean; title: string; messages: Array<{ id: string; role: string; createdAt: string }> }> {
  return api.post(`/ai/chat/sessions/${id}/messages`, { messages })
}

export async function renameChatSession(id: string, title: string): Promise<ChatSession> {
  return api.patch<ChatSession>(`/ai/chat/sessions/${id}`, { title })
}

export async function deleteChatSession(id: string): Promise<{ ok: boolean }> {
  return api.del(`/ai/chat/sessions/${id}`)
}

export async function deleteChatMessage(
  sessionId: string,
  messageId: string,
): Promise<{ ok: boolean }> {
  return api.del(`/ai/chat/sessions/${sessionId}/messages/${messageId}`)
}

export async function clearAllChatSessions(): Promise<{
  ok: boolean
  deletedSessions: number
  deletedMessages: number
}> {
  return api.del('/ai/chat/sessions')
}

/* ─── RAG / Kho tri thức ───────────────────────────────────────────── */

export function useRagDocuments() {
  const [documents, setDocuments] = useState<RagDocument[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setDocuments(await api.get<RagDocument[]>('/rag/documents'))
    } catch (err) {
      // 401 đã được api.ts redirect về /login
      setError(toMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  return { documents, loading, error, refresh }
}

export type RagUploadInput =
  | { file: File }
  | { text: string; title: string }
  | { url: string; title?: string }

/** Tải tài liệu lên kho tri thức. File → multipart, còn lại → JSON. */
export async function uploadRagDocument(input: RagUploadInput): Promise<RagDocument> {
  if ('file' in input) {
    const form = new FormData()
    form.append('file', input.file)
    return api.uploadFile<RagDocument>('/rag/documents', form)
  }
  return api.post<RagDocument>('/rag/documents', input)
}

/** Xóa tài liệu khỏi kho tri thức. */
export async function deleteRagDocument(id: string): Promise<{ ok: boolean }> {
  return api.del<{ ok: boolean }>(`/rag/documents/${id}`)
}

/** Hỏi đáp trên kho tri thức với 1 trong 5 kiến trúc RAG. */
export async function queryRag(
  body: RagQueryBody,
  timeoutMs?: number,
): Promise<RagQueryResult> {
  return api.post<RagQueryResult>('/rag/query', body, undefined, timeoutMs)
}

/* ─── Video Faceless ───────────────────────────────────────────── */

export function useVideoProjects() {
  const [projects, setProjects] = useState<VideoProjectSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setProjects(await api.get<VideoProjectSummary[]>('/video/projects'))
    } catch (err) {
      setError(toMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  const create = useCallback(
    async (input: { title: string; series?: string; viralSourceUrl?: string }) => {
      const p = await api.post<VideoProjectSummary>('/video/projects', input)
      await refresh()
      return p
    },
    [refresh],
  )

  const remove = useCallback(
    async (id: string) => {
      await api.del(`/video/projects/${id}`)
      await refresh()
    },
    [refresh],
  )

  return { projects, loading, error, refresh, create, remove }
}

export interface VideoPresetSummary {
  id: string
  name: string
  tagline: string
  keyframeCount: number
  phaseCount: number
  durations: { id: string; label: string; shotCount: number; secondsPerKeyframe: number }[]
  placeholders: { key: string; label: string; hint: string; example: string }[]
}

export async function listVideoPresets(): Promise<VideoPresetSummary[]> {
  return api.get<VideoPresetSummary[]>('/video/presets')
}

export async function createVideoProjectFromPreset(input: {
  presetId: string
  title?: string
  series?: string
  boiCanh: string
  vatNeo: string
  kienTruc: string
  chu?: string
  duration?: 'short' | 'long'
}): Promise<{ projectId: string; presetId: string; duration: string; shotCount: number }> {
  return api.post('/video/projects/from-preset', input)
}

export async function getVideoProject(id: string): Promise<VideoProjectDetail> {
  return api.get<VideoProjectDetail>(`/video/projects/${id}`)
}

export async function updateVideoProject(
  id: string,
  patch: Partial<VideoProjectDetail>,
): Promise<VideoProjectDetail> {
  return api.patch<VideoProjectDetail>(`/video/projects/${id}`, patch)
}

export async function updateVideoGates(
  id: string,
  gates: Record<string, GateState>,
): Promise<{ ok: boolean; gatesJson: string | null }> {
  return api.patch(`/video/projects/${id}/gates`, { gates })
}

export async function scoreVideoRisk(
  id: string,
  input: { c: number; p: number; l: number; a: number; m: number; h: number; a4NoConsent?: boolean; criticalHealthClaimUnverified?: boolean },
): Promise<RiskResult> {
  return api.post<RiskResult>(`/video/projects/${id}/risk-score`, input)
}

export async function getVideoReadiness(id: string): Promise<PublishReadiness> {
  return api.get<PublishReadiness>(`/video/projects/${id}/readiness`)
}

/** Đấu nối Director Studio: lấy video brief chuẩn (.md) mapping từ kịch bản. */
export async function getDirectorBrief(
  id: string,
): Promise<{ filename: string; markdown: string; warnings: string[] }> {
  return api.get<{ filename: string; markdown: string; warnings: string[] }>(
    `/video/projects/${id}/director-brief`,
  )
}

export async function sendVideoToContentStudio(id: string): Promise<{ ok: boolean; contentItemId: string }> {
  return api.post(`/video/projects/${id}/to-content-studio`)
}

/** Tạo dự án Video Faceless mới (dùng cho mapping từ trang ngách). */
export async function createVideoProject(input: {
  title: string
  series?: string
  viralSourceUrl?: string
}): Promise<VideoProjectSummary> {
  return api.post<VideoProjectSummary>('/video/projects', input)
}

export async function addVideoAsset(
  projectId: string,
  input: { name: string; assetType: string; sourceUrl?: string; owner?: string; rightsBasis: string; scope?: string; proof?: string },
): Promise<VideoAsset> {
  return api.post<VideoAsset>(`/video/projects/${projectId}/assets`, input)
}

export async function setVideoAssetStatus(
  projectId: string,
  assetId: string,
  status: string,
): Promise<VideoAsset> {
  return api.patch<VideoAsset>(`/video/projects/${projectId}/assets/${assetId}`, { status })
}

export async function deleteVideoAsset(projectId: string, assetId: string): Promise<{ ok: boolean }> {
  return api.del(`/video/projects/${projectId}/assets/${assetId}`)
}

export async function addVideoClaim(
  projectId: string,
  input: { claimText: string; claimType: string; riskLevel: string; primarySource?: string; secondarySource?: string; confidence: string; evidenceExcerpt?: string; sceneRef?: string; scriptCode?: string },
): Promise<VideoClaim> {
  return api.post<VideoClaim>(`/video/projects/${projectId}/claims`, input)
}

/** Quét claim ledger theo quy tắc ghi nhãn (playbook chương 06/07). */
export async function getVideoClaimCheck(projectId: string): Promise<ClaimCheckResult> {
  return api.get<ClaimCheckResult>(`/video/projects/${projectId}/claim-check`)
}

/** Checklist tuân thủ xuất bản (playbook chương 09). */
export async function getVideoCompliance(projectId: string): Promise<ComplianceState | null> {
  return api.get<ComplianceState | null>(`/video/projects/${projectId}/compliance`)
}

export async function setVideoCompliance(
  projectId: string,
  input: { aiLabelRequired: boolean; aiLabelApplied: boolean; commercialDisclosureRequired: boolean; commercialDisclosureApplied: boolean; musicRights: string; musicNote?: string },
): Promise<ComplianceState> {
  return api.post<ComplianceState>(`/video/projects/${projectId}/compliance`, input)
}

/* ─── MMO: cơ chế thu nhập + kinh tế video (playbook chương 04/05) ─── */

export async function getMmoModels(): Promise<MonetizationModel[]> {
  return api.get<MonetizationModel[]>('/mmo/models')
}

export async function listMmoOffers(projectId?: string): Promise<MonetizationOffer[]> {
  return api.get<MonetizationOffer[]>(`/mmo/offers${projectId ? `?projectId=${encodeURIComponent(projectId)}` : ''}`)
}

export async function createMmoOffer(
  input: { projectId?: string; nicheSlug?: string; model: string; title: string; commissionAmount?: number; payoutTerms?: string; verified?: boolean; note?: string },
): Promise<MonetizationOffer> {
  return api.post<MonetizationOffer>('/mmo/offers', input)
}

export async function updateMmoOffer(
  id: string,
  input: Partial<{ title: string; commissionAmount: number; payoutTerms: string; verified: boolean; status: string; note: string }>,
): Promise<MonetizationOffer> {
  return api.patch<MonetizationOffer>(`/mmo/offers/${id}`, input)
}

export async function deleteMmoOffer(id: string): Promise<{ ok: boolean }> {
  return api.del(`/mmo/offers/${id}`)
}

export async function getVideoEconomics(projectId: string): Promise<VideoEconomics | null> {
  return api.get<VideoEconomics | null>(`/mmo/economics/${projectId}`)
}

export async function upsertVideoEconomics(
  projectId: string,
  input: Record<string, number | boolean | string | null | undefined>,
): Promise<VideoEconomics> {
  return api.put<VideoEconomics>(`/mmo/economics/${projectId}`, input)
}

export async function getEconomicsSummary(projectId: string): Promise<EconomicsSummary> {
  return api.get<EconomicsSummary>(`/mmo/economics/${projectId}/summary`)
}

export async function setVideoClaimStatus(
  projectId: string,
  claimId: string,
  status: string,
): Promise<VideoClaim> {
  return api.patch<VideoClaim>(`/video/projects/${projectId}/claims/${claimId}`, { status })
}

export async function deleteVideoClaim(projectId: string, claimId: string): Promise<{ ok: boolean }> {
  return api.del(`/video/projects/${projectId}/claims/${claimId}`)
}

export async function addVideoAiEntry(
  projectId: string,
  input: { assetName: string; tool: string; inputSource?: string; outputUse?: string; category: string; realPerson?: boolean; consentStatus?: string },
): Promise<VideoAiEntry> {
  return api.post<VideoAiEntry>(`/video/projects/${projectId}/ai-entries`, input)
}

export async function setVideoAiLabel(
  projectId: string,
  entryId: string,
  labelApplied: boolean,
): Promise<VideoAiEntry> {
  return api.patch<VideoAiEntry>(`/video/projects/${projectId}/ai-entries/${entryId}`, { labelApplied })
}

export async function deleteVideoAiEntry(projectId: string, entryId: string): Promise<{ ok: boolean }> {
  return api.del(`/video/projects/${projectId}/ai-entries/${entryId}`)
}

/* ─── Mapping AI → Video Faceless ─────────────────────────────────── */

/** Sinh tiêu đề project từ dòng HOOK đầu caption (tối đa 80 ký tự). */
export function videoTitleFromCaption(caption: string, fallback = 'Video từ AI'): string {
  const firstLine = caption
    .split('\n')
    .map((l) => l.trim())
    .find((l) => l.length > 0)
  if (!firstLine) return fallback
  return firstLine.length > 80 ? firstLine.slice(0, 77) + '…' : firstLine
}

export interface VideoFromAgentInput {
  title?: string
  script?: string
  caption: string
  publishNotes?: string
  viralSourceUrl?: string
}

/**
 * Tạo VideoProject từ kết quả agent/chat: tạo project → nạp script + caption →
 * chuyển stage sang 'script'. Trả về id để điều hướng sang /video-faceless?project=<id>.
 */
export async function createVideoProjectFromAgent(input: VideoFromAgentInput): Promise<string> {
  const title = (input.title?.trim() || videoTitleFromCaption(input.caption))
  const project = await api.post<VideoProjectSummary>('/video/projects', { title })
  await api.patch(`/video/projects/${project.id}`, {
    script: input.script || '',
    caption: input.caption,
    publishNotes: input.publishNotes || '',
    viralSourceUrl: input.viralSourceUrl || '',
    stage: 'script',
  })
  return project.id
}

export interface AutoBuildResult {
  projectId: string
  title: string
  provider: string
  model: string
  claimCount: number
  riskScore: number
  riskDecision: string
}

/**
 * Auto-build: gửi nội dung nguồn lên server — AI phân tích theo đúng quy chuẩn
 * pipeline faceless (G0 originality, claim guardrails, 3-block contract) rồi tự
 * điền đầy đủ: brief, góc, kịch bản, caption, claim ledger, AI register,
 * risk score. Trả về kết quả để điều hướng sang /video-faceless?project=<id>.
 */
export async function autoBuildVideoProjectFromSource(input: {
  content: string
  providerId?: string
  model?: string
}): Promise<AutoBuildResult> {
  return api.post<AutoBuildResult>(
    '/video/projects/auto-build',
    {
      content: input.content,
      providerId: input.providerId || undefined,
      model: input.model || undefined,
    },
    undefined,
    CHAT_REQUEST_TIMEOUT_MS,
  )
}

/* ─── WooCommerce ───────────────────────────────────────────── */

export function useWooStores() {
  const [stores, setStores] = useState<WooStore[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setStores(await api.get<WooStore[]>('/woocommerce'))
    } catch (err) {
      setError(toMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  return { stores, loading, error, refresh }
}

export async function connectWooStore(body: { storeUrl: string; consumerKey: string; consumerSecret: string }) {
  return api.post<WooStore>('/woocommerce/connect', body)
}

export async function testWooStore(id: string) {
  return api.post<WooStore>(`/woocommerce/${id}/test`)
}

export async function disconnectWooStore(id: string) {
  return api.del<{ ok: boolean }>(`/woocommerce/${id}`)
}

export async function listWooProducts(id: string, params: { search?: string; page?: number; perPage?: number } = {}) {
  const qs = new URLSearchParams()
  if (params.search) qs.set('search', params.search)
  if (params.page) qs.set('page', String(params.page))
  if (params.perPage) qs.set('perPage', String(params.perPage))
  const suffix = qs.toString() ? `?${qs}` : ''
  return api.get<WooProductList>(`/woocommerce/${id}/products${suffix}`)
}

/* ─── Ngách đã dùng + thuật toán trộn ─────────────────────────────── */

export interface UsedNiche {
  slug: string
  label: string
  category?: string
  status?: string
}

export interface MixedNiche {
  id?: string
  label: string
  score?: number
  category?: string
  rationale?: string
  roi?: string
  commission?: string
  trafficStrategy?: string
  recommendedModel?: string
  tosCaution?: string
  suggestedLinks?: string[]
  mixScore: number
  mixDetail: { base: number; novelty: number; exploration: number; feedbackBoost: number }
}

export interface MixResult {
  picked: MixedNiche[]
  rejected: Array<{ candidate: unknown; reason: string; reasonDetail: string }>
}

/** Danh sách ngách đã dùng — để loại trừ khi quét. */
export async function fetchUsedNiches(): Promise<UsedNiche[]> {
  return api.get<UsedNiche[]>('/niches/used')
}

/** Đánh dấu ngách đã chọn/dùng — từ đó không bao giờ đề xuất lại. */
export async function markNicheUsed(body: {
  slug: string
  label: string
  category?: string
  score?: number
  rationale?: string
  source?: string
}): Promise<UsedNiche> {
  return api.post<UsedNiche>('/niches/used', body)
}

/** Bỏ đánh dấu — cho phép đề xuất lại nếu đổi ý. */
export async function unmarkNicheUsed(slug: string): Promise<{ ok: boolean }> {
  return api.del<{ ok: boolean }>(`/niches/used/${encodeURIComponent(slug)}`)
}

/** Ghi nhận kết quả dùng ngách (kaizen). */
export async function recordNicheFeedback(
  slug: string,
  body: { status?: string; feedback?: string; outcome?: number },
): Promise<UsedNiche> {
  return api.patch<UsedNiche>(`/niches/used/${encodeURIComponent(slug)}`, body)
}

/** Trộn + lọc danh sách AI đề xuất theo ngữ cảnh đã dùng (server-side). */
export async function mixNiches(
  candidates: unknown[],
  k = 10,
  opts: { lambda?: number; topicCap?: number } = {},
): Promise<MixResult> {
  return api.post<MixResult>('/niches/mix', {
    candidates,
    k,
    lambda: opts.lambda ?? 0.55,
    topicCap: opts.topicCap ?? 2,
  })
}

/**
 * Thay thế ngách vừa chọn: backend đánh dấu đã dùng (không còn là ưu tiên)
 * và trả về 1 ngách backfill tốt nhất từ pool dự phòng.
 */
export async function replaceNiche(body: {
  pickedSlug: string
  pickedLabel: string
  pickedCategory?: string
  pickedScore?: number
  pickedRationale?: string
  pool: unknown[]
  visibleSlugs: string[]
}): Promise<{ backfill: MixedNiche | null; rejectedCount: number }> {
  return api.post<{ backfill: MixedNiche | null; rejectedCount: number }>('/niches/replace', body)
}

/** Chuẩn hóa slug ngách phía client — khớp logic backend normalizeSlug. */
export function slugifyNiche(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
}
