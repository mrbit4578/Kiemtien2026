import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'Câu hỏi thường gặp — Kiemtien2026 / OpenRemoteHub',
  description: 'Giải đáp về Kiemtien2026: nền tảng AI biến ý tưởng thô thành nội dung tiếng Việt, giữ giọng riêng của bạn.',
}

const faqs = [
  {
    q: 'Kiemtien2026 là gì?',
    a: 'Kiemtien2026 (OpenRemoteHub) là nền tảng AI cho nhà sáng tạo và doanh nghiệp nhỏ tại Việt Nam, giúp biến ý tưởng thô thành nội dung tiếng Việt mà vẫn giữ giọng riêng của bạn.',
  },
  {
    q: 'Tôi có cần biết kỹ thuật để dùng không?',
    a: 'Không. Bạn nhập ý tưởng, chọn mục tiêu nội dung và nền tảng hỗ trợ soạn kịch bản, caption và kế hoạch đăng bài.',
  },
  {
    q: 'Giá sử dụng là bao nhiêu?',
    a: 'Giá chính thức chưa công bố. Xem trang bảng giá và liên hệ để được tư vấn gói phù hợp với nhu cầu của bạn.',
  },
  {
    q: 'Nội dung tạo ra có giữ giọng của tôi không?',
    a: 'Có. Bạn xây hồ sơ nhân vật và giọng thương hiệu riêng, nền tảng dùng hồ sơ đó để giữ nhất quán qua nhiều nội dung và series nhiều ngày.',
  },
  {
    q: 'Dữ liệu của tôi có an toàn không?',
    a: 'Tài khoản của bạn được bảo vệ bằng đăng nhập cá nhân. Không chia sẻ mật khẩu hay khóa API với bất kỳ ai.',
  },
]

export default function FaqPage() {
  return (
    <section className="mx-auto max-w-3xl py-10">
      <p className="text-sm font-semibold tracking-widest text-emerald-400">KIEMTIEN2026 / HỎI ĐÁP</p>
      <h1 className="mt-3 text-4xl font-bold">Câu hỏi thường gặp</h1>
      <div className="mt-10 space-y-4">
        {faqs.map((item) => (
          <details key={item.q} className="rounded-2xl border border-slate-700 bg-slate-900/60 p-6">
            <summary className="cursor-pointer text-lg font-semibold">{item.q}</summary>
            <p className="mt-3 text-slate-300">{item.a}</p>
          </details>
        ))}
      </div>
      <div className="mt-10 flex flex-wrap gap-4">
        <Link href="/bang-gia" className="rounded-full bg-emerald-500 px-6 py-3 font-semibold text-slate-950">
          Xem bảng giá
        </Link>
        <Link href="/" className="rounded-full border border-slate-600 px-6 py-3 font-semibold">
          Về trang chủ
        </Link>
      </div>
    </section>
  )
}
