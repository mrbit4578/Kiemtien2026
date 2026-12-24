import {
  LayoutDashboard,
  Bot,
  BookOpen,
  CalendarClock,
  TrendingUp,
  ShieldCheck,
  Sparkles,
  KeyRound,
  Map,
  Clapperboard,
  Store,
  Tag,
  CircleQuestionMark,
  Info,
  Users,
  type LucideIcon,
} from 'lucide-react'

/** Tập hợp toàn bộ route thực tế đang tồn tại trong apps/web/src/app */
export const KNOWN_APP_ROUTES = [
  '/',
  '/ai-chat',
  '/ai-copilot',
  '/bang-gia',
  '/campaigns',
  '/content',
  '/faq',
  '/gioi-thieu',
  '/huong-dan',
  '/knowledge',
  '/login',
  '/privacy',
  '/register',
  '/settings/ai',
  '/settings/connections',
  '/settings/woocommerce',
  '/terms',
  '/video-faceless',
  '/video-faceless/ugc',
] as const

export type AppRoute = (typeof KNOWN_APP_ROUTES)[number]

/** Các trang công khai không bị ép chuyển hướng về /login khi API trả 401 */
export const PUBLIC_APP_ROUTES: readonly AppRoute[] = [
  '/',
  '/gioi-thieu',
  '/huong-dan',
  '/bang-gia',
  '/faq',
  '/terms',
  '/privacy',
  '/login',
  '/register',
]

export function normalizePathname(pathname: string | null | undefined): string {
  if (!pathname) return '/'
  const trimmed = pathname.split('?')[0]?.split('#')[0]?.replace(/\/+$/, '') ?? ''
  return trimmed || '/'
}

export function isPublicAppPath(pathname: string | null | undefined): boolean {
  const clean = normalizePathname(pathname)
  return (
    (PUBLIC_APP_ROUTES as readonly string[]).includes(clean) ||
    clean.startsWith('/login/') ||
    clean.startsWith('/register/')
  )
}

export interface NavItem {
  href: AppRoute
  label: string
  icon: LucideIcon
  badge?: string
  badgeTone?: 'emerald' | 'cyan' | 'violet' | 'amber'
}

export interface NavGroup {
  id: string
  title: string
  items: NavItem[]
}

export const LEFT_NAV_GROUPS: NavGroup[] = [
  {
    id: 'workspace',
    title: 'Không gian làm việc',
    items: [
      { href: '/', label: 'Tổng quan', icon: LayoutDashboard },
      { href: '/ai-chat', label: 'AI Chat Pro', icon: Sparkles, badge: 'Pro', badgeTone: 'violet' },
      { href: '/knowledge', label: 'Kho tri thức', icon: BookOpen, badge: 'RAG', badgeTone: 'cyan' },
      { href: '/ai-copilot', label: 'AI Copilot (ReAct)', icon: Bot, badge: 'Agent', badgeTone: 'emerald' },
      { href: '/video-faceless', label: 'Video Faceless Studio', icon: Clapperboard, badge: 'Studio', badgeTone: 'amber' },
      { href: '/video-faceless/ugc', label: 'UGC Series 7 ngày', icon: Users, badge: '7 ngày', badgeTone: 'cyan' },
      { href: '/content', label: 'Content Studio', icon: CalendarClock, badge: 'TikTok', badgeTone: 'emerald' },
      { href: '/campaigns', label: 'Chiến dịch Affiliate', icon: TrendingUp },
    ],
  },
  {
    id: 'system-info',
    title: 'Thông tin & Hệ thống',
    items: [
      { href: '/gioi-thieu', label: 'Giới thiệu', icon: Info },
      { href: '/huong-dan', label: 'Hướng dẫn & Mindmap', icon: Map },
      { href: '/settings/ai', label: 'AI Pro', icon: KeyRound, badge: 'FreeModel', badgeTone: 'emerald' },
      { href: '/settings/connections', label: 'Kết nối & Bảo mật', icon: ShieldCheck },
      { href: '/settings/woocommerce', label: 'WooCommerce', icon: Store },
      { href: '/bang-gia', label: 'Bảng giá', icon: Tag },
      { href: '/faq', label: 'FAQ', icon: CircleQuestionMark },
    ],
  },
]

export const ALL_NAV_ITEMS: NavItem[] = LEFT_NAV_GROUPS.flatMap((g) => g.items)
export const ALL_NAV_HREFS: string[] = ALL_NAV_ITEMS.map((i) => i.href)

/**
 * Kiểm tra trạng thái active cho mục điều hướng:
 * - '/' chỉ active khi đang ở đúng '/'
 * - Các route con (ví dụ '/video-faceless/ugc') ưu tiên mục cụ thể nhất trong danh sách
 *   để tránh hai mục cha và con cùng nhận aria-current="page".
 */
export function isNavItemActive(
  pathname: string | null | undefined,
  itemHref: string,
  allHrefs: readonly string[] = ALL_NAV_HREFS,
): boolean {
  if (!pathname) return false
  const cleanPath = normalizePathname(pathname)
  const cleanHref = normalizePathname(itemHref)

  if (cleanHref === '/') return cleanPath === '/'
  if (cleanPath === cleanHref) return true

  if (cleanPath.startsWith(`${cleanHref}/`)) {
    const hasMoreSpecificMatch = allHrefs.some((other) => {
      const cleanOther = normalizePathname(other)
      return (
        cleanOther !== cleanHref &&
        cleanOther.length > cleanHref.length &&
        (cleanPath === cleanOther || cleanPath.startsWith(`${cleanOther}/`))
      )
    })
    return !hasMoreSpecificMatch
  }

  return false
}

export interface TocSection {
  id: string
  label: string
}

export interface ContextShortcut {
  href: AppRoute
  label: string
  desc: string
}

export interface PageContextConfig {
  pageTitle: string
  badge: string
  summary: string
  toc?: TocSection[]
  quickGuide: string[]
  shortcuts: ContextShortcut[]
}

const PAGE_CONTEXT_MAP: Record<string, PageContextConfig> = {
  '/': {
    pageTitle: 'Tổng quan hệ thống',
    badge: 'Bảng điều khiển',
    summary: 'Theo dõi chỉ số tài khoản, trạng thái OAuth, biểu đồ tri thức và kích hoạt quy trình làm việc.',
    quickGuide: [
      'Kiểm tra trạng thái kết nối API và số tài khoản OAuth đang hoạt động ở góc trên.',
      'Dùng Auto-Earning Wizard để xem quy trình 5 bước từ chọn ngách đến kiểm duyệt ToS.',
      'Bấm vào từng nút trên Biểu đồ tri thức WeKnora để khám phá mối liên hệ dữ liệu.',
    ],
    shortcuts: [
      { href: '/gioi-thieu', label: 'Giới thiệu nền tảng', desc: 'Xem tổng quan kiến trúc & mục đích sử dụng' },
      { href: '/huong-dan', label: 'Mindmap hướng dẫn', desc: 'Mở lộ trình 15 phút cho người mới' },
      { href: '/settings/connections', label: 'Kết nối & Bảo mật', desc: 'Liên kết TikTok, Instagram, Meta, Google' },
      { href: '/ai-copilot', label: 'AI Copilot (ReAct)', desc: 'Giao tác nhân AI nghiên cứu & viết kịch bản' },
    ],
  },
  '/gioi-thieu': {
    pageTitle: 'Giới thiệu Kiemtien2026',
    badge: 'Tổng quan sản phẩm',
    summary: 'Mục đích, các phân hệ thực tế, quy trình vận hành 4 bước và sơ đồ mindmap tương tác của hệ thống.',
    toc: [
      { id: 'tong-quan', label: '1. Mục đích & định vị' },
      { id: 'tinh-nang-cot-loi', label: '2. Các phân hệ cốt lõi' },
      { id: 'quy-trinh-su-dung', label: '3. Quy trình 4 bước sử dụng' },
      { id: 'mindmap-huong-dan', label: '4. Mindmap hướng dẫn click mở' },
      { id: 'nguyen-tac-minh-bach', label: '5. Minh bạch & bảo mật' },
      { id: 'bat-dau-ngay', label: '6. Lối tắt bắt đầu' },
    ],
    quickGuide: [
      'Dùng mục lục bên trên để nhảy nhanh tới từng phần nội dung trên trang.',
      'Tại mục Mindmap, bấm vào từng nhánh hoặc từng nút tính năng để mở/đóng hướng dẫn chi tiết.',
      'Mọi nút hành động (CTA) trên trang đều dẫn thẳng tới tính năng thật trên hệ thống.',
    ],
    shortcuts: [
      { href: '/huong-dan', label: 'Lộ trình 15 phút', desc: 'Checklist 6 bước khởi động thực hành' },
      { href: '/register', label: 'Đăng ký tài khoản', desc: 'Tạo workspace cá nhân để bắt đầu' },
      { href: '/bang-gia', label: 'Bảng giá dự kiến', desc: 'So sánh 3 phương án theo quy mô' },
      { href: '/faq', label: 'Câu hỏi thường gặp', desc: 'Giải đáp nhanh các thắc mắc phổ biến' },
    ],
  },
  '/huong-dan': {
    pageTitle: 'Hướng dẫn & Mindmap',
    badge: 'Sơ đồ vận hành',
    summary: 'Lộ trình 15 phút cho người mới và sơ đồ mindmap tương tác bám sát toàn bộ tính năng thật.',
    toc: [
      { id: 'lo-trinh-15-phut', label: '1. Lộ trình 15 phút (6 bước)' },
      { id: 'so-do-mindmap', label: '2. Mindmap tương tác click mở' },
      { id: 'cay-chi-tiet', label: '3. Danh mục chi tiết 4 nhánh' },
    ],
    quickGuide: [
      'Tích chọn từng bước trong Lộ trình 15 phút để tự theo dõi tiến độ làm quen.',
      'Trên Mindmap: bấm tên nhánh để mở/đóng nhánh con; bấm vào nút tính năng để mở/đóng hướng dẫn.',
      'Có thể dùng phím Tab kết hợp Enter hoặc Space để mở/đóng mọi nút trên sơ đồ.',
    ],
    shortcuts: [
      { href: '/gioi-thieu', label: 'Trang Giới thiệu', desc: 'Đọc tổng quan mục đích & kiến trúc hệ thống' },
      { href: '/settings/connections', label: 'Bước 1: Kết nối OAuth', desc: 'Liên kết tài khoản mạng xã hội an toàn' },
      { href: '/settings/ai', label: 'Bước 2: Cấu hình AI Pro', desc: 'Dùng FreeModel miễn phí hoặc nạp API key' },
      { href: '/content', label: 'Mở Content Studio', desc: 'Tạo nháp, duyệt bài & đăng đa kênh' },
    ],
  },
  '/ai-chat': {
    pageTitle: 'AI Chat Pro',
    badge: 'Trò chuyện & RAG',
    summary: 'Hội thoại đa mô hình AI có lưu lịch sử phiên, tích hợp 5 chế độ truy vấn Kho tri thức RAG và Agent.',
    quickGuide: [
      'Chọn nhà cung cấp AI (hoặc FreeModel) ở thanh trên trước khi gửi tin nhắn.',
      'Bật Chế độ RAG để AI trích dẫn tài liệu đã nạp trong Kho tri thức theo 5 chiến lược.',
      'Bấm nút dựng Video Faceless trên câu trả lời hay để chuyển thẳng thành dự án video.',
    ],
    shortcuts: [
      { href: '/knowledge', label: 'Kho tri thức RAG', desc: 'Nạp thêm File, URL hoặc văn bản riêng' },
      { href: '/settings/ai', label: 'Cấu hình AI Pro', desc: 'Quản lý API key & 4 model FreeModel' },
      { href: '/ai-copilot', label: 'AI Copilot (ReAct)', desc: 'Sinh kịch bản quay + caption tách biệt' },
      { href: '/video-faceless', label: 'Video Faceless Studio', desc: 'Quản lý dự án video từ nội dung chat' },
    ],
  },
  '/knowledge': {
    pageTitle: 'Kho tri thức RAG',
    badge: 'Dữ liệu ngữ cảnh',
    summary: 'Nạp tài liệu riêng để hệ thống tự chia đoạn (chunk), tạo embedding và trích xuất đồ thị tri thức.',
    quickGuide: [
      'Chọn 1 trong 3 nguồn nạp: File (.txt, .md, .pdf, .png, .jpg, .csv ≤ 10MB), URL hoặc Văn bản.',
      'Chờ trạng thái chuyển từ "Đang xử lý" sang "Sẵn sàng" trước khi truy vấn RAG.',
      'Để tạo embedding, hãy đảm bảo đã cấu hình key OpenAI hoặc Gemini tại trang AI Pro.',
    ],
    shortcuts: [
      { href: '/ai-chat', label: 'Hỏi đáp trên tài liệu', desc: 'Mở AI Chat Pro và bật Chế độ RAG' },
      { href: '/ai-copilot', label: 'Chạy AI Copilot', desc: 'Để ReAct Agent tra cứu kho tri thức' },
      { href: '/settings/ai', label: 'Cấu hình AI Pro', desc: 'Kiểm tra kết nối nhà cung cấp embedding' },
    ],
  },
  '/ai-copilot': {
    pageTitle: 'AI Copilot (ReAct)',
    badge: 'Autonomous Agent',
    summary: 'Tác nhân tự suy luận nhiều bước (Thought → Action → Observation → Answer) và tách sẵn caption đăng bài.',
    quickGuide: [
      'Mô tả rõ sản phẩm/chủ đề và kênh đích để Agent tự lập kế hoạch và tra cứu.',
      'Sao chép khối "KỊCH BẢN QUAY" khi sản xuất video; đẩy khối "CAPTION ĐĂNG BÀI" sang Content Studio.',
      'Nếu đã kết nối Canva Pro, có thể mở Canva Autofill ngay từ kết quả của Agent.',
    ],
    shortcuts: [
      { href: '/content', label: 'Content Studio', desc: 'Duyệt & lên lịch bản nháp vừa đẩy sang' },
      { href: '/video-faceless', label: 'Video Faceless Studio', desc: 'Chấm điểm rủi ro & dựng dự án video' },
      { href: '/settings/connections', label: 'Kết nối Canva / MXH', desc: 'Cấp quyền OAuth cho Canva Pro & TikTok' },
    ],
  },
  '/video-faceless': {
    pageTitle: 'Video Faceless Studio',
    badge: 'Sản xuất Video',
    summary: 'Quản lý dự án video không lộ mặt qua 8 tab chuyên sâu: kịch bản, bản quyền, kiểm chứng, kinh tế & QA rủi ro.',
    quickGuide: [
      'Tạo dự án mới hoặc khởi tạo nhanh từ preset có sẵn trên đầu trang.',
      'Đi qua các tab Quyền, Kiểm chứng và QA & Risk để chấm điểm rủi ro 6 cổng (C/P/L/A/M/H).',
      'Khi dự án đạt chuẩn sẵn sàng (Readiness), gửi trực tiếp sang Content Studio để xuất bản.',
    ],
    shortcuts: [
      { href: '/video-faceless/ugc', label: 'UGC Series 7 ngày', desc: 'Tạo nhân vật nhất quán & lịch quay 7 ngày' },
      { href: '/content', label: 'Content Studio', desc: 'Quản lý hàng đợi duyệt & đăng video' },
      { href: '/campaigns', label: 'Chiến dịch Affiliate', desc: 'Chọn offer gắn vào kế hoạch kinh tế' },
    ],
  },
  '/video-faceless/ugc': {
    pageTitle: 'UGC & Series 7 ngày',
    badge: 'Nhân vật nhất quán',
    summary: 'Xây dựng hồ sơ nhân vật UGC (kèm kiểm soát consent) và tự động lập chuỗi kịch bản 7 ngày liên tiếp.',
    quickGuide: [
      'Tạo nhân vật UGC với giọng điệu riêng; nếu dựa trên người thật cần xác nhận trạng thái consent.',
      'Nhập chủ đề hoặc sản phẩm để sinh Series 7 ngày gồm kịch bản, prompt quay 9:16 và caption.',
      'Mở từng ngày từ Ngày 1 → Ngày 7 để rà soát nội dung trước khi chuyển sang sản xuất.',
    ],
    shortcuts: [
      { href: '/video-faceless', label: 'Về Video Faceless Studio', desc: 'Quản lý 8 tab dự án & chấm điểm QA Risk' },
      { href: '/content', label: 'Content Studio', desc: 'Đưa bài đã hoàn thiện vào lịch đăng' },
      { href: '/settings/woocommerce', label: 'Catalog WooCommerce', desc: 'Đồng bộ sản phẩm thật làm nguồn kịch bản' },
    ],
  },
  '/content': {
    pageTitle: 'Content Studio',
    badge: 'Duyệt & Xuất bản',
    summary: 'Quản lý vòng đời bài viết (Nháp → Duyệt → Hàng đợi → Đã xuất bản) và đăng trực tiếp TikTok Direct Post.',
    quickGuide: [
      'Tạo bài viết mới hoặc nhận bản nháp từ AI Copilot / Video Faceless, sau đó tải ảnh hoặc video lên.',
      'Bài viết phải được bấm Phê duyệt trước khi đẩy vào hàng đợi xuất bản (chống đăng nhầm/spam).',
      'Với TikTok Direct Post: bấm Tải creator, tự chọn mức riêng tư, khai báo thương mại và xác nhận Music Usage.',
    ],
    shortcuts: [
      { href: '/settings/connections', label: 'Kết nối TikTok / Meta', desc: 'Kiểm tra hoặc kết nối lại token OAuth' },
      { href: '/ai-copilot', label: 'Sinh caption từ Agent', desc: 'Tạo bản nháp sạch bằng AI Copilot' },
      { href: '/campaigns', label: 'Chiến dịch Affiliate', desc: 'Tra cứu link sản phẩm gắn vào bài' },
    ],
  },
  '/campaigns': {
    pageTitle: 'Chiến dịch Affiliate',
    badge: 'Tiếp thị liên kết',
    summary: 'Danh mục chiến dịch tiếp thị liên kết đa mạng lưới để chọn sản phẩm, sao chép link và đưa vào phiên làm việc.',
    quickGuide: [
      'Lọc chiến dịch theo danh mục (Tài chính, Sản phẩm số & AI, Shopee, TikTok Shop, Quốc tế).',
      'So sánh mức hoa hồng, EPC và tỷ lệ chuyển đổi tham khảo để chọn ngách phù hợp.',
      'Sao chép link hoặc chọn chiến dịch để đồng bộ thông tin sang AI Copilot và trang Tổng quan.',
    ],
    shortcuts: [
      { href: '/settings/woocommerce', label: 'Kết nối WooCommerce', desc: 'Đọc catalog sản phẩm thật từ shop riêng' },
      { href: '/ai-copilot', label: 'Viết kịch bản cho offer', desc: 'Nhờ ReAct Agent soạn nội dung chuyển đổi' },
      { href: '/content', label: 'Lên lịch bài đăng', desc: 'Đưa nội dung kèm nhãn tài trợ lên kênh' },
    ],
  },
  '/settings/ai': {
    pageTitle: 'Cấu hình AI Pro',
    badge: 'Kho khóa AI',
    summary: 'Quản lý API key của các nhà cung cấp AI (mã hóa AES-256-GCM) và kích hoạt nhóm FreeModel miễn phí.',
    quickGuide: [
      'Có thể dùng ngay FreeModel (GPT-6.2 Astra, DeepSeek V4.1 Flash, Claude Haiku 5.5, GLM-5.3 Flash).',
      'Khi dán API key riêng (OpenAI, Gemini, Claude, DeepSeek, Groq…), hệ thống kiểm tra thật rồi mã hóa lưu trữ.',
      'Kết nối thêm TinyFish nếu muốn ReAct Agent tăng cường khả năng tìm kiếm và đọc trang web.',
    ],
    shortcuts: [
      { href: '/ai-chat', label: 'Thử nghiệm AI Chat Pro', desc: 'Kiểm tra phản hồi của model vừa bật' },
      { href: '/knowledge', label: 'Kho tri thức RAG', desc: 'Tải tài liệu tạo vector embedding' },
      { href: '/settings/connections', label: 'Kết nối OAuth MXH', desc: 'Quản lý kết nối mạng xã hội & Canva' },
    ],
  },
  '/settings/connections': {
    pageTitle: 'Kết nối & Bảo mật',
    badge: 'OAuth Security Vault',
    summary: 'Quản lý ủy quyền OAuth chính thức cho Google/YouTube, Instagram, TikTok, Meta, GitHub và Canva Pro.',
    quickGuide: [
      'Mọi kết nối đều đi qua luồng OAuth chính thức của nền tảng, không bao giờ hỏi mật khẩu tài khoản.',
      'Khi thẻ báo cần xác thực lại, bấm "Kết nối lại" 1 chạm ngay trên thẻ mà không cần xóa kết nối cũ.',
      'Bạn có thể thu hồi quyền (Revoke) bất cứ lúc nào để xóa ngay token khỏi hệ thống.',
    ],
    shortcuts: [
      { href: '/content', label: 'Mở Content Studio', desc: 'Đăng bài lên các kênh vừa kết nối' },
      { href: '/settings/ai', label: 'Cấu hình AI Pro', desc: 'Thiết lập mô hình ngôn ngữ & tìm kiếm' },
      { href: '/privacy', label: 'Chính sách bảo mật', desc: 'Xem cơ chế lưu trữ và quyền dữ liệu' },
    ],
  },
  '/settings/woocommerce': {
    pageTitle: 'Kết nối WooCommerce',
    badge: 'Đồng bộ sản phẩm',
    summary: 'Liên kết cửa hàng WooCommerce để AI đọc catalog sản phẩm thật (tên, giá, mô tả, đường dẫn).',
    quickGuide: [
      'Nhập URL cửa hàng và khóa đọc catalog theo hướng dẫn trên thẻ cấu hình WooCommerce.',
      'Sau khi đồng bộ, AI sử dụng thông tin sản phẩm thật thay vì tự suy đoán giá hoặc tính năng.',
      'Kết hợp cùng AI Copilot hoặc UGC Series 7 ngày để lên chuỗi bài giới thiệu sản phẩm.',
    ],
    shortcuts: [
      { href: '/campaigns', label: 'Chiến dịch Affiliate', desc: 'Xem thêm danh mục chiến dịch tiếp thị' },
      { href: '/video-faceless/ugc', label: 'Tạo Series UGC 7 ngày', desc: 'Lập lịch video giới thiệu sản phẩm' },
      { href: '/settings/connections', label: 'Kết nối & Bảo mật', desc: 'Quản lý các kênh phân phối OAuth' },
    ],
  },
  '/bang-gia': {
    pageTitle: 'Bảng giá dự kiến',
    badge: 'Phương án sử dụng',
    summary: 'Ba phương án sử dụng dự kiến cho cá nhân sáng tạo, kênh tăng trưởng và đội nhóm doanh nghiệp nhỏ.',
    quickGuide: [
      'So sánh phạm vi tính năng giữa gói Khởi đầu, Tăng trưởng và Doanh nghiệp nhỏ.',
      'Người mới có thể đăng ký tài khoản để trải nghiệm ngay luồng công cụ cốt lõi.',
      'Xem thêm trang Câu hỏi thường gặp hoặc Giới thiệu nếu cần hiểu rõ chi tiết vận hành.',
    ],
    shortcuts: [
      { href: '/register', label: 'Bắt đầu miễn phí', desc: 'Tạo tài khoản trải nghiệm hệ thống' },
      { href: '/gioi-thieu', label: 'Giới thiệu chi tiết', desc: 'Khám phá toàn bộ 7 phân hệ công nghệ' },
      { href: '/faq', label: 'Câu hỏi thường gặp', desc: 'Giải đáp về kỹ thuật, dữ liệu & chi phí' },
    ],
  },
  '/faq': {
    pageTitle: 'Câu hỏi thường gặp',
    badge: 'Giải đáp nhanh',
    summary: 'Tổng hợp câu trả lời ngắn gọn về đối tượng sử dụng, yêu cầu kỹ thuật, giọng thương hiệu và bảo mật.',
    quickGuide: [
      'Bấm vào từng câu hỏi để mở nội dung giải đáp chi tiết.',
      'Nếu muốn xem sơ đồ trực quan cách các trang phối hợp với nhau, hãy mở Mindmap hướng dẫn.',
      'Kiểm tra thêm Điều khoản sử dụng và Chính sách bảo mật ở cuối trang khi cần.',
    ],
    shortcuts: [
      { href: '/gioi-thieu', label: 'Trang Giới thiệu', desc: 'Xem mục đích & quy trình sử dụng 4 bước' },
      { href: '/huong-dan', label: 'Mindmap hướng dẫn', desc: 'Thực hành theo lộ trình 15 phút' },
      { href: '/bang-gia', label: 'Bảng giá dự kiến', desc: 'Xem các gói theo nhu cầu phát triển' },
    ],
  },
  '/login': {
    pageTitle: 'Đăng nhập hệ thống',
    badge: 'Tài khoản',
    summary: 'Đăng nhập vào workspace cá nhân để đồng bộ Kho tri thức, kết nối OAuth và lịch đăng bài.',
    quickGuide: [
      'Sử dụng email và mật khẩu đã đăng ký để khôi phục phiên làm việc.',
      'Chưa có tài khoản? Chuyển sang trang Đăng ký để khởi tạo workspace mới.',
      'Bạn vẫn có thể xem trước Giới thiệu, Hướng dẫn Mindmap, Bảng giá và FAQ không cần đăng nhập.',
    ],
    shortcuts: [
      { href: '/register', label: 'Tạo tài khoản mới', desc: 'Đăng ký nhanh workspace cá nhân' },
      { href: '/gioi-thieu', label: 'Giới thiệu nền tảng', desc: 'Tìm hiểu hệ thống trước khi bắt đầu' },
      { href: '/huong-dan', label: 'Mindmap hướng dẫn', desc: 'Xem trước sơ đồ vận hành toàn trang' },
    ],
  },
  '/register': {
    pageTitle: 'Đăng ký tài khoản',
    badge: 'Khởi tạo Workspace',
    summary: 'Tạo tài khoản mới để lưu trữ an toàn kết nối OAuth, tài liệu RAG và dự án nội dung.',
    quickGuide: [
      'Điền tên hiển thị, email và mật khẩu an toàn để tạo workspace riêng.',
      'Ngay sau khi đăng ký, hãy đi theo Lộ trình 15 phút ở trang Hướng dẫn để thiết lập lần đầu.',
      'Email không lưu dạng bản rõ trong cơ sở dữ liệu theo thiết kế bảo mật quyền riêng tư.',
    ],
    shortcuts: [
      { href: '/login', label: 'Đã có tài khoản', desc: 'Chuyển sang màn hình đăng nhập' },
      { href: '/huong-dan', label: 'Lộ trình 15 phút', desc: 'Xem các bước thiết lập sau đăng ký' },
      { href: '/privacy', label: 'Chính sách bảo mật', desc: 'Cam kết mã hóa và bảo vệ dữ liệu' },
    ],
  },
  '/privacy': {
    pageTitle: 'Chính sách bảo mật',
    badge: 'Pháp lý & Dữ liệu',
    summary: 'Quy định về dữ liệu thu thập, cơ chế mã hóa token OAuth/API key và quyền kiểm soát của người dùng.',
    quickGuide: [
      'Hệ thống không bán dữ liệu người dùng và không lưu mật khẩu mạng xã hội.',
      'Mọi token OAuth có thể được ngắt kết nối và xóa ngay tại trang Kết nối & Bảo mật.',
    ],
    shortcuts: [
      { href: '/terms', label: 'Điều khoản sử dụng', desc: 'Quy định vận hành và trách nhiệm nội dung' },
      { href: '/settings/connections', label: 'Kết nối & Bảo mật', desc: 'Quản lý hoặc thu hồi quyền OAuth' },
      { href: '/gioi-thieu', label: 'Giới thiệu nền tảng', desc: 'Xem nguyên tắc minh bạch của dự án' },
    ],
  },
  '/terms': {
    pageTitle: 'Điều khoản sử dụng',
    badge: 'Pháp lý & Tuân thủ',
    summary: 'Quy định về quyền sở hữu nội dung, cơ chế phê duyệt trước khi đăng và giới hạn trách nhiệm.',
    quickGuide: [
      'Hệ thống chỉ đăng bài khi bạn chủ động phê duyệt và tuân thủ chính sách từng mạng xã hội.',
      'Công cụ hỗ trợ tối ưu quy trình làm việc, không cam kết hay hứa hẹn mức thu nhập cố định.',
    ],
    shortcuts: [
      { href: '/privacy', label: 'Chính sách bảo mật', desc: 'Chi tiết cách bảo vệ dữ liệu cá nhân' },
      { href: '/gioi-thieu', label: 'Giới thiệu nền tảng', desc: 'Tổng quan kiến trúc & mục đích công cụ' },
      { href: '/faq', label: 'Câu hỏi thường gặp', desc: 'Giải đáp nhanh về cách sử dụng' },
    ],
  },
}

export function getPageContext(pathname: string | null | undefined): PageContextConfig {
  const clean = normalizePathname(pathname)
  if (PAGE_CONTEXT_MAP[clean]) return PAGE_CONTEXT_MAP[clean]

  // Fallback khớp tiền tố dài nhất nếu sau này có sub-route động
  const prefixMatch = Object.keys(PAGE_CONTEXT_MAP)
    .filter((key) => key !== '/' && clean.startsWith(`${key}/`))
    .sort((a, b) => b.length - a.length)[0]

  return (prefixMatch && PAGE_CONTEXT_MAP[prefixMatch]) || PAGE_CONTEXT_MAP['/']
}

export interface MindmapNode {
  id: string
  href: AppRoute
  label: string
  icon: LucideIcon
  gradient: string
  tagline: string
  description: string
  steps: string[]
}

export interface MindmapBranch {
  id: string
  stepNumber: string
  title: string
  subtitle: string
  accentText: string
  accentBorder: string
  accentBg: string
  connectorColor: string
  side: 'left' | 'right'
  nodes: MindmapNode[]
}

export const MINDMAP_BRANCHES: MindmapBranch[] = [
  {
    id: 'thiet-lap',
    stepNumber: '01',
    title: '1. Thiết lập & Kết nối',
    subtitle: 'Cấu hình OAuth, mô hình AI & nguồn sản phẩm một lần đầu',
    accentText: 'text-amber-300',
    accentBorder: 'border-amber-400/40',
    accentBg: 'bg-amber-500/10',
    connectorColor: 'bg-amber-400/50',
    side: 'left',
    nodes: [
      {
        id: 'ket-noi',
        href: '/settings/connections',
        label: 'Kết nối & Bảo mật OAuth',
        icon: ShieldCheck,
        gradient: 'from-amber-500 to-orange-400',
        tagline: 'Kho khóa OAuth mã hóa AES-256-GCM cho 6 nền tảng',
        description:
          'Kết nối Google/YouTube, Instagram Professional, TikTok, Meta Fanpage, GitHub và Canva Pro qua OAuth chính thức. Khi hết hạn consent, bấm "Kết nối lại" 1 chạm ngay trên thẻ.',
        steps: [
          'Mở trang Kết nối & Bảo mật, chọn nền tảng cần dùng và bấm "Kết nối".',
          'Xác nhận cấp quyền trên trang OAuth chính thức của nền tảng đó.',
          'Kiểm tra trạng thái chuyển sang "Đã kết nối" (hoặc bấm "Kết nối lại" khi cần làm mới).',
        ],
      },
      {
        id: 'ai-pro',
        href: '/settings/ai',
        label: 'AI Pro & FreeModel',
        icon: KeyRound,
        gradient: 'from-yellow-500 to-amber-400',
        tagline: 'Dùng sẵn 4 model FreeModel miễn phí hoặc nạp API key riêng',
        description:
          'Kích hoạt ngay 4 model FreeModel (GPT-6.2 Astra, DeepSeek V4.1 Flash, Claude Haiku 5.5, GLM-5.3 Flash) hoặc lưu API key OpenAI, Gemini, Claude, DeepSeek, Groq, TinyFish.',
        steps: [
          'Mở trang AI Pro để kiểm tra nhóm FreeModel hoặc chọn nhà cung cấp AI bạn có key.',
          'Dán API key để hệ thống xác thực trực tiếp với hãng và mã hóa trước khi lưu.',
          'Sau khi lưu thành công, AI Chat Pro, Kho tri thức RAG và AI Copilot sẽ nhận ngay.',
        ],
      },
      {
        id: 'woocommerce',
        href: '/settings/woocommerce',
        label: 'Đồng bộ WooCommerce',
        icon: Store,
        gradient: 'from-orange-500 to-rose-400',
        tagline: 'Đọc catalog sản phẩm thật để AI không bịa giá hay mô tả',
        description:
          'Kết nối cửa hàng WooCommerce để đồng bộ danh mục sản phẩm thật (tên, giá bán, mô tả, đường dẫn) phục vụ viết bài affiliate và kịch bản video.',
        steps: [
          'Mở trang WooCommerce và điền thông tin kết nối cửa hàng của bạn.',
          'Kiểm tra danh sách sản phẩm đồng bộ thành công.',
          'Sử dụng dữ liệu sản phẩm thật khi giao việc cho AI Copilot hoặc tạo UGC Series.',
        ],
      },
    ],
  },
  {
    id: 'tri-thuc-ai',
    stepNumber: '02',
    title: '2. Tri thức & Trợ lý AI',
    subtitle: 'Nạp tài liệu riêng vào RAG rồi nghiên cứu & lập kịch bản cùng AI',
    accentText: 'text-cyan-300',
    accentBorder: 'border-cyan-400/40',
    accentBg: 'bg-cyan-500/10',
    connectorColor: 'bg-cyan-400/50',
    side: 'left',
    nodes: [
      {
        id: 'kho-tri-thuc',
        href: '/knowledge',
        label: 'Kho tri thức RAG',
        icon: BookOpen,
        gradient: 'from-cyan-500 to-sky-400',
        tagline: 'Nạp File, URL hoặc văn bản để AI trả lời đúng kiến thức riêng',
        description:
          'Hỗ trợ tải File (.txt, .md, .pdf, .png, .jpg, .csv tối đa 10MB), dán URL hoặc nhập văn bản trực tiếp. Hệ thống tự chia đoạn, tạo vector embedding và dựng đồ thị tri thức.',
        steps: [
          'Chọn tab nguồn nạp (File / URL / Văn bản) và gửi nội dung lên kho.',
          'Đợi trạng thái tài liệu chuyển từ "Đang xử lý" sang "Sẵn sàng".',
          'Mở AI Chat Pro và bật Chế độ RAG để truy vấn kèm trích dẫn từ tài liệu này.',
        ],
      },
      {
        id: 'ai-chat',
        href: '/ai-chat',
        label: 'AI Chat Pro',
        icon: Sparkles,
        gradient: 'from-violet-500 to-purple-400',
        tagline: 'Hội thoại đa model, 5 chiến lược RAG & lưu lịch sử phiên chat',
        description:
          'Trò chuyện, lên ý tưởng và tra cứu Kho tri thức với 5 chiến lược RAG (Hybrid, GraphRAG, Agentic, Corrective, Multimodal) hoặc bật Chế độ Agent ngay trong khung chat.',
        steps: [
          'Chọn model AI, bật Chế độ RAG hoặc Chế độ Agent tùy nhu cầu câu hỏi.',
          'Nhập yêu cầu và nhấn Enter để nhận câu trả lời kèm nguồn tham chiếu.',
          'Quản lý lịch sử phiên ở cột bên hoặc chuyển nội dung thành dự án Video Faceless.',
        ],
      },
      {
        id: 'ai-copilot',
        href: '/ai-copilot',
        label: 'AI Copilot (ReAct Agent)',
        icon: Bot,
        gradient: 'from-fuchsia-500 to-pink-400',
        tagline: 'Tác nhân suy luận nhiều bước, tách riêng kịch bản quay & caption',
        description:
          'Chạy vòng lặp ReAct (Thought → Action → Observation → Answer) để nghiên cứu sâu và xuất 2 khối tách biệt: KỊCH BẢN QUAY và CAPTION ĐĂNG BÀI sạch.',
        steps: [
          'Nhập đề bài nhiều bước (ví dụ: phân tích ngách, lập kịch bản 60s và viết caption).',
          'Theo dõi nhật ký suy luận từng bước của Agent ngay trên màn hình.',
          'Đẩy khối CAPTION ĐĂNG BÀI sang Content Studio làm bản nháp hoặc mở Canva Autofill.',
        ],
      },
    ],
  },
  {
    id: 'san-xuat',
    stepNumber: '03',
    title: '3. Sản xuất & Phân phối',
    subtitle: 'Dựng kịch bản video, kiểm duyệt rủi ro và đăng đa nền tảng',
    accentText: 'text-emerald-300',
    accentBorder: 'border-emerald-400/40',
    accentBg: 'bg-emerald-500/10',
    connectorColor: 'bg-emerald-400/50',
    side: 'right',
    nodes: [
      {
        id: 'video-faceless',
        href: '/video-faceless',
        label: 'Video Faceless Studio',
        icon: Clapperboard,
        gradient: 'from-rose-500 to-orange-400',
        tagline: '8 tab quản lý dự án video, kiểm chứng claim & chấm điểm QA Risk',
        description:
          'Quản lý trọn vòng đời dự án video không lộ mặt: Tổng quan, Kịch bản, Quyền media, Kiểm chứng thông tin, Kinh tế, AI Register, QA & Risk (6 cổng C/P/L/A/M/H) và Dựng video.',
        steps: [
          'Tạo dự án từ mẫu preset hoặc từ nội dung nguồn trong AI Chat / AI Copilot.',
          'Kiểm tra bản quyền tài nguyên, kiểm chứng nhận định (claims) và chấm điểm rủi ro.',
          'Khi đạt điều kiện sẵn sàng xuất bản, bấm gửi dự án sang Content Studio.',
        ],
      },
      {
        id: 'ugc-series',
        href: '/video-faceless/ugc',
        label: 'UGC Nhân vật & Series 7 ngày',
        icon: Users,
        gradient: 'from-pink-500 to-rose-400',
        tagline: 'Giữ nhất quán nhân vật & sinh kế hoạch nội dung 7 ngày liên tục',
        description:
          'Tạo hồ sơ nhân vật UGC nhất quán (có kiểm tra consent nếu dùng hình ảnh người thật) và sinh chuỗi 7 ngày gồm kịch bản, prompt video 9:16 và caption từng ngày.',
        steps: [
          'Khởi tạo hoặc chọn nhân vật UGC đang hoạt động (đã xác nhận consent khi cần).',
          'Nhập chủ đề/sản phẩm để hệ thống sinh trọn bộ kế hoạch 7 ngày.',
          'Xem chi tiết từng ngày từ Ngày 1 đến Ngày 7 để quay dựng và chuẩn bị đăng.',
        ],
      },
      {
        id: 'content-studio',
        href: '/content',
        label: 'Content Studio & TikTok Direct Post',
        icon: CalendarClock,
        gradient: 'from-emerald-500 to-teal-400',
        tagline: 'Nháp → Phê duyệt → Hàng đợi → Đăng chuẩn quy định từng kênh',
        description:
          'Quản lý bản nháp, gắn ảnh/video (hỗ trợ Instagram Carousel) và phê duyệt trước khi xuất bản. Tích hợp TikTok Direct Post với lựa chọn quyền riêng tư thủ công, khai báo thương mại và xác nhận bản quyền nhạc.',
        steps: [
          'Tạo bài viết mới hoặc mở bản nháp chuyển sang từ AI Copilot / Video Faceless.',
          'Tải ảnh hoặc video lên, kiểm tra nội dung và bấm Phê duyệt bài viết.',
          'Chọn kênh đăng (với TikTok: tải creator, chọn mức riêng tư, disclosure & xác nhận nhạc) rồi xuất bản.',
        ],
      },
      {
        id: 'campaigns',
        href: '/campaigns',
        label: 'Chiến dịch Affiliate',
        icon: TrendingUp,
        gradient: 'from-lime-500 to-green-400',
        tagline: 'Chọn offer từ các mạng lưới tiếp thị & đồng bộ link chiến dịch',
        description:
          'Tra cứu danh mục chiến dịch tiếp thị liên kết (AccessTrade, Gumroad, Shopee, TikTok Shop, Amazon), lọc theo ngành hàng và đưa chiến dịch vào phiên làm việc.',
        steps: [
          'Lọc danh mục ngành hàng phù hợp với tệp khán giả kênh của bạn.',
          'Xem thông tin hoa hồng, EPC tham khảo và sao chép đường dẫn chiến dịch.',
          'Chọn kích hoạt chiến dịch vào phiên để đồng bộ cùng AI Copilot và nội dung đăng.',
        ],
      },
    ],
  },
  {
    id: 'theo-doi',
    stepNumber: '04',
    title: '4. Theo dõi & Thông tin',
    subtitle: 'Giám sát sức khỏe hệ thống, tra cứu tài liệu & gói dịch vụ',
    accentText: 'text-sky-300',
    accentBorder: 'border-sky-400/40',
    accentBg: 'bg-sky-500/10',
    connectorColor: 'bg-sky-400/50',
    side: 'right',
    nodes: [
      {
        id: 'tong-quan',
        href: '/',
        label: 'Bảng điều khiển Tổng quan',
        icon: LayoutDashboard,
        gradient: 'from-sky-500 to-blue-400',
        tagline: 'KPI vận hành, nhật ký trực tiếp & Biểu đồ tri thức WeKnora',
        description:
          'Màn hình trung tâm theo dõi chỉ số vận hành, trạng thái kết nối backend/OAuth, Auto-Earning Wizard 5 bước và đồ thị tri thức tương tác.',
        steps: [
          'Mở trang Tổng quan để kiểm tra nhanh tình trạng kết nối và tiến độ phiên làm việc.',
          'Theo dõi nhật ký hoạt động thời gian thực và điểm tuân thủ điều khoản (ToS).',
          'Chuyển nhanh sang từng phân hệ chuyên sâu qua các thẻ lối tắt trên màn hình.',
        ],
      },
      {
        id: 'gioi-thieu',
        href: '/gioi-thieu',
        label: 'Giới thiệu nền tảng',
        icon: Info,
        gradient: 'from-teal-500 to-emerald-400',
        tagline: 'Bức tranh tổng thể về mục đích, kiến trúc & cam kết minh bạch',
        description:
          'Tài liệu giới thiệu đầy đủ về kiến trúc Kiemtien2026 / OpenRemoteHub, quy trình sử dụng 4 bước và nguyên tắc không spam, không bán tương tác ảo.',
        steps: [
          'Đọc phần Mục đích & 7 phân hệ cốt lõi để nắm vai trò từng công cụ.',
          'Xem quy trình phối hợp 4 bước từ thiết lập đến phân phối đa kênh.',
          'Chia sẻ trang này cho cộng sự hoặc đối tác cần tìm hiểu nhanh về hệ thống.',
        ],
      },
      {
        id: 'bang-gia-faq',
        href: '/bang-gia',
        label: 'Bảng giá & Câu hỏi thường gặp',
        icon: Tag,
        gradient: 'from-indigo-500 to-violet-400',
        tagline: 'So sánh phương án sử dụng (/bang-gia) & giải đáp thắc mắc (/faq)',
        description:
          'Tham khảo 3 gói sử dụng dự kiến theo quy mô cá nhân tới đội nhóm nhỏ tại /bang-gia, cùng bộ câu hỏi giải đáp chi tiết tại /faq.',
        steps: [
          'Xem trang Bảng giá để đối chiếu nhu cầu cá nhân hoặc đội nhóm.',
          'Mở trang FAQ (/faq) nếu có thắc mắc về bảo mật, giọng thương hiệu hoặc kỹ thuật.',
          'Đăng ký tài khoản miễn phí (/register) để trực tiếp trải nghiệm quy trình.',
        ],
      },
    ],
  },
]

/** Toggle mở/đóng 1 nhánh trên mindmap (click lại nhánh đang mở sẽ đóng nhánh đó) */
export function toggleMindmapBranch(
  openBranches: Readonly<Record<string, boolean>>,
  branchId: string,
): Record<string, boolean> {
  return {
    ...openBranches,
    [branchId]: !openBranches[branchId],
  }
}

/** Toggle mở/đóng chi tiết 1 node trên mindmap (click lại node đang mở sẽ đóng chi tiết) */
export function toggleMindmapNode(currentId: string | null, clickedId: string): string | null {
  return currentId === clickedId ? null : clickedId
}
