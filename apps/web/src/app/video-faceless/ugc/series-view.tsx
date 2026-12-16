import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowUpRight, Copy, Download } from 'lucide-react'
import { api } from '../../../lib/api'
import { VIDEO_STAGE_LABELS } from '../../../lib/types'
import { action, field, message } from './actor-form'

interface Day {
  id: string
  seriesDay: number
  angle: string
  stage: string
  contentItemId: string | null
  content?: { status: string; approvalStatus: string } | null
}

export interface Series {
  id: string
  actorId: string
  actorName: string
  topic: string
  createdAt: string
  provider: string
  model: string
  projects: Day[]
}

function status(day: Day) {
  if (!day.content) return day.contentItemId ? 'Thiếu bài liên kết' : 'Bản nháp'
  if (day.content.status === 'published') return 'Đã đăng'
  if (day.content.status === 'failed') return 'Đăng lỗi'
  if (day.content.approvalStatus === 'approved') return 'Đã duyệt'
  if (day.content.approvalStatus === 'rejected') return 'Từ chối'
  return 'Chờ duyệt'
}

function Handoff({ day }: { day: Day }) {
  const [file, setFile] = useState<{ filename: string; text: string } | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    api.get<typeof file>(`/ugc/projects/${day.id}/handoff`, controller.signal)
      .then(setFile).catch((err) => { if (!controller.signal.aborted) setError(message(err)) })
    return () => controller.abort()
  }, [day.id])
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(file.text)
      setNotice('Đã sao chép gói bàn giao.')
    } catch {
      setNotice('Trình duyệt chặn clipboard. Chọn nội dung bên dưới để sao chép thủ công.')
    }
  }
  const download = () => {
    const url = URL.createObjectURL(new Blob(['\ufeff', file.text], { type: 'text/plain;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = file.filename
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-white">Bàn giao ngày {day.seriesDay} • CapCut / Seedance</h3>
        <div className="flex flex-wrap gap-2">
          <Link href={`/video-faceless?project=${day.id}&tab=script`} className={action}>
            Mở dự án <ArrowUpRight size={14} />
          </Link>
          <button className={action} disabled={!file} onClick={copy}><Copy size={14} /> Sao chép</button>
          <button className={action} disabled={!file} onClick={download}><Download size={14} /> Tải .txt</button>
        </div>
      </div>
      {notice && <p role="status" className="text-xs text-emerald-300">{notice}</p>}
      {error ? <p role="alert" className="text-sm text-red-300">{error}</p> :
        <pre className="max-h-96 overflow-y-auto whitespace-pre-wrap break-words rounded-xl border border-dark-700 bg-dark-950 p-4 font-sans text-sm leading-6 text-slate-300">
          {file?.text ?? 'Đang tải gói…'}
        </pre>}
    </div>
  )
}

export function SeriesView({ plans, planId, activeDay, select }: {
  plans: Series[]
  planId: string
  activeDay: number
  select: (id: string, day: number) => void
}) {
  const plan = plans.find((p) => p.id === planId) ?? plans[0]
  if (!plan) return (
    <div className="rounded-2xl border border-dashed border-dark-600 p-8 text-center text-sm text-slate-400">
      Khi có series, bạn có thể mở từng ngày để sửa kịch bản, kiểm tra quyền và tải gói bàn giao.
    </div>
  )
  const active = plan.projects.find((p) => p.seriesDay === activeDay) ?? plan.projects[0]
  return (
    <section className="min-w-0 space-y-5 rounded-2xl border border-dark-700 bg-dark-900 p-4 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <label className="w-full min-w-0 max-w-lg text-xs text-slate-400">Series đã tạo
          <select className={field} value={plan.id} onChange={(e) => select(e.target.value, 1)}>
            {plans.map((p) => <option key={p.id} value={p.id}>
              {p.topic} · {p.actorName} · {new Date(p.createdAt).toLocaleString('vi-VN')}
            </option>)}
          </select>
        </label>
        <div className="min-w-0 break-words text-xs text-slate-400">
          <p className="mb-1 font-bold text-emerald-300">{plan.projects.length}/7 dự án</p>
          {plan.provider} / {plan.model}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
        {Array.from({ length: 7 }, (_, i) => {
          const day = plan.projects.find((p) => p.seriesDay === i + 1)
          const chosen = active?.seriesDay === i + 1
          return (
            <button key={i} disabled={!day} aria-pressed={chosen} onClick={() => select(plan.id, i + 1)}
              className={`flex min-w-0 flex-col items-start gap-2 rounded-xl border p-3 text-left text-xs disabled:opacity-50 ${
                chosen ? 'border-emerald-400 bg-emerald-400/10' : 'border-dark-700 bg-dark-950 hover:border-slate-500'
              }`}>
              <span className="font-semibold text-emerald-300">Ngày 0{i + 1}</span>
              <span className="mb-auto line-clamp-3 w-full break-words font-semibold leading-5 text-white">{day?.angle ?? 'Đã xóa dự án'}</span>
              {day && <span className="text-slate-400">{VIDEO_STAGE_LABELS[day.stage] ?? day.stage}<br />{status(day)}</span>}
            </button>
          )
        })}
      </div>
      {active && <Handoff key={active.id} day={active} />}
    </section>
  )
}
