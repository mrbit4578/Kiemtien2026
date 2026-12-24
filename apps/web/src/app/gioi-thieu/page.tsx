import Link from 'next/link'
import { Sparkles, BookOpen, Bot, Clapperboard, CalendarClock, ShieldCheck, TrendingUp, ArrowRight, CheckCircle2 } from 'lucide-react'

export const metadata = { title: 'Giới thiệu — Kiemtien2026 / OpenRemoteHub', description: 'Nền tảng kiếm tiền online minh bạch với AI Orchestration, RAG, Video UGC và đăng bài đa nền tảng.' }

const FEATURES = [
  { icon: Sparkles, title: 'AI Chat Pro & FreeModel', desc: 'Nhiều nhà cung cấp AI trong một nơi, gồm 4 model FreeModel miễn phí: GPT-6.2 Astra, DeepSeek V4.1 Flash, Claude Haiku 5.5, GLM-5.3 Flash.', href: '/ai-chat' },
  { icon: BookOpen, title: 'Kho tri thức RAG', desc: 'Nạp tài liệu riêng, AI trả lời bám ngữ cảnh và trích dẫn đúng kiến thức của bạn.', href: '/knowledge' },
  { icon: Bot, title: 'AI Copilot (ReAct)', desc: 'Agent tự suy nghĩ, dùng công cụ và làm việc nhiều bước thay bạn.', href: '/ai-copilot' },
  { icon: Clapperboard, title: 'Video Faceless & UGC', desc: 'Nhân vật nhất quán, series UGC 7 ngày: kịch bản, prompt quay và caption sẵn sàng đăng.', href: '/video-faceless' },
  { icon: CalendarClock, title: 'Content Studio đa nền tảng', desc: 'Nháp → duyệt → queue → đăng tự động. TikTok Direct Post với privacy chọn tay, khai báo thương mại và Music Usage Confirmation.', href: '/content' },
  { icon: ShieldCheck, title: 'Kết nối & Bảo mật', desc: 'OAuth chính thức cho TikTok, Facebook, Instagram, Google, GitHub, Canva. Token mã hóa, kết nối lại 1 chạm khi hết hạn.', href: '/settings/connections' },
  { icon: TrendingUp, title: 'Chiến dịch Affiliate', desc: 'Gắn link sản phẩm vào nội dung, theo dõi đơn hàng và hoa hồng tập trung.', href: '/campaigns' },
]

export default function GioiThieuPage() {
  return (
    <div className="space-y-14 py-4">
      <section className="text-center space-y-5 max-w-3xl mx-auto">
        <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-[12.5px] font-semibold"><Sparkles className="w-4 h-4" /> OpenRemoteHub</span>
        <h1 className="text-4xl md:text-5xl font-extrabold text-white leading-tight">Kiếm tiền online <span className="bg-gradient-to-r from-emerald-300 to-cyan-300 bg-clip-text text-transparent">minh bạch, tự chủ & bảo mật</span></h1>
        <p className="text-slate-400 text-[15px] leading-relaxed">Một hệ điều hành cho người làm nội dung: AI viết và nghiên cứu, kho tri thức giữ ngữ cảnh riêng, video UGC sản xuất theo series, Content Studio đăng đa nền tảng đúng quy định từng kênh — bạn duyệt, hệ thống làm phần còn lại.</p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link href="/huong-dan" className="px-5 py-3 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 text-sm font-bold inline-flex items-center gap-2">Xem bản đồ vận hành <ArrowRight className="w-4 h-4" /></Link>
          <Link href="/bang-gia" className="px-5 py-3 rounded-xl border border-white/15 text-white text-sm font-bold hover:bg-white/5">Bảng giá</Link>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {FEATURES.map((f) => (
          <Link key={f.title} href={f.href} className="rounded-3xl border border-white/10 bg-white/[0.03] p-6 hover:border-emerald-400/30 hover:bg-white/[0.05] transition-all group">
            <f.icon className="w-7 h-7 text-emerald-300" />
            <h2 className="mt-4 text-[16px] font-extrabold text-white group-hover:text-emerald-200">{f.title}</h2>
            <p className="mt-2 text-[13.5px] text-slate-400 leading-relaxed">{f.desc}</p>
            <span className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-bold text-emerald-300">Mở tính năng <ArrowRight className="w-4 h-4" /></span>
          </Link>
        ))}
      </section>

      <section className="rounded-3xl border border-emerald-500/20 bg-emerald-500/[0.05] p-6 md:p-8 grid gap-6 md:grid-cols-3">
        {['Duyệt trước khi đăng — không spam, không tự ý đăng', 'OAuth chính thức từng nền tảng, token mã hóa', 'Bắt đầu miễn phí, nâng cấp khi có doanh thu'].map((t) => (
          <div key={t} className="flex gap-3"><CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0" /><p className="text-[14px] text-slate-200 font-semibold leading-relaxed">{t}</p></div>
        ))}
      </section>
    </div>
  )
}
