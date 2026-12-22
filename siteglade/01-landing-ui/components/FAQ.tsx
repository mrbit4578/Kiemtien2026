const questions = [
  ['Kiemtien2026 dành cho ai?', 'Nhà sáng tạo và doanh nghiệp nhỏ Việt Nam muốn biến ghi chú thành nội dung tiếng Việt theo giọng riêng.'],
  ['Tôi có thể soạn nội dung gì?', 'Các định dạng dự kiến gồm bài đăng mạng xã hội, email và kịch bản. Giao diện mẫu minh họa cách tổ chức các nội dung này.'],
  ['Bản mẫu có gọi AI không?', 'Không. Nút tạo nội dung thêm một mục bản nháp vào danh sách trên trang. Không có yêu cầu nào được gửi đến AI.'],
  ['Tôi có cần tài khoản không?', 'Không. Giao diện mẫu không có đăng nhập. Bản nháp tạo thử sẽ mất khi tải lại hoặc rời trang.'],
  ['Các gói đã có giá chưa?', 'Các gói hiện để “Liên hệ”. Phạm vi tính năng của từng gói là bản nháp cần xác nhận.'],
];
export function FAQ() { return <div className="faq">{questions.map(([question,answer])=><details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</div>; }