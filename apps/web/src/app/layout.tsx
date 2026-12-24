import type { Metadata } from 'next'
import './globals.css'
import { Navbar } from '../components/Navbar'
import { Footer } from '../components/Footer'
import { SessionProvider } from '../context/SessionContext'

export const metadata: Metadata = {
  title: 'Kiemtien2026 / OpenRemoteHub — Nền Tảng Kiếm Tiền Online Minh Bạch & AI Orchestration',
  description:
    'Quản lý công việc online, tích hợp tư duy RAG tốc độ cao, AI Copilot tự chủ (ReAct Agent) và Biểu đồ tri thức trực quan kế thừa từ WeKnora.',
  icons: { icon: '/favicon.ico', apple: '/apple-icon.png' },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" className="dark">
      <body className="bg-dark-950 text-slate-100 min-h-screen flex flex-col tech-grid antialiased">
        <SessionProvider>
          <Navbar />
          <div className="flex-1 w-full px-4 sm:px-6 lg:pl-64 lg:pr-6 xl:pr-72 py-8">
            <div className="max-w-[1400px] mx-auto w-full">{children}</div>
          </div>
          <div className="lg:pl-60 xl:pr-64"><Footer /></div>
        </SessionProvider>
      </body>
    </html>
  )
}
