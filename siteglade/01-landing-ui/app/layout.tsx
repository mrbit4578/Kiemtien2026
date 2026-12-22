import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Header } from '../components/Header';
import './globals.css';
import './globals-2.css';
import './globals-3.css';

export const metadata: Metadata = {
  title: { default: 'Kiemtien2026 · OpenRemoteHub', template: '%s | Kiemtien2026' },
  description: 'Kiemtien2026 là giao diện mẫu cho công cụ AI giúp nhà sáng tạo và doanh nghiệp nhỏ viết nội dung tiếng Việt theo giọng riêng.',
};
export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="vi"><body><a className="skip" href="#noi-dung">Đến nội dung</a><Header/><main id="noi-dung">{children}</main><footer className="foot wrap"><strong>✦ Kiemtien2026</strong><span>OpenRemoteHub · mrbit-kiemtien.com</span></footer></body></html>;
}