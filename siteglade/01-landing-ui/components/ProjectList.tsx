import { statusLabels, type ContentItem, type Project } from '../lib/mock-data';
export function ProjectList({ items, projects }: { items: ContentItem[]; projects: Project[] }) {
  return <div className="table-box"><table><caption className="sr">Danh sách nội dung mẫu</caption><thead><tr><th scope="col">Nội dung</th><th scope="col">Dự án</th><th scope="col">Định dạng</th><th scope="col">Trạng thái</th></tr></thead><tbody>
    {items.map(item=><tr key={item.id}><th scope="row">{item.title}</th><td>{projects.find(p=>p.id===item.projectId)?.name ?? 'Chưa xác định'}</td><td>{item.format}</td><td><span className={'status '+item.status}>{statusLabels[item.status]}</span></td></tr>)}
    {!items.length && <tr><td colSpan={4}>Chưa có nội dung trong dự án này.</td></tr>}
  </tbody></table></div>;
}