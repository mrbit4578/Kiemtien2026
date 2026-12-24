import type { Metadata } from 'next'
import './globals.css'
import { AppShell } from '../components/Navbar'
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
          <AppShell>{children}</AppShell>
        </SessionProvider>
      </body>
    </html>
  )
}
