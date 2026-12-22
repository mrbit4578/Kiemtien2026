import Link from 'next/link';
export function Header() {
  return <header className="header"><nav aria-label="Điều hướng chính">
    <Link className="brand" href="/"><span aria-hidden="true">✦</span> Kiemtien2026</Link>
    <Link href="/#cach-hoat-dong">Cách hoạt động</Link><Link href="/bang-gia/">Bảng giá</Link>
    <Link href="/faq/">Hỏi đáp</Link><Link className="nav-demo" href="/dashboard/">Xem bản mẫu ↗</Link>
  </nav></header>;
}