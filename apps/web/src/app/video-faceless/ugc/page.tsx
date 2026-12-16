'use client'

import { Suspense, useEffect, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { ArrowLeft, Archive, Pencil, Plus, RefreshCw, Sparkles, Trash2 } from 'lucide-react'
import { api } from '../../../lib/api'
import { ActorForm, action, field, message, primary, type Actor } from './actor-form'
import { SeriesView, type Series } from './series-view'

export default function UgcPage() {
  return <Suspense fallback={<p>Đang tải…</p>}><UgcStudio /></Suspense>
}

const panel = 'min-w-0 space-y-4 rounded-2xl border border-dark-700 bg-dark-900 p-4 sm:p-6'

function UgcStudio() {
  const params = useSearchParams()
  const [actors, setActors] = useState<Actor[]>([])
  const [canManage, setCanManage] = useState(false)
  const [actorId, setActorId] = useState('')
  const [editor, setEditor] = useState<'new' | 'edit' | null>(null)
  const [plans, setPlans] = useState<Series[]>([])
  const [planId, setPlanId] = useState(params.get('plan') || '')
  const [activeDay, setDay] = useState(Number(params.get('day')) || 1)
  const [topic, setTopic] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [busy, setBusy] = useState('load')
  const [error, setError] = useState('')
  const actor = actors.find((a) => a.id === actorId) ?? actors[0]
  const usable = actor?.status === 'active' && (!actor.realPerson || actor.consentStatus === 'obtained')
  const select = (id: string, day: number) => { setPlanId(id); setDay(day) }

  const run = async (name: string, operation: () => Promise<void>) => {
    setError('')
    setBusy(name)
    try {
      await operation()
    } catch (err) {
      setError(message(err))
    } finally {
      setBusy('')
      setConfirmed(false)
    }
  }
  const refresh = () => run('load', async () => {
    const [profiles, list] = await Promise.all([
      api.get<{ actors: Actor[]; canManage: boolean }>('/ugc/actors'),
      api.get<Series[]>('/ugc/series'),
    ])
    setActors(profiles.actors)
    setCanManage(profiles.canManage)
    setPlans(list)
    setActorId((id) => profiles.actors.some((a) => a.id === id) ? id :
      list.find((p) => p.id === planId)?.actorId ?? profiles.actors.find((a) => a.status === 'active')?.id ?? '')
  })
  useEffect(() => { void refresh() }, [])

  const save = (updated: Actor) => {
    setActors([updated, ...actors.filter((a) => a.id !== updated.id)])
    setActorId(updated.id)
    setEditor(null)
    setError('')
    setConfirmed(false)
  }
  const archive = () => run('actor', async () => {
    const status = actor.status === 'active' ? 'archived' : 'active'
    const updated = await api.patch<Actor>(`/ugc/actors/${actor.id}`, { status })
    save({ ...updated, _count: actor._count })
  })
  const remove = () => {
    if (!window.confirm(`Xóa nhân vật “${actor.name}”?`)) return
    void run('actor', async () => {
      await api.del(`/ugc/actors/${actor.id}`)
      setActors(actors.filter((a) => a.id !== actor.id))
      setActorId('')
    })
  }

  const generate = (e: FormEvent) => {
    e.preventDefault()
    if (!usable || !confirmed || busy || !topic.trim() || editor) return
    void run('create', async () => {
      const plan = await api.post<Series>('/ugc/series', {
        topic: topic.trim(), actorId: actor.id, confirmAi: confirmed,
      }, undefined, 300_000)
      setPlans([plan, ...plans])
      setActors(actors.map((a) => a.id === actor.id ? { ...a, _count: { plans: a._count.plans + 1 } } : a))
      select(plan.id, 1)
      setTopic('')
    })
  }

  return (
    <main className="space-y-6">
      <Link href="/video-faceless" className="inline-flex items-center gap-2 text-xs text-slate-400 hover:text-white">
        <ArrowLeft size={15} /> Video Faceless
      </Link>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">UGC • Series 7 ngày</h1>
          <p className="mt-1 text-sm text-slate-400">Một nhân vật, bảy góc kể chuyện. Mỗi ngày là một dự án video riêng.</p>
        </div>
        <button onClick={refresh} disabled={!!busy || !!editor} className={action}>
          <RefreshCw size={14} className={busy === 'load' ? 'animate-spin' : ''} /> Cập nhật
        </button>
      </header>
      {error && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 p-3 text-sm text-red-200">
        {error} Nếu bị ngắt kết nối, hãy cập nhật danh sách trước khi tạo lần nữa.
      </p>}
      {busy === 'load' ? <p role="status">Đang tải hồ sơ và series…</p> : <>
        <div className="grid gap-4 lg:grid-cols-2">
          <section className={panel}>
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-bold"><span className="mr-2 text-emerald-400">01</span>Nhân vật</h2>
              {canManage && !editor && <button disabled={!!busy} onClick={() => setEditor('new')} className={action}>
                <Plus size={14} /> Thêm nhân vật
              </button>}
            </div>
            {editor ? <ActorForm actor={editor === 'edit' ? actor : undefined} onSaved={save} cancel={() => setEditor(null)} /> :
              actor ? <>
                <select aria-label="Chọn nhân vật" disabled={!!busy} className={field} value={actor.id}
                  onChange={(e) => { setActorId(e.target.value); setConfirmed(false); setError('') }}>
                  {actors.map((a) => <option key={a.id} value={a.id}>{a.name}{a.status === 'archived' ? ' • Đã lưu trữ' : ''}</option>)}
                </select>
                <p className={`text-xs font-semibold ${usable ? 'text-emerald-300' : 'text-amber-300'}`}>
                  {actor.realPerson ? (actor.consentStatus === 'obtained' ? 'Người thật • Đã có đồng ý' : 'Người thật • Chưa có đồng ý') : 'Nhân vật hư cấu'}
                  {' · '}{actor._count.plans} series
                </p>
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 break-words text-sm [&>dt]:text-slate-400 [&>dd]:min-w-0">
                  <dt>Ngoại hình</dt><dd>{actor.appearance}</dd>
                  <dt>Giọng</dt><dd>{actor.voiceStyle}</dd>
                  <dt>Prompt neo</dt><dd>{actor.anchorPrompt}</dd>
                  <dt>Seed</dt><dd>{actor.seed || 'Không đặt'}</dd>
                  <dt>Ảnh</dt><dd>{actor.referenceUrl ? 'Có ảnh • xác nhận quyền ở từng dự án' : 'Không dùng ảnh tham chiếu'}</dd>
                </dl>
                {canManage && <div className="flex flex-wrap gap-2">
                  <button disabled={!!busy} className={action} onClick={() => setEditor('edit')}><Pencil size={14} /> Sửa</button>
                  <button disabled={!!busy} className={action} onClick={archive}><Archive size={14} />
                    {actor.status === 'active' ? 'Lưu trữ' : 'Khôi phục'}
                  </button>
                  {!actor._count.plans && <button disabled={!!busy} className={action} onClick={remove}><Trash2 size={14} /> Xóa</button>}
                </div>}
              </> : <p className="text-sm text-slate-400">Chưa có hồ sơ. {canManage ? 'Thêm nhân vật để lưu ngoại hình, giọng và prompt dùng chung.' : 'Chủ workspace hoặc quản trị viên có thể thêm nhân vật.'}</p>}
          </section>
          <form className={panel} onSubmit={generate}>
            <h2 className="font-bold"><span className="mr-2 text-emerald-400">02</span>Tạo series</h2>
            <label className="block text-xs text-slate-300">Sản phẩm hoặc chủ đề
              <input className={field} value={topic} required maxLength={120} disabled={!!busy}
                onChange={(e) => { setTopic(e.target.value); setConfirmed(false) }}
                placeholder="Ví dụ, chọn đèn bàn cho góc đọc sách" />
            </label>
            <p className="text-sm leading-6 text-slate-400">
              Mỗi bản nháp gồm kịch bản 15–35 giây, caption, prompt ảnh 9:16 và chuyển động. Ảnh, giọng và video chưa được dựng.
            </p>
            {!usable && actor && <p className="text-sm text-amber-300">Chọn nhân vật đang hoạt động và có đủ quyền sử dụng.</p>}
            <label className="flex items-start gap-2 text-xs leading-5 text-slate-300">
              <input className="mt-1 accent-emerald-400" type="checkbox" checked={confirmed}
                disabled={!usable || !!busy || !!editor || !topic.trim()} onChange={(e) => setConfirmed(e.target.checked)} />
              Tôi đồng ý gửi chủ đề và phong cách giọng đến AI văn bản đã kết nối, gồm nhà cung cấp dự phòng. Yêu cầu có thể dùng hạn mức hoặc phát sinh phí theo tài khoản.
            </label>
            <button className={primary} disabled={!confirmed || !usable || !!editor || !!busy || !topic.trim()}>
              <Sparkles size={16} /> {busy === 'create' ? 'Đang tạo 7 bản nháp…' : 'Tạo 7 bản nháp'}
            </button>
          </form>
        </div>
        <SeriesView plans={plans} planId={planId} activeDay={activeDay} select={select} />
      </>}
    </main>
  )
}
