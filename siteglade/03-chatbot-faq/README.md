# Chatbot FAQ Kiemtien2026 / OpenRemoteHub

Chatbot tiếng Việt tra cứu `faq-data.json` ngay trong trình duyệt. Mỗi mục có `id` duy nhất, `question`, `keywords` và `answer`. Tra cứu ưu tiên câu hỏi khớp chính xác sau chuẩn hóa; sau đó ưu tiên cụm từ khóa khớp nhiều từ nhất. Có thể gõ không dấu. Khi không khớp hoặc đồng hạng, chatbot mời người dùng diễn đạt lại hoặc chọn **Gặp nhân viên**.

## Gắn vào Next.js

1. Chép `ChatbotFaq.tsx`, `ChatbotFaq.module.css` và `faq-data.json` vào cùng thư mục, ví dụ `components/faq/`. Dùng cấu hình TypeScript mặc định của Next.js, hoặc bật `resolveJsonModule` nếu dự án đã tùy chỉnh cấu hình.
2. Thêm vào trang hoặc layout của App Router (Pages Router có thể thêm vào trang hoặc `pages/_app.tsx`):

   ```tsx
   import ChatbotFaq from "@/components/faq/ChatbotFaq";

   export default function Page() {
     return <main><ChatbotFaq /></main>;
   }
   ```

   Đổi đường dẫn import nếu dự án dùng alias khác. Nếu thêm vào layout hiện có, đặt `<ChatbotFaq />` cạnh `{children}` bên trong `<body>`.
3. Rà soát nội dung và giá với đội phụ trách trước khi thay câu trả lời. Nút **Gặp nhân viên** là placeholder; khi có kênh chính thức, sửa `requestHuman` để mở kênh đó.

## Thay JSON bằng API NestJS sau này

1. Tạo `GET /faq` trong NestJS trả về mảng cùng cấu trúc: `{ id: string, question: string, keywords: string[], answer: string }[]`. Chỉ trả các mục FAQ công khai.
2. Trong `ChatbotFaq.tsx`, thay import JSON bằng state chứa danh sách FAQ. Tải khi mở chat lần đầu thành công, chẳng hạn bằng `fetch("/api/faq")` trỏ đến route Next.js chuyển tiếp sang NestJS. Kiểm tra `response.ok` và cấu trúc dữ liệu; hiển thị trạng thái tải, lỗi và lựa chọn thử lại. Hủy yêu cầu đang chạy khi component bị tháo.
3. Tính lại gợi ý từ danh sách đã tải và truyền danh sách đó vào `findAnswer`. Có thể tiếp tục so khớp tại trình duyệt: API chỉ cấp dữ liệu FAQ, không cần nhận câu hỏi người dùng.

Không đưa secret, khóa API, token hoặc thông tin kết nối vào frontend, `faq-data.json` hay biến `NEXT_PUBLIC_*`. Nếu cần thông tin xác thực cho API sau này, giữ trên máy chủ. Bản hiện tại chỉ giữ hội thoại trong bộ nhớ của component.
