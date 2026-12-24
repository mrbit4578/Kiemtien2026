'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef } from 'react'
import {
  LayoutDashboard, Bot, BookOpen, CalendarClock, TrendingUp, ShieldCheck, Lock,
  Sparkles, DollarSign, KeyRound, LogOut, Map, Clapperboard, Store, Tag,
  CircleQuestionMark, Info, type LucideIcon,
} from 'lucide-react'
import { useSession } from '../context/SessionContext'

type Item = { href: string; label: string; icon: LucideIcon; badge?: string }
const LEFT: Item[] = [
  { href: '/', label: 'Tổng quan', icon: LayoutDashboard },
  { href: '/ai-chat', label: 'AI Chat Pro', icon: Sparkles, badge: 'Pro' },
  { href: '/knowledge', label: 'Kho tri thức', icon: BookOpen, badge: 'RAG' },
  { href: '/ai-copilot', label: 'AI Copilot (ReAct)', icon: Bot, badge: 'Agent' },
  { href: '/video-faceless', label: 'Video Faceless & UGC', icon: Clapperboard, badge: 'Mới' },
  { href: '/content', label: 'Content Studio', icon: CalendarClock, badge: 'TikTok' },
  { href: '/campaigns', label: 'Chiến dịch Affiliate', icon: TrendingUp },
]
const RIGHT: Item[] = [
  { href: '/gioi-thieu', label: 'Giới thiệu', icon: Info },
  { href: '/huong-dan', label: 'Hướng dẫn vận hành', icon: Map },
  { href: '/settings/ai', label: 'AI Pro', icon: KeyRound, badge: 'FreeModel' },
  { href: '/settings/connections', label: 'Kết nối & Bảo mật', icon: ShieldCheck },
  { href: '/settings/woocommerce', label: 'WooCommerce', icon: Store },
  { href: '/bang-gia', label: 'Bảng giá', icon: Tag },
  { href: '/faq', label: 'FAQ', icon: CircleQuestionMark },
]
const ALL = [...LEFT, ...RIGHT]

function SideLink({ item, pathname }: { item: Item; pathname: string | null }) {
  const Icon = item.icon
  const active = pathname === item.href || (item.href !== '/' && pathname?.startsWith(item.href))
  return (
    <Link href={item.href} className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13px] font-semibold transition-all ${active ? 'text-white bg-white/10 border border-white/15 shadow-sm' : 'text-slate-300 hover:text-white hover:bg-white/5 border border-transparent'}`}>
      <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-brand-emerald' : 'text-slate-400'}`} />
      <span className="flex-1 leading-tight">{item.label}</span>
      {item.badge && <span className="text-[9px] px-1.5 py-0.5 rounded font-bold uppercase bg-brand-violet/20 text-brand-violet border border-brand-violet/30">{item.badge}</span>}
    </Link>
  )
}

export function Navbar() {
  const pathname = usePathname()
  const mobileRef = useRef<HTMLDivElement | null>(null)
  const { revenue, isAutoPilotRunning, user, sessionLoading, logout } = useSession()

  useEffect(() => {
    const el = mobileRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth) return
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
      if (!delta) return
      const max = el.scrollWidth - el.clientWidth
      const next = Math.min(max, Math.max(0, el.scrollLeft + delta))
      if (next === el.scrollLeft) return
      e.preventDefault()
      el.scrollTo({ left: next, behavior: 'smooth' })
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  return (
    <>
      <header className="sticky top-0 z-50 glass-panel border-b border-white/10 bg-dark-950/85 backdrop-blur-xl">
        <div className="px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3 group shrink-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-brand-emerald to-brand-cyan flex items-center justify-center shadow-glow-emerald group-hover:scale-105 transition-all">
              <Lock className="w-5 h-5 text-dark-950 stroke-[2.5]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-lg tracking-tight bg-gradient-to-r from-white via-slate-100 to-slate-400 bg-clip-text text-transparent">Kiemtien2026 / OpenRemoteHub</span>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-brand-emerald/15 text-brand-emerald border border-brand-emerald/30">PRO</span>
              </div>
              <p className="text-[11px] text-slate-400 font-medium hidden sm:block">MMO & Remote Work Orchestration</p>
            </div>
          </Link>
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-brand-emerald/10 border border-brand-emerald/25 text-brand-emerald text-xs font-semibold">
              <DollarSign className="w-3.5 h-3.5 animate-pulse" />
              <span>Doanh thu: <strong className="text-white">{revenue.toLocaleString('vi-VN')}₫</strong></span>
            </div>
            {sessionLoading ? <div className="w-8 h-8 rounded-full bg-white/10 animate-pulse" /> : user ? (
              <div className="flex items-center gap-2.5">
                <div className="relative" title={user.name}>
                  <div className="w-8 h-8 rounded-full bg-gradient-to-r from-brand-indigo to-brand-violet flex items-center justify-center font-bold text-xs text-white border border-white/20">{user.name.charAt(0).toUpperCase()}</div>
                  <span className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full ring-2 ring-dark-950 ${isAutoPilotRunning ? 'bg-brand-cyan animate-ping' : 'bg-brand-emerald'}`} />
                </div>
                <div className="hidden md:block">
                  <p className="text-xs font-semibold text-white max-w-[120px] truncate">{user.name}</p>
                  <button onClick={logout} className="text-[10px] text-slate-400 hover:text-red-300 flex items-center gap-1 font-mono"><LogOut className="w-3 h-3" /> Đăng xuất</button>
                </div>
              </div>
            ) : (
              <Link href="/login" className="px-4 py-2 rounded-xl bg-gradient-to-r from-brand-emerald to-brand-cyan text-dark-950 text-xs font-bold hover:opacity-95">Đăng nhập</Link>
            )}
          </div>
        </div>
        <div ref={mobileRef} className="lg:hidden flex items-center overflow-x-auto px-4 py-2 border-t border-white/5 gap-2 scrollbar-none">
          {ALL.map((item) => {
            const Icon = item.icon
            const active = pathname === item.href
            return <Link key={item.href} href={item.href} className={`whitespace-nowrap px-2.5 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 ${active ? 'bg-brand-emerald/20 text-brand-emerald border border-brand-emerald/30' : 'text-slate-300 bg-dark-850'}`}><Icon className="w-3.5 h-3.5" />{item.label}</Link>
          })}
        </div>
      </header>

      <aside className="hidden lg:flex fixed left-0 top-16 bottom-0 w-60 z-40 flex-col gap-1 p-4 border-r border-white/10 bg-dark-950/70 backdrop-blur-xl overflow-y-auto">
        <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-widest text-slate-500">Làm việc chính</p>
        {LEFT.map((i) => <SideLink key={i.href} item={i} pathname={pathname} />)}
        <div className="mt-auto rounded-2xl border border-brand-emerald/20 bg-brand-emerald/[0.06] p-4">
          <p className="text-[13px] font-bold text-white">TikTok Direct Post</p>
          <p className="text-[12px] text-slate-400 mt-1 leading-relaxed">Đăng trực tiếp với privacy, disclosure & music confirmation ngay trong Content Studio.</p>
          <Link href="/content" className="text-[12px] font-bold text-brand-emerald">Mở Content Studio →</Link>
        </div>
      </aside>

      <aside className="hidden xl:flex fixed right-0 top-16 bottom-0 w-64 z-40 flex-col gap-1 p-4 border-l border-white/10 bg-dark-950/70 backdrop-blur-xl overflow-y-auto">
        <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-widest text-slate-500">Hệ thống & hỗ trợ</p>
        {RIGHT.map((i) => <SideLink key={i.href} item={i} pathname={pathname} />)}
        <div className="mt-auto rounded-2xl border border-white/10 bg-white/[0.03] p-4">
          <p className="text-[13px] font-bold text-white">Mới cập nhật</p>
          <ul className="text-[12px] text-slate-400 mt-2 space-y-1.5 leading-relaxed">
            <li>• FreeModel 4 model AI miễn phí</li>
            <li>• UGC series 7 ngày</li>
            <li>• Kết nối lại 1 chạm mọi nền tảng</li>
            <li>• Menu cuộn lăn chạy ngang (mobile)</li>
          </ul>
        </div>
      </aside>
    </>
  )
}
