const plans = [
  { title: 'Cá nhân', audience: 'Cho nhà sáng tạo làm việc độc lập.', items: ['Phác thảo bài đăng', 'Gợi ý giọng điệu', 'Quản lý bản nháp cá nhân'] },
  { title: 'Nhóm nhỏ', audience: 'Cho nhóm cùng chuẩn bị nội dung.', items: ['Phân loại nội dung theo dự án', 'Lưu hướng dẫn giọng thương hiệu', 'Theo dõi trạng thái biên tập'] },
  { title: 'Doanh nghiệp', audience: 'Cho doanh nghiệp có quy trình riêng.', items: ['Cấu hình quy trình nội dung', 'Tổ chức nhiều không gian làm việc', 'Trao đổi nhu cầu tích hợp'] },
];
export function Pricing() {
  return <><div className="grid">{plans.map(plan=><article className="card plan" key={plan.title}><div className="kicker">GÓI ĐỀ XUẤT</div><h2>{plan.title}</h2><p>{plan.audience}</p><strong className="price">Liên hệ</strong><p><small>Tính năng bản nháp · Cần xác nhận</small></p><ul>{plan.items.map(item=><li key={item}>{item}</li>)}</ul></article>)}</div><p className="notice">Thông tin liên hệ cho các gói đang được xác nhận.</p></>;
}