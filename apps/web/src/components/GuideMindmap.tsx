'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import {
  ChevronDown,
  ArrowRight,
  MousePointerClick,
  Network,
  ChevronsDownUp,
  ChevronsUpDown,
} from 'lucide-react'
import {
  MINDMAP_BRANCHES,
  toggleMindmapBranch,
  toggleMindmapNode,
  type MindmapBranch,
  type MindmapNode,
} from '../lib/navigation'

interface GuideMindmapProps {
  /** Tiền tố ID để aria-controls luôn duy nhất trên trang */
  idPrefix?: string
  /** ID node mở mặc định ban đầu (null = đóng hết chi tiết lá) */
  defaultOpenNodeId?: string | null
}

function MindmapLeafNode({
  node,
  isOpen,
  onToggle,
  idPrefix,
}: {
  node: MindmapNode
  isOpen: boolean
  onToggle: () => void
  idPrefix: string
}) {
  const Icon = node.icon
  const detailId = `${idPrefix}-mindmap-detail-${node.id}`

  return (
    <div className="relative pl-4" style={{ minWidth: 'min(260px, 100%)' }}>
      {/* Đường nối nhánh con */}
      <span
        aria-hidden="true"
        className={`absolute left-0 top-5 w-3 h-0.5 rounded-full transition-colors ${
          isOpen ? 'bg-brand-emerald' : 'bg-white/15'
        }`}
      />
      <div
        className={`rounded-2xl border transition-all ${
          isOpen
            ? 'border-brand-emerald/60 bg-brand-emerald/[0.08] shadow-glow-emerald ring-1 ring-brand-emerald/30'
            : 'border-white/10 bg-dark-900/75 hover:border-brand-emerald/35 hover:bg-dark-850/90'
        }`}
      >
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={isOpen}
          aria-controls={detailId}
          className="w-full flex items-center gap-3 p-3.5 text-left rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-emerald focus-visible:ring-offset-2 focus-visible:ring-offset-dark-950"
        >
          <span
            className={`shrink-0 w-9 h-9 rounded-xl bg-gradient-to-br ${node.gradient} flex items-center justify-center shadow-sm`}
          >
            <Icon className="w-4 h-4 text-white" aria-hidden="true" />
          </span>
          <span className="flex-1 min-w-0">
            <span className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-white text-[14px] leading-snug">{node.label}</span>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border transition-colors ${
                  isOpen
                    ? 'bg-brand-emerald/20 text-brand-emerald border-brand-emerald/40'
                    : 'bg-white/5 text-slate-400 border-white/10'
                }`}
              >
                {isOpen ? 'Đang mở' : 'Chi tiết'}
              </span>
            </span>
            <span className="block text-[12px] text-slate-400 mt-0.5 line-clamp-1">{node.tagline}</span>
          </span>
          <ChevronDown
            aria-hidden="true"
            className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
              isOpen ? 'rotate-180 text-brand-emerald' : 'text-slate-400'
            }`}
          />
        </button>

        {isOpen && (
          <div id={detailId} className="px-4 pb-4 pt-2 border-t border-brand-emerald/20 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 max-w-full break-all text-[11px] font-mono px-2 py-0.5 rounded-md bg-dark-950/80 border border-white/10 text-brand-cyan">
                Route: {node.href}
              </span>
              <span className="text-[11px] text-slate-400">Bấm lại vào nút để đóng</span>
            </div>

            <p className="text-[13px] text-slate-200 leading-relaxed">{node.description}</p>

            <ol className="space-y-2">
              {node.steps.map((step, idx) => (
                <li key={idx} className="flex items-start gap-2.5 text-[12.5px] text-slate-300">
                  <span className="shrink-0 w-5 h-5 rounded-full bg-brand-emerald/20 text-brand-emerald text-[11px] font-bold flex items-center justify-center mt-0.5">
                    {idx + 1}
                  </span>
                  <span className="leading-relaxed">{step}</span>
                </li>
              ))}
            </ol>

            <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
              <Link
                href={node.href}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-brand-emerald to-brand-cyan text-dark-950 text-[12.5px] font-bold hover:opacity-95 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-emerald"
              >
                <MousePointerClick className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Mở {node.label}</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={onToggle}
                className="px-3 py-1.5 rounded-lg border border-white/10 text-[12px] font-semibold text-slate-300 hover:text-white hover:bg-white/5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-emerald"
              >
                Thu gọn
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function MindmapBranchColumn({
  branch,
  isOpen,
  onToggleBranch,
  activeNodeId,
  onToggleNode,
  idPrefix,
}: {
  branch: MindmapBranch
  isOpen: boolean
  onToggleBranch: () => void
  activeNodeId: string | null
  onToggleNode: (nodeId: string) => void
  idPrefix: string
}) {
  const branchPanelId = `${idPrefix}-mindmap-branch-${branch.id}`

  return (
    <div
      className={`rounded-2xl border p-4 transition-all ${
        isOpen
          ? `${branch.accentBorder} bg-dark-900/80 shadow-lg`
          : 'border-white/10 bg-dark-900/40 hover:border-white/20'
      }`}
    >
      <button
        type="button"
        onClick={onToggleBranch}
        aria-expanded={isOpen}
        aria-controls={branchPanelId}
        className="w-full flex items-start justify-between gap-3 text-left rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-emerald focus-visible:ring-offset-2 focus-visible:ring-offset-dark-950"
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`text-[14.5px] font-extrabold ${branch.accentText}`}>{branch.title}</span>
            <span
              className={`text-[10.5px] font-bold px-2 py-0.5 rounded-full border ${
                isOpen
                  ? `${branch.accentBg} ${branch.accentText} ${branch.accentBorder}`
                  : 'bg-white/5 text-slate-400 border-white/10'
              }`}
            >
              {isOpen ? `Đang mở · ${branch.nodes.length} mục` : `Đã đóng · ${branch.nodes.length} mục`}
            </span>
          </div>
          <p className="text-[12px] text-slate-400 mt-1 leading-relaxed">{branch.subtitle}</p>
        </div>
        <span
          aria-hidden="true"
          className={`shrink-0 w-7 h-7 rounded-lg border flex items-center justify-center transition-colors ${
            isOpen ? `${branch.accentBorder} ${branch.accentBg} ${branch.accentText}` : 'border-white/10 text-slate-400'
          }`}
        >
          <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
        </span>
      </button>

      {isOpen && (
        <div id={branchPanelId} className="mt-3.5 pl-2 border-l-2 border-white/10 space-y-2.5">
          {branch.nodes.map((node) => (
            <MindmapLeafNode
              key={node.id}
              node={node}
              isOpen={activeNodeId === node.id}
              onToggle={() => onToggleNode(node.id)}
              idPrefix={idPrefix}
            />
          ))}
        </div>
      )}
    </div>
  )
}

export function GuideMindmap({ idPrefix = 'guide', defaultOpenNodeId = 'ket-noi' }: GuideMindmapProps) {
  const [openBranches, setOpenBranches] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(MINDMAP_BRANCHES.map((b) => [b.id, true])),
  )
  const [activeNodeId, setActiveNodeId] = useState<string | null>(defaultOpenNodeId)

  const openBranchCount = MINDMAP_BRANCHES.filter((b) => openBranches[b.id]).length
  const allBranchesOpen = openBranchCount === MINDMAP_BRANCHES.length

  const handleToggleAllBranches = () => {
    const nextState = !allBranchesOpen
    setOpenBranches(Object.fromEntries(MINDMAP_BRANCHES.map((b) => [b.id, nextState])))
    if (!nextState) {
      setActiveNodeId(null)
    }
  }

  const handleToggleBranch = (branch: MindmapBranch) => {
    const willClose = Boolean(openBranches[branch.id])
    setOpenBranches((prev) => toggleMindmapBranch(prev, branch.id))
    if (willClose && branch.nodes.some((n) => n.id === activeNodeId)) {
      setActiveNodeId(null)
    }
  }

  const handleToggleNode = (nodeId: string) => {
    setActiveNodeId((cur) => toggleMindmapNode(cur, nodeId))
  }

  const leftBranches = MINDMAP_BRANCHES.filter((b) => b.side === 'left')
  const rightBranches = MINDMAP_BRANCHES.filter((b) => b.side === 'right')
  const mapBodyId = `${idPrefix}-mindmap-branches-grid`

  return (
    <div className="rounded-3xl border border-white/10 bg-dark-900/50 p-4 sm:p-6 md:p-7 space-y-5">
      {/* Thanh điều khiển sơ đồ */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/10">
        <div>
          <div className="inline-flex items-center gap-2 text-brand-emerald text-xs font-bold uppercase tracking-wider">
            <Network className="w-4 h-4" aria-hidden="true" />
            <span>Sơ đồ Mindmap tương tác</span>
          </div>
          <p className="text-[12.5px] text-slate-400 mt-1">
            Click (hoặc nhấn <kbd className="px-1.5 py-0.5 rounded bg-dark-850 border border-white/15 text-slate-200 font-mono text-[11px]">Enter</kbd> /{' '}
            <kbd className="px-1.5 py-0.5 rounded bg-dark-850 border border-white/15 text-slate-200 font-mono text-[11px]">Space</kbd>) vào từng nhánh để mở/đóng nhánh con, và bấm vào từng mục để mở/đóng hướng dẫn chi tiết.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleToggleAllBranches}
            aria-expanded={allBranchesOpen}
            aria-controls={mapBodyId}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-white/15 bg-dark-850 hover:bg-dark-800 text-xs font-bold text-slate-200 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-emerald"
          >
            {allBranchesOpen ? (
              <>
                <ChevronsDownUp className="w-3.5 h-3.5 text-brand-amber" aria-hidden="true" />
                <span>Thu gọn 4 nhánh</span>
              </>
            ) : (
              <>
                <ChevronsUpDown className="w-3.5 h-3.5 text-brand-emerald" aria-hidden="true" />
                <span>Mở tất cả 4 nhánh</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Bố cục Mindmap: Nhánh Trái <-> Nút Trung Tâm <-> Nhánh Phải */}
      <div
        id={mapBodyId}
        className="grid grid-cols-1 min-[1400px]:grid-cols-[minmax(280px,1fr)_auto_minmax(280px,1fr)] items-start gap-5"
      >
        {/* Nút gốc trung tâm: trên đầu khi <1400px (1 cột), ở giữa khi >=1400px (3 cột) */}
        <div className="order-1 min-[1400px]:order-2 flex flex-col items-center justify-center min-[1400px]:sticky min-[1400px]:top-24 min-[1400px]:py-8">
          <div className="hidden min-[1400px]:block w-px h-8 bg-gradient-to-b from-transparent to-brand-emerald/50" aria-hidden="true" />
          <button
            type="button"
            onClick={handleToggleAllBranches}
            aria-expanded={allBranchesOpen}
            aria-controls={mapBodyId}
            className={`group relative w-44 h-44 rounded-full p-4 flex flex-col items-center justify-center text-center transition-all focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-emerald/60 ${
              allBranchesOpen
                ? 'bg-gradient-to-br from-brand-emerald to-brand-cyan text-dark-950 shadow-glow-emerald'
                : 'bg-dark-850 text-white border-2 border-brand-emerald/50 hover:border-brand-emerald'
            }`}
          >
            <Network
              aria-hidden="true"
              className={`w-6 h-6 mb-1 ${allBranchesOpen ? 'text-dark-950' : 'text-brand-emerald'}`}
            />
            <span className="font-extrabold text-[13.5px] leading-tight">
              Kiemtien2026
              <span className="block text-[11.5px] font-bold opacity-90">OpenRemoteHub</span>
            </span>
            <span
              className={`mt-2 text-[10.5px] font-bold px-2.5 py-0.5 rounded-full ${
                allBranchesOpen
                  ? 'bg-dark-950/20 text-dark-950'
                  : 'bg-brand-emerald/15 text-brand-emerald border border-brand-emerald/30'
              }`}
            >
              Mở {openBranchCount}/{MINDMAP_BRANCHES.length} nhánh
            </span>
            <span className={`mt-1 text-[10px] font-semibold ${allBranchesOpen ? 'text-dark-950/80' : 'text-slate-400'}`}>
              {allBranchesOpen ? 'Bấm để thu gọn' : 'Bấm để mở hết'}
            </span>
          </button>
          <div className="hidden min-[1400px]:flex items-center gap-3 mt-3 text-[11px] text-slate-400">
            <span>← Thiết lập & AI</span>
            <span className="w-1.5 h-1.5 rounded-full bg-brand-emerald" aria-hidden="true" />
            <span>Sản xuất & Theo dõi →</span>
          </div>
        </div>

        {/* Cột nhánh bên trái */}
        <div className="order-2 min-[1400px]:order-1 min-w-0 space-y-4">
          {leftBranches.map((branch) => (
            <MindmapBranchColumn
              key={branch.id}
              branch={branch}
              isOpen={Boolean(openBranches[branch.id])}
              onToggleBranch={() => handleToggleBranch(branch)}
              activeNodeId={activeNodeId}
              onToggleNode={handleToggleNode}
              idPrefix={idPrefix}
            />
          ))}
        </div>

        {/* Cột nhánh bên phải */}
        <div className="order-3 min-w-0 space-y-4">
          {rightBranches.map((branch) => (
            <MindmapBranchColumn
              key={branch.id}
              branch={branch}
              isOpen={Boolean(openBranches[branch.id])}
              onToggleBranch={() => handleToggleBranch(branch)}
              activeNodeId={activeNodeId}
              onToggleNode={handleToggleNode}
              idPrefix={idPrefix}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
