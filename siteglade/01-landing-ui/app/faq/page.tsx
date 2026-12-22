import Link from 'next/link';
import { FAQ } from '../../components/FAQ';
export const metadata = { title: 'Hỏi đáp' };
export default function Page() { return <section className="wrap section page narrow"><div className="kicker">KIEMTIEN2026 / HỎI ĐÁP</div><h1>Câu hỏi thường gặp</h1><FAQ/><Link className="button" href="/dashboard/">Xem giao diện mẫu ↗</Link></section>; }