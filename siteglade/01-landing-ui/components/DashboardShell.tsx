'use client';
import { useState, type FormEvent } from 'react';
import { formats, mockContent, projects, type ContentItem, type CreateContentInput } from '../lib/mock-data';
import { ProjectList } from './ProjectList';
import { StatCard } from './StatCard';

export function DashboardShell() {
  const [items,setItems] = useState<ContentItem[]>(mockContent);
  const [selected,setSelected] = useState('');
  const [editing,setEditing] = useState(false);
  const [message,setMessage] = useState('');
  function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const input: CreateContentInput = { title: String(data.get('title') ?? '').trim(), projectId: String(data.get('project')), format: String(data.get('format')) };
    if (!input.title) { setMessage('Hãy nhập tiêu đề cho bản nháp.'); return; }
    setItems(current => [{ ...input, id: crypto.randomUUID(), status: 'draft' }, ...current]);
    setSelected(input.projectId);
    setEditing(false);
    setMessage('Đã thêm bản nháp: ' + input.title);
  }
  return <div className="dashboard wrap">
    <aside className="sidebar"><div className="kicker">✦ KHÔNG GIAN VIẾT</div><nav aria-label="Dự án mẫu">
      <button aria-pressed={!selected} onClick={()=>setSelected('')}>Tất cả nội dung</button>
      {projects.map(project=><button key={project.id} aria-pressed={selected===project.id} onClick={()=>setSelected(project.id)}>{project.name}</button>)}
    </nav></aside>
    <section className="workspace"><div className="dash-top"><div><div className="kicker">BẢN MẪU / DỮ LIỆU GIẢ LẬP</div><h1>Tổng quan</h1></div>
    <button className="button" type="button" aria-expanded={editing} onClick={()=>{setEditing(!editing);setMessage('');}}>{editing ? 'Đóng biểu mẫu' : '+ Tạo nội dung'}</button></div>
    <p>Bản nháp tạo thử chỉ tồn tại trên trang này trong phiên hiện tại.</p>
    <div className="grid"><StatCard label="Dự án mẫu" value={projects.length}/><StatCard label="Nội dung mẫu" value={items.length}/><StatCard label="Bản nháp" value={items.filter(item=>item.status==='draft').length}/></div>
    {editing && <form className="card create" onSubmit={create}><h2>Bản nháp mới</h2><label>Tiêu đề<input name="title" required maxLength={100} autoFocus/></label><label>Dự án<select name="project" defaultValue={selected || projects[0].id}>{projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><label>Định dạng<select name="format">{formats.map(format=><option key={format}>{format}</option>)}</select></label><button className="button" type="submit">Thêm bản nháp mẫu</button></form>}
    <div role="status">{message}</div>
    <h2 className="list-title">{projects.find(p=>p.id===selected)?.name ?? 'Tất cả nội dung'}</h2><ProjectList items={selected ? items.filter(item=>item.projectId===selected) : items} projects={projects}/>
    </section>
  </div>;
}