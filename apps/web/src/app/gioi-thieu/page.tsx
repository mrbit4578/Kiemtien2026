import type { Metadata } from 'next'
import Link from 'next/link'
import {
  Sparkles,
  BookOpen,
  Bot,
  Clapperboard,
  CalendarClock,
  ShieldCheck,
  TrendingUp,
  ArrowRight,
  CheckCircle2,
  Map,
  Store,
  Users,
  Lock,
  Layers,
  type LucideIcon,
} from 'lucide-react'
import { GuideMindmap } from '../../components/GuideMindmap'
import type { AppRoute } from '../../lib/navigation'

export const metadata: Metadata = {
  title: 'Giới thiệu — Kiemtien2026 / OpenRemoteHub | Nền tảng AI & Vận hành Nội dung Minh Bạch',
  description:
    'Tìm hiểu mục đích, kiến trúc Kho tri thức RAG, AI Copilot (ReAct), Video Faceless & UGC 7 ngày, Content Studio và quy trình sử dụng 4 bước của Kiemtien2026 / OpenRemoteHub.',
  keywords: [
    'Kiemtien2026',
    'OpenRemoteHub',
    'AI Copilot ReAct',
    'Kho tri thức RAG',
    'Video Faceless',
    'UGC Series 7 ngày',
    'Content Studio',
    'TikTok Direct Post',
  ],
  alternates: {
    canonical: '/gioi-thieu',
  },
  openGraph: {
    title: 'Giới thiệu — Kiemtien2026 / OpenRemoteHub',
    description:
      'Hệ thống điều phối công việc sáng tạo nội dung & tiếp thị liên kết minh bạch: Kho tri thức RAG, AI Copilot tự chủ, Video UGC 7 ngày và đăng bài đa kênh.',
    type: 'website',
    locale: 'vi_VN',
    siteName: 'Kiemtien2026 / OpenRemoteHub',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Giới thiệu — Kiemtien2026 / OpenRemoteHub',
    description:
      'Nền tảng hỗ trợ sáng tạo nội dung & tiếp thị liên kết minh bạch với RAG, ReAct Agent và Content Studio đa kênh.',
  },
}

const CORE_MODULES: {
  icon: LucideIcon
  title: string
  badge: string
  desc: string
  href: AppRoute
  cta: string
}[] = [
  {
    icon: Sparkles,
    title: 'AI Chat Pro & FreeModel',
    badge: 'Đa mô hình',
    desc: 'Tập trung nhiều nhà cung cấp AI tại một nơi, tích hợp sẵn 4 model FreeModel miễn phí (GPT-6.2 Astra, DeepSeek V4.1 Flash, Claude Haiku 5.5, GLM-5.3 Flash) và quản lý lịch sử phiên hội thoại.',
    href: '/ai-chat',
    cta: 'Mở AI Chat Pro',
  },
  {
    icon: BookOpen,
    title: 'Kho tri thức RAG',
    badge: 'WeKnora RAG',
    desc: 'Nạp tài liệu riêng qua File (.txt, .md, .pdf, .png, .jpg, .csv), URL hoặc văn bản. Hệ thống tự chia đoạn, tạo vector embedding và hỗ trợ 5 chiến lược truy vấn đúng ngữ cảnh riêng.',
    href: '/knowledge',
    cta: 'Mở Kho tri thức',
  },
  {
    icon: Bot,
    title: 'AI Copilot (ReAct Agent)',
    badge: 'Tác nhân tự chủ',
    desc: 'Vận hành theo chu trình Thought → Action → Observation → Answer để nghiên cứu nhiều bước, tách riêng khối KỊCH BẢN QUAY và CAPTION ĐĂNG BÀI sạch chuyển thẳng vào nháp.',
    href: '/ai-copilot',
    cta: 'Chạy AI Copilot',
  },
  {
    icon: Clapperboard,
    title: 'Video Faceless Studio',
    badge: '8 tab & QA Risk',
    desc: 'Quản lý dự án video không lộ mặt từ kịch bản, quyền sử dụng tài nguyên, kiểm chứng nhận định (claims), bài toán kinh tế tới chấm điểm rủi ro 6 cổng trước khi xuất bản.',
    href: '/video-faceless',
    cta: 'Mở Video Studio',
  },
  {
    icon: Users,
    title: 'Nhân vật UGC & Series 7 ngày',
    badge: 'Series 7 ngày',
    desc: 'Xây dựng hồ sơ nhân vật nhất quán (kèm kiểm soát consent khi dùng hình ảnh người thật) và lập kế hoạch chuỗi 7 ngày gồm kịch bản, prompt quay dọc 9:16 và caption từng ngày.',
    href: '/video-faceless/ugc',
    cta: 'Tạo Series UGC',
  },
  {
    icon: CalendarClock,
    title: 'Content Studio & TikTok Direct Post',
    badge: 'Duyệt & Đăng',
    desc: 'Quản lý quy trình Nháp → Phê duyệt → Hàng đợi → Xuất bản. Tích hợp TikTok Direct Post với lựa chọn mức riêng tư thủ công, khai báo nội dung thương mại và xác nhận bản quyền nhạc.',
    href: '/content',
    cta: 'Mở Content Studio',
  },
  {
    icon: ShieldCheck,
    title: 'Kết nối & Bảo mật OAuth',
    badge: 'AES-256-GCM',
    desc: 'Ủy quyền OAuth chính thức cho Google/YouTube, Instagram, TikTok, Meta, GitHub và Canva Pro. Token được mã hóa bảo vệ, hỗ trợ kết nối lại 1 chạm hoặc thu hồi bất cứ lúc nào.',
    href: '/settings/connections',
    cta: 'Quản lý kết nối',
  },
  {
    icon: Store,
    title: 'WooCommerce & Chiến dịch Affiliate',
    badge: 'Dữ liệu thật',
    desc: 'Đồng bộ catalog sản phẩm thật từ cửa hàng WooCommerce và tra cứu danh mục chiến dịch tiếp thị liên kết đa mạng lưới để AI viết bài đúng giá, đúng mô tả.',
    href: '/campaigns',
    cta: 'Xem Chiến dịch',
  },
]

const WORKFLOW_STEPS: {
  step: string
  title: string
  desc: string
  links: { label: string; href: AppRoute }[]
}[] = [
  {
    step: 'Bước 1',
    title: 'Thiết lập kết nối & mô hình AI',
    desc: 'Liên kết các kênh mạng xã hội qua OAuth chính thức, chọn sử dụng FreeModel miễn phí hoặc nạp khóa API riêng, và đồng bộ cửa hàng WooCommerce nếu bạn bán sản phẩm riêng.',
    links: [
      { label: 'Kết nối OAuth', href: '/settings/connections' },
      { label: 'Cấu hình AI Pro', href: '/settings/ai' },
      { label: 'WooCommerce', href: '/settings/woocommerce' },
    ],
  },
  {
    step: 'Bước 2',
    title: 'Xây dựng Kho tri thức & nghiên cứu cùng AI',
    desc: 'Đưa thông tin sản phẩm, hướng dẫn thương hiệu hoặc bài nghiên cứu vào Kho tri thức RAG, sau đó dùng AI Chat Pro hoặc AI Copilot (ReAct) để lên ý tưởng bám sát dữ liệu gốc.',
    links: [
      { label: 'Kho tri thức RAG', href: '/knowledge' },
      { label: 'AI Chat Pro', href: '/ai-chat' },
      { label: 'AI Copilot (ReAct)', href: '/ai-copilot' },
    ],
  },
  {
    step: 'Bước 3',
    title: 'Sản xuất kịch bản Video / Bài viết & kiểm duyệt',
    desc: 'Triển khai dự án trong Video Faceless Studio hoặc tạo chuỗi kịch bản UGC 7 ngày. Kiểm tra rủi ro bản quyền, điều khoản nền tảng rồi chuyển nội dung sạch sang Content Studio.',
    links: [
      { label: 'Video Faceless', href: '/video-faceless' },
      { label: 'UGC Series 7 ngày', href: '/video-faceless/ugc' },
      { label: 'Content Studio', href: '/content' },
    ],
  },
  {
    step: 'Bước 4',
    title: 'Phân phối có phê duyệt & theo dõi tổng quan',
    desc: 'Chủ động rà soát bản nháp, chọn quyền riêng tư và nhãn khai báo thương mại trước khi đăng bài; theo dõi trạng thái vận hành và chiến dịch trên bảng điều khiển trung tâm.',
    links: [
      { label: 'Chiến dịch Affiliate', href: '/campaigns' },
      { label: 'Bảng Tổng quan', href: '/' },
    ],
  },
]

const PRINCIPLES = [
  {
    title: 'Con người phê duyệt trước khi đăng',
    desc: 'Hệ thống không tự động spam và không đăng nội dung khi chưa có thao tác phê duyệt của bạn; hỗ trợ đầy đủ khai báo nội dung thương mại theo quy định từng kênh.',
  },
  {
    title: 'Bảo mật OAuth & khóa API chuẩn mã hóa',
    desc: 'Không bao giờ thu thập mật khẩu mạng xã hội. Mọi token OAuth và API key đều được mã hóa AES-256-GCM và có thể thu hồi tức thì từ trang cài đặt.',
  },
  {
    title: 'Công cụ minh bạch — không cam kết thu nhập ảo',
    desc: 'Kiemtien2026 / OpenRemoteHub là phần mềm tối ưu năng suất mã nguồn mở (AGPLv3), không bán lượt tương tác ảo và không hứa hẹn mức lợi nhuận cố định.',
  },
]

export default function GioiThieuPage() {
  return (
    <div className="space-y-14 py-4">
      {/* 1. Hero & Mục đích */}
      <section
        id="tong-quan"
        className="scroll-mt-24 relative overflow-hidden rounded-3xl glass-panel-glow border border-brand-emerald/30 p-6 sm:p-10"
      >
        <div className="max-w-3xl space-y-5">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-brand-emerald/15 border border-brand-emerald/30 text-brand-emerald text-xs font-bold">
            <Layers className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Giới thiệu Kiemtien2026 / OpenRemoteHub</span>
          </div>

          <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-white tracking-tight leading-tight">
            Hệ thống điều phối nội dung AI & Affiliate{' '}
            <span className="text-brand-emerald">minh bạch, tự chủ và có kiểm soát</span>
          </h1>

          <p className="text-slate-300 text-[15px] leading-relaxed">
            <strong className="text-white">Kiemtien2026 / OpenRemoteHub</strong> được xây dựng cho nhà sáng tạo nội dung,
            freelancer và đội nhóm nhỏ tại Việt Nam: hợp nhất <strong className="text-white">Kho tri thức RAG</strong>,{' '}
            <strong className="text-white">trợ lý AI Copilot tự chủ (ReAct)</strong>,{' '}
            <strong className="text-white">xưởng kịch bản Video Faceless & UGC 7 ngày</strong> cùng{' '}
            <strong className="text-white">Content Studio đa nền tảng</strong> vào chung một quy trình rõ ràng.
          </p>

          <div className="grid gap-3 sm:grid-cols-2 pt-1 text-[13px] text-slate-300">
            <div className="rounded-2xl border border-white/10 bg-dark-950/60 p-3.5">
              <p className="font-bold text-white">Mục đích cốt lõi</p>
              <p className="mt-1 text-slate-400 leading-relaxed">
                Giảm thời gian chuyển đổi qua lại giữa hàng chục tab rời rạc, giữ nhất quán giọng thương hiệu và đảm bảo mọi bài đăng đều qua bước kiểm duyệt an toàn.
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-dark-950/60 p-3.5">
              <p className="font-bold text-white">Dành cho ai?</p>
              <p className="mt-1 text-slate-400 leading-relaxed">
                Người làm nội dung ngắn (TikTok, Reels, Shorts), cộng tác viên tiếp thị liên kết, chủ shop WooCommerce và nhóm vận hành kênh truyền thông số.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              href="/huong-dan"
              className="px-5 py-3 rounded-xl bg-gradient-to-r from-brand-emerald to-brand-cyan text-dark-950 text-sm font-bold inline-flex items-center gap-2 hover:opacity-95 shadow-glow-emerald transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-emerald"
            >
              <Map className="w-4 h-4" aria-hidden="true" />
              <span>Mở lộ trình 15 phút</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
            <Link
              href="/register"
              className="px-5 py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-emerald"
            >
              Tạo tài khoản miễn phí
            </Link>
            <Link
              href="/"
              className="px-5 py-3 rounded-xl border border-white/10 bg-dark-900/70 hover:border-white/25 text-slate-200 hover:text-white text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-emerald"
            >
              Về trang Tổng quan
            </Link>
          </div>
        </div>
      </section>

      {/* 2. Các phân hệ cốt lõi */}
      <section id="tinh-nang-cot-loi" className="scroll-mt-24 space-y-6">
        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-widest text-brand-emerald">
            Kiến trúc sản phẩm
          </p>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
            Các phân hệ thực tế trên nền tảng
          </h2>
          <p className="text-sm text-slate-400 max-w-2xl">
            Mỗi thẻ dưới đây tương ứng trực tiếp với một không gian làm việc đang hoạt động trên hệ thống.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {CORE_MODULES.map((mod) => {
            const Icon = mod.icon
            return (
              <Link
                key={mod.title}
                href={mod.href}
                className="rounded-3xl border border-white/10 bg-white/[0.03] p-6 hover:border-brand-emerald/35 hover:bg-white/[0.05] transition-all group flex flex-col focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-emerald"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="w-11 h-11 rounded-2xl bg-brand-emerald/15 border border-brand-emerald/30 flex items-center justify-center text-brand-emerald">
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-dark-900 border border-white/10 text-slate-300">
                    {mod.badge}
                  </span>
                </div>
                <h3 className="mt-4 text-[17px] font-extrabold text-white group-hover:text-brand-emerald transition-colors">
                  {mod.title}
                </h3>
                <p className="mt-2 text-[13.5px] text-slate-400 leading-relaxed flex-1">{mod.desc}</p>
                <span className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-bold text-brand-emerald">
                  <span>{mod.cta}</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
                </span>
              </Link>
            )
          })}
        </div>
      </section>

      {/* 3. Quy trình sử dụng 4 bước */}
      <section id="quy-trinh-su-dung" className="scroll-mt-24 space-y-6">
        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-widest text-brand-cyan">
            Cách sử dụng
          </p>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
            Quy trình vận hành 4 bước từ ý tưởng đến bài đăng
          </h2>
          <p className="text-sm text-slate-400 max-w-2xl">
            Đi tuần tự từ thiết lập ban đầu tới xuất bản đa kênh để tận dụng tối đa ngữ cảnh AI mà vẫn giữ toàn quyền phê duyệt.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {WORKFLOW_STEPS.map((item) => (
            <article
              key={item.step}
              className="rounded-3xl border border-white/10 bg-dark-900/60 p-6 flex flex-col justify-between gap-4"
            >
              <div>
                <span className="inline-block text-[11px] font-mono font-bold px-2.5 py-1 rounded-lg bg-brand-cyan/15 text-brand-cyan border border-brand-cyan/30">
                  {item.step}
                </span>
                <h3 className="mt-3 text-lg font-extrabold text-white">{item.title}</h3>
                <p className="mt-2 text-[13.5px] text-slate-400 leading-relaxed">{item.desc}</p>
              </div>

              <div className="flex flex-wrap gap-2 pt-2 border-t border-white/5">
                {item.links.map((lnk) => (
                  <Link
                    key={lnk.href}
                    href={lnk.href}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-dark-850 hover:bg-dark-800 border border-white/10 hover:border-brand-emerald/40 text-xs font-semibold text-slate-200 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-emerald"
                  >
                    <span>{lnk.label}</span>
                    <ArrowRight className="w-3 h-3 text-brand-emerald" aria-hidden="true" />
                  </Link>
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 4. Sơ đồ Mindmap hướng dẫn click mở */}
      <section id="mindmap-huong-dan" className="scroll-mt-24 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-widest text-brand-emerald">
              Khám phá trực quan
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
              Sơ đồ Mindmap hướng dẫn sử dụng
            </h2>
            <p className="text-sm text-slate-400">
              Bấm trực tiếp vào từng nhánh hoặc từng mục tính năng bên dưới để mở hướng dẫn thao tác, bấm lại lần nữa để đóng.
            </p>
          </div>
          <Link
            href="/huong-dan"
            className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-brand-emerald/35 bg-brand-emerald/10 text-brand-emerald text-xs font-bold hover:bg-brand-emerald/20 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-emerald"
          >
            <Map className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Mở trang Hướng dẫn đầy đủ</span>
          </Link>
        </div>

        <GuideMindmap idPrefix="gioi-thieu" defaultOpenNodeId={null} />
      </section>

      {/* 5. Nguyên tắc minh bạch & bảo mật */}
      <section
        id="nguyen-tac-minh-bach"
        className="scroll-mt-24 rounded-3xl border border-brand-emerald/25 bg-brand-emerald/[0.05] p-6 sm:p-8 space-y-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Lock className="w-5 h-5 text-brand-emerald shrink-0" aria-hidden="true" />
            <h2 className="text-xl sm:text-2xl font-extrabold text-white">
              Nguyên tắc minh bạch, bảo mật & tuân thủ
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
            <Link
              href="/privacy"
              className="text-brand-cyan hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-emerald rounded"
            >
              Chính sách bảo mật
            </Link>
            <span className="text-slate-600" aria-hidden="true">•</span>
            <Link
              href="/terms"
              className="text-brand-cyan hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-emerald rounded"
            >
              Điều khoản sử dụng
            </Link>
          </div>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {PRINCIPLES.map((item) => (
            <div key={item.title} className="rounded-2xl border border-white/10 bg-dark-950/60 p-5 space-y-2">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-brand-emerald shrink-0 mt-0.5" aria-hidden="true" />
                <h3 className="text-[14.5px] font-bold text-white leading-snug">{item.title}</h3>
              </div>
              <p className="text-[13px] text-slate-400 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 6. CTA điều hướng theo nhu cầu */}
      <section
        id="bat-dau-ngay"
        className="scroll-mt-24 rounded-3xl border border-white/10 bg-dark-900/70 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6"
      >
        <div className="space-y-2 max-w-xl">
          <h2 className="text-2xl font-extrabold text-white">Sẵn sàng bắt đầu với OpenRemoteHub?</h2>
          <p className="text-sm text-slate-400 leading-relaxed">
            Chọn lộ trình phù hợp: tạo tài khoản để thiết lập workspace cá nhân, xem bảng giá dự kiến hoặc đọc thêm giải đáp tại trang Câu hỏi thường gặp.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/register"
            className="px-5 py-3 rounded-xl bg-gradient-to-r from-brand-emerald to-brand-cyan text-dark-950 text-sm font-bold inline-flex items-center gap-2 hover:opacity-95 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-emerald"
          >
            <span>Đăng ký miễn phí</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
          <Link
            href="/bang-gia"
            className="px-5 py-3 rounded-xl border border-white/15 bg-white/[0.04] hover:bg-white/[0.08] text-white text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-emerald"
          >
            Xem Bảng giá
          </Link>
          <Link
            href="/faq"
            className="px-5 py-3 rounded-xl border border-white/10 hover:border-white/25 text-slate-300 hover:text-white text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-emerald"
          >
            Câu hỏi thường gặp
          </Link>
          <Link
            href="/login"
            className="px-4 py-3 rounded-xl text-brand-cyan hover:text-cyan-300 text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-emerald"
          >
            Đăng nhập →
          </Link>
        </div>
      </section>
    </div>
  )
}
