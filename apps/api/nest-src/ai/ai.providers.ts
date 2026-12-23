/**
 * Metadata các nền tảng AI được hỗ trợ cho chế độ "AI Pro".
 * - `keyUrl`: link chính thức để user tự tạo API key (key của user, không phải của hệ thống).
 * - `baseUrl` + `kind`: dùng NỘI BỘ ở service để validate key và gọi chat — không expose qua API.
 */
export type AiProviderId =
  | 'gemini'
  | 'openai'
  | 'xai'
  | 'anthropic'
  | 'deepseek'
  | 'experientiallabs'
  | 'apmix'
  | 'coarena'
  | 'muse'
  | 'muse-router'
  | 'groq'
  | 'moonshot'
  | 'tinyfish'
  | 'pollinations'
  | 'vyceai'
  | 'koto'
  | 'apinex'
  | 'utim'
  | 'novita'
  | 'freemodel'

type ProviderKind = 'gemini' | 'openai-compatible' | 'anthropic' | 'tinyfish' | 'pollinations' | 'muse-router'

/** Allowlist cứng FreeModel — chỉ baseUrl này + 4 model free, kiểm ở upstream cuối. */
export const FREEMODEL_BASE_URL = 'https://freemodel.in/v1'
export const FREEMODEL_FREE_MODELS = [
  'deepseek-v4.1-flash-1017',
  'gpt-6.2-astra',
  'claude-haiku-5-5',
  'glm-5.3-flash',
] as const

export interface AiProviderMeta {
  id: AiProviderId
  /** Tên hiển thị */
  name: string
  /** Link chính thức để lấy API key */
  keyUrl: string
  /** Models gợi ý */
  models: string[]
  defaultModel: string
  description: string
  /** Ghi chú ngắn về key (VD: "Key miễn phí") — hiển thị ở UI, không secret */
  keyNote?: string
  /** @internal — chỉ dùng ở service */
  baseUrl: string
  /** @internal — chỉ dùng ở service */
  kind: ProviderKind
  /**
   * @internal — model tạo ảnh riêng của provider (cho Studio image()).
   * Mặc định 'gpt-image-1' (OpenAI). VD: VyceAI dùng 'grok-imagine-2'.
   */
  imageModel?: string
}

export const SUPPORTED_PROVIDERS: AiProviderMeta[] = [
  {
    id: 'gemini',
    name: 'Google Gemini',
    keyUrl: 'https://aistudio.google.com/apikey',
    models: ['gemini-3.6-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-pro-preview'],
    defaultModel: 'gemini-3.6-flash',
    description: 'Miễn phí hào phóng, tốc độ nhanh, tốt cho tác vụ hàng ngày.',
    keyNote: 'Key miễn phí',
    baseUrl: 'https://generativelanguage.googleapis.com',
    kind: 'gemini',
  },
  {
    id: 'openai',
    name: 'ChatGPT (OpenAI)',
    keyUrl: 'https://platform.openai.com/api-keys',
    models: ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini'],
    defaultModel: 'gpt-4o-mini',
    description: 'Chất lượng cao, hệ sinh thái lớn, nhiều model lựa chọn.',
    baseUrl: 'https://api.openai.com/v1',
    kind: 'openai-compatible',
  },
  {
    id: 'xai',
    name: 'Grok (xAI)',
    keyUrl: 'https://console.x.ai',
    models: ['grok-3-mini', 'grok-3', 'grok-4'],
    defaultModel: 'grok-3-mini',
    description: 'Cập nhật kiến thức nhanh, phong cách trả lời thẳng thắn.',
    keyNote: 'Cần tài khoản có thanh toán',
    baseUrl: 'https://api.x.ai/v1',
    kind: 'openai-compatible',
  },
  {
    id: 'anthropic',
    name: 'Claude (Anthropic)',
    keyUrl: 'https://console.anthropic.com',
    models: ['claude-haiku-4-5', 'claude-sonnet-4-5', 'claude-opus-4-1'],
    defaultModel: 'claude-haiku-4-5',
    description: 'Viết lách và lập luận xuất sắc, context dài.',
    baseUrl: 'https://api.anthropic.com',
    kind: 'anthropic',
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    keyUrl: 'https://platform.deepseek.com',
    models: ['deepseek-chat', 'deepseek-reasoner'],
    defaultModel: 'deepseek-chat',
    description: 'Chi phí thấp, mạnh về code và toán.',
    baseUrl: 'https://api.deepseek.com/v1',
    kind: 'openai-compatible',
  },
  {
    id: 'experientiallabs',
    name: 'ExperientialLabs',
    keyUrl: 'https://platform.experientiallabs.ai/models/grok-4.7',
    models: ['gpt-5.6-luna', 'deepseek-v4-flash', 'deepseek-v4.1-flash', 'grok-4.7'],
    defaultModel: 'gpt-5.6-luna',
    description:
      'gpt-5.6-luna FREE (test chạy tốt trên key của bạn). Grok 4.7 cần mua credits mới mở khóa.',
    baseUrl: 'https://api.experientiallabs.ai/v1',
    kind: 'openai-compatible',
  },
  {
    id: 'apmix',
    name: 'Apmix',
    keyUrl: 'https://apmix.ai/dashboard',
    models: ['deepseek/deepseek-v4-flash', 'openai/gpt-6-luna'],
    defaultModel: 'deepseek/deepseek-v4-flash',
    description:
      'Miễn phí — model DeepSeek free + GPT free qua Apmix (ID dạng hãng/tên-model), nhập key là chạy ngay.',
    keyNote: 'Có gói miễn phí',
    baseUrl: 'https://api.apmix.ai/v1',
    kind: 'openai-compatible',
  },
  {
    id: 'coarena',
    name: 'Coarena',
    keyUrl: 'https://coarena.ai/account/api',
    models: ['ergo-1-0', 'deepseek-v4-1-flash-1017'],
    defaultModel: 'ergo-1-0',
    description:
      'Ergo 1.0 (free) + DeepSeek V4.1 Flash qua Coarena — free Model API, nhập key là chạy ngay.',
    keyNote: 'Có gói miễn phí',
    baseUrl: 'https://coarena.ai/api/v1',
    kind: 'openai-compatible',
  },
  {
    id: 'muse',
    name: 'Muse (Meta)',
    keyUrl: 'https://dev.meta.ai',
    models: ['muse-spark-1.3', 'muse-spark-1.2', 'muse-spark-1.1'],
    defaultModel: 'muse-spark-1.3',
    description:
      'Model dòng Muse của Meta qua Model API (chuẩn OpenAI). Tạo key tại dev.meta.ai → API keys.',
    baseUrl: 'https://api.meta.ai/v1',
    kind: 'openai-compatible',
  },
  {
    id: 'muse-router',
    name: 'Muse Router',
    keyUrl: 'https://router.mrbit-kiemtien.com',
    models: [
      'muse-spark-1.3',
      'muse-spark-1.1',
      'muse-chat-v2',
      'muse-omni-flash',
      'gpt-4o-muse',
      'muse-coder',
      'muse-analyst',
      'muse-assistant',
      'muse-creative',
      'muse-researcher',
      'muse-wonder-1.0',
    ],
    defaultModel: 'muse-spark-1.3',
    description:
      'Gateway muse2026 riêng của bạn (chuẩn OpenAI): tầng 1 miễn phí + tầng 2 River DeepSeek. Tên model là alias của router, không phải model gốc của Meta.',
    keyNote: 'Gateway riêng — miễn phí',
    baseUrl: 'https://router.mrbit-kiemtien.com/v1',
    kind: 'muse-router',
  },
  {
    id: 'groq',
    name: 'Groq',
    keyUrl: 'https://console.groq.com/keys',
    models: ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'llama-3.3-70b-versatile'],
    defaultModel: 'openai/gpt-oss-120b',
    description:
      'Inference siêu nhanh trên chip LPU, có key miễn phí. Chuẩn OpenAI.',
    keyNote: 'Key miễn phí',
    baseUrl: 'https://api.groq.com/openai/v1',
    kind: 'openai-compatible',
  },
  {
    id: 'moonshot',
    name: 'Kimi (Moonshot AI)',
    keyUrl: 'https://platform.moonshot.ai/console/api-keys',
    models: ['kimi-k3', 'kimi-k2.5', 'moonshot-v1-8k'],
    defaultModel: 'kimi-k3',
    description: 'Dòng model Kimi của Moonshot AI, mạnh tiếng Trung/Anh, context dài.',
    baseUrl: 'https://api.moonshot.ai/v1',
    kind: 'openai-compatible',
  },
  {
    id: 'tinyfish',
    name: 'TinyFish',
    keyUrl: 'https://agent.tinyfish.ai/api-keys',
    models: [],
    defaultModel: '',
    description:
      'Search & Fetch API cho AI agent (không phải model chat): cấp nguồn tìm kiếm web có cấu trúc cho tool web_search/fetch_url của AI Copilot. Gói Search + Fetch miễn phí.',
    keyNote: 'Search + Fetch miễn phí',
    baseUrl: '',
    kind: 'tinyfish',
  },
  {
    id: 'pollinations',
    name: 'Pollinations.ai',
    keyUrl: 'https://enter.pollinations.ai',
    models: [],
    defaultModel: '',
    description:
      'Tạo ảnh AI miễn phí không giới hạn (FLUX): cấp nguồn sinh ảnh cho bước "Sinh ảnh" của Studio. Key miễn phí, không cần thẻ — đăng ký ~1 phút.',
    keyNote: 'Tạo ảnh miễn phí không giới hạn',
    baseUrl: 'https://gen.pollinations.ai',
    kind: 'pollinations',
  },
  {
    id: 'vyceai',
    name: 'VyceAI',
    keyUrl: 'https://vyceai.com/dashboard-v2',
    models: ['deepseek-v4-flash', 'deepseek-v4.1', 'gpt-6-luna', 'claude-sonnet-4-6', 'agnes-3.0-flash'],
    defaultModel: 'claude-sonnet-4-6', // model viết tốt nhất cho kịch bản TV (hay duyệt trừ $60)
    description:
      'Gateway chuẩn OpenAI: chat giá rẻ (DeepSeek, GPT-6 Luna, Claude Sonnet 4.6...) + tạo ảnh Grok Imagine 2 (9:16 native). Trừ balance theo dùng.',
    keyNote: 'Trừ balance theo dùng',
    baseUrl: 'https://vyceai.com/v1',
    kind: 'openai-compatible',
    imageModel: 'grok-imagine-2',
  },
  {
    id: 'koto',
    name: 'KOTO (Mutowa)',
    keyUrl: 'https://koto.mutowa.com/',
    models: ['KOTO-super-1.2', 'KOTO-super-heavy-2', 'KOTO-flash-1.2'],
    defaultModel: 'KOTO-super-1.2',
    description:
      'Chat chuẩn OpenAI từ Mutowa (Nhật): Super Heavy 2 có context 2M token — hợp phân tích codebase/tài liệu dài, viết kịch bản. Tạo key trong app KOTO: Settings → Developer API → New key.',
    keyNote: 'Dùng credits tài khoản KOTO',
    baseUrl: 'https://api.mutowa.com/v1',
    kind: 'openai-compatible',
  },
  {
    id: 'apinex',
    name: 'APInex',
    keyUrl: 'https://apinex.bond/',
    models: [
      'free/qwen-3.8-max',
      'free/deepseek-v4.1-flash',
      'free/gpt-6-luna',
      'free/kimi-k3',
      'free/gemini-3.8-flash',
    ],
    defaultModel: 'free/qwen-3.8-max',
    description:
      'Gateway chuẩn OpenAI với nhiều model FREE (Qwen 3.8 Max, DeepSeek V4.1, GPT-6 Luna, Kimi K3, Gemini 3.8...), context 1M. Tạo key tại apinex.bond → API Keys.',
    keyNote: 'Nhiều model miễn phí',
    baseUrl: 'https://api.apinex.bond/v1',
    kind: 'openai-compatible',
  },
  {
    id: 'utim',
    name: 'UTIM',
    keyUrl: 'https://utim.dev/api-keys',
    models: ['Atria-Dawn-Preview', 'claude-opus-4.6', 'claude-opus-5.5'],
    defaultModel: 'claude-opus-5.5',
    description:
      'Terminal AI agent (utim.dev): 3 model reasoning FREE — hợp chọn ngách, tối ưu context, dựng kịch bản. Tạo key tại utim.dev → API keys (đăng nhập tài khoản UTIM của bạn).',
    keyNote: 'Model miễn phí',
    baseUrl: 'https://api.utim.dev/v1',
    kind: 'openai-compatible',
  },
  {
    id: 'novita',
    name: 'Novita AI',
    keyUrl: 'https://novita.ai/settings/key-management',
    models: [
      'deepseek/deepseek-v4.1-flash',
      'deepseek/deepseek-v4-pro',
      'qwen/qwen3.8-max',
      'moonshotai/kimi-k3',
      'zai-org/glm-5.2',
      'minimax/minimax-m3',
    ],
    defaultModel: 'deepseek/deepseek-v4.1-flash',
    description:
      'Gateway chuẩn OpenAI của Novita AI: ~96 model (DeepSeek V4, Qwen 3.8, Kimi K3, GLM 5...) — nhanh, rẻ. Cùng một key dùng được cả Agent Sandbox của Novita. Tạo key tại novita.ai → Settings → Key Management.',
    keyNote: 'Dùng credits Novita',
    baseUrl: 'https://api.novita.ai/v3/openai',
    kind: 'openai-compatible',
  },
  {
    id: 'freemodel',
    name: 'FreeModel',
    keyUrl: 'https://freemodel.in/dashboard/api-keys',
    models: [...FREEMODEL_FREE_MODELS],
    // DeepSeek mặc định: trọng số token thấp nhất trong 4 model free,
    // tránh đốt hạn mức 1M token/tháng của gói Free (Astra tính trọng số cao).
    defaultModel: 'deepseek-v4.1-flash-1017',
    description:
      'Gateway chuẩn OpenAI, gói Free 1M token/tháng, 30 request/phút: DeepSeek V4.1 Flash, GPT-6.2 Astra, Claude Haiku 5.5, GLM-5.3 Flash. Tạo key tại freemodel.in → Dashboard → API Keys, hoặc dùng key hệ thống qua biến môi trường FREEMODEL_API_KEY ở backend.',
    keyNote: 'Gói Free 1M token/tháng',
    baseUrl: FREEMODEL_BASE_URL,
    kind: 'openai-compatible',
  },
]

export function getProviderMeta(id: string): AiProviderMeta | undefined {
  return SUPPORTED_PROVIDERS.find((p) => p.id === id)
}

/** Metadata public trả về cho frontend — KHÔNG chứa baseUrl/kind nội bộ. */
export function publicProviderMeta() {
  return SUPPORTED_PROVIDERS.map(
    ({ id, name, keyUrl, models, defaultModel, description, keyNote, kind }) => ({
      id,
      name,
      keyUrl,
      models,
      defaultModel,
      description,
      ...(keyNote ? { keyNote } : {}),
      // TinyFish (search/fetch) và Pollinations (tạo ảnh) là API tiện ích,
      // không phải model chat → frontend ẩn khỏi các ô chọn provider chat
      // (AI Chat, Copilot, Knowledge Graph).
      supportsChat: kind !== 'tinyfish' && kind !== 'pollinations',
    }),
  )
}
