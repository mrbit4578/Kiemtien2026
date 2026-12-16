import { useState, type FormEvent } from 'react'
import { api } from '../../../lib/api'

interface Profile {
  name: string
  appearance: string
  voiceStyle: string
  anchorPrompt: string
  seed: string | null
  referenceUrl: string | null
  realPerson: boolean
  consentStatus: 'na' | 'none' | 'obtained'
  status: 'active' | 'archived'
}

export interface Actor extends Profile {
  id: string
  _count: { plans: number }
}

export const field = 'mt-1.5 block w-full min-w-0 rounded-lg bg-dark-950 border border-dark-700 p-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400'
export const action = 'inline-flex items-center justify-center gap-2 rounded-lg border border-dark-600 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-emerald-400 disabled:opacity-50'
export const primary = 'inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-400 px-4 py-2.5 font-bold text-sm text-dark-950 hover:bg-emerald-300 disabled:opacity-50'
export const message = (e: unknown) => e instanceof Error ? e.message : 'Có lỗi khi xử lý yêu cầu.'

export function ActorForm({ actor, onSaved, cancel }: {
  actor?: Actor
  onSaved: (a: Actor) => void
  cancel: () => void
}) {
  const [real, setReal] = useState(actor?.realPerson ?? false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const get = (key: string) => String(form.get(key) || '').trim()
    const data: Profile = {
      name: get('name'), appearance: get('appearance'), voiceStyle: get('voiceStyle'),
      anchorPrompt: get('anchorPrompt'), referenceUrl: get('referenceUrl') || null, seed: get('seed') || null,
      realPerson: real, consentStatus: !real ? 'na' : form.has('consent') ? 'obtained' : 'none',
      status: actor?.status ?? 'active',
    }
    setSaving(true)
    setError('')
    try {
      const saved = actor ? await api.patch<Actor>(`/ugc/actors/${actor.id}`, data)
        : await api.post<Actor>('/ugc/actors', data)
      onSaved({ ...saved, _count: actor?._count ?? { plans: 0 } })
    } catch (err) {
      setError(message(err))
      setSaving(false)
    }
  }
  return (
    <form onSubmit={submit} className="space-y-3 text-xs text-slate-300">
      <h3 className="text-base font-bold text-white">{actor ? 'Sửa nhân vật' : 'Thêm nhân vật'}</h3>
      <label className="block">Tên nhân vật
        <input name="name" required maxLength={80} defaultValue={actor?.name} className={field} autoFocus />
      </label>
      <label className="block">Ngoại hình cố định
        <input name="appearance" required maxLength={500} defaultValue={actor?.appearance} className={field} placeholder="Tóc ngang vai, kính tròn, sơ mi xanh" />
      </label>
      <label className="block">Phong cách giọng
        <input name="voiceStyle" required maxLength={300} defaultValue={actor?.voiceStyle} className={field} placeholder="Giọng ấm, nói chậm, ngắt câu rõ" />
      </label>
      <label className="block">Prompt neo nhân vật
        <input name="anchorPrompt" required maxLength={500} defaultValue={actor?.anchorPrompt} className={field} placeholder="Giữ dáng kính và kiểu tóc ở mọi cảnh" />
      </label>
      <div className="grid grid-cols-[1fr_2fr] gap-3">
        <label>Seed (tùy chọn)
          <input name="seed" maxLength={64} defaultValue={actor?.seed ?? ''} className={field} />
        </label>
        <label>URL ảnh tham chiếu (tùy chọn)
          <input name="referenceUrl" type="url" maxLength={2000} defaultValue={actor?.referenceUrl ?? ''} className={field} placeholder="https://…" />
        </label>
      </div>
      <p className="text-slate-400">URL nằm trong gói bàn giao. Dùng liên kết không chứa khóa hoặc mã truy cập.</p>
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={real} disabled={!!actor} onChange={(e) => setReal(e.target.checked)} />
        Mô phỏng hình ảnh hoặc giọng người thật
      </label>
      {real && <label className="flex gap-2 text-amber-300">
        <input type="checkbox" name="consent" defaultChecked={actor?.consentStatus === 'obtained'} />
        Đã có văn bản đồng ý sử dụng hình ảnh và giọng nói.
      </label>}
      {actor && <p className="text-slate-400">Các ngày đã tạo giữ nguyên mô tả gốc. Rút đồng ý sẽ chặn bàn giao và xuất bản.</p>}
      {error && <p role="alert" className="text-red-300">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={saving} className={primary}>{saving ? 'Đang lưu…' : 'Lưu nhân vật'}</button>
        <button type="button" disabled={saving} className={action} onClick={cancel}>Hủy</button>
      </div>
    </form>
  )
}
