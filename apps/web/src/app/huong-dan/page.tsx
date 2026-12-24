'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import {
  Map,
  ChevronDown,
  ArrowRight,
  CheckCircle2,
  Circle,
  MousePointerClick,
  Info,
} from 'lucide-react'
import { GuideMindmap } from '../../components/GuideMindmap'
import {
  MINDMAP_BRANCHES,
  toggleMindmapNode,
  type AppRoute,
  type MindmapNode,
} from '../../lib/navigation'

const QUICK_START: { label: string; href: AppRoute; desc: string }[] = [
  {
    label: 'Kết nối tài khoản mạng xã hội (OAuth)',
    href: '/settings/connections',
    desc: 'Liên kết TikTok, Instagram, Meta, Google hoặc Canva qua OAuth chính thức',
  },
  {
    label: 'Thiết lập AI Pro hoặc bật FreeModel',
    href: '/settings/ai',
    desc: 'Dùng sẵn 4 model FreeModel miễn phí hoặc nạp API key riêng mã hóa AES-256-GCM',
  },
  {
    label: 'Nạp tài liệu vào Kho tri thức RAG',
    href: '/knowledge',
    desc: 'Tải File, URL hoặc văn bản để AI hiểu sản phẩm và giọng thương hiệu của bạn',
  },
  {
    label: 'Trò chuyện & tra cứu trên AI Chat Pro',
    href: '/ai-chat',
    desc: 'Bật Chế độ RAG để kiểm tra AI trích dẫn đúng tài liệu vừa nạp',
  },
  {
    label: 'Sinh kịch bản & caption bằng AI Copilot',
    href: '/ai-copilot',
    desc: 'Để ReAct Agent tách sẵn KỊCH BẢN QUAY và đẩy CAPTION ĐĂNG BÀI sang nháp',
  },
  {
    label: 'Phê duyệt & xuất bản tại Content Studio',
    href: '/content',
    desc: 'Gắn ảnh/video, duyệt bài viết và đăng đa kênh (hỗ trợ TikTok Direct Post)',
  },
]

function NodeCard({
  node,
  open,
  onToggle,
}: {
  node: MindmapNode
  open: boolean
  onToggle: () => void
}) {
  const Icon = node.icon
  const panelId = `tree-card-panel-${node.id}`

  return (
    <div
      className={`rounded-2xl border transition-all overflow-hidden ${
        open
          ? 'border-brand-emerald/45 bg-brand-emerald/[0.06] shadow-sm'
          : 'border-white/10 bg-white/[0.03] hover:border-white/20'
      }`}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={panelId}
        className="w-full flex items-center gap-3 p-4 text-left hover:bg-white/[0.03] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-emerald"
      >
        <span
          className={`shrink-0 w-10 h-10 rounded-xl bg-gradient-to-br ${node.gradient} flex items-center justify-center`}
        >
          <Icon className="w-5 h-5 text-white" aria-hidden="true" />
        </span>
        <span className="flex-1 min-w-0">
          <span className="flex items-center gap-2">
            <span className="font-bold text-white text-[15px] truncate">{node.label}</span>
            {open && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-brand-emerald/20 text-brand-emerald border border-brand-emerald/35 shrink-0">
                Đang mở
              </span>
            )}
          </span>
          <span className="block text-[12.5px] text-slate-400 truncate">{node.tagline}</span>
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`w-5 h-5 shrink-0 transition-transform duration-200 ${
            open ? 'rotate-180 text-brand-emerald' : 'text-slate-400'
          }`}
        />
      </button>

      {open && (
        <div id={panelId} className="px-4 pb-4 pt-2 border-t border-white/10">
          <p className="text-[13.5px] text-slate-300 leading-relaxed mt-2">{node.description}</p>
          <ol className="mt-3 space-y-2">
            {node.steps.map((s, i) => (
              <li key={i} className="flex items-start gap-2.5 text-[13px] text-slate-300">
                <span className="shrink-0 w-5 h-5 rounded-full bg-emerald-500/15 text-emerald-300 text-[11px] font-bold flex items-center justify-center mt-0.5">
                  {i + 1}
                </span>
                <span className="leading-relaxed">{s}</span>
              </li>
            ))}
          </ol>
          <Link
            href={node.href}
            className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-bold text-emerald-300 hover:text-emerald-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-emerald rounded"
          >
            <MousePointerClick className="w-4 h-4" aria-hidden="true" />
            <span>Mở trang {node.label}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      )}
    </div>
  )
}

export default function HuongDanPage() {
  const [openCardId, setOpenCardId] = useState<string | null>('ket-noi')
  const [done, setDone] = useState<boolean[]>(() => Array(QUICK_START.length).fill(false))

  const toggleDone = (i: number) => {
    setDone((d) => {
      const next = [...d]
      next[i] = !next[i]
      return next
    })
  }

  return (
    <div className="max-w-5xl mx-auto py-4 space-y-10">
      {/* Header */}
      <div className="text-center space-y-3">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-[12.5px] font-semibold">
          <Map className="w-4 h-4" aria-hidden="true" />
          <span>Sơ đồ tư duy & hướng dẫn vận hành</span>
        </div>
        <h1 className="text-3xl md:text-4xl font-extrabold text-white">
          Bản đồ sử dụng OpenRemoteHub
        </h1>
        <p className="text-slate-400 text-[14.5px] max-w-2xl mx-auto leading-relaxed">
          Người mới chỉ cần đi theo <strong className="text-white">Lộ trình 15 phút</strong> bên dưới để nắm trọn luồng cơ bản.
          Muốn tra cứu từng tính năng, hãy bấm trực tiếp vào các nhánh và nút trên <strong className="text-white">Mindmap tương tác</strong>.
        </p>
        <div className="pt-1">
          <Link
            href="/gioi-thieu"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-cyan hover:text-cyan-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-emerald rounded"
          >
            <Info className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Xem thêm trang Giới thiệu tổng quan hệ thống →</span>
          </Link>
        </div>
      </div>

      {/* Section 1: Quick start path */}
      <section
        id="lo-trinh-15-phut"
        className="scroll-mt-24 rounded-3xl border border-emerald-500/20 bg-gradient-to-b from-emerald-500/[0.06] to-transparent p-5 md:p-7"
      >
        <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 text-emerald-300" aria-hidden="true" />
          <span>Lộ trình 15 phút cho người mới</span>
        </h2>
        <p className="text-[13px] text-slate-400 mt-1 mb-5">
          Thực hiện lần lượt 6 bước — bấm vào vòng tròn bên trái từng bước để đánh dấu hoàn thành.
        </p>
        <div className="space-y-2.5">
          {QUICK_START.map((s, i) => {
            const isDone = done[i]
            return (
              <div key={s.label} className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => toggleDone(i)}
                  aria-pressed={isDone}
                  aria-label={
                    isDone
                      ? `Bỏ đánh dấu hoàn thành bước ${i + 1}: ${s.label}`
                      : `Đánh dấu hoàn thành bước ${i + 1}: ${s.label}`
                  }
                  className="shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-emerald"
                >
                  {isDone ? (
                    <CheckCircle2 className="w-6 h-6 text-emerald-400" aria-hidden="true" />
                  ) : (
                    <Circle className="w-6 h-6 text-slate-600 hover:text-slate-400" aria-hidden="true" />
                  )}
                </button>
                <Link
                  href={s.href}
                  className={`flex-1 flex items-center justify-between gap-3 rounded-xl border px-4 py-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-emerald ${
                    isDone
                      ? 'border-emerald-500/25 bg-emerald-500/[0.05]'
                      : 'border-white/10 bg-white/[0.02] hover:border-white/20'
                  }`}
                >
                  <span>
                    <span
                      className={`block text-[14px] font-bold ${
                        isDone ? 'text-slate-500 line-through' : 'text-white'
                      }`}
                    >
                      <span className="text-emerald-300 mr-1.5">{i + 1}.</span>
                      {s.label}
                    </span>
                    <span className="block text-[12.5px] text-slate-400">{s.desc}</span>
                  </span>
                  <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                </Link>
              </div>
            )
          })}
        </div>
        {done.every(Boolean) && (
          <p className="mt-4 text-center text-emerald-300 font-bold text-[14px]">
            Hoàn tất! Bạn đã nắm toàn bộ luồng vận hành cơ bản của hệ thống.
          </p>
        )}
      </section>

      {/* Section 2: Interactive Mindmap */}
      <section id="so-do-mindmap" className="scroll-mt-24 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-xl font-extrabold text-white">Mindmap hướng dẫn tương tác</h2>
            <p className="text-[13px] text-slate-400 mt-0.5">
              Click vào từng nhánh hoặc từng nút chức năng để mở chi tiết hướng dẫn; click lại đúng nút đó để đóng.
            </p>
          </div>
        </div>
        <GuideMindmap idPrefix="huong-dan" defaultOpenNodeId="ket-noi" />
      </section>

      {/* Section 3: Detailed Tree Cards */}
      <section id="cay-chi-tiet" className="scroll-mt-24 space-y-8">
        <div className="text-center space-y-1">
          <h2 className="text-xl font-extrabold text-white">Danh mục tra cứu nhanh 4 nhánh</h2>
          <p className="text-[13px] text-slate-400">
            Bấm vào thẻ bất kỳ để xem các bước thực hiện và đi tới trang tương ứng.
          </p>
        </div>

        {MINDMAP_BRANCHES.map((branch) => (
          <div key={branch.id}>
            <div className="flex flex-wrap items-center gap-3 mb-4">
              <span className={`text-[15px] font-extrabold ${branch.accentText}`}>{branch.title}</span>
              <span className="text-[12.5px] text-slate-400">{branch.subtitle}</span>
              <div className="flex-1 min-w-[40px] h-px bg-white/10" aria-hidden="true" />
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              {branch.nodes.map((node) => (
                <NodeCard
                  key={node.id}
                  node={node}
                  open={openCardId === node.id}
                  onToggle={() => setOpenCardId((cur) => toggleMindmapNode(cur, node.id))}
                />
              ))}
            </div>
          </div>
        ))}
      </section>

      <p className="text-center text-[12.5px] text-slate-500 pb-4">
        Mẹo: luôn bắt đầu từ nhánh <strong className="text-slate-300">1. Thiết lập & Kết nối</strong> khi dùng lần đầu —
        sau khi kết nối xong, các phiên tiếp theo bạn chỉ cần tập trung sản xuất nội dung ở nhánh 2 và nhánh 3.
      </p>
    </div>
  )
}
