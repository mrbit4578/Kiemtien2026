import Link from 'next/link';
import { Hero } from '../components/Hero';
import { Features } from '../components/Features';
export default function Home() {
  return <><Hero/><Features/><section className="wrap section"><div className="cta"><div className="kicker">OPENREMOTEHUB</div><h2>Xem một dự án mẫu</h2><p>Khám phá cách sắp xếp nội dung và tạo bản nháp trong giao diện Kiemtien2026.</p><Link className="button" href="/dashboard/">Mở giao diện mẫu ↗</Link><a className="button secondary" href="/Kiemtien2026-landing-ui.zip" download>Tải mã nguồn ZIP ↓</a></div></section></>;
}