'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import React, { useEffect, useRef, useState } from 'react'
import {
  Lock,
  DollarSign,
  LogOut,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Compass,
  ListTree,
  ArrowUpRight,
  Lightbulb,
  Map,
  Info,
  ShieldCheck,
  CalendarClock,
} from 'lucide-react'
import { useSession } from '../context/SessionContext'
import { Footer } from './Footer'
import {
  LEFT_NAV_GROUPS,
  ALL_NAV_ITEMS,
  ALL_NAV_HREFS,
  isNavItemActive,
  getPageContext,
  type NavItem,
  type PageContextConfig,
} from '../lib/navigation'

function badgeClasses(tone: NavItem['badgeTone']): string {
  switch (tone) {
    case 'emerald':
      return 'bg-brand-emerald/20 text-brand-emerald border-brand-emerald/30'
    case 'cyan':
      return 'bg-brand-cyan/20 text-brand-cyan border-brand-cyan/30'
    case 'amber':
      return 'bg-brand-amber/20 text-brand-amber border-brand-amber/30'
    default:
      return 'bg-brand-violet/20 text-brand-violet border-brand-violet/30'
  }
}

function LeftNavLink({
  item,
  pathname,
  collapsed = false,
  onNavigate,
}: {
  item: NavItem
  pathname: string | null
  collapsed?: boolean
  onNavigate?: () => void
}) {
  const Icon = item.icon
  const active = isNavItemActive(pathname, item.href, ALL_NAV_HREFS)

  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? 'page' : undefined}
      aria-label={collapsed ? item.label : undefined}
      title={item.label}
      className={`relative flex items-center ${
        collapsed ? 'justify-center px-2.5' : 'gap-3 px-3.5'
      } py-2.5 rounded-xl text-[13px] font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-emerald ${
        active
          ? 'text-white bg-brand-emerald/15 border border-brand-emerald/35 shadow-sm'
          : 'text-slate-300 hover:text-white hover:bg-white/5 border border-transparent'
      }`}
    >
      {active && (
        <span
          aria-hidden="true"
          className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-brand-emerald"
        />
      )}
      <Icon
        aria-hidden="true"
        className={`w-4 h-4 shrink-0 ${active ? 'text-brand-emerald' : 'text-slate-400'}`}
      />
      {!collapsed && (
        <>
          <span className="flex-1 min-w-0 leading-tight break-words">{item.label}</span>
          {item.badge && (
            <span
              className={`text-[9px] px-1.5 py-0.5 rounded font-bold uppercase border shrink-0 ${badgeClasses(
                item.badgeTone,
              )}`}
            >
              {item.badge}
            </span>
          )}
        </>
      )}
    </Link>
  )
}

function LeftSidebarBody({
  pathname,
  collapsed = false,
  onNavigate,
}: {
  pathname: string | null
  collapsed?: boolean
  onNavigate?: () => void
}) {
  const contentActive = isNavItemActive(pathname, '/content', ALL_NAV_HREFS)

  return (
    <div className="flex-1 flex flex-col gap-4 overflow-y-auto px-3 py-3">
      <nav
        id={collapsed ? 'left-sidebar-nav-collapsed' : 'left-sidebar-nav'}
        aria-label="Điều hướng chính"
        className="space-y-4"
      >
        {LEFT_NAV_GROUPS.map((group) => (
          <div key={group.id} className="space-y-1">
            {!collapsed ? (
              <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-widest text-slate-500">
                {group.title}
              </p>
            ) : (
              <div className="mx-2 my-1 h-px bg-white/10" aria-hidden="true" />
            )}
            {group.items.map((item) => (
              <LeftNavLink
                key={item.href}
                item={item}
                pathname={pathname}
                collapsed={collapsed}
                onNavigate={onNavigate}
              />
            ))}
          </div>
        ))}
      </nav>

      {!collapsed ? (
        <div className="mt-auto rounded-2xl border border-brand-emerald/25 bg-brand-emerald/[0.06] p-3.5">
          <p className="text-[12.5px] font-bold text-white flex items-center gap-1.5">
            <CalendarClock className="w-3.5 h-3.5 text-brand-emerald shrink-0" aria-hidden="true" />
            <span>TikTok Direct Post</span>
          </p>
          <p className="text-[11.5px] text-slate-400 mt-1 leading-relaxed">
            Chọn quyền riêng tư thủ công, khai báo thương mại & xác nhận bản quyền nhạc ngay trong Content Studio.
          </p>
          <Link
            href="/content"
            onClick={onNavigate}
            aria-current={contentActive ? 'page' : undefined}
            className="mt-2 inline-flex items-center gap-1 text-[12px] font-bold text-brand-emerald hover:text-emerald-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-emerald rounded"
          >
            <span>Mở Content Studio</span>
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <div className="mt-auto flex justify-center pb-1">
          <Link
            href="/content"
            onClick={onNavigate}
            aria-label="Mở Content Studio (TikTok Direct Post)"
            title="Mở Content Studio (TikTok Direct Post)"
            aria-current={contentActive ? 'page' : undefined}
            className="w-10 h-10 rounded-xl border border-brand-emerald/30 bg-brand-emerald/10 text-brand-emerald flex items-center justify-center hover:bg-brand-emerald/20 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-emerald"
          >
            <CalendarClock className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      )}
    </div>
  )
}

function RightContextualBody({
  pathname,
  context,
  activeSectionId,
  onSelectSection,
  onNavigate,
}: {
  pathname: string | null
  context: PageContextConfig
  activeSectionId: string | null
  onSelectSection: (sectionId: string) => void
  onNavigate?: () => void
}) {
  const shortcutHrefs = context.shortcuts.map((s) => s.href)
  const onGuidePage = isNavItemActive(pathname, '/huong-dan', ['/huong-dan'])
  const onIntroPage = isNavItemActive(pathname, '/gioi-thieu', ['/gioi-thieu'])

  return (
    <div className="flex-1 flex flex-col gap-4 overflow-y-auto px-3.5 py-3">
      {/* Tóm tắt trang đang mở */}
      <div className="rounded-2xl border border-white/10 bg-dark-900/70 p-3.5">
        <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-brand-cyan/15 text-brand-cyan border border-brand-cyan/30">
          <Compass className="w-3 h-3" aria-hidden="true" />
          {context.badge}
        </span>
        <p className="mt-2 text-[14px] font-extrabold text-white leading-snug">{context.pageTitle}</p>
        <p className="mt-1 text-[12px] text-slate-400 leading-relaxed">{context.summary}</p>
      </div>

      {/* Mục lục trang (hiện trên các trang có phân đoạn anchor như /gioi-thieu, /huong-dan) */}
      {context.toc && context.toc.length > 0 && (
        <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-3.5">
          <p className="text-[10.5px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-1.5 mb-2.5">
            <ListTree className="w-3.5 h-3.5 text-brand-emerald" aria-hidden="true" />
            <span>Mục lục trang này</span>
          </p>
          <nav aria-label="Mục lục trang hiện tại" className="space-y-1">
            {context.toc.map((sec) => {
              const isSectionActive = activeSectionId === sec.id
              return (
                <a
                  key={sec.id}
                  href={`#${sec.id}`}
                  aria-current={isSectionActive ? 'location' : undefined}
                  onClick={(e) => {
                    const target = document.getElementById(sec.id)
                    if (target) {
                      e.preventDefault()
                      target.scrollIntoView({ behavior: 'smooth', block: 'start' })
                      window.history.replaceState(null, '', `#${sec.id}`)
                    }
                    onSelectSection(sec.id)
                    onNavigate?.()
                  }}
                  className={`block px-3 py-2 rounded-xl text-[12.5px] font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-emerald ${
                    isSectionActive
                      ? 'bg-brand-emerald/15 text-brand-emerald border border-brand-emerald/35'
                      : 'text-slate-300 hover:text-white hover:bg-white/5 border border-transparent'
                  }`}
                >
                  {sec.label}
                </a>
              )
            })}
          </nav>
        </div>
      )}

      {/* Hướng dẫn thao tác nhanh theo ngữ cảnh trang */}
      <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-3.5">
        <p className="text-[10.5px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-1.5 mb-2.5">
          <Lightbulb className="w-3.5 h-3.5 text-brand-amber" aria-hidden="true" />
          <span>Hướng dẫn trang này</span>
        </p>
        <ol className="space-y-2">
          {context.quickGuide.map((tip, idx) => (
            <li key={idx} className="flex items-start gap-2 text-[12px] text-slate-300 leading-relaxed">
              <span className="shrink-0 w-4 h-4 rounded-full bg-brand-emerald/15 text-brand-emerald text-[10px] font-bold flex items-center justify-center mt-0.5">
                {idx + 1}
              </span>
              <span>{tip}</span>
            </li>
          ))}
        </ol>
      </div>

      {/* Lối tắt quy trình liên quan */}
      <div className="space-y-2">
        <p className="px-1 text-[10.5px] font-bold uppercase tracking-widest text-slate-500">
          Lối tắt liên quan
        </p>
        <nav aria-label="Lối tắt theo ngữ cảnh trang" className="space-y-1.5">
          {context.shortcuts.map((sc) => {
            const active = isNavItemActive(pathname, sc.href, shortcutHrefs)
            return (
              <Link
                key={sc.href}
                href={sc.href}
                onClick={onNavigate}
                aria-current={active ? 'page' : undefined}
                className={`group block rounded-xl border p-2.5 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-emerald ${
                  active
                    ? 'border-brand-emerald/40 bg-brand-emerald/15 text-white'
                    : 'border-white/10 bg-dark-900/50 hover:border-brand-emerald/30 hover:bg-dark-850'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12.5px] font-bold text-white group-hover:text-brand-emerald transition-colors">
                    {sc.label}
                  </span>
                  <ArrowUpRight
                    aria-hidden="true"
                    className={`w-3.5 h-3.5 shrink-0 ${
                      active ? 'text-brand-emerald' : 'text-slate-500 group-hover:text-brand-emerald'
                    }`}
                  />
                </div>
                <p className="text-[11.5px] text-slate-400 mt-0.5 leading-snug">{sc.desc}</p>
              </Link>
            )
          })}
        </nav>
      </div>

      {/* Thẻ trợ giúp & sơ đồ cố định cuối thanh phải */}
      <div className="mt-auto rounded-2xl border border-white/10 bg-white/[0.03] p-3.5 space-y-2">
        <p className="text-[12px] font-bold text-white">Tra cứu nhanh hệ thống</p>
        <div className="grid grid-cols-2 gap-2">
          <Link
            href="/huong-dan"
            onClick={onNavigate}
            aria-current={onGuidePage ? 'page' : undefined}
            className={`flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border text-[11.5px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-emerald ${
              onGuidePage
                ? 'border-brand-emerald/40 bg-brand-emerald/15 text-brand-emerald'
                : 'border-white/10 bg-dark-900/70 text-slate-200 hover:border-brand-emerald/30 hover:text-white'
            }`}
          >
            <Map className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Mindmap</span>
          </Link>
          <Link
            href="/gioi-thieu"
            onClick={onNavigate}
            aria-current={onIntroPage ? 'page' : undefined}
            className={`flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border text-[11.5px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-emerald ${
              onIntroPage
                ? 'border-brand-emerald/40 bg-brand-emerald/15 text-brand-emerald'
                : 'border-white/10 bg-dark-900/70 text-slate-200 hover:border-brand-emerald/30 hover:text-white'
            }`}
          >
            <Info className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Giới thiệu</span>
          </Link>
        </div>
      </div>
    </div>
  )
}

export function Navbar({
  leftDrawerOpen = false,
  rightDrawerOpen = false,
  onToggleLeftDrawer,
  onToggleRightDrawer,
}: {
  leftDrawerOpen?: boolean
  rightDrawerOpen?: boolean
  onToggleLeftDrawer?: () => void
  onToggleRightDrawer?: () => void
} = {}) {
  const pathname = usePathname()
  const mobileRef = useRef<HTMLElement | null>(null)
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
    <header className="sticky top-0 z-50 glass-panel border-b border-white/10 bg-dark-950/85 backdrop-blur-xl">
      <div className="px-3 sm:px-6 h-16 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          {onToggleLeftDrawer && (
            <button
              type="button"
              onClick={onToggleLeftDrawer}
              aria-label={leftDrawerOpen ? 'Đóng menu điều hướng chính' : 'Mở menu điều hướng chính'}
              aria-expanded={leftDrawerOpen}
              aria-controls="mobile-left-drawer"
              className="lg:hidden shrink-0 w-10 h-10 rounded-xl border border-white/10 bg-dark-900/80 text-slate-200 hover:text-white hover:border-brand-emerald/40 flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-emerald"
            >
              {leftDrawerOpen ? (
                <X className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Menu className="w-5 h-5" aria-hidden="true" />
              )}
            </button>
          )}

          <Link
            href="/"
            className="flex items-center gap-2.5 sm:gap-3 group min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-emerald rounded-xl"
          >
            <div className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-gradient-to-tr from-brand-emerald to-brand-cyan flex items-center justify-center shadow-glow-emerald group-hover:scale-105 transition-all">
              <Lock className="w-4 h-4 sm:w-5 sm:h-5 text-dark-950 stroke-[2.5]" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-sm sm:text-lg tracking-tight bg-gradient-to-r from-white via-slate-100 to-slate-400 bg-clip-text text-transparent truncate">
                  Kiemtien2026 / OpenRemoteHub
                </span>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-brand-emerald/15 text-brand-emerald border border-brand-emerald/30 shrink-0">
                  PRO
                </span>
              </div>
              <p className="text-[11px] text-slate-400 font-medium hidden sm:block truncate">
                MMO & Remote Work Orchestration
              </p>
            </div>
          </Link>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-brand-emerald/10 border border-brand-emerald/25 text-brand-emerald text-xs font-semibold">
            <DollarSign className="w-3.5 h-3.5 animate-pulse" aria-hidden="true" />
            <span>
              Doanh thu: <strong className="text-white">{revenue.toLocaleString('vi-VN')}₫</strong>
            </span>
          </div>

          {onToggleRightDrawer && (
            <button
              type="button"
              onClick={onToggleRightDrawer}
              aria-label={
                rightDrawerOpen
                  ? 'Đóng bảng ngữ cảnh và mục lục trang'
                  : 'Mở bảng ngữ cảnh và mục lục trang'
              }
              aria-expanded={rightDrawerOpen}
              aria-controls="mobile-right-drawer"
              className="min-[1400px]:hidden inline-flex items-center gap-1.5 px-2.5 sm:px-3 h-10 rounded-xl border border-white/10 bg-dark-900/80 text-slate-200 hover:text-white hover:border-brand-cyan/40 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-emerald"
            >
              <Compass className="w-4 h-4 text-brand-cyan shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Ngữ cảnh</span>
            </button>
          )}

          {sessionLoading ? (
            <div className="w-8 h-8 rounded-full bg-white/10 animate-pulse" aria-label="Đang tải phiên" />
          ) : user ? (
            <div className="flex items-center gap-2.5">
              <div className="relative" title={user.name}>
                <div className="w-8 h-8 rounded-full bg-gradient-to-r from-brand-indigo to-brand-violet flex items-center justify-center font-bold text-xs text-white border border-white/20">
                  {user.name.charAt(0).toUpperCase()}
                </div>
                <span
                  aria-hidden="true"
                  className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full ring-2 ring-dark-950 ${
                    isAutoPilotRunning ? 'bg-brand-cyan animate-ping' : 'bg-brand-emerald'
                  }`}
                />
              </div>
              <div className="hidden md:block">
                <p className="text-xs font-semibold text-white max-w-[120px] truncate">{user.name}</p>
                <button
                  type="button"
                  onClick={logout}
                  className="text-[10px] text-slate-400 hover:text-red-300 flex items-center gap-1 font-mono focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-red-400 rounded"
                >
                  <LogOut className="w-3 h-3" aria-hidden="true" /> Đăng xuất
                </button>
              </div>
            </div>
          ) : (
            <Link
              href="/login"
              className="px-3.5 sm:px-4 py-2 rounded-xl bg-gradient-to-r from-brand-emerald to-brand-cyan text-dark-950 text-xs font-bold hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-emerald"
            >
              Đăng nhập
            </Link>
          )}
        </div>
      </div>

      {/* Thanh điều hướng cuộn ngang nhanh cho màn hình nhỏ (< lg) */}
      <nav
        ref={mobileRef}
        aria-label="Điều hướng nhanh trên di động"
        className="lg:hidden flex items-center overflow-x-auto px-3 sm:px-4 py-2 border-t border-white/5 gap-2"
      >
        {ALL_NAV_ITEMS.map((item) => {
          const Icon = item.icon
          const active = isNavItemActive(pathname, item.href, ALL_NAV_HREFS)
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={`whitespace-nowrap px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-emerald ${
                active
                  ? 'bg-brand-emerald/20 text-brand-emerald border border-brand-emerald/35'
                  : 'text-slate-300 bg-dark-850 border border-transparent hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          )
        })}
      </nav>
    </header>
  )
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const context = getPageContext(pathname)

  const [leftCollapsed, setLeftCollapsed] = useState(false)
  const [rightCollapsed, setRightCollapsed] = useState(false)
  const [leftDrawerOpen, setLeftDrawerOpen] = useState(false)
  const [rightDrawerOpen, setRightDrawerOpen] = useState(false)
  const [activeSectionId, setActiveSectionId] = useState<string | null>(
    context.toc?.[0]?.id ?? null,
  )

  // Tự động đóng drawer di động khi chuyển route & đặt lại mục lục đầu tiên
  useEffect(() => {
    setLeftDrawerOpen(false)
    setRightDrawerOpen(false)
    setActiveSectionId(getPageContext(pathname).toc?.[0]?.id ?? null)
  }, [pathname])

  // Theo dõi đoạn nội dung đang hiển thị cho Mục lục bên sidebar phải
  useEffect(() => {
    const toc = context.toc
    if (!toc || toc.length === 0 || typeof IntersectionObserver === 'undefined') return

    const elements = toc
      .map((item) => document.getElementById(item.id))
      .filter((el): el is HTMLElement => Boolean(el))
    if (elements.length === 0) return

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (visible[0]?.target.id) {
          setActiveSectionId(visible[0].target.id)
        }
      },
      { rootMargin: '-88px 0px -60% 0px', threshold: [0, 0.2, 0.5] },
    )

    elements.forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [pathname, context.toc])

  // Hỗ trợ phím Escape để đóng drawer và khóa cuộn nền khi drawer mở
  useEffect(() => {
    if (!leftDrawerOpen && !rightDrawerOpen) return

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLeftDrawerOpen(false)
        setRightDrawerOpen(false)
      }
    }
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKeyDown)

    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [leftDrawerOpen, rightDrawerOpen])

  const toggleLeftDrawer = () => {
    setRightDrawerOpen(false)
    setLeftDrawerOpen((open) => !open)
  }

  const toggleRightDrawer = () => {
    setLeftDrawerOpen(false)
    setRightDrawerOpen((open) => !open)
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Skip link hỗ trợ điều hướng bàn phím */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-xl focus:bg-brand-emerald focus:text-dark-950 focus:font-bold focus:text-xs"
      >
        Bỏ qua điều hướng tới nội dung chính
      </a>

      <Navbar
        leftDrawerOpen={leftDrawerOpen}
        rightDrawerOpen={rightDrawerOpen}
        onToggleLeftDrawer={toggleLeftDrawer}
        onToggleRightDrawer={toggleRightDrawer}
      />

      {/* Khung 3 cột in-flow: Sidebar Trái | Nội dung chính + Footer | Sidebar Phải */}
      <div className="flex-1 flex w-full min-w-0">
        {/* SIDEBAR TRÁI — Điều hướng chính (Desktop lg+) */}
        <aside
          id="left-navigation-sidebar"
          aria-label="Menu điều hướng chính"
          className={`hidden lg:flex flex-col shrink-0 sticky top-16 h-[calc(100vh-4rem)] border-r border-white/10 bg-dark-950/75 backdrop-blur-xl transition-[width] duration-200 ${
            leftCollapsed ? 'w-[4.5rem]' : 'w-64'
          }`}
        >
          <div
            className={`flex items-center ${
              leftCollapsed ? 'justify-center' : 'justify-between'
            } px-3.5 pt-3 pb-2 border-b border-white/5`}
          >
            {!leftCollapsed && (
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Điều hướng
              </span>
            )}
            <button
              type="button"
              onClick={() => setLeftCollapsed((c) => !c)}
              aria-expanded={!leftCollapsed}
              aria-controls={leftCollapsed ? 'left-sidebar-nav-collapsed' : 'left-sidebar-nav'}
              aria-label={
                leftCollapsed ? 'Mở rộng menu điều hướng trái' : 'Thu gọn menu điều hướng trái'
              }
              title={leftCollapsed ? 'Mở rộng menu trái' : 'Thu gọn menu trái'}
              className="w-8 h-8 rounded-lg border border-white/10 bg-dark-900/80 text-slate-300 hover:text-white hover:border-brand-emerald/40 flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-emerald"
            >
              {leftCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" aria-hidden="true" />
              ) : (
                <PanelLeftClose className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>

          <LeftSidebarBody pathname={pathname} collapsed={leftCollapsed} />
        </aside>

        {/* CỘT TRUNG TÂM — Nội dung chính & Footer (không bao giờ bị hai sidebar che) */}
        <div className="flex-1 min-w-0 flex flex-col">
          <main
            id="main-content"
            tabIndex={-1}
            className="flex-1 w-full px-4 sm:px-6 lg:px-8 py-8 focus:outline-none"
          >
            <div className="max-w-[1400px] mx-auto w-full">{children}</div>
          </main>
          <Footer />
        </div>

        {/* SIDEBAR PHẢI — Nội dung ngữ cảnh theo trang (chỉ >=1400px; dưới đó tự thu vào drawer để nhường chỗ cho nội dung/mindmap) */}
        <aside
          id="right-context-sidebar"
          aria-label="Menu ngữ cảnh và hỗ trợ theo trang"
          className={`hidden min-[1400px]:flex flex-col shrink-0 sticky top-16 h-[calc(100vh-4rem)] border-l border-white/10 bg-dark-950/75 backdrop-blur-xl transition-[width] duration-200 ${
            rightCollapsed ? 'w-14' : 'w-72'
          }`}
        >
          <div
            className={`flex items-center ${
              rightCollapsed ? 'justify-center' : 'justify-between'
            } px-3.5 pt-3 pb-2 border-b border-white/5`}
          >
            <button
              type="button"
              onClick={() => setRightCollapsed((c) => !c)}
              aria-expanded={!rightCollapsed}
              aria-controls="right-sidebar-panel-content"
              aria-label={
                rightCollapsed
                  ? 'Mở rộng thanh ngữ cảnh bên phải'
                  : 'Thu gọn thanh ngữ cảnh bên phải'
              }
              title={rightCollapsed ? 'Mở rộng thanh ngữ cảnh phải' : 'Thu gọn thanh ngữ cảnh phải'}
              className="w-8 h-8 rounded-lg border border-white/10 bg-dark-900/80 text-slate-300 hover:text-white hover:border-brand-cyan/40 flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-emerald"
            >
              {rightCollapsed ? (
                <PanelRightOpen className="w-4 h-4" aria-hidden="true" />
              ) : (
                <PanelRightClose className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
            {!rightCollapsed && (
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Ngữ cảnh trang
              </span>
            )}
          </div>

          {!rightCollapsed ? (
            <div id="right-sidebar-panel-content" className="flex-1 flex flex-col min-h-0">
              <RightContextualBody
                pathname={pathname}
                context={context}
                activeSectionId={activeSectionId}
                onSelectSection={setActiveSectionId}
              />
            </div>
          ) : (
            <div
              id="right-sidebar-panel-content"
              className="flex-1 flex flex-col items-center gap-2.5 py-4"
            >
              <button
                type="button"
                onClick={() => setRightCollapsed(false)}
                aria-label={`Xem ngữ cảnh: ${context.pageTitle}`}
                title={`Xem ngữ cảnh: ${context.pageTitle}`}
                className="w-9 h-9 rounded-xl border border-brand-cyan/30 bg-brand-cyan/10 text-brand-cyan flex items-center justify-center hover:bg-brand-cyan/20 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-emerald"
              >
                <Compass className="w-4 h-4" aria-hidden="true" />
              </button>
              <Link
                href="/huong-dan"
                aria-label="Mở Hướng dẫn & Mindmap"
                title="Mở Hướng dẫn & Mindmap"
                aria-current={isNavItemActive(pathname, '/huong-dan', ['/huong-dan']) ? 'page' : undefined}
                className="w-9 h-9 rounded-xl border border-white/10 bg-dark-900/70 text-slate-300 hover:text-brand-emerald hover:border-brand-emerald/40 flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-emerald"
              >
                <Map className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                href="/gioi-thieu"
                aria-label="Mở trang Giới thiệu"
                title="Mở trang Giới thiệu"
                aria-current={isNavItemActive(pathname, '/gioi-thieu', ['/gioi-thieu']) ? 'page' : undefined}
                className="w-9 h-9 rounded-xl border border-white/10 bg-dark-900/70 text-slate-300 hover:text-brand-emerald hover:border-brand-emerald/40 flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-emerald"
              >
                <Info className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                href="/settings/connections"
                aria-label="Kết nối & Bảo mật OAuth"
                title="Kết nối & Bảo mật OAuth"
                aria-current={
                  isNavItemActive(pathname, '/settings/connections', ['/settings/connections'])
                    ? 'page'
                    : undefined
                }
                className="w-9 h-9 rounded-xl border border-white/10 bg-dark-900/70 text-slate-300 hover:text-brand-emerald hover:border-brand-emerald/40 flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-emerald"
              >
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          )}
        </aside>
      </div>

      {/* DRAWER TRÁI TRÊN MOBILE / TABLET (< lg) */}
      {leftDrawerOpen && (
        <div className="lg:hidden fixed inset-0 z-[60] flex">
          <div
            aria-hidden="true"
            onClick={() => setLeftDrawerOpen(false)}
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
          />
          <div
            id="mobile-left-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Menu điều hướng chính"
            className="relative z-10 w-72 max-w-[85vw] h-full bg-dark-950 border-r border-white/15 flex flex-col shadow-2xl"
          >
            <div className="h-16 px-4 border-b border-white/10 flex items-center justify-between">
              <span className="text-sm font-extrabold text-white">Điều hướng chính</span>
              <button
                type="button"
                onClick={() => setLeftDrawerOpen(false)}
                aria-label="Đóng menu điều hướng chính"
                className="w-9 h-9 rounded-xl border border-white/10 bg-dark-900 text-slate-300 hover:text-white flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-emerald"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <LeftSidebarBody pathname={pathname} onNavigate={() => setLeftDrawerOpen(false)} />
          </div>
        </div>
      )}

      {/* DRAWER PHẢI NGỮ CẢNH TRÊN MOBILE / TABLET / LAPTOP (< 1400px) */}
      {rightDrawerOpen && (
        <div className="min-[1400px]:hidden fixed inset-0 z-[60] flex justify-end">
          <div
            aria-hidden="true"
            onClick={() => setRightDrawerOpen(false)}
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
          />
          <div
            id="mobile-right-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Bảng ngữ cảnh và mục lục trang"
            className="relative z-10 w-80 max-w-[88vw] h-full bg-dark-950 border-l border-white/15 flex flex-col shadow-2xl"
          >
            <div className="h-16 px-4 border-b border-white/10 flex items-center justify-between">
              <span className="text-sm font-extrabold text-white">Ngữ cảnh & Mục lục</span>
              <button
                type="button"
                onClick={() => setRightDrawerOpen(false)}
                aria-label="Đóng bảng ngữ cảnh và mục lục trang"
                className="w-9 h-9 rounded-xl border border-white/10 bg-dark-900 text-slate-300 hover:text-white flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-emerald"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <RightContextualBody
              pathname={pathname}
              context={context}
              activeSectionId={activeSectionId}
              onSelectSection={setActiveSectionId}
              onNavigate={() => setRightDrawerOpen(false)}
            />
          </div>
        </div>
      )}
    </div>
  )
}
