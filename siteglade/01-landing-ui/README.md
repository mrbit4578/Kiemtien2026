# Kiemtien2026 / OpenRemoteHub

Gói giao diện tiếng Việt cho mrbit-kiemtien.com. Mã nguồn dùng Next.js App Router, React, TypeScript và CSS thuần.

## Chạy cục bộ

1. Giải nén ZIP. Dùng Node.js 20 trở lên và pnpm.
2. Trong thư mục đã giải nén: `pnpm install`, rồi `pnpm dev`.
3. Mở URL mà terminal hiển thị. Dùng `pnpm typecheck` để kiểm tra kiểu và `pnpm build` để xuất các trang tĩnh vào `out/`.

## Chép vào một dự án Next.js có sẵn

- Chép `app/`, `components/` và `lib/` vào cùng cấp trong dự án đích (hoặc cùng cấp dưới `src/`). Nếu đã có layout hay trang chủ, hợp nhất thay vì ghi đè.
- Import `app/globals.css` trong layout gốc hoặc chuyển các kiểu cần thiết sang CSS module để tránh đụng kiểu.
- Các đường dẫn: `/`, `/bang-gia/`, `/faq/`, `/dashboard/`.
- Nếu phát hành lại mã nguồn dưới dạng ZIP, đặt tệp bàn giao vào `public/Kiemtien2026-landing-ui.zip` để nút tải trên landing hoạt động. Trong bản giải nén, bỏ nút tải nếu không đặt lại ZIP vào `public/`.

## Điểm nối API NestJS trong tương lai

- Xem kiểu `Project`, `ContentItem`, `ContentStatus` và `CreateContentInput` trong `lib/mock-data.ts`.
- Trong `components/DashboardShell.tsx`, thay dữ liệu khởi tạo bằng nguồn đọc dự án và danh sách nội dung. Ví dụ tên tuyến đề xuất: `GET /projects`, `GET /content`, `POST /content`. Thống nhất DTO với NestJS rồi kiểm tra dữ liệu phản hồi trước khi đưa vào UI.
- Thay phần cập nhật state trong hàm `create` bằng lời gọi tạo nội dung; dùng kết quả trả về để cập nhật danh sách. Bổ sung trạng thái đang tải và lỗi khi có API.
- `.env.example` để trống `NEXT_PUBLIC_API_BASE_URL`. Biến có tiền tố này là công khai; chỉ cấu hình URL khi tích hợp, không chứa khóa hay dữ liệu production.

Dashboard hiện là demo trong bộ nhớ: không có AI thực, đăng nhập, tài khoản, cơ sở dữ liệu hay backend. Giá và tính năng gói đang chờ xác nhận.
