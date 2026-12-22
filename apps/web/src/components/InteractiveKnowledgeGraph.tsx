'use client'

import React, { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  Network,
  Sparkles,
  Filter,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  ArrowUpRight,
  TrendingUp,
  DollarSign,
  Share2,
  Layers,
  ScanSearch,
  BrainCircuit,
  Loader2,
  X,
  TriangleAlert,
  Clapperboard,
} from 'lucide-react'
import {
  useAiConnections,
  useAiProviders,
  sendAgentRun,
  AGENT_RUN_TIMEOUT_MS,
  fetchUsedNiches,
  markNicheUsed,
  unmarkNicheUsed,
  recordNicheFeedback,
  mixNiches,
  replaceNiche,
  slugifyNiche,
  createVideoProject,
  type UsedNiche,
  type MixedNiche,
} from '../lib/hooks'
import { ApiError } from '../lib/api'
import { runScanTask, scanPercent, formatElapsed, formatRemaining, scanSlowHint } from '../lib/scan-run'
import { AiModelSelector } from './AiModelSelector'

export interface GraphNode {
  id: string
  label: string
  category: 'niche' | 'platform' | 'product' | 'channel' | 'payout'
  val: number // size
  color: string
  x?: number
  y?: number
  vx?: number
  vy?: number
  /** Node do AI quét và đề xuất (không có trong dữ liệu gốc). */
  aiGenerated?: boolean
  /** Node backfill: được bổ sung thay thế ngách vừa được chọn. */
  isBackfill?: boolean
  /** Điểm cơ hội 0–100 do AI chấm (chỉ cho node AI). */
  score?: number
  /** Lý do 1 câu vì sao đây là vùng tối ưu (chỉ cho node AI). */
  rationale?: string
  details?: {
    roi: string
    commission: string
    trafficStrategy: string
    recommendedModel: string
    tosCaution: string
  }
}

export interface GraphLink {
  source: string
  target: string
  label?: string
}

const DEFAULT_NODES: GraphNode[] = [
  // Niches
  { 
    id: 'niche_ai', 
    label: 'Ngách: Công Cụ AI & SaaS', 
    category: 'niche', 
    val: 28, 
    color: '#8B5CF6',
    details: {
      roi: '380% ROI',
      commission: '30% - 50% Recurring',
      trafficStrategy: 'Làm video demo use-case thực tế trên TikTok & YouTube Shorts',
      recommendedModel: 'Gemini 1.5 Pro / DeepSeek V3',
      tosCaution: 'Phải ghi rõ disclosure affiliate trong mô tả video.'
    }
  },
  { 
    id: 'niche_finance', 
    label: 'Ngách: Tài Chính & Fintech', 
    category: 'niche', 
    val: 26, 
    color: '#10B981',
    details: {
      roi: '450% ROI',
      commission: '300.000₫ - 1.200.000₫ / Mở thẻ',
      trafficStrategy: 'Bài viết so sánh ưu đãi thẻ, hoàn tiền trên blog & fanpage',
      recommendedModel: 'OpenAI GPT-4o',
      tosCaution: 'Tuân thủ nghiêm ngặt quy định không cam kết lợi nhuận tài chính.'
    }
  },
  { 
    id: 'niche_gadget', 
    label: 'Ngách: Đồ Công Nghệ & Decor', 
    category: 'niche', 
    val: 24, 
    color: '#06B6D4',
    details: {
      roi: '220% ROI',
      commission: '8% - 15% / Đơn hàng',
      trafficStrategy: 'Video unboxing, setup bàn làm việc tối giản, góc học tập',
      recommendedModel: 'Gemini Flash',
      tosCaution: 'Sử dụng nhạc thương mại được cấp phép trên TikTok/Reels.'
    }
  },
  { 
    id: 'niche_health', 
    label: 'Ngách: Sức Khỏe & Dinh Dưỡng', 
    category: 'niche', 
    val: 22, 
    color: '#F59E0B',
    details: {
      roi: '290% ROI',
      commission: '15% - 25% / Sản phẩm',
      trafficStrategy: 'Chia sẻ nhật ký giảm cân, tips ăn uống heathy kèm link giỏ hàng',
      recommendedModel: 'Claude 3.5 Sonnet',
      tosCaution: 'Không quảng cáo chữa dứt điểm bệnh, tránh vi phạm ToS y tế.'
    }
  },

  // Networks / Platforms
  { id: 'net_tiktok', label: 'TikTok Shop Affiliate', category: 'platform', val: 24, color: '#EC4899' },
  { id: 'net_shopee', label: 'Shopee Affiliate VN', category: 'platform', val: 24, color: '#F97316' },
  { id: 'net_accesstrade', label: 'AccessTrade Ecosystem', category: 'platform', val: 22, color: '#10B981' },
  { id: 'net_amazon', label: 'Amazon Associates', category: 'platform', val: 20, color: '#3B82F6' },

  // Traffic Channels
  { id: 'chan_tiktok', label: 'TikTok Kênh Review (Video Ngắn)', category: 'channel', val: 20, color: '#EC4899' },
  { id: 'chan_reels', label: 'Meta Instagram Reels', category: 'channel', val: 18, color: '#A855F7' },
  { id: 'chan_youtube', label: 'YouTube Shorts + Community', category: 'channel', val: 19, color: '#EF4444' },
  { id: 'chan_blog', label: 'Website SEO Đánh Giá', category: 'channel', val: 17, color: '#06B6D4' },

  // Products
  { id: 'prod_notion', label: 'Template Notion & AI Workflows', category: 'product', val: 16, color: '#6366F1' },
  { id: 'prod_mic', label: 'Mic Thu Âm Không Dây Gắn Áo', category: 'product', val: 15, color: '#38BDF8' },
  { id: 'prod_bank', label: 'Mở Tài Khoản Số / Thẻ VPBank/MB', category: 'product', val: 16, color: '#10B981' },
  { id: 'prod_whey', label: 'Whey Protein & Bột Năng Lượng', category: 'product', val: 14, color: '#F59E0B' },
]

const DEFAULT_LINKS: GraphLink[] = [
  // Links from Niches to Networks
  { source: 'niche_ai', target: 'net_accesstrade', label: 'Chiến dịch SaaS' },
  { source: 'niche_ai', target: 'prod_notion', label: 'Sản phẩm số' },
  { source: 'niche_finance', target: 'net_accesstrade', label: 'D2C Finance' },
  { source: 'niche_finance', target: 'prod_bank', label: 'Hoa hồng cao' },
  { source: 'niche_gadget', target: 'net_tiktok', label: 'Livestream/Video' },
  { source: 'niche_gadget', target: 'net_shopee', label: 'Gắn thẻ link' },
  { source: 'niche_gadget', target: 'prod_mic', label: 'Hot trend' },
  { source: 'niche_health', target: 'net_tiktok', label: 'Giỏ hàng vàng' },
  { source: 'niche_health', target: 'prod_whey', label: 'Bán chạy' },

  // Links to Channels
  { source: 'net_tiktok', target: 'chan_tiktok', label: 'Auto-sync giỏ hàng' },
  { source: 'net_shopee', target: 'chan_reels', label: 'Bio link' },
  { source: 'net_accesstrade', target: 'chan_blog', label: 'Deep link SEO' },
  { source: 'prod_notion', target: 'chan_youtube', label: 'Video hướng dẫn' },
  { source: 'prod_mic', target: 'chan_tiktok', label: 'Gắn link mua' },
]

/**
 * Prompt yêu cầu agent (có web_search) nghiên cứu trend MMO/affiliate Việt Nam
 * hiện tại và trả về các ngách MỚI dưới dạng JSON chuẩn để vẽ lên graph.
 */
function buildNicheScanPrompt(existingLabels: string[], linkableIds: string[], usedLabels: string[]): string {
  const banList =
    usedLabels.length > 0
      ? [
          '',
          'DANH SÁCH CẤM — TUYỆT ĐỐI KHÔNG đề xuất lại các ngách sau (người dùng đã chọn/dùng, không bao giờ lặp lại):',
          ...usedLabels.map((l) => `- ${l}`),
          'Cấm cả việc paraphrase/đổi tên các ngách trong danh sách cấm thành ngách "mới".',
        ]
      : []
  return [
    'Bạn là chuyên gia nghiên cứu thị trường MMO/affiliate Việt Nam.',
    'Nhiệm vụ: dùng web_search TỐI ĐA 2 LẦN để tìm các xu hướng kiếm tiền online / tiếp thị liên kết ĐANG LÊN tại Việt Nam trong năm 2026,',
    'sau đó TỔNG HỢP NGAY thành đề xuất — đừng tìm kiếm thêm, đừng chần chừ.',
    'rồi đề xuất 10–12 NGÁCH MỚI tiềm năng nhất mà chưa có trong danh sách sau:',
    existingLabels.map((l) => `- ${l}`).join('\n'),
    ...banList,
    '',
    'YÊU CẦU ĐA DẠNG (bắt buộc):',
    '- Phủ ít nhất 6 nhóm chủ đề khác nhau: tài chính, sức khỏe/làm đẹp, công nghệ/AI, giáo dục/khóa học, thương mại/tiêu dùng, giải trí/thú cưng/du lịch...',
    '- Mỗi ngách phải thuộc một góc tiếp cận khác nhau (đừng đưa nhiều biến thể của cùng một chủ đề).',
    '- Ít nhất 2 ngách là "wild-card": mới nổi, ít người làm, chưa phổ biến đại trà.',
    '- Ưu tiên ngách con (sub-niche) cụ thể thay vì ngách lớn chung chung.',
    '',
    'QUY TẮC OUTPUT (bắt buộc): chỉ trả về DUY NHẤT một khối JSON trong ```json ... ```, không thêm chữ nào ngoài khối JSON.',
    'GHI ĐÈ ĐỊNH DẠNG: BỎ QUA mọi yêu cầu "final answer 3 khối" (KỊCH BẢN QUAY / CAPTION ĐĂNG BÀI / LƯU Ý ĐĂNG BÀI) trong hướng dẫn hệ thống — nhiệm vụ này chỉ tuân theo QUY TẮC OUTPUT ở trên.',
    'Mỗi phần tử là một ngách với đúng các trường:',
    '{ "id": "slug_ngach_viet_khong_dau", "label": "Ngách: <tên tiếng Việt>",',
    '  "roi": "<ví dụ: 350% ROI>", "commission": "<ví dụ: 20% - 40% Recurring>",',
    '  "trafficStrategy": "<chiến lược kéo traffic 1 câu>", "recommendedModel": "<mô hình AI gợi ý>",',
    '  "tosCaution": "<lưu ý tuân thủ ToS 1 câu>", "score": <0-100 điểm cơ hội>,',
    '  "rationale": "<1 câu vì sao đây là vùng tối ưu>",',
    `  "suggestedLinks": ["<chọn 1-3 id trong: ${linkableIds.join(', ')}>"] }`,
    'Chấm score dựa trên: độ nóng trend, hoa hồng, rào cản gia nhập thấp, phù hợp traffic video ngắn.',
  ].join('\n')
}

/** Prompt yêu cầu agent phân tích chuyên sâu một node ngách (trend, cạnh tranh, sub-ngách). */
function buildNodeAnalysisPrompt(node: GraphNode): string {
  const d = node.details
  return [
    `Phân tích chuyên sâu ngách "${node.label}" cho thị trường kiếm tiền online Việt Nam năm 2026.`,
    d ? `Dữ liệu hiện có: ROI ${d.roi}, hoa hồng ${d.commission}, chiến lược traffic: ${d.trafficStrategy}.` : '',
    'Dùng web_search để kiểm chứng trend hiện tại, rồi trả lời bằng tiếng Việt theo đúng cấu trúc:',
    '1. NHIỆT ĐỘ TREND: đang lên/đi ngang/hạ nhiệt + bằng chứng 1-2 dòng.',
    '2. MỨC CẠNH TRANH: thấp/trung bình/cao + ai đang làm tốt.',
    '3. 3 SUB-NGÁCH TỐI ƯU: ngách con ít cạnh tranh hơn nhưng vẫn thơm (mỗi cái 1 dòng + vì sao).',
    '4. CHIẾN LƯỢC TRAFFIC ĐỀ XUẤT: kênh cụ thể + format content + tần suất.',
    '5. RỦI RO & ToS: điều cần tránh.',
    'Ngắn gọn, mỗi mục tối đa 4 dòng. Không hứa hẹn thu nhập chắc chắn.',
  ].join('\n')
}

/** Bóc mảng JSON từ câu trả lời của agent (chịu được ```json fence hoặc JSON trần). */
function extractJsonArray(text: string): unknown[] | null {
  const candidates: string[] = []
  const fenced = text.match(/```json\s*([\s\S]*?)```/i) || text.match(/```\s*([\s\S]*?)```/)
  if (fenced) candidates.push(fenced[1])
  const bracket = text.match(/\[[\s\S]*\]/)
  if (bracket) candidates.push(bracket[0])
  for (const c of candidates) {
    try {
      const parsed: unknown = JSON.parse(c.trim())
      if (Array.isArray(parsed)) return parsed
    } catch {
      /* thử candidate tiếp theo */
    }
  }
  return null
}

interface AiNicheSuggestion {
  id?: unknown
  label?: unknown
  roi?: unknown
  commission?: unknown
  trafficStrategy?: unknown
  recommendedModel?: unknown
  tosCaution?: unknown
  score?: unknown
  rationale?: unknown
  suggestedLinks?: unknown
}

/** Validate + chuẩn hóa một suggestion thành GraphNode. Trả null nếu thiếu trường bắt buộc. */
function toAiNode(s: AiNicheSuggestion, index: number, total: number): GraphNode | null {
  if (typeof s.label !== 'string' || !s.label.trim()) return null
  const str = (v: unknown, fb: string) => (typeof v === 'string' && v.trim() ? v.trim() : fb)
  const score = typeof s.score === 'number' ? Math.max(0, Math.min(100, Math.round(s.score))) : 70
  const angle = (index / Math.max(total, 1)) * 2 * Math.PI - Math.PI / 2
  return {
    id: `ai_niche_${typeof s.id === 'string' && s.id.trim() ? s.id.trim().replace(/[^a-z0-9_]/gi, '').toLowerCase() : `scan${Date.now() % 100000}_${index}`}`,
    label: s.label.trim(),
    category: 'niche',
    val: 18 + Math.round(score / 12),
    color: '#10B981',
    aiGenerated: true,
    score,
    rationale: str(s.rationale, 'Ngách mới do AI phát hiện từ trend hiện tại.'),
    x: 400 + Math.cos(angle) * 250,
    y: 260 + Math.sin(angle) * 190,
    vx: (Math.random() - 0.5) * 0.5,
    vy: (Math.random() - 0.5) * 0.5,
    details: {
      roi: str(s.roi, 'Đang đánh giá'),
      commission: str(s.commission, 'Đang đánh giá'),
      trafficStrategy: str(s.trafficStrategy, 'Ưu tiên video ngắn TikTok/Reels/Shorts.'),
      recommendedModel: str(s.recommendedModel, 'Gemini Flash'),
      tosCaution: str(s.tosCaution, 'Tuân thủ ToS nền tảng và ghi rõ disclosure affiliate.'),
    },
  }
}

/**
 * Dựng sẵn prompt tạo kịch bản từ dữ liệu của node đang chọn, để trang AI Copilot
 * tự nạp vào ô nhập liệu (qua query param ?prompt=...).
 */
function buildNodePrompt(node: GraphNode | null): string {
  if (!node) return 'Tạo kịch bản video TikTok 60 giây.'
  const d = node.details
  const lines = [`Tạo kịch bản video TikTok 60 giây cho ${node.label}.`]
  if (d) {
    lines.push(`Hiệu quả kỳ vọng: ${d.roi}.`)
    lines.push(`Tỷ lệ hoa hồng: ${d.commission}.`)
    lines.push(`Chiến lược kéo traffic: ${d.trafficStrategy}.`)
    lines.push(`Mô hình AI khuyến nghị: ${d.recommendedModel}.`)
    lines.push(`Bắt buộc tuân thủ ToS: ${d.tosCaution}.`)
  }
  lines.push(
    'Kịch bản gồm: hook 3 giây giữ chân người xem, 3 phân đoạn nội dung (mỗi đoạn có gợi ý hình ảnh + lời thoại), caption gợi ý kèm hashtag, và phần kiểm tra tuân thủ ToS ở cuối.',
  )
  return lines.join('\n')
}

export function InteractiveKnowledgeGraph() {
  const router = useRouter()
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(DEFAULT_NODES[0])
  const [selectedCategory, setSelectedCategory] = useState<string>('all')
  const [zoomLevel, setZoomLevel] = useState<number>(1)
  const [nodes, setNodes] = useState<GraphNode[]>([])
  const [links, setLinks] = useState<GraphLink[]>(DEFAULT_LINKS)
  // Vị trí animation sống trong ref: cập nhật 60fps bằng setNodes sẽ rerender
  // toàn bộ trang chủ liên tục và làm nghẽn điều hướng Next Link từ trang chủ.
  const nodesRef = useRef<GraphNode[]>([])
  useEffect(() => {
    nodesRef.current = nodes
  }, [nodes])

  // ── AI Niche Scanner: agent tìm ngách mới & vùng tối ưu ──
  // Cấu trúc chọn provider/model bê nguyên từ AI Chat Pro
  const { providers } = useAiProviders()
  const { connections } = useAiConnections()
  const [providerId, setProviderId] = useState<string>('')
  const [model, setModel] = useState<string>('')
  const activeConns = connections.filter((c) => c.status === 'active')
  // Ẩn provider không phải model chat (VD: TinyFish — Search/Fetch API).
  const activeMeta = providers.filter((p) => p.supportsChat !== false && activeConns.some((c) => c.provider === p.id))
  const currentMeta = providers.find((p) => p.id === providerId)

  // Mặc định chọn provider active đầu tiên + model mặc định của nó
  useEffect(() => {
    if (!providerId && activeMeta.length > 0) {
      setProviderId(activeMeta[0].id)
      setModel(activeMeta[0].defaultModel)
    }
  }, [providerId, activeMeta])

  // Đổi provider → reset model về default nếu model hiện tại không thuộc provider mới
  useEffect(() => {
    if (currentMeta && model && !currentMeta.models.includes(model)) {
      setModel(currentMeta.defaultModel)
    }
  }, [currentMeta, model])
  const [scanning, setScanning] = useState(false)
  const [scanError, setScanError] = useState<string | null>(null)
  const [scanNotice, setScanNotice] = useState<string | null>(null)
  // Tiến độ: mốc bắt đầu + số giây đã chạy (tick mỗi giây khi đang quét)
  const [scanStartedAt, setScanStartedAt] = useState<number | null>(null)
  const [scanElapsedMs, setScanElapsedMs] = useState(0)
  const scanAbortRef = useRef<AbortController | null>(null)
  // Provider/model thực tế của lần quét gần nhất (kể cả khi server tự fallback)
  const [scanUsed, setScanUsed] = useState<{ provider: string; model?: string; degraded?: boolean; fallback?: { from: string; to: string } } | null>(null)
  const [analyzing, setAnalyzing] = useState(false)
  const [aiInsight, setAiInsight] = useState<string | null>(null)
  const [aiInsightFor, setAiInsightFor] = useState<string | null>(null)
  // Ngách đã dùng — nguyên tắc: đã dùng thì không bao giờ đề xuất lại
  const [usedNiches, setUsedNiches] = useState<UsedNiche[]>([])
  const usedSlugs = new Set(usedNiches.map((u) => u.slug))
  const [markingUsed, setMarkingUsed] = useState(false)

  // Nạp danh sách đã dùng lúc mở trang (để loại trừ + gắn badge)
  useEffect(() => {
    fetchUsedNiches()
      .then(setUsedNiches)
      .catch(() => {
        /* backend cũ chưa có API — quét vẫn chạy, chỉ thiếu chống lặp */
      })
  }, [])

  const aiNodes = nodes.filter((n) => n.aiGenerated).sort((a, b) => (b.score ?? 0) - (a.score ?? 0))

  const requireProvider = (): string | null => {
    if (!providerId) {
      setScanError('Chưa kết nối AI provider nào. Hãy vào Cài đặt → AI Pro để kết nối key trước khi dùng AI quét ngách.')
      return null
    }
    return providerId
  }

  // ── Giao thức Agent cho quét ngách ──────────────────────────────────
  // Áp dụng từ tài liệu nn-llm-agent-v1: vòng lặp agent gồm các bước hiển thị
  // được (perceive → propose → score → diversify), guard bắt buộc
  // (timeout, giới hạn ứng viên) và human-in-the-loop (người duyệt cuối).
  // Timeout 10 phút: model reasoning (VD: claude-opus-5.5 qua UTIM) mỗi turn
  // có thể mất 30-60s, cộng web_search — 3 phút không đủ là lỗi thiết kế cũ.
  const SCAN_TIMEOUT_MS = 10 * 60 * 1000
  // Trần của chính request phải CAO HƠN guard ở trên: guard settle trước để người
  // dùng thấy "quá hạn … phút" và nút Thử lại, rồi abort mới cắt request đang treo.
  // Thiếu dòng này, api.ts cắt request ở 20s mặc định và báo lỗi mạng sai sự thật.
  const SCAN_REQUEST_TIMEOUT_MS = SCAN_TIMEOUT_MS + 60_000
  const SCAN_MAX_CANDIDATES = 24
  const SCAN_TOP_K = 10
  // Số turn agent cho vòng quét: 4 là đủ (2 lần web_search + tổng hợp),
  // giảm độ trễ so với 6 turns mà chất lượng đề xuất không giảm đáng kể.
  const SCAN_MAX_TURNS = 4

  interface ScanStep {
    id: string
    label: string
    hint: string
    status: 'pending' | 'running' | 'done' | 'error'
    detail?: string
  }
  const [scanSteps, setScanSteps] = useState<ScanStep[] | null>(null)
  /** Pool ứng viên dự phòng của lần quét gần nhất — dùng để backfill khi chọn ngách. */
  const poolRef = useRef<unknown[]>([])
  const [backfilling, setBackfilling] = useState(false)

  const setStep = (id: string, patch: Partial<ScanStep>) =>
    setScanSteps((prev) => (prev ? prev.map((s) => (s.id === id ? { ...s, ...patch } : s)) : prev))

  // Đồng hồ đếm giây trong lúc quét: quét thật mất ~2,5 phút, không có phản hồi
  // thì người dùng tưởng treo và bấm lại nhiều lần.
  useEffect(() => {
    if (!scanning || scanStartedAt === null) return
    setScanElapsedMs(Date.now() - scanStartedAt)
    const id = setInterval(() => setScanElapsedMs(Date.now() - scanStartedAt), 1000)
    return () => clearInterval(id)
  }, [scanning, scanStartedAt])

  /** Nút Huỷ: abort request đang bay → runScanTask settle → finally mở lại nút. */
  const cancelScan = () => {
    scanAbortRef.current?.abort()
  }

  /** Agent research trend MMO 2026 → đề xuất ngách mới → trộn server-side → vẽ lên graph. */
  const handleScan = async () => {
    if (scanning) return
    const provider = requireProvider()
    if (!provider) return
    setScanning(true)
    setScanError(null)
    setScanNotice(null)
    setScanSteps([
      { id: 'context', label: 'Thu thập ngữ cảnh', hint: 'ngách đã dùng + tín hiệu kaizen + graph hiện tại', status: 'running' },
      { id: 'propose', label: 'AI đề xuất ngách', hint: 'agent + web_search, đa dạng ≥6 nhóm chủ đề', status: 'pending' },
      { id: 'score', label: 'Chấm điểm đa tiêu chí', hint: 'AI score + novelty + exploration + feedback', status: 'pending' },
      { id: 'diversify', label: 'Đa dạng hóa MMR', hint: `top ${SCAN_TOP_K}, topicCap=2, λ=0.55`, status: 'pending' },
      { id: 'human', label: 'Chờ bạn duyệt', hint: 'human-in-the-loop: chọn ngách để dùng', status: 'pending' },
    ])
    // Guard: trần thời gian + huỷ thật — runScanTask không bao giờ reject, nên
    // khối finally luôn chạy và nút quét luôn được mở lại kể cả khi provider lỗi.
    const abort = new AbortController()
    scanAbortRef.current = abort
    setScanStartedAt(Date.now())
    setScanElapsedMs(0)
    setScanUsed(null)
    try {
      // B1 — PERCEIVE (tool đọc, luôn cho phép): lấy danh sách đã dùng MỚI NHẤT
      let used: UsedNiche[] = usedNiches
      try {
        used = await fetchUsedNiches()
        setUsedNiches(used)
      } catch {
        /* bỏ qua — vẫn quét được, chỉ thiếu chống lặp */
      }
      setStep('context', { status: 'done', detail: `${used.length} ngách đã dùng · ${nodes.length} node trên graph` })
      // B2 — PROPOSE: agent research trend MMO 2026
      setStep('propose', { status: 'running' })
      const outcome = await runScanTask({
        task: () =>
          sendAgentRun(
            provider,
            [
              {
                role: 'user' as const,
                content: buildNicheScanPrompt(
                  nodes.map((n) => n.label),
                  nodes.map((n) => n.id),
                  used.map((u) => u.label),
                ),
              },
            ],
            model || undefined,
            // maxTokens 8000: model reasoning (claude-opus-5.5) dùng ~2-3k tokens cho
            // reasoning, chỉ còn ~1k cho JSON output → 4096 cũ khiến JSON bị cắt cụt,
            // parse fail với lỗi "AI không trả về danh sách ngách hợp lệ".
            { maxTurns: SCAN_MAX_TURNS, tools: ['web_search', 'fetch_url', 'get_current_time'], maxTokens: 8000, outputMode: 'json', signal: abort.signal, timeoutMs: SCAN_REQUEST_TIMEOUT_MS },
          ),
        timeoutMs: SCAN_TIMEOUT_MS,
        signal: abort.signal,
        label: 'Vòng quét',
      })
      // `in` thay vì `!outcome.ok`: tsconfig của apps/web có strict:false nên
      // discriminant boolean không thu hẹp kiểu (kiểm chứng bằng tsc).
      if (!('value' in outcome)) {
        if (outcome.cancelled) {
          // Người dùng bấm Huỷ — không phải lỗi, chỉ dừng vòng quét
          setScanNotice('Đã huỷ vòng quét. Bấm "AI Quét Ngách Tối Ưu" để chạy lại.')
          setScanSteps((prev) =>
            prev ? prev.map((s) => (s.status === 'running' ? { ...s, status: 'pending' as const } : s)) : prev,
          )
          return
        }
        // Quá hạn / lỗi: huỷ request còn treo để không có setState sau khi đã thoát
        abort.abort()
        throw new Error(outcome.error)
      }
      const res = outcome.value
      const parsed = extractJsonArray(res.content)
      const nm = (id: string) => providers.find((p) => p.id === id)?.name ?? id
      // Provider/model thực tế đã chạy (server có thể tự fallback hoặc bỏ tools)
      setScanUsed({ provider: res.provider, model: res.model, degraded: res.degraded, fallback: res.fallback })
      if (res.fallback) {
        setScanNotice(`${nm(res.fallback.from)} gặp lỗi nên đã tự động chuyển sang ${nm(res.fallback.to)}.`)
      }
      if (res.degraded) {
        setScanNotice((prev) =>
          prev
            ? `${prev} Lần quét này chạy không có tool web_search (provider từ chối payload tools) nên dữ liệu có thể kém tươi mới.`
            : 'Provider từ chối payload tools nên lần quét này chạy không có web_search — dữ liệu có thể kém tươi mới.',
        )
      }
      if (!parsed || parsed.length === 0) {
        throw new Error('AI không trả về danh sách ngách hợp lệ. Hãy bấm quét lại.')
      }
      // Guard: giới hạn ứng viên mỗi lần quét
      const pool = parsed.slice(0, SCAN_MAX_CANDIDATES)
      poolRef.current = pool
      setStep('propose', { status: 'done', detail: `${pool.length} ứng viên` })
      // B3+B4 — SCORE + DIVERSIFY (tool local qua API): loại cứng đã dùng +
      // loại mềm paraphrase + chấm điểm đa tiêu chí + MMR → top K đa dạng
      setStep('score', { status: 'running' })
      let suggestions: MixedNiche[]
      try {
        const mixed = await mixNiches(pool, SCAN_TOP_K, { lambda: 0.55, topicCap: 2 })
        suggestions = mixed.picked
      } catch {
        // Backend cũ chưa có /niches/mix — fallback: dùng trực tiếp kết quả AI
        suggestions = (pool.slice(0, 5) as MixedNiche[]).map((s) => ({ ...s, mixScore: s.score ?? 70 }))
      }
      setStep('score', { status: 'done', detail: `${suggestions.length} ngách đạt` })
      setStep('diversify', { status: 'done', detail: `MMR λ=0.55 · topicCap=2` })
      if (suggestions.length === 0) {
        throw new Error('Tất cả ngách AI đề xuất đều đã dùng hoặc trùng lặp. Hãy bấm quét lại để AI tìm hướng mới.')
      }
      const knownIds = new Set(nodes.map((n) => n.id))
      const newNodes: GraphNode[] = []
      const newLinks: GraphLink[] = []
      suggestions.forEach((raw) => {
        const s = raw as AiNicheSuggestion
        const node = toAiNode(s, newNodes.length, suggestions.length)
        if (!node || knownIds.has(node.id)) return
        knownIds.add(node.id)
        // Điểm hiển thị: ưu tiên mixScore từ thuật toán trộn
        if (typeof raw.mixScore === 'number') node.score = Math.max(0, Math.min(100, Math.round(raw.mixScore)))
        newNodes.push(node)
        const targets = Array.isArray(s.suggestedLinks) ? (s.suggestedLinks as unknown[]) : []
        targets.slice(0, 3).forEach((t) => {
          if (typeof t === 'string' && knownIds.has(t) && t !== node.id) {
            newLinks.push({ source: node.id, target: t, label: 'AI đề xuất' })
          }
        })
      })
      if (newNodes.length === 0) throw new Error('AI không đề xuất được ngách mới nào. Hãy bấm quét lại.')
      setNodes((prev) => [...prev, ...newNodes])
      setLinks((prev) => [...prev, ...newLinks])
      setSelectedNode(newNodes[0])
      // B5 — HUMAN-IN-THE-LOOP: ngách là đề xuất, chờ người duyệt/chọn
      setStep('human', { status: 'running', detail: `${newNodes.length} ngách chờ duyệt` })
    } catch (err) {
      setScanSteps((prev) =>
        prev
          ? prev.map((s) => (s.status === 'running' ? { ...s, status: 'error' as const } : s))
          : prev,
      )
      setScanError(
        err instanceof ApiError ? err.message : err instanceof Error ? err.message : 'Quét ngách thất bại. Hãy thử lại.',
      )
    } finally {
      scanAbortRef.current = null
      setScanStartedAt(null)
      setScanning(false)
    }
  }

  /** Slug chuẩn của node — khớp logic chống lặp phía backend. */
  const nodeSlug = (n: GraphNode): string => {
    const m = /^ai_niche_(.+)$/.exec(n.id)
    if (m && m[1] && !/^scan\d+_\d+$/.test(m[1])) return m[1]
    return slugifyNiche(n.label)
  }
  const isNodeUsed = (n: GraphNode | null): boolean => !!n && usedSlugs.has(nodeSlug(n))

  /**
   * Chọn ngách = đánh dấu đã dùng (không còn là ưu tiên, không đề xuất lại)
   * + bổ sung ngay 1 ngách mới tốt nhất từ pool dự phòng (backfill).
   * Áp dụng giao thức agent: hành động "ghi" (đánh dấu) luôn đi kèm người duyệt
   * (chính thao tác bấm nút của user) và có trace rõ ràng.
   */
  const handlePickNiche = async (n: GraphNode) => {
    if (markingUsed || backfilling) return
    setMarkingUsed(true)
    try {
      const visibleSlugs = nodes.filter((x) => x.aiGenerated).map((x) => nodeSlug(x))
      let backfill: MixedNiche | null = null
      setBackfilling(true)
      try {
        const res = await replaceNiche({
          pickedSlug: nodeSlug(n),
          pickedLabel: n.label,
          pickedCategory: n.category,
          pickedScore: n.score,
          pickedRationale: n.rationale,
          pool: poolRef.current,
          visibleSlugs,
        })
        backfill = res.backfill
      } catch {
        // Backend cũ chưa có /niches/replace — fallback: chỉ đánh dấu đã dùng
        await markNicheUsed({
          slug: nodeSlug(n),
          label: n.label,
          category: n.category,
          score: n.score,
          rationale: n.rationale,
          source: 'scan',
        })
      } finally {
        setBackfilling(false)
      }
      setUsedNiches(await fetchUsedNiches())
      setStep('human', { status: 'done', detail: `Đã chọn: ${n.label}` })
      if (backfill) {
        const node = toAiNode(backfill as AiNicheSuggestion, 0, 1)
        if (node) {
          if (typeof backfill.mixScore === 'number')
            node.score = Math.max(0, Math.min(100, Math.round(backfill.mixScore)))
          node.isBackfill = true
          // Đặt cạnh ngách vừa chọn để thấy rõ sự thay thế
          node.x = (n.x ?? 400) + 130
          node.y = (n.y ?? 260) - 90
          setNodes((prev) => [...prev, node])
          setLinks((prev) => [...prev, { source: node.id, target: n.id, label: 'Thay thế' }])
          setSelectedNode(node)
        }
      } else if (poolRef.current.length > 0) {
        setScanError('Đã chọn ngách nhưng pool dự phòng đã cạn — hãy bấm "AI Quét Ngách Tối Ưu" để bổ sung.')
      }
    } catch {
      setScanError('Không lưu được trạng thái đã dùng. Hãy thử lại.')
    } finally {
      setMarkingUsed(false)
    }
  }

  /** Giữ tên cũ cho các chỗ gọi hiện tại — thực chất là chọn + backfill. */
  const handleMarkUsed = handlePickNiche

  const handleUnmarkUsed = async (n: GraphNode) => {
    try {
      await unmarkNicheUsed(nodeSlug(n))
      setUsedNiches(await fetchUsedNiches())
    } catch {
      setScanError('Không bỏ đánh dấu được. Hãy thử lại.')
    }
  }

  /** Click "Dùng Copilot tạo kịch bản" = chọn ngách → đánh dấu đã dùng + backfill ngách mới. */
  const handleCopilotClick = (n: GraphNode | null) => {
    if (!n || isNodeUsed(n)) return
    // Không chặn điều hướng sang Copilot: chạy chọn + backfill nền
    handlePickNiche(n).catch(() => {})
  }

  /** Mapping ngách → Video Faceless: tạo dự án từ node đang chọn rồi mở thẳng
   * tab Kịch bản (nơi có nút "Xuất brief Director Studio"). */
  const [creatingVideo, setCreatingVideo] = useState(false)
  const handleCreateVideoProject = async (n: GraphNode | null) => {
    if (!n || creatingVideo) return
    setCreatingVideo(true)
    try {
      const title = n.label.length > 150 ? n.label.slice(0, 150) : n.label
      const p = await createVideoProject({ title, series: 'Ngách AI' })
      // Đánh dấu ngách đã dùng + backfill như luồng Copilot (chạy nền, không chặn)
      handlePickNiche(n).catch(() => {})
      router.push(`/video-faceless?project=${p.id}&tab=script`)
    } catch {
      setScanError('Không tạo được dự án Video Faceless. Hãy thử lại.')
    } finally {
      setCreatingVideo(false)
    }
  }

  /** Ghi nhận kết quả dùng ngách — vòng kaizen cho lần trộn sau. */
  const handleFeedback = async (n: GraphNode, outcome: number, label: string) => {
    try {
      if (!isNodeUsed(n)) await handleMarkUsed(n)
      await recordNicheFeedback(nodeSlug(n), { status: 'done', outcome, feedback: label })
      setUsedNiches(await fetchUsedNiches())
    } catch {
      setScanError('Không ghi nhận kết quả được. Hãy thử lại.')
    }
  }

  /** Xóa toàn bộ node/link do AI đề xuất, giữ nguyên dữ liệu gốc. */
  const clearAiNodes = () => {    const aiIds = new Set(nodes.filter((n) => n.aiGenerated).map((n) => n.id))
    if (aiIds.size === 0) return
    setNodes((prev) => prev.filter((n) => !n.aiGenerated))
    setLinks((prev) => prev.filter((l) => !aiIds.has(l.source) && !aiIds.has(l.target)))
    setSelectedNode((prev) => (prev && aiIds.has(prev.id) ? null : prev))
  }

  /** Agent phân tích chuyên sâu node đang chọn (trend, cạnh tranh, sub-ngách). */
  const handleAnalyze = async () => {
    if (!selectedNode || analyzing) return
    const provider = requireProvider()
    if (!provider) return
    setAnalyzing(true)
    try {
      const res = await sendAgentRun(
        provider,
        [{ role: 'user' as const, content: buildNodeAnalysisPrompt(selectedNode) }],
        model || undefined,
        { maxTurns: 8, tools: ['web_search', 'fetch_url', 'get_current_time'], timeoutMs: AGENT_RUN_TIMEOUT_MS },
      )
      setAiInsight(res.content)
      setAiInsightFor(selectedNode.id)
    } catch (err) {
      setAiInsight(err instanceof ApiError ? `Lỗi: ${err.message}` : 'Phân tích thất bại. Hãy thử lại.')
      setAiInsightFor(selectedNode.id)
    } finally {
      setAnalyzing(false)
    }
  }

  // Đổi node chọn → xóa insight cũ
  useEffect(() => {
    setAiInsight(null)
    setAiInsightFor(null)
  }, [selectedNode?.id])

  // Initialize node positions
  useEffect(() => {
    const initializedNodes = DEFAULT_NODES.map((n, i) => {
      const angle = (i / DEFAULT_NODES.length) * 2 * Math.PI
      const radius = 140 + (i % 3) * 60
      return {
        ...n,
        x: 400 + Math.cos(angle) * radius,
        y: 260 + Math.sin(angle) * radius,
        vx: (Math.random() - 0.5) * 0.5,
        vy: (Math.random() - 0.5) * 0.5,
      }
    })
    setNodes(initializedNodes)
  }, [])

  // Animation Loop with simple force layout
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || nodesRef.current.length === 0) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let animationId: number

    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height)

      ctx.save()
      ctx.translate(canvas.width / 2, canvas.height / 2)
      ctx.scale(zoomLevel, zoomLevel)
      ctx.translate(-canvas.width / 2, -canvas.height / 2)

      // Draw Links
      links.forEach((link) => {
        const sourceNode = nodesRef.current.find((n) => n.id === link.source)
        const targetNode = nodesRef.current.find((n) => n.id === link.target)

        if (sourceNode && targetNode && sourceNode.x && sourceNode.y && targetNode.x && targetNode.y) {
          ctx.beginPath()
          ctx.moveTo(sourceNode.x, sourceNode.y)
          ctx.lineTo(targetNode.x, targetNode.y)
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)'
          ctx.lineWidth = 1.5
          ctx.stroke()

          // Draw small glow pulse dot on link
          const pulse = (Date.now() / 1500) % 1
          const dotX = sourceNode.x + (targetNode.x - sourceNode.x) * pulse
          const dotY = sourceNode.y + (targetNode.y - sourceNode.y) * pulse
          ctx.beginPath()
          ctx.arc(dotX, dotY, 2.5, 0, Math.PI * 2)
          ctx.fillStyle = '#10B981'
          ctx.fill()
        }
      })

      // Draw Nodes
      nodesRef.current.forEach((node) => {
        if (!node.x || !node.y) return

        const isFilteredOut = selectedCategory !== 'all' && node.category !== selectedCategory
        const isSelected = selectedNode?.id === node.id
        // Ngách đã dùng: làm mờ — không còn là ưu tiên
        const nodeUsed = usedSlugs.has(nodeSlug(node))
        ctx.globalAlpha = nodeUsed ? 0.4 : 1

        // Node circle glow
        if (isSelected) {
          ctx.beginPath()
          ctx.arc(node.x, node.y, node.val + 8, 0, Math.PI * 2)
          ctx.fillStyle = 'rgba(16, 185, 129, 0.25)'
          ctx.fill()
        }

        // Vòng đứt nét cho node do AI đề xuất (vùng tối ưu)
        if (node.aiGenerated) {
          ctx.beginPath()
          ctx.arc(node.x, node.y, node.val + 5, 0, Math.PI * 2)
          ctx.setLineDash([5, 4])
          ctx.lineWidth = 2
          ctx.strokeStyle = '#10B981'
          ctx.stroke()
          ctx.setLineDash([])
          ctx.font = 'bold 9px Plus Jakarta Sans'
          ctx.fillStyle = '#10B981'
          ctx.textAlign = 'center'
          ctx.fillText('✦ AI', node.x, node.y - node.val - 9)
        }

        // Vòng tím cho node backfill — ngách mới thay thế ngách vừa chọn
        if (node.isBackfill) {
          ctx.beginPath()
          ctx.arc(node.x, node.y, node.val + 9, 0, Math.PI * 2)
          ctx.lineWidth = 2
          ctx.strokeStyle = '#A78BFA'
          ctx.stroke()
          ctx.font = 'bold 9px Plus Jakarta Sans'
          ctx.fillStyle = '#A78BFA'
          ctx.textAlign = 'center'
          ctx.fillText('MỚI', node.x, node.y - node.val - 22)
        }

        ctx.beginPath()
        ctx.arc(node.x, node.y, node.val, 0, Math.PI * 2)
        ctx.fillStyle = isFilteredOut ? 'rgba(50, 60, 80, 0.4)' : node.color
        ctx.fill()
        ctx.lineWidth = isSelected ? 3 : 1.5
        ctx.strokeStyle = isSelected ? '#FFFFFF' : 'rgba(255, 255, 255, 0.3)'
        ctx.stroke()

        // Label text
        ctx.font = isSelected ? 'bold 12px Plus Jakarta Sans' : '11px Plus Jakarta Sans'
        ctx.fillStyle = isFilteredOut ? 'rgba(148, 163, 184, 0.4)' : '#FFFFFF'
        ctx.textAlign = 'center'
        ctx.fillText(node.label, node.x, node.y + node.val + 14)
        ctx.globalAlpha = 1
      })

      ctx.restore()

      // Slight floating motion — mutate ref, không setState mỗi frame.
      nodesRef.current.forEach((n) => {
        n.x = (n.x || 400) + (n.vx || 0)
        n.y = (n.y || 260) + (n.vy || 0)
        if (n.x < 60 || n.x > 740) n.vx = -(n.vx || 0.2)
        if (n.y < 60 || n.y > 460) n.vy = -(n.vy || 0.2)
      })

      animationId = requestAnimationFrame(render)
    }

    render()

    return () => {
      cancelAnimationFrame(animationId)
    }
  }, [nodes.length, links, selectedNode, selectedCategory, zoomLevel, usedNiches])

  // Handle Canvas Click to select node
  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    const clickX = (e.clientX - rect.left - canvas.width / 2) / zoomLevel + canvas.width / 2
    const clickY = (e.clientY - rect.top - canvas.height / 2) / zoomLevel + canvas.height / 2

    // Find clicked node
    const found = nodesRef.current.find((n) => {
      if (!n.x || !n.y) return false
      const dist = Math.sqrt((n.x - clickX) ** 2 + (n.y - clickY) ** 2)
      return dist <= n.val + 5
    })

    if (found) {
      setSelectedNode(found)
    }
  }

  // URL sang AI Copilot: mang theo prompt + tự chạy + provider/model đang chọn
  const copilotParams = new URLSearchParams()
  copilotParams.set('prompt', buildNodePrompt(selectedNode))
  copilotParams.set('autorun', '1')
  if (providerId) copilotParams.set('provider', providerId)
  if (model) copilotParams.set('model', model)
  const copilotUrl = `/ai-copilot?${copilotParams.toString()}`

  return (
    <div className="glass-panel rounded-2xl p-6 border border-white/10 shadow-xl">
      {/* Header controls */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-5 border-b border-white/10">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-lg bg-brand-violet/20 text-brand-violet border border-brand-violet/30">
              <Network className="w-5 h-5" />
            </span>
            <h3 className="font-bold text-lg text-white">Biểu Đồ Tri Thức Kiếm Tiền (Knowledge Graph)</h3>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Kế thừa Wiki Mode của WeKnora: Trực quan hóa quan hệ giữa Ngách (Niche) → Sản phẩm → Mạng Affiliate → Kênh phân phối
          </p>
        </div>

        {/* Filter Badges */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {[
            { id: 'all', label: 'Tất cả' },
            { id: 'niche', label: 'Ngách MMO' },
            { id: 'platform', label: 'Nền tảng' },
            { id: 'product', label: 'Sản phẩm' },
            { id: 'channel', label: 'Kênh Traffic' },
          ].map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`text-xs px-3 py-1.5 rounded-lg font-medium transition-all ${
                selectedCategory === cat.id
                  ? 'bg-brand-emerald text-dark-950 font-bold shadow-glow-emerald'
                  : 'bg-dark-850 text-slate-300 hover:text-white border border-white/5'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* AI Niche Scanner toolbar */}
      <div className="flex flex-wrap items-center gap-2 mt-4">
        {/* Chọn provider/model — cùng cấu trúc với AI Chat Pro */}
        <AiModelSelector
          providerId={providerId}
          onProviderChange={setProviderId}
          model={model}
          onModelChange={setModel}
          activeMeta={activeMeta}
          currentMeta={currentMeta}
        />
        <button
          onClick={handleScan}
          disabled={scanning}
          className="py-2.5 px-4 rounded-lg bg-gradient-to-r from-brand-emerald to-brand-cyan text-dark-950 font-bold text-xs flex items-center gap-2 hover:opacity-95 shadow-glow-emerald transition-all disabled:opacity-60 disabled:cursor-wait"
        >
          {scanning ? <Loader2 className="w-4 h-4 animate-spin" /> : <ScanSearch className="w-4 h-4" />}
          <span>{scanning ? `AI đang quét… ${formatElapsed(scanElapsedMs)}` : scanSteps ? 'AI Quét Lại Ngách Tối Ưu' : 'AI Quét Ngách Tối Ưu'}</span>
        </button>
        {scanning && (
          <button
            onClick={cancelScan}
            className="py-2.5 px-3 rounded-lg border border-red-500/40 text-red-300 text-xs font-medium flex items-center gap-1.5 hover:bg-red-950/40 hover:text-red-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-400/60 transition-all"
            aria-label="Huỷ vòng quét đang chạy"
          >
            <X className="w-3.5 h-3.5" />
            <span>Huỷ</span>
          </button>
        )}
        {!scanning && (scanError || scanNotice) && (
          <button
            onClick={handleScan}
            className="py-2.5 px-3 rounded-lg border border-brand-cyan/40 text-brand-cyan text-xs font-medium flex items-center gap-1.5 hover:bg-brand-cyan/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-cyan/60 transition-all"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Thử lại</span>
          </button>
        )}
        {aiNodes.length > 0 && (
          <button
            onClick={clearAiNodes}
            className="py-2.5 px-3 rounded-lg border border-white/10 text-slate-300 text-xs font-medium flex items-center gap-1.5 hover:text-white hover:border-white/25 transition-all"
          >
            <X className="w-3.5 h-3.5" />
            <span>Xóa {aiNodes.length} gợi ý AI</span>
          </button>
        )}
        <span className="text-[11px] text-slate-500">
          {currentMeta
            ? `Dùng key ${currentMeta.name} · model ${model || currentMeta.defaultModel} để quét trend MMO 2026, đề xuất ngách mới và vẽ lên bản đồ.`
            : 'Kết nối key AI ở Cài đặt → AI Pro để bật quét ngách.'}
        </span>
      </div>
      {/* Tiến độ vòng quét: % theo bước + thời gian đã chạy + cảnh báo chậm */}
      {scanning && (
        <div className="mt-3 p-3 rounded-xl bg-dark-900/60 border border-brand-emerald/20">
          <div className="flex items-center justify-between gap-3 text-[11px] mb-2">
            <span className="text-slate-300 font-semibold">
              Đang quét trend &amp; tìm ngách… {scanPercent(scanSteps)}%
            </span>
            <span className="text-slate-400 tabular-nums" aria-live="polite">
              {formatElapsed(scanElapsedMs)} · {formatRemaining(scanElapsedMs, SCAN_TIMEOUT_MS)}
            </span>
          </div>
          <div
            className="h-1.5 rounded-full bg-white/10 overflow-hidden"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={scanPercent(scanSteps)}
            aria-label="Tiến độ vòng quét ngách"
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-brand-emerald to-brand-cyan transition-[width] duration-700 ease-out"
              style={{ width: `${scanPercent(scanSteps)}%` }}
            />
          </div>
          {scanSlowHint(scanElapsedMs) && (
            <p className="text-[10px] text-amber-300/90 mt-2">{scanSlowHint(scanElapsedMs)}</p>
          )}
        </div>
      )}

      {scanError && (
        <div className="mt-3 p-3 rounded-lg bg-red-950/30 border border-red-500/30 text-red-200 text-xs flex items-start gap-2">
          <span className="font-bold shrink-0">⚠</span>
          <span>{scanError}</span>
        </div>
      )}
      {scanNotice && !scanError && (
        <div className="mt-3 p-3 rounded-lg bg-amber-950/30 border border-amber-500/30 text-amber-200 text-xs flex items-start gap-2">
          <span className="font-bold shrink-0">⚠</span>
          <span>{scanNotice}</span>
        </div>
      )}

      {/* Trace vòng lặp Agent — giao thức nn-llm-agent-v1: bước + guard + human-in-the-loop */}
      {scanSteps && (
        <div className="mt-3 p-4 rounded-xl bg-dark-900/60 border border-brand-violet/25">
          <p className="text-xs font-bold text-brand-violet mb-1 flex items-center gap-1.5">
            <BrainCircuit className="w-3.5 h-3.5" /> VÒNG LẶP AGENT — QUÉT NGÁCH
          </p>
          <p className="text-[10px] text-slate-500 mb-3">
            Guard: ≤{SCAN_MAX_CANDIDATES} ứng viên/lần quét · timeout {SCAN_TIMEOUT_MS / 60000} phút ·
            hành động "ghi" (đánh dấu đã dùng) luôn cần bạn bấm nút duyệt
          </p>
          <ol className="space-y-1.5">
            {scanSteps.map((s, i) => (
              <li key={s.id} className="flex items-start gap-2.5 text-xs">
                <span
                  className={`mt-0.5 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                    s.status === 'done'
                      ? 'bg-brand-emerald/20 text-brand-emerald'
                      : s.status === 'running'
                        ? 'bg-brand-violet/20 text-brand-violet'
                        : s.status === 'error'
                          ? 'bg-red-500/20 text-red-400'
                          : 'bg-white/5 text-slate-500'
                  }`}
                >
                  {s.status === 'done' ? '✓' : s.status === 'running' ? <Loader2 className="w-3 h-3 animate-spin" /> : s.status === 'error' ? '!' : i + 1}
                </span>
                <div className="min-w-0">
                  <p className={`font-semibold ${s.status === 'pending' ? 'text-slate-500' : 'text-slate-200'}`}>
                    {s.label}
                    {s.detail && <span className="ml-2 font-normal text-slate-400">— {s.detail}</span>}
                  </p>
                  <p className="text-[10px] text-slate-500">{s.hint}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}

      {/* Bảng xếp hạng ngách AI đề xuất */}
      {aiNodes.length > 0 && (
        <div className="mt-4 p-4 rounded-xl bg-dark-900/60 border border-brand-emerald/20">
          <p className="text-xs font-bold text-brand-emerald mb-3 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" /> TOP NGÁCH AI ĐỀ XUẤT — các vùng tối ưu nhất
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
            {aiNodes.map((n, i) => (
              <button
                key={n.id}
                onClick={() => setSelectedNode(n)}
                className="text-left p-3 rounded-lg bg-dark-850/80 border border-white/5 hover:border-brand-emerald/40 transition-all"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-white truncate">
                    #{i + 1} {n.label}
                  </span>
                  <span className="flex items-center gap-1.5 shrink-0">
                    {n.isBackfill && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full font-bold bg-brand-violet/20 text-brand-violet border border-brand-violet/40">
                        MỚI
                      </span>
                    )}
                    {isNodeUsed(n) && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full font-bold bg-slate-500/20 text-slate-400 border border-slate-500/40">
                        ĐÃ DÙNG
                      </span>
                    )}
                    <span className="text-xs font-extrabold text-brand-emerald">{n.score}/100</span>
                  </span>
                </div>
                <div className="h-1.5 mt-2 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-brand-emerald to-brand-cyan"
                    style={{ width: `${n.score ?? 0}%` }}
                  />
                </div>
                {n.rationale && (
                  <p className="text-[11px] text-slate-400 mt-1.5 leading-relaxed">{n.rationale}</p>
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Main interactive area: Canvas + Detail Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-6">
        {/* Canvas area */}
        <div className="lg:col-span-2 relative rounded-xl overflow-hidden bg-dark-950 border border-white/5">
          <canvas
            ref={canvasRef}
            width={800}
            height={520}
            onClick={handleCanvasClick}
            className="w-full h-[380px] sm:h-[460px] cursor-pointer"
          />

          {/* Canvas Floating Controls */}
          <div className="absolute bottom-3 right-3 flex items-center gap-1 bg-dark-900/80 backdrop-blur-md p-1.5 rounded-lg border border-white/10">
            <button
              onClick={() => setZoomLevel((z) => Math.min(z + 0.15, 1.8))}
              className="p-1.5 text-slate-300 hover:text-white hover:bg-white/10 rounded"
              title="Phóng to"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              onClick={() => setZoomLevel((z) => Math.max(z - 0.15, 0.7))}
              className="p-1.5 text-slate-300 hover:text-white hover:bg-white/10 rounded"
              title="Thu nhỏ"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              onClick={() => setZoomLevel(1)}
              className="p-1.5 text-slate-300 hover:text-white hover:bg-white/10 rounded"
              title="Đặt lại zoom"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>

          <div className="absolute top-3 left-3 px-3 py-1 rounded-full bg-dark-900/80 border border-white/10 text-[11px] text-slate-400 flex items-center gap-1.5 font-mono">
            <span className="w-2 h-2 rounded-full bg-brand-emerald animate-pulse"></span>
            Nhấp chuột vào một Node để xem chiến lược AI
          </div>
        </div>

        {/* Node Insight Panel */}
        <div className="glass-panel-glow rounded-xl p-5 flex flex-col justify-between">
          {selectedNode ? (
            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <span
                  className="text-xs px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider text-dark-950"
                  style={{ backgroundColor: selectedNode.color }}
                >
                  {selectedNode.category}
                </span>
                <span className="text-[11px] text-brand-emerald font-mono flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> WeKnora Graph Node
                </span>
              </div>

              <h4 className="text-base font-extrabold text-white mb-2">{selectedNode.label}</h4>
              {isNodeUsed(selectedNode) && (
                <span className="inline-block mb-2 text-[11px] px-2.5 py-1 rounded-full font-bold bg-slate-500/20 text-slate-300 border border-slate-500/40">
                  ✓ Đã dùng — sẽ không đề xuất lại
                </span>
              )}

              {selectedNode.details ? (
                <div className="space-y-3 text-xs mt-4">
                  {selectedNode.aiGenerated && (
                    <div className="p-3 rounded-lg bg-brand-emerald/10 border border-brand-emerald/30 flex items-center justify-between">
                      <span className="font-semibold flex items-center gap-1.5 text-brand-emerald">
                        <Sparkles className="w-3.5 h-3.5" /> Điểm cơ hội AI:
                      </span>
                      <strong className="text-brand-emerald font-extrabold text-sm">{selectedNode.score}/100</strong>
                    </div>
                  )}
                  <div className="p-3 rounded-lg bg-dark-850/80 border border-white/5 flex items-center justify-between">
                    <span className="text-slate-400">Hiệu quả kỳ vọng:</span>
                    <strong className="text-brand-emerald font-bold">{selectedNode.details.roi}</strong>
                  </div>

                  <div className="p-3 rounded-lg bg-dark-850/80 border border-white/5 flex items-center justify-between">
                    <span className="text-slate-400">Tỷ lệ hoa hồng:</span>
                    <strong className="text-white font-bold">{selectedNode.details.commission}</strong>
                  </div>

                  <div className="p-3 rounded-lg bg-dark-850/80 border border-white/5">
                    <p className="text-slate-400 font-semibold mb-1 flex items-center gap-1">
                      <TrendingUp className="w-3.5 h-3.5 text-brand-cyan" /> Chiến lược kéo Traffic:
                    </p>
                    <p className="text-slate-200 leading-relaxed">{selectedNode.details.trafficStrategy}</p>
                  </div>

                  <div className="p-3 rounded-lg bg-dark-850/80 border border-white/5">
                    <p className="text-slate-400 font-semibold mb-1">Mô hình AI khuyến nghị:</p>
                    <p className="text-brand-violet font-mono font-medium">{selectedNode.details.recommendedModel}</p>
                  </div>

                  <div className="p-3 rounded-lg bg-red-950/20 border border-red-500/20 text-red-200 text-[11px]">
                    <span className="font-bold text-red-400">Lưu ý ToS:</span> {selectedNode.details.tosCaution}
                  </div>

                  {/* Chống lặp + kaizen */}
                  <div className="p-3 rounded-lg bg-dark-850/80 border border-white/5">
                    <p className="text-slate-400 font-semibold mb-2">Trạng thái ngách:</p>
                    {isNodeUsed(selectedNode) ? (
                      <button
                        onClick={() => handleUnmarkUsed(selectedNode)}
                        className="text-[11px] px-3 py-1.5 rounded-lg border border-white/15 text-slate-300 hover:text-white hover:border-white/30 transition-all"
                      >
                        Bỏ đánh dấu (cho phép đề xuất lại)
                      </button>
                    ) : (
                      <button
                        onClick={() => handleMarkUsed(selectedNode)}
                        disabled={markingUsed}
                        className="text-[11px] px-3 py-1.5 rounded-lg border border-brand-emerald/40 text-brand-emerald font-bold hover:bg-brand-emerald/10 transition-all disabled:opacity-50"
                      >
                        {markingUsed ? 'Đang lưu...' : '✓ Đánh dấu đã dùng (không đề xuất lại)'}
                      </button>
                    )}
                    <p className="text-slate-500 text-[11px] mt-3 mb-1.5">Kết quả sau khi dùng (kaizen cho lần quét sau):</p>
                    <div className="flex gap-1.5">
                      {[
                        { outcome: 1, label: '👍 Hiệu quả', cls: 'border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/10' },
                        { outcome: 0, label: '😐 Trung bình', cls: 'border-white/15 text-slate-300 hover:bg-white/5' },
                        { outcome: -1, label: '👎 Kém', cls: 'border-red-500/40 text-red-300 hover:bg-red-500/10' },
                      ].map((f) => (
                        <button
                          key={f.outcome}
                          onClick={() => handleFeedback(selectedNode, f.outcome, f.label)}
                          className={`flex-1 text-[11px] px-2 py-1.5 rounded-lg border font-medium transition-all ${f.cls}`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-xs text-slate-400 mt-4 leading-relaxed">
                  Node này là điểm kết nối trung gian trong mạng lưới tiếp thị liên kết. Kết hợp node này với các ngách lợi nhuận cao để tối ưu chỉ số EPC (Earnings Per Click).
                </div>
              )}
            </div>
          ) : (
            <p className="text-xs text-slate-400">Vui lòng chọn một Node trên biểu đồ.</p>
          )}

          <div className="pt-4 border-t border-white/10 mt-4 space-y-2">
            {/* Chọn AI phân tích node — cùng cấu trúc AI Chat Pro, đồng bộ với toolbar */}
            <div className="flex gap-2">
              <AiModelSelector
                providerId={providerId}
                onProviderChange={setProviderId}
                model={model}
                onModelChange={setModel}
                activeMeta={activeMeta}
                currentMeta={currentMeta}
                fullWidth
              />
            </div>
            <button
              onClick={handleAnalyze}
              disabled={analyzing || !selectedNode}
              className="w-full py-2.5 px-4 rounded-lg border border-brand-violet/40 text-brand-violet font-bold text-xs flex items-center justify-center gap-2 hover:bg-brand-violet/10 transition-all disabled:opacity-50 disabled:cursor-wait"
            >
              {analyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <BrainCircuit className="w-4 h-4" />}
              <span>{analyzing ? 'AI đang phân tích...' : 'AI Phân Tích Chuyên Sâu Node Này'}</span>
            </button>
            {aiInsight && aiInsightFor === selectedNode?.id && (
              <div className="p-3 rounded-lg bg-dark-850/80 border border-brand-violet/25 text-xs text-slate-200 leading-relaxed whitespace-pre-line max-h-72 overflow-y-auto">
                {aiInsight}
              </div>
            )}
            <a
              href={copilotUrl}
              onClick={() => handleCopilotClick(selectedNode)}
              className="w-full py-2.5 px-4 rounded-lg bg-gradient-to-r from-brand-emerald to-brand-cyan text-dark-950 font-bold text-xs flex items-center justify-center gap-2 hover:opacity-95 shadow-glow-emerald transition-all"
            >
              <span>Dùng AI Copilot Tạo Kịch Bản Cho Node Này</span>
              <ArrowUpRight className="w-4 h-4" />
            </a>
            <button
              onClick={() => handleCreateVideoProject(selectedNode)}
              disabled={creatingVideo || !selectedNode}
              title="Tạo dự án Video Faceless từ ngách này rồi mở thẳng tab Kịch bản — nơi có nút Xuất brief Director Studio"
              className="w-full py-2.5 px-4 rounded-lg border border-brand-cyan/40 text-brand-cyan font-bold text-xs flex items-center justify-center gap-2 hover:bg-brand-cyan/10 transition-all disabled:opacity-50 disabled:cursor-wait"
            >
              {creatingVideo ? <Loader2 className="w-4 h-4 animate-spin" /> : <Clapperboard className="w-4 h-4" />}
              <span>{creatingVideo ? 'Đang tạo dự án...' : 'Tạo Dự Án Video Faceless Từ Node Này'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
