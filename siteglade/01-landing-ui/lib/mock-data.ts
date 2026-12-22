export const statusLabels = { draft: 'Bản nháp', review: 'Đang duyệt', ready: 'Sẵn sàng' } as const;
export type ContentStatus = keyof typeof statusLabels;
export type Project = { id: string; name: string };
export type ContentItem = { id: string; projectId: string; title: string; format: string; status: ContentStatus };
export type CreateContentInput = Pick<ContentItem, 'title' | 'projectId' | 'format'>;

export const projects: Project[] = [
  { id: 'cafe', name: 'Quán cà phê cuối phố' },
  { id: 'studio', name: 'Sổ tay sáng tạo' },
];
export const formats = ['Bài đăng', 'Email', 'Kịch bản'] as const;
export const mockContent: ContentItem[] = [
  { id: 'm1', projectId: 'cafe', title: 'Giới thiệu món mới cuối tuần', format: 'Bài đăng', status: 'draft' },
  { id: 'm2', projectId: 'studio', title: 'Một ngày làm việc tại studio', format: 'Kịch bản', status: 'review' },
  { id: 'm3', projectId: 'cafe', title: 'Lời mời ghé quán tháng này', format: 'Email', status: 'ready' },
];