'use client'

import React, { useState, useMemo } from 'react'
import {
  CalendarClock,
  Plus,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Send,
  ShieldCheck,
  Layers,
  Sparkles,
  Filter,
  Pencil,
  PenLine,
  Trash2,
} from 'lucide-react'

// TODO (backend): model ContentItem hiện chưa có các trường mà UI đang hiển thị:
//   - `title` (tạm dùng dòng đầu của caption)
//   - `channels` / kênh đích (tạm để trống)
//   - `affiliateProduct`, `commission` (tạm hiển thị '—')
// Khi backend bổ sung field, cập nhật toUiItem() bên dưới — không bịa dữ liệu.

export interface ContentItem {
  id: string
  title: string
  caption: string
  channels: ('tiktok' | 'instagram' | 'meta' | 'youtube')[]
  scheduledAt: string
  /** ISO gốc (null = không lên lịch) — dùng để sửa lịch, hiển thị dùng `scheduledAt` */
  scheduledAtIso: string | null
  /** Link ảnh/video (Instagram bắt buộc) */
  assetUrl: string | null
  status: 'draft' | 'pending_approval' | 'approved' | 'published' | 'failed'
  /** Lỗi publish mới nhất (nếu job thất bại) */
  lastError: string | null
  /** connectionId của job mới nhất — dùng cho nút Thử lại */
  lastJobConnectionId: string | null
  affiliateProduct?: string
  commission: string
}

import { useSession } from '../context/SessionContext'
import { useContent, useConnections } from '../lib/hooks'
import type { ApiContentItem, TikTokCreatorInfo, TikTokPrivacyLevel, TikTokPublishOptions } from '../lib/types'

const DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE === 'true'

/** Map status backend (status + approvalStatus) về status hiển thị của UI */
function toUiStatus(a: ApiContentItem): ContentItem['status'] {
  if (a.status === 'published') return 'published'
  if (a.status === 'failed') return 'failed'
  if (a.approvalStatus === 'approved') return 'approved'
  if (a.status === 'draft' && a.approvalStatus === 'pending') return 'pending_approval'
  return 'draft'
}

function formatDateTime(iso: string | null): string {
  if (!iso) return 'Chưa lên lịch'
  try {
    return new Date(iso).toLocaleString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return iso
  }
}

function toUiItem(a: ApiContentItem): ContentItem {
  const firstLine =
    a.caption
      .split('\n')
      .map((s) => s.trim())
      .find(Boolean) ?? '(Không tiêu đề)'
  const latestJob = a.jobs?.[0]
  return {
    id: a.id,
    title: firstLine.slice(0, 80),
    caption: a.caption,
    channels: [],
    scheduledAt: formatDateTime(a.scheduledAt),
    scheduledAtIso: a.scheduledAt,
    assetUrl: a.assetUrl,
    status: toUiStatus(a),
    lastError: a.status === 'failed' ? latestJob?.lastError ?? 'Đăng thất bại (không rõ lỗi).' : null,
    lastJobConnectionId: latestJob?.connectionId ?? null,
    affiliateProduct: '—',
    commission: '—',
  }
}

export function ContentStudio() {
  const { sessionData, currentStep, startAutoPilot } = useSession()
  const { items, loading, error, create, approve, publish, updateContent, retryPublish, fetchTikTokCreatorInfo, uploadImages, uploadVideos, removeContent, removeMany } = useContent()
  const { connections } = useConnections()
  const activeConnections = useMemo(
    () => connections.filter((c) => c.status === 'active'),
    [connections],
  )
  // Canva là công cụ thiết kế (sản xuất nội dung), không phải mạng xã hội —
  // connector không có publish() nên ẩn khỏi dropdown chọn kênh đăng.
  const publishableConnections = useMemo(
    () => activeConnections.filter((c) => c.provider !== 'canva'),
    [activeConnections],
  )

  const [activeFilter, setActiveFilter] = useState<string>('all')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newCaption, setNewCaption] = useState('')
  const [newAssetUrl, setNewAssetUrl] = useState('')
  const [newProduct, setNewProduct] = useState('')
  // Mặc định "Đăng ngay" — không lên lịch; bật tắt để chọn giờ cụ thể.
  const [publishNow, setPublishNow] = useState(true)
  const [newScheduled, setNewScheduled] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [opError, setOpError] = useState<string | null>(null)
  const [opOk, setOpOk] = useState<string | null>(null)
  // connection được chọn cho mỗi bài viết khi publish (mặc định: connection active đầu tiên)
  const [publishConn, setPublishConn] = useState<Record<string, string>>({})
  // Sửa lịch/media ngay trên thẻ bài viết: id đang sửa + chế độ (ngay/lên lịch) + giá trị
  const [editingScheduleId, setEditingScheduleId] = useState<string | null>(null)
  const [schedMode, setSchedMode] = useState<'now' | 'scheduled'>('now')
  const [schedValue, setSchedValue] = useState('')
  const [assetUrlValue, setAssetUrlValue] = useState('')
  // Chọn nhiều bài để xóa hàng loạt
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  // Sửa nội dung caption ngay trên thẻ bài viết: id đang sửa + bản nháp
  const [editingCaptionId, setEditingCaptionId] = useState<string | null>(null)
  const [captionDraft, setCaptionDraft] = useState('')
  // TikTok Direct Post UX theo từng bài: privacy để trống (creator tự chọn),
  // interaction/disclosure/music đều tắt/chưa xác nhận mặc định.
  type TikTokDraft = Omit<TikTokPublishOptions, 'privacyLevel'> & { privacyLevel: TikTokPrivacyLevel | '' }
  const emptyTikTokDraft = (): TikTokDraft => ({
    privacyLevel: '',
    allowComment: false,
    allowDuet: false,
    allowStitch: false,
    commercialContent: false,
    brandOrganic: false,
    brandContent: false,
    musicUsageConfirmed: false,
  })
  const [tiktokDrafts, setTiktokDrafts] = useState<Record<string, TikTokDraft>>({})
  const [tiktokCreators, setTiktokCreators] = useState<Record<string, TikTokCreatorInfo>>({})
  const [tiktokCreatorLoading, setTiktokCreatorLoading] = useState<Record<string, boolean>>({})

  /** Mở editor sửa lịch/media cho một bài viết, prefill theo dữ liệu hiện tại */
  const openScheduleEditor = (post: ContentItem) => {
    setEditingScheduleId(post.id)
    if (post.scheduledAtIso) {
      setSchedMode('scheduled')
      const d = new Date(post.scheduledAtIso)
      const pad = (n: number) => String(n).padStart(2, '0')
      setSchedValue(
        `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`,
      )
    } else {
      setSchedMode('now')
      setSchedValue('')
    }
    setAssetUrlValue(post.assetUrl ?? '')
  }

  /** Lưu lịch + media mới: 'now' → scheduledAt = null (đăng ngay), backend đồng bộ job pending */
  const handleSaveSchedule = (id: string) => {
    const scheduledAt = schedMode === 'now' || !schedValue ? null : new Date(schedValue).toISOString()
    const assetUrl = assetUrlValue.trim() ? assetUrlValue.trim() : null
    if (DEMO_MODE) {
      setDemoPosts((prev) =>
        prev.map((p) =>
          p.id === id
            ? {
                ...p,
                scheduledAt: scheduledAt ? formatDateTime(scheduledAt) : 'Đăng ngay',
                scheduledAtIso: scheduledAt,
                assetUrl,
              }
            : p,
        ),
      )
      setEditingScheduleId(null)
      return
    }
    runOp(
      id,
      () => updateContent(id, { scheduledAt, assetUrl }),
      scheduledAt ? 'Đã cập nhật lịch đăng.' : 'Đã chuyển sang Đăng ngay — đẩy lên queue là đăng luôn.',
    ).then(() => setEditingScheduleId(null))
  }

  /** Mở editor sửa nội dung caption, prefill theo dữ liệu hiện tại */
  const openCaptionEditor = (post: ContentItem) => {
    setEditingCaptionId(post.id)
    setCaptionDraft(post.caption)
    // Đóng editor lịch nếu đang mở để tránh 2 editor cùng lúc
    setEditingScheduleId(null)
  }

  /** Lưu caption mới (backend trim + từ chối chuỗi rỗng, tối đa 10000 ký tự) */
  const handleSaveCaption = (id: string) => {
    const caption = captionDraft.trim()
    if (!caption) {
      setOpError('Nội dung bài viết không được để trống.')
      return
    }
    if (DEMO_MODE) {
      const firstLine = caption.split('\n').map((s) => s.trim()).find(Boolean) ?? '(Không tiêu đề)'
      setDemoPosts((prev) =>
        prev.map((p) => (p.id === id ? { ...p, caption, title: firstLine.slice(0, 80) } : p)),
      )
      setEditingCaptionId(null)
      return
    }
    runOp(id, () => updateContent(id, { caption }), 'Đã cập nhật nội dung bài viết.').then(() =>
      setEditingCaptionId(null),
    )
  }

  const selectedConnection = (post: ContentItem) =>
    publishableConnections.find(
      (c) => c.id === (publishConn[post.id] ?? post.lastJobConnectionId ?? publishableConnections[0]?.id),
    )

  const loadTikTokCreator = async (post: ContentItem) => {
    const connection = selectedConnection(post)
    if (!connection || connection.provider !== 'tiktok') return
    setTiktokCreatorLoading((prev) => ({ ...prev, [post.id]: true }))
    setOpError(null)
    try {
      const info = await fetchTikTokCreatorInfo(connection.id)
      setTiktokCreators((prev) => ({ ...prev, [post.id]: info }))
      // Không tự chọn privacy; chỉ bỏ lựa chọn cũ nếu TikTok không còn cho phép.
      setTiktokDrafts((prev) => {
        const draft = prev[post.id] ?? emptyTikTokDraft()
        return {
          ...prev,
          [post.id]: {
            ...draft,
            privacyLevel:
              draft.privacyLevel && info.privacyLevelOptions.includes(draft.privacyLevel)
                ? draft.privacyLevel
                : '',
            allowComment: info.commentDisabled ? false : draft.allowComment,
            allowDuet: info.duetDisabled ? false : draft.allowDuet,
            allowStitch: info.stitchDisabled ? false : draft.allowStitch,
          },
        }
      })
    } catch (err) {
      setOpError(err instanceof Error ? err.message : 'Không tải được thông tin creator TikTok.')
    } finally {
      setTiktokCreatorLoading((prev) => ({ ...prev, [post.id]: false }))
    }
  }

  const tikTokOptionsFor = (post: ContentItem): TikTokPublishOptions | null => {
    const draft = tiktokDrafts[post.id]
    const creator = tiktokCreators[post.id]
    if (!draft?.privacyLevel || !creator?.privacyLevelOptions.includes(draft.privacyLevel)) return null
    if (!draft.musicUsageConfirmed) return null
    if (draft.commercialContent && !draft.brandOrganic && !draft.brandContent) return null
    if (draft.brandContent && draft.privacyLevel === 'SELF_ONLY') return null
    return { ...draft, privacyLevel: draft.privacyLevel }
  }

  const updateTikTokDraft = (postId: string, patch: Partial<TikTokDraft>) => {
    setTiktokDrafts((prev) => {
      const draft = { ...(prev[postId] ?? emptyTikTokDraft()), ...patch }
      if (!draft.commercialContent) {
        draft.brandOrganic = false
        draft.brandContent = false
      }
      if (draft.privacyLevel === 'SELF_ONLY') draft.brandContent = false
      return { ...prev, [postId]: draft }
    })
  }

  /** Thử lại job publish đã thất bại (dùng connection của job cũ, fallback connection đang chọn) */
  const handleRetryPublish = (post: ContentItem) => {
    const connectionId = post.lastJobConnectionId ?? publishConn[post.id] ?? publishableConnections[0]?.id
    if (!connectionId) {
      setOpError('Chưa có connection nào để thử lại.')
      return
    }
    const connection = publishableConnections.find((c) => c.id === connectionId)
    const tiktok = connection?.provider === 'tiktok' ? tikTokOptionsFor(post) : undefined
    if (connection?.provider === 'tiktok' && !tiktok) {
      setOpError('Hãy tải thông tin creator TikTok, tự chọn mức riêng tư/disclosure và xác nhận nhạc trước khi thử lại.')
      return
    }
    runOp(post.id, () => retryPublish(post.id, connectionId, tiktok ?? undefined), 'Đã đưa job vào queue — worker sẽ thử lại ngay.')
  }

  // Upload ảnh: null = rảnh, 'editor' = đang upload trong editor sửa bài, 'create' = trong modal tạo bài
  const [uploading, setUploading] = useState<null | 'editor' | 'create' | 'editor-video' | 'create-video'>(null)

  /**
   * Chọn một hoặc nhiều file ảnh từ máy → upload lên host → điền các direct
   * URL (mỗi dòng một link) vào ô link ảnh. Nhiều ảnh → Instagram đăng carousel.
   * `target`: 'editor' điền vào editor sửa bài, 'create' điền vào modal tạo bài.
   */
  const handleImageFile = async (fileList: FileList | null | undefined, target: 'editor' | 'create') => {
    const files = Array.from(fileList ?? []).filter((f) => f.type.startsWith('image/'))
    if (files.length === 0) {
      setOpError('Chỉ nhận file ảnh (JPG/PNG/WebP).')
      return
    }
    setUploading(target)
    setOpError(null)
    try {
      const urls = await uploadImages(files)
      const joined = urls.join('\n')
      if (target === 'editor') setAssetUrlValue(joined)
      else setNewAssetUrl(joined)
      setOpOk(`Đã tải lên ${urls.length} ảnh — link đã được điền vào ô${urls.length > 1 ? ' (đăng carousel)' : ''}.`)
    } catch (err) {
      setOpError(err instanceof Error ? err.message : 'Tải ảnh lên thất bại.')
    } finally {
      setUploading(null)
    }
  }

  /**
   * Upload video từ máy lên Cloudinary → điền direct URL (mỗi dòng một link)
   * vào ô link. 1 video → Instagram đăng Reels / TikTok đăng video.
   * `target`: 'editor-video' điền vào editor sửa bài, 'create-video' điền vào modal tạo bài.
   */
  const handleVideoFile = async (fileList: FileList | null | undefined, target: 'editor-video' | 'create-video') => {
    const files = Array.from(fileList ?? []).filter((f) => f.type.startsWith('video/'))
    if (files.length === 0) {
      setOpError('Chỉ nhận file video (MP4/WebM, tối đa 100MB mỗi video).')
      return
    }
    setUploading(target)
    setOpError(null)
    try {
      const urls = await uploadVideos(files)
      const joined = urls.join('\n')
      if (target === 'editor-video') setAssetUrlValue(joined)
      else setNewAssetUrl(joined)
      setOpOk(`Đã tải lên ${urls.length} video — link đã được điền vào ô.`)
    } catch (err) {
      setOpError(err instanceof Error ? err.message : 'Tải video lên thất bại.')
    } finally {
      setUploading(null)
    }
  }

  // ─── DEMO MODE: giữ hành vi giả lập cũ (auto-inject Session #1) ───
  const [demoPosts, setDemoPosts] = useState<ContentItem[]>([])
  React.useEffect(() => {
    if (!DEMO_MODE) return
    if (sessionData.scriptContent) {
      setDemoPosts([
        {
          id: 'session_1_post',
          title: `Phiên #1: ${sessionData.campaignName}`,
          caption: sessionData.scriptContent,
          channels: ['tiktok', 'instagram', 'youtube'],
          scheduledAt: sessionData.scheduledTime,
          scheduledAtIso: null,
          assetUrl: null,
          status: currentStep >= 4 ? 'approved' : 'pending_approval',
          lastError: null,
          lastJobConnectionId: null,
          affiliateProduct: sessionData.targetProduct,
          commission: `${sessionData.commissionRate} (+${sessionData.commissionPerSale.toLocaleString('vi-VN')}₫/đơn)`,
        },
      ])
    } else {
      setDemoPosts([])
    }
  }, [sessionData.scriptContent, sessionData.campaignName, sessionData.scheduledTime, sessionData.targetProduct, sessionData.commissionRate, sessionData.commissionPerSale, currentStep])

  // ─── Mode thường: dữ liệu thật từ GET /content ───
  const apiPosts = useMemo(() => items.map(toUiItem), [items])
  const posts = DEMO_MODE ? demoPosts : apiPosts

  const runOp = async (id: string, fn: () => Promise<unknown>, okMsg: string) => {
    setBusyId(id)
    setOpError(null)
    setOpOk(null)
    try {
      await fn()
      setOpOk(okMsg)
    } catch (err) {
      setOpError(err instanceof Error ? err.message : 'Thao tác thất bại.')
    } finally {
      setBusyId(null)
    }
  }

  const handleApprove = (id: string) => {
    if (DEMO_MODE) {
      setDemoPosts((prev) => prev.map((p) => (p.id === id ? { ...p, status: 'approved' } : p)))
      return
    }
    // POST /content/:id/approve — backend đổi approvalStatus, ghi audit log
    runOp(id, () => approve(id, true), 'Đã phê duyệt nội dung.')
  }

  const handlePublish = (id: string) => {
    if (DEMO_MODE) {
      setDemoPosts((prev) => prev.map((p) => (p.id === id ? { ...p, status: 'published' } : p)))
      return
    }
    const post = posts.find((p) => p.id === id)
    const connectionId = post ? selectedConnection(post)?.id : publishConn[id] ?? publishableConnections[0]?.id
    if (!connectionId) {
      setOpError('Chưa có tài khoản nào đang kết nối. Hãy kết nối OAuth trước khi publish.')
      return
    }
    const connection = publishableConnections.find((c) => c.id === connectionId)
    const tiktok = connection?.provider === 'tiktok' && post ? tikTokOptionsFor(post) : undefined
    if (connection?.provider === 'tiktok' && !tiktok) {
      setOpError('Hãy tải thông tin creator TikTok, tự chọn mức riêng tư/disclosure và xác nhận nhạc trước khi đăng.')
      return
    }
    // POST /content/:id/publish — backend kiểm tra approve + consent, tạo Job idempotent
    runOp(
      id,
      () => publish(id, connectionId, tiktok ?? undefined).then((r) => r),
      'Đã đẩy vào queue publish (job đang chờ worker xử lý).',
    )
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newTitle.trim()) return

    if (DEMO_MODE) {
      const newPost: ContentItem = {
        id: `cnt_${Date.now()}`,
        title: newTitle,
        caption: newCaption,
        channels: ['tiktok', 'instagram'],
        scheduledAt: publishNow
          ? 'Đăng ngay'
          : newScheduled
            ? new Date(newScheduled).toLocaleString('vi-VN', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })
            : 'Chưa lên lịch',
        scheduledAtIso: publishNow || !newScheduled ? null : new Date(newScheduled).toISOString(),
        assetUrl: newAssetUrl.trim() || null,
        status: 'pending_approval',
        lastError: null,
        lastJobConnectionId: null,
        affiliateProduct: newProduct || 'Sản phẩm tiếp thị',
        commission: '15% - 30%',
      }
      setDemoPosts([newPost, ...demoPosts])
    } else {
      // Backend không có field `title` — gộp tiêu đề vào đầu caption.
      // "Đăng ngay": scheduledAt = undefined → job chạy ngay khi đẩy queue.
      // "Lên lịch": scheduledAt chuyển sang ISO để qua được @IsDateString của backend.
      setBusyId('__create')
      setOpError(null)
      try {
        const caption = `${newTitle.trim()}\n\n${newCaption.trim()}`
        let scheduledAt: string | undefined
        if (!publishNow && newScheduled) {
          const d = new Date(newScheduled)
          if (!isNaN(d.getTime())) scheduledAt = d.toISOString()
        }
        const assetUrl = newAssetUrl.trim() || undefined
        await create({ caption, scheduledAt, assetUrl })
        setOpOk(
          publishNow
            ? 'Đã tạo bài viết (bản nháp, chờ phê duyệt). Khi đẩy lên queue sẽ đăng ngay.'
            : 'Đã tạo bài viết (bản nháp, chờ phê duyệt). Sẽ đăng theo lịch đã chọn.',
        )
      } catch (err) {
        setOpError(err instanceof Error ? err.message : 'Tạo bài viết thất bại.')
      } finally {
        setBusyId(null)
      }
    }

    setNewTitle('')
    setNewCaption('')
    setNewAssetUrl('')
    setNewProduct('')
    setIsModalOpen(false)
  }

  const filteredPosts = posts.filter((p) => {
    if (activeFilter === 'all') return true
    return p.status === activeFilter
  })

  /** Tổng hợp số lượng bài theo từng trạng thái — hiển thị trên nút lọc */
  const statusCounts = useMemo(() => {
    const c: Record<string, number> = {
      all: posts.length,
      draft: 0,
      pending_approval: 0,
      approved: 0,
      published: 0,
      failed: 0,
    }
    for (const p of posts) c[p.status] = (c[p.status] ?? 0) + 1
    return c
  }, [posts])

  const toggleSelect = (id: string) =>
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))

  const toggleSelectAllFiltered = () =>
    setSelectedIds((prev) =>
      prev.length === filteredPosts.length && filteredPosts.length > 0
        ? []
        : filteredPosts.map((p) => p.id),
    )

  const changeFilter = (id: string) => {
    setActiveFilter(id)
    setSelectedIds([]) // đổi bộ lọc → bỏ chọn cũ để tránh nhầm
  }

  const confirmDeleteMessage = (count: number, title?: string) =>
    `Xóa ${title ? `bài viết "${title}"` : `${count} bài viết đã chọn`}?` +
    '\nBài đã xuất bản chỉ bị xóa khỏi Content Studio (bài đăng trên mạng xã hội vẫn giữ nguyên).' +
    '\nHành động này không thể hoàn tác.'

  /** Xóa 1 bài (nút thùng rác trên thẻ) */
  const handleDeleteOne = (post: ContentItem) => {
    if (!window.confirm(confirmDeleteMessage(1, post.title))) return
    if (DEMO_MODE) {
      setDemoPosts((prev) => prev.filter((p) => p.id !== post.id))
      setSelectedIds((prev) => prev.filter((x) => x !== post.id))
      setOpOk('Đã xóa bài viết.')
      return
    }
    runOp(post.id, () => removeContent(post.id), 'Đã xóa bài viết.').then(() =>
      setSelectedIds((prev) => prev.filter((x) => x !== post.id)),
    )
  }

  /** Xóa hàng loạt các bài đã chọn */
  const handleDeleteMany = async () => {
    if (selectedIds.length === 0) return
    if (!window.confirm(confirmDeleteMessage(selectedIds.length))) return
    if (DEMO_MODE) {
      const n = selectedIds.length
      setDemoPosts((prev) => prev.filter((p) => !selectedIds.includes(p.id)))
      setSelectedIds([])
      setOpOk(`Đã xóa ${n} bài viết.`)
      return
    }
    setBusyId('bulk-delete')
    setOpError(null)
    setOpOk(null)
    try {
      const n = selectedIds.length
      await removeMany(selectedIds)
      setSelectedIds([])
      setOpOk(`Đã xóa ${n} bài viết.`)
    } catch (err) {
      setOpError(err instanceof Error ? err.message : 'Xóa bài viết thất bại.')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="glass-panel rounded-2xl p-6 border border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="p-2.5 rounded-xl bg-gradient-to-br from-brand-amber to-brand-rose text-dark-950 shadow-sm">
              <CalendarClock className="w-5 h-5 stroke-[2.5]" />
            </span>
            <div>
              <h2 className="text-xl font-extrabold text-white">Content Studio & Quy Trình Duyệt An Toàn</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Chính sách nghiêm ngặt: Tuyệt đối không tự động spam. Mọi nội dung bắt buộc phải duyệt trước khi đẩy vào Queue BullMQ.
              </p>
            </div>
          </div>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-brand-emerald to-brand-cyan text-dark-950 font-bold text-xs flex items-center gap-2 hover:opacity-90 shadow-glow-emerald transition-all"
        >
          <Plus className="w-4 h-4 stroke-[3]" />
          <span>Tạo Bài Viết Mới</span>
        </button>
      </div>

      {/* Safety Notice */}
      <div className="p-4 rounded-xl bg-brand-emerald/10 border border-brand-emerald/25 flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-brand-emerald shrink-0 mt-0.5" />
        <div className="text-xs text-slate-300 leading-relaxed">
          <strong className="text-white font-semibold">Cơ Chế Bảo Vệ Chống Vi Phạm ToS:</strong> Hệ thống tự động kiểm tra khóa trùng lặp (`IdempotencyKey`), giới hạn tần suất đăng bài (Rate Limit), và đảm bảo có thẻ khai báo tiếp thị liên kết trước khi kết nối API mạng xã hội.
        </div>
      </div>

      {/* Trạng thái thao tác với API */}
      {opError && (
        <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 flex items-start gap-2.5 text-xs text-red-200">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{opError}</span>
        </div>
      )}
      {opOk && (
        <div className="p-3.5 rounded-xl bg-brand-emerald/10 border border-brand-emerald/30 flex items-start gap-2.5 text-xs text-brand-emerald">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{opOk}</span>
        </div>
      )}

      {/* Filters */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-xs text-slate-400 flex items-center gap-1">
          <Filter className="w-3.5 h-3.5" /> Bộ lọc:
        </span>
        {[
          { id: 'all', label: 'Tất cả' },
          { id: 'draft', label: 'Bản nháp' },
          { id: 'pending_approval', label: 'Chờ phê duyệt' },
          { id: 'approved', label: 'Đã duyệt (Sẵn sàng)' },
          { id: 'published', label: 'Đã xuất bản' },
          { id: 'failed', label: 'Thất bại' },
        ].map((f) => (
          <button
            key={f.id}
            onClick={() => changeFilter(f.id)}
            className={`text-xs px-3 py-1.5 rounded-lg font-medium transition-all ${
              activeFilter === f.id
                ? 'bg-white/15 text-white font-bold border border-white/20'
                : 'bg-dark-850 text-slate-400 hover:text-white border border-white/5'
            }`}
          >
            {f.label} <span className="font-mono opacity-80">({statusCounts[f.id] ?? 0})</span>
          </button>
        ))}
        <label className="ml-auto flex items-center gap-1.5 text-xs text-slate-400 cursor-pointer select-none hover:text-white">
          <input
            type="checkbox"
            checked={filteredPosts.length > 0 && selectedIds.length === filteredPosts.length}
            onChange={toggleSelectAllFiltered}
            title="Chọn tất cả bài trong danh sách đang hiển thị"
            className="w-4 h-4 accent-red-500 cursor-pointer"
          />
          Chọn tất cả
        </label>
        {!DEMO_MODE && loading && (
          <span className="text-xs text-slate-400">Đang tải từ API...</span>
        )}
      </div>

      {!DEMO_MODE && error && (
        <div className="p-4 rounded-xl bg-brand-amber/10 border border-brand-amber/30 text-xs text-slate-300">
          <strong className="text-white">Không tải được danh sách content:</strong> {error}
        </div>
      )}

      {/* Bulk actions — chỉ hiện khi có bài được chọn */}
      {selectedIds.length > 0 && (
        <div className="flex items-center gap-3 p-3 rounded-xl bg-red-500/10 border border-red-500/30">
          <span className="text-xs text-red-200 font-semibold">
            Đã chọn {selectedIds.length} bài viết
          </span>
          <button
            onClick={handleDeleteMany}
            disabled={busyId === 'bulk-delete'}
            className="px-3.5 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-300 border border-red-500/40 text-xs font-bold flex items-center gap-1.5 transition-all disabled:opacity-50"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{busyId === 'bulk-delete' ? 'Đang xóa...' : 'Xóa đã chọn'}</span>
          </button>
          <button
            onClick={() => setSelectedIds([])}
            className="px-3 py-1.5 rounded-lg text-xs text-slate-400 hover:text-white border border-white/10 hover:border-white/25 transition-all"
          >
            Bỏ chọn hết
          </button>
        </div>
      )}

      {/* Post List */}
      <div className="space-y-4">
        {filteredPosts.length === 0 ? (
          <div className="glass-panel rounded-2xl p-10 border border-white/10 text-center space-y-4">
            <Sparkles className="w-10 h-10 text-brand-emerald mx-auto animate-pulse" />
            <div className="max-w-md mx-auto space-y-1.5">
              <h4 className="text-base font-bold text-white">Chưa có bài viết trong hàng đợi</h4>
              <p className="text-xs text-slate-400">
                {DEMO_MODE
                  ? 'Toàn bộ dữ liệu ảo đã được reset về 0₫. Hãy kích hoạt Auto-Pilot Phiên #1 để WeKnora Agent tự động sáng tạo kịch bản và đưa vào đây!'
                  : 'Hãy tạo bài viết mới — nội dung sẽ được lưu vào database và phải qua phê duyệt trước khi publish.'}
              </p>
            </div>
            {DEMO_MODE ? (
              <button
                onClick={startAutoPilot}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-brand-emerald to-brand-cyan text-dark-950 font-bold text-xs shadow-glow-emerald hover:opacity-95 transition-all inline-flex items-center gap-2"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Kích Hoạt Auto-Pilot Phiên #1 Ngay</span>
              </button>
            ) : (
              <button
                onClick={() => setIsModalOpen(true)}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-brand-emerald to-brand-cyan text-dark-950 font-bold text-xs shadow-glow-emerald hover:opacity-95 transition-all inline-flex items-center gap-2"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tạo Bài Viết Đầu Tiên</span>
              </button>
            )}
          </div>
        ) : (
          filteredPosts.map((post) => {
          const statusBadge =
            post.status === 'published'
              ? { bg: 'bg-brand-emerald/20 text-brand-emerald border-brand-emerald/30', label: 'ĐÃ XUẤT BẢN' }
              : post.status === 'failed'
              ? { bg: 'bg-red-500/20 text-red-400 border-red-500/30', label: 'ĐĂNG THẤT BẠI' }
              : post.status === 'approved'
              ? { bg: 'bg-brand-cyan/20 text-brand-cyan border-brand-cyan/30', label: 'ĐÃ PHÊ DUYỆT' }
              : post.status === 'pending_approval'
              ? { bg: 'bg-brand-amber/20 text-brand-amber border-brand-amber/30', label: 'CHỜ DUYỆT' }
              : { bg: 'bg-slate-700/40 text-slate-300 border-slate-600/30', label: 'BẢN NHÁP' }
          const busy = busyId === post.id
          const selectedConn = selectedConnection(post)
          const isTikTokSelected = selectedConn?.provider === 'tiktok'
          const tikTokDraft = tiktokDrafts[post.id] ?? emptyTikTokDraft()
          const tikTokCreator = tiktokCreators[post.id]
          const tikTokReady = !isTikTokSelected || tikTokOptionsFor(post) !== null
          const privacyLabels: Record<TikTokPrivacyLevel, string> = {
            PUBLIC_TO_EVERYONE: 'Mọi người',
            MUTUAL_FOLLOW_FRIENDS: 'Bạn bè theo dõi lẫn nhau',
            FOLLOWER_OF_CREATOR: 'Người theo dõi',
            SELF_ONLY: 'Chỉ mình tôi',
          }

          return (
            <div
              key={post.id}
              className="glass-panel rounded-xl p-5 border border-white/10 hover:border-white/20 transition-all space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(post.id)}
                    onChange={() => toggleSelect(post.id)}
                    title="Chọn bài viết này để xóa hàng loạt"
                    className="w-4 h-4 accent-red-500 cursor-pointer shrink-0"
                  />
                  <span className={`text-[10px] font-mono font-bold px-2.5 py-0.5 rounded border uppercase tracking-wider ${statusBadge.bg}`}>
                    {statusBadge.label}
                  </span>
                  <h4 className="text-sm font-extrabold text-white">{post.title}</h4>
                </div>

                <div className="flex items-center gap-3 text-xs text-slate-400 font-mono">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-brand-cyan" /> {post.scheduledAt}
                  </span>
                  {post.status !== 'published' && (
                    <button
                      onClick={() =>
                        editingScheduleId === post.id ? setEditingScheduleId(null) : openScheduleEditor(post)
                      }
                      title="Sửa lịch đăng"
                      className="p-1 rounded hover:bg-white/10 text-slate-500 hover:text-brand-cyan transition-all"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {post.status !== 'published' && (
                    <button
                      onClick={() =>
                        editingCaptionId === post.id ? setEditingCaptionId(null) : openCaptionEditor(post)
                      }
                      title="Sửa nội dung bài viết"
                      className="p-1 rounded hover:bg-white/10 text-slate-500 hover:text-brand-emerald transition-all"
                    >
                      <PenLine className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <span className="px-2 py-0.5 rounded bg-dark-900 border border-white/5 text-brand-emerald font-bold">
                    {post.commission}
                  </span>
                </div>
              </div>

              {/* Editor sửa lịch inline */}
              {editingScheduleId === post.id && post.status !== 'published' && (
                <div className="rounded-lg border border-brand-cyan/25 bg-dark-950/70 p-3 space-y-2.5 text-xs">
                  <span className="block text-slate-300 font-semibold">Thời điểm đăng:</span>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name={`sched-${post.id}`}
                      checked={schedMode === 'now'}
                      onChange={() => setSchedMode('now')}
                      className="w-4 h-4 accent-emerald-500"
                    />
                    <span className="text-slate-200">
                      <strong className="text-brand-emerald">Đăng ngay</strong>
                      <span className="text-slate-400"> — xóa lịch, đẩy lên queue là đăng luôn</span>
                    </span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name={`sched-${post.id}`}
                      checked={schedMode === 'scheduled'}
                      onChange={() => setSchedMode('scheduled')}
                      className="w-4 h-4 accent-emerald-500"
                    />
                    <span className="text-slate-200">Lên lịch cụ thể</span>
                  </label>
                  {schedMode === 'scheduled' && (
                    <input
                      type="datetime-local"
                      value={schedValue}
                      onChange={(e) => setSchedValue(e.target.value)}
                      className="w-full bg-dark-950 p-2 rounded-lg border border-white/10 text-white focus:border-brand-emerald focus:outline-none [color-scheme:dark]"
                    />
                  )}
                  <div>
                    <span className="block text-slate-300 font-semibold mb-1">
                      Link ảnh/video <span className="text-brand-amber">(Instagram bắt buộc phải có)</span>
                    </span>
                    <div className="flex items-center gap-2">
                      <input
                        type="url"
                        value={assetUrlValue}
                        onChange={(e) => setAssetUrlValue(e.target.value)}
                        placeholder="https://...jpg / mp4"
                        className="flex-1 min-w-0 bg-dark-950 p-2 rounded-lg border border-white/10 text-white placeholder:text-slate-600 focus:border-brand-emerald focus:outline-none font-sans"
                      />
                      <label
                        className={`shrink-0 px-3 py-2 rounded-lg font-bold text-xs cursor-pointer transition-all border ${
                          uploading === 'editor'
                            ? 'bg-dark-850 text-slate-500 border-white/10 pointer-events-none'
                            : 'bg-brand-cyan/15 hover:bg-brand-cyan/25 text-brand-cyan border-brand-cyan/30'
                        }`}
                      >
                        {uploading === 'editor' ? 'Đang tải...' : 'Tải ảnh lên'}
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          className="hidden"
                          disabled={uploading === 'editor'}
                          onChange={(e) => {
                            handleImageFile(e.target.files, 'editor')
                            e.target.value = ''
                          }}
                        />
                      </label>
                      <label
                        className={`shrink-0 px-3 py-2 rounded-lg font-bold text-xs cursor-pointer transition-all border ${
                          uploading === 'editor-video'
                            ? 'bg-dark-850 text-slate-500 border-white/10 pointer-events-none'
                            : 'bg-brand-violet/15 hover:bg-brand-violet/25 text-brand-violet border-brand-violet/30'
                        }`}
                      >
                        {uploading === 'editor-video' ? 'Đang tải...' : 'Tải video lên'}
                        <input
                          type="file"
                          accept="video/*"
                          multiple
                          className="hidden"
                          disabled={uploading === 'editor-video'}
                          onChange={(e) => {
                            handleVideoFile(e.target.files, 'editor-video')
                            e.target.value = ''
                          }}
                        />
                      </label>
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      onClick={() => setEditingScheduleId(null)}
                      className="px-3 py-1.5 rounded-lg bg-dark-850 hover:bg-dark-800 text-slate-300 border border-white/10"
                    >
                      Hủy
                    </button>
                    <button
                      onClick={() => handleSaveSchedule(post.id)}
                      disabled={busy || (schedMode === 'scheduled' && !schedValue)}
                      className="px-3 py-1.5 rounded-lg bg-brand-emerald text-dark-950 font-bold disabled:opacity-50"
                    >
                      {busy ? 'Đang lưu...' : 'Lưu lịch'}
                    </button>
                  </div>
                </div>
              )}

              {/* Nội dung caption: xem hoặc sửa inline (trừ bài đã xuất bản) */}
              {editingCaptionId === post.id && post.status !== 'published' ? (
                <div className="space-y-2">
                  <textarea
                    value={captionDraft}
                    onChange={(e) => setCaptionDraft(e.target.value)}
                    rows={12}
                    maxLength={10000}
                    placeholder="Nhập nội dung bài viết..."
                    className="w-full text-xs text-slate-200 bg-dark-950/80 p-3 rounded-lg border border-brand-emerald/30 leading-relaxed font-sans whitespace-pre-wrap focus:outline-none focus:border-brand-emerald"
                  />
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-slate-500 font-mono">
                      {captionDraft.length}/10000 ký tự
                    </span>
                    <div className="flex gap-2">
                      <button
                        onClick={() => setEditingCaptionId(null)}
                        className="px-3 py-1.5 rounded-lg bg-dark-850 hover:bg-dark-800 text-slate-300 border border-white/10 text-xs"
                      >
                        Hủy
                      </button>
                      <button
                        onClick={() => handleSaveCaption(post.id)}
                        disabled={busy || !captionDraft.trim()}
                        className="px-3 py-1.5 rounded-lg bg-brand-emerald text-dark-950 font-bold text-xs disabled:opacity-50"
                      >
                        {busy ? 'Đang lưu...' : 'Lưu nội dung'}
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-300 bg-dark-950/60 p-3 rounded-lg border border-white/5 leading-relaxed font-sans whitespace-pre-wrap">
                  {post.caption}
                </p>
              )}

              {/* Lỗi publish — hiện rõ để không còn "thất bại im lặng" */}
              {post.status === 'failed' && post.lastError && (
                <div className="rounded-lg border border-red-500/30 bg-red-950/40 p-3 text-xs">
                  <div className="flex items-center gap-1.5 text-red-400 font-bold mb-1">
                    <AlertTriangle className="w-4 h-4" /> Đăng thất bại
                  </div>
                  <p className="text-red-200/90 font-sans leading-relaxed">{post.lastError}</p>
                  <button
                    onClick={() => handleRetryPublish(post)}
                    disabled={busy}
                    className="mt-2 px-3 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 text-red-300 font-bold text-xs disabled:opacity-50"
                  >
                    {busy ? 'Đang thử lại...' : 'Thử lại ngay'}
                  </button>
                </div>
              )}

              {!DEMO_MODE && isTikTokSelected && (post.status === 'approved' || post.status === 'failed') && (
                <div className="rounded-lg border border-cyan-500/30 bg-cyan-950/20 p-3 text-xs space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong className="text-cyan-200">Đăng trực tiếp lên TikTok</strong>
                    <button
                      type="button"
                      onClick={() => loadTikTokCreator(post)}
                      disabled={busy || tiktokCreatorLoading[post.id]}
                      className="px-2.5 py-1 rounded bg-cyan-500/20 border border-cyan-500/40 text-cyan-200 disabled:opacity-50"
                    >
                      {tiktokCreatorLoading[post.id] ? 'Đang tải creator...' : tikTokCreator ? 'Tải lại thông tin creator' : 'Tải thông tin creator TikTok'}
                    </button>
                  </div>
                  {tikTokCreator ? (
                    <>
                      <p className="text-slate-200">
                        Tài khoản đích: <strong>{tikTokCreator.creatorNickname ?? tikTokCreator.creatorUsername ?? 'TikTok creator'}</strong>
                        {tikTokCreator.creatorUsername ? ` (@${tikTokCreator.creatorUsername})` : ''}
                        {tikTokCreator.maxVideoPostDurationSec ? ` · Tối đa ${tikTokCreator.maxVideoPostDurationSec} giây` : ''}
                      </p>
                      <fieldset>
                        <legend className="font-semibold text-slate-200 mb-1">Mức riêng tư (bạn tự chọn, không mặc định)</legend>
                        <div className="flex flex-wrap gap-3">
                          {tikTokCreator.privacyLevelOptions.map((level) => (
                            <label key={level} className="flex items-center gap-1.5 text-slate-200">
                              <input
                                type="radio"
                                name={`tiktok-privacy-${post.id}`}
                                checked={tikTokDraft.privacyLevel === level}
                                onChange={() => updateTikTokDraft(post.id, { privacyLevel: level })}
                              />
                              {privacyLabels[level]}
                            </label>
                          ))}
                        </div>
                      </fieldset>
                      <div className="flex flex-wrap gap-4">
                        <label className="flex items-center gap-1.5 text-slate-200">
                          <input type="checkbox" checked={tikTokDraft.allowComment} disabled={tikTokCreator.commentDisabled}
                            onChange={(e) => updateTikTokDraft(post.id, { allowComment: e.target.checked })} />
                          Cho phép bình luận{tikTokCreator.commentDisabled ? ' (tài khoản đã tắt)' : ''}
                        </label>
                        <label className="flex items-center gap-1.5 text-slate-200">
                          <input type="checkbox" checked={tikTokDraft.allowDuet} disabled={tikTokCreator.duetDisabled}
                            onChange={(e) => updateTikTokDraft(post.id, { allowDuet: e.target.checked })} />
                          Cho phép Duet{tikTokCreator.duetDisabled ? ' (tài khoản đã tắt)' : ''}
                        </label>
                        <label className="flex items-center gap-1.5 text-slate-200">
                          <input type="checkbox" checked={tikTokDraft.allowStitch} disabled={tikTokCreator.stitchDisabled}
                            onChange={(e) => updateTikTokDraft(post.id, { allowStitch: e.target.checked })} />
                          Cho phép Stitch{tikTokCreator.stitchDisabled ? ' (tài khoản đã tắt)' : ''}
                        </label>
                      </div>
                      <div className="space-y-2">
                        <label className="flex items-center gap-1.5 text-slate-200 font-semibold">
                          <input type="checkbox" checked={tikTokDraft.commercialContent}
                            onChange={(e) => updateTikTokDraft(post.id, { commercialContent: e.target.checked })} />
                          Khai báo nội dung thương mại
                        </label>
                        {tikTokDraft.commercialContent && (
                          <div className="pl-5 flex flex-wrap gap-4">
                            <label className="flex items-center gap-1.5 text-slate-200">
                              <input type="checkbox" checked={tikTokDraft.brandOrganic}
                                onChange={(e) => updateTikTokDraft(post.id, { brandOrganic: e.target.checked })} />
                              Your Brand (quảng bá thương hiệu của bạn)
                            </label>
                            <label className="flex items-center gap-1.5 text-slate-200">
                              <input type="checkbox" checked={tikTokDraft.brandContent} disabled={tikTokDraft.privacyLevel === 'SELF_ONLY'}
                                onChange={(e) => updateTikTokDraft(post.id, { brandContent: e.target.checked })} />
                              Branded Content (hợp tác trả phí){tikTokDraft.privacyLevel === 'SELF_ONLY' ? ' — không dùng với Chỉ mình tôi' : ''}
                            </label>
                          </div>
                        )}
                      </div>
                      <label className="flex items-start gap-1.5 text-slate-200">
                        <input type="checkbox" className="mt-0.5" checked={tikTokDraft.musicUsageConfirmed}
                          onChange={(e) => updateTikTokDraft(post.id, { musicUsageConfirmed: e.target.checked })} />
                        <span>
                          Tôi xác nhận quyền sử dụng nhạc theo{' '}
                          <a className="text-cyan-300 underline" href="https://www.tiktok.com/legal/page/global/music-usage-confirmation/en" target="_blank" rel="noreferrer">
                            Music Usage Confirmation
                          </a>{' '}
                          của TikTok.
                        </span>
                      </label>
                      {tikTokDraft.brandContent && (
                        <p className="text-slate-300">Bài sẽ được gắn nhãn hợp tác trả phí theo <a className="text-cyan-300 underline" href="https://www.tiktok.com/legal/page/global/bc-policy/en" target="_blank" rel="noreferrer">Branded Content Policy</a> của TikTok.</p>
                      )}
                      {tikTokReady && tikTokDraft.privacyLevel && (
                        <p className="text-cyan-100">Sẵn sàng đăng lên <strong>{tikTokCreator.creatorNickname ?? tikTokCreator.creatorUsername ?? 'TikTok creator'}</strong> với mức riêng tư <strong>{privacyLabels[tikTokDraft.privacyLevel]}</strong>. Chỉ bấm Post khi bạn đã kiểm tra caption và video.</p>
                      )}
                    </>
                  ) : (
                    <p className="text-slate-300">Tải thông tin creator để xác nhận đúng tài khoản và chọn mức riêng tư TikTok cho phép.</p>
                  )}
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-white/5">
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <span>Kênh đích:</span>
                  <div className="flex items-center gap-1.5">
                    {post.channels.length === 0 ? (
                      <span className="text-slate-600 text-[10px]">—</span>
                    ) : (
                      post.channels.map((ch) => (
                        <span key={ch} className="px-2 py-0.5 rounded bg-dark-850 text-slate-200 border border-white/10 text-[10px] uppercase font-bold">
                          {ch}
                        </span>
                      ))
                    )}
                  </div>
                  <span className="text-slate-600">|</span>
                  <span>Sản phẩm: <strong className="text-white">{post.affiliateProduct}</strong></span>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2">
                  {post.status === 'pending_approval' && (
                    <button
                      onClick={() => handleApprove(post.id)}
                      disabled={busy}
                      className="px-3 py-1.5 rounded-lg bg-brand-cyan/20 hover:bg-brand-cyan/30 text-brand-cyan border border-brand-cyan/30 text-xs font-semibold flex items-center gap-1.5 transition-all disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{busy ? 'Đang xử lý...' : 'Phê Duyệt Nội Dung'}</span>
                    </button>
                  )}

                  {post.status === 'approved' && (
                    <>
                      {!DEMO_MODE && publishableConnections.length > 0 && (
                        <select
                          value={selectedConn?.id ?? ''}
                          onChange={(e) => {
                            setPublishConn((prev) => ({ ...prev, [post.id]: e.target.value }))
                            setTiktokCreators((prev) => {
                              const next = { ...prev }
                              delete next[post.id]
                              return next
                            })
                            setTiktokDrafts((prev) => ({ ...prev, [post.id]: emptyTikTokDraft() }))
                          }}
                          className="text-xs bg-dark-950 border border-white/10 rounded-lg px-2 py-1.5 text-slate-200 focus:border-brand-emerald focus:outline-none"
                          title="Chọn tài khoản để publish"
                        >
                          {publishableConnections.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.provider} ({c.providerUserId})
                            </option>
                          ))}
                        </select>
                      )}
                      <button
                        onClick={() => handlePublish(post.id)}
                        disabled={busy || (!DEMO_MODE && (activeConnections.length === 0 || !tikTokReady))}
                        title={!DEMO_MODE && activeConnections.length === 0 ? 'Cần kết nối tài khoản OAuth trước' : undefined}
                        className="px-3.5 py-1.5 rounded-lg bg-brand-emerald text-dark-950 font-bold text-xs flex items-center gap-1.5 hover:opacity-90 shadow-glow-emerald transition-all disabled:opacity-50"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{busy ? 'Đang gửi...' : isTikTokSelected ? 'Post to TikTok' : 'Đẩy Lên Queue Publish'}</span>
                      </button>
                    </>
                  )}

                  {post.status === 'published' && (
                    <span className="text-xs text-brand-emerald flex items-center gap-1 font-mono">
                      <CheckCircle2 className="w-4 h-4" /> Đã đăng thành công
                    </span>
                  )}

                  <button
                    onClick={() => handleDeleteOne(post)}
                    disabled={busy}
                    title="Xóa bài viết này"
                    className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-500/10 border border-transparent hover:border-red-500/30 transition-all disabled:opacity-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )
        })
        )}
      </div>

      {/* Simple Modal Create */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel-glow bg-dark-900 rounded-2xl p-6 max-w-lg w-full border border-brand-emerald/30 shadow-2xl space-y-4">
            <h3 className="text-base font-extrabold text-white">Soạn Thảo Bài Viết Mới & Lên Lịch</h3>

            <form onSubmit={handleCreate} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Tiêu đề nội dung:</label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Ví dụ: Review Trải Nghiệm Mua Sắm Shopee..."
                  className="w-full bg-dark-950 p-2.5 rounded-lg border border-white/10 text-white focus:border-brand-emerald focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Sản phẩm / Chiến dịch Affiliate:</label>
                <input
                  type="text"
                  value={newProduct}
                  onChange={(e) => setNewProduct(e.target.value)}
                  placeholder="Ví dụ: Bàn phím cơ không dây Bluetooth"
                  className="w-full bg-dark-950 p-2.5 rounded-lg border border-white/10 text-white focus:border-brand-emerald focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Nội dung Caption & Hashtags:</label>
                <textarea
                  rows={4}
                  required
                  value={newCaption}
                  onChange={(e) => setNewCaption(e.target.value)}
                  placeholder="Nhập caption hoặc dán kịch bản do AI Copilot tạo ra..."
                  className="w-full bg-dark-950 p-2.5 rounded-lg border border-white/10 text-white focus:border-brand-emerald focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">
                  Link ảnh/video <span className="text-brand-amber text-xs">(Instagram bắt buộc phải có)</span>
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="url"
                    value={newAssetUrl}
                    onChange={(e) => setNewAssetUrl(e.target.value)}
                    placeholder="https://...jpg / mp4"
                    className="flex-1 min-w-0 bg-dark-950 p-2.5 rounded-lg border border-white/10 text-white placeholder:text-slate-600 focus:border-brand-emerald focus:outline-none"
                  />
                  <label
                    className={`shrink-0 px-3 py-2 rounded-lg font-bold text-xs cursor-pointer transition-all border ${
                      uploading === 'create'
                        ? 'bg-dark-850 text-slate-500 border-white/10 pointer-events-none'
                        : 'bg-brand-cyan/15 hover:bg-brand-cyan/25 text-brand-cyan border-brand-cyan/30'
                    }`}
                  >
                    {uploading === 'create' ? 'Đang tải...' : 'Tải ảnh lên'}
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      disabled={uploading === 'create'}
                      onChange={(e) => {
                        handleImageFile(e.target.files, 'create')
                        e.target.value = ''
                      }}
                    />
                  </label>
                  <label
                    className={`shrink-0 px-3 py-2 rounded-lg font-bold text-xs cursor-pointer transition-all border ${
                      uploading === 'create-video'
                        ? 'bg-dark-850 text-slate-500 border-white/10 pointer-events-none'
                        : 'bg-brand-violet/15 hover:bg-brand-violet/25 text-brand-violet border-brand-violet/30'
                    }`}
                  >
                    {uploading === 'create-video' ? 'Đang tải...' : 'Tải video lên'}
                    <input
                      type="file"
                      accept="video/*"
                      multiple
                      className="hidden"
                      disabled={uploading === 'create-video'}
                      onChange={(e) => {
                        handleVideoFile(e.target.files, 'create-video')
                        e.target.value = ''
                      }}
                    />
                  </label>
                </div>
              </div>

              <div className="rounded-lg border border-white/10 bg-dark-950/60 p-3 space-y-2.5">
                <span className="block text-slate-300 font-semibold">Thời điểm đăng:</span>
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="radio"
                    name="publish-mode"
                    checked={publishNow}
                    onChange={() => setPublishNow(true)}
                    className="w-4 h-4 accent-emerald-500"
                  />
                  <span className="text-slate-200">
                    <strong className="text-brand-emerald">Đăng ngay</strong>
                    <span className="text-slate-400"> — đẩy lên queue là đăng luôn (mặc định)</span>
                  </span>
                </label>
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="radio"
                    name="publish-mode"
                    checked={!publishNow}
                    onChange={() => setPublishNow(false)}
                    className="w-4 h-4 accent-emerald-500"
                  />
                  <span className="text-slate-200">Lên lịch cụ thể</span>
                </label>
                {!publishNow && (
                  <input
                    type="datetime-local"
                    value={newScheduled}
                    onChange={(e) => setNewScheduled(e.target.value)}
                    className="w-full bg-dark-950 p-2.5 rounded-lg border border-white/10 text-white focus:border-brand-emerald focus:outline-none [color-scheme:dark]"
                  />
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-lg bg-dark-850 hover:bg-dark-800 text-slate-300 border border-white/10"
                >
                  Hủy Bỏ
                </button>
                <button
                  type="submit"
                  disabled={busyId === '__create'}
                  className="px-4 py-2 rounded-lg bg-brand-emerald text-dark-950 font-bold shadow-glow-emerald disabled:opacity-50"
                >
                  {busyId === '__create' ? 'Đang lưu...' : 'Lưu & Gửi Phê Duyệt'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
