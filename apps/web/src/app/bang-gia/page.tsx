import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'Bảng giá — Kiemtien2026 / OpenRemoteHub',
  description: 'Các phương án sử dụng Kiemtien2026 cho nhà sáng tạo và doanh nghiệp nhỏ tại Việt Nam. Giá chính thức: liên hệ.',
}

const plans = [
  {
    name: 'Khởi đầu',
    desc: 'Cho cá nhân bắt đầu biến ý tưởng thô thành nội dung tiếng Việt.',
    features: ['AI Chat và hỗ trợ viết nội dung', 'Kho tri thức cá nhân', 'Quản lý chiến dịch cơ bản'],
  },
  {
    name: 'Tăng trưởng',
    desc: 'Cho nhà sáng tạo đăng nội dung đều đặn trên nhiều kênh.',
    features: ['UGC và nhân vật AI nhất quán', 'Series nội dung nhiều ngày', 'Theo dõi hiệu quả chiến dịch'],
  },
  {
    name: 'Doanh nghiệp nhỏ',
    desc: 'Cho đội nhóm cần quy trình nội dung và tự động hoá.',
    features: ['Nhiều thành viên cùng làm việc', 'Tự động hoá quy trình', 'Hỗ trợ triển khai theo nhu cầu'],
  },
]

export default function BangGiaPage() {
  return (
    <section className="mx-auto max-w-5xl py-10">
      <p className="text-sm font-semibold tracking-widest text-emerald-400">KIEMTIEN2026 / BẢNG GIÁ</p>
      <h1 className="mt-3 text-4xl font-bold">Các gói dự kiến</h1>
      <p className="mt-4 text-slate-300">
        Ba phương án theo cách bạn làm nội dung. Giá chính thức chưa công bố — vui lòng liên hệ để được tư vấn gói phù hợp.
      </p>
      <div className="mt-10 grid gap-6 md:grid-cols-3">
        {plans.map((plan) => (
          <article key={plan.name} className="rounded-2xl border border-slate-700 bg-slate-900/60 p-6">
            <h2 className="text-xl font-semibold">{plan.name}</h2>
            <p className="mt-2 text-sm text-slate-300">{plan.desc}</p>
            <p className="mt-5 text-2xl font-bold text-emerald-400">Liên hệ</p>
            <ul className="mt-5 space-y-2 text-sm text-slate-200">
              {plan.features.map((feature) => (
                <li key={feature}>✓ {feature}</li>
              ))}
            </ul>
          </article>
        ))}
      </div>
      <div className="mt-10 flex flex-wrap gap-4">
        <Link href="/register" className="rounded-full bg-emerald-500 px-6 py-3 font-semibold text-slate-950">
          Bắt đầu miễn phí
        </Link>
        <Link href="/faq" className="rounded-full border border-slate-600 px-6 py-3 font-semibold">
          Xem câu hỏi thường gặp
        </Link>
      </div>
    </section>
  )
}
