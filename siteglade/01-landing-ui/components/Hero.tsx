import Link from 'next/link';
export function Hero() {
  return <section className="hero wrap"><div>
    <span className="badge"><span aria-hidden="true">●</span> Trợ lý viết tiếng Việt</span>
    <h1><em>Từ ý tưởng thô</em><br/>đến bài viết<br/> đậm giọng riêng.</h1>
    <p>Phác thảo nội dung với AI và chỉnh lại theo cách bạn vẫn nói. Dành cho nhà sáng tạo và doanh nghiệp nhỏ Việt Nam.</p>
    <Link className="button" href="/dashboard/">✦ &nbsp; Xem giao diện mẫu ↗</Link>
    <div className="hero-note">OpenRemoteHub · Bản minh họa</div>
  </div><div className="stack"><div className="editor">
    <div className="editor-top"><span>✦ &nbsp; KHÔNG GIAN VIẾT</span><span>● ● ●</span></div>
    <div className="editor-body"><small>01 / BÀI ĐĂNG MẠNG XÃ HỘI</small><h2>Bản nháp của bạn</h2>
    <p>Cuối tuần này, ghé quán thử món mới nhé! Tụi mình có một món dành riêng cho những buổi chiều thong thả.</p>
    <span className="editor-tag">Giọng điệu · Gần gũi</span></div>
  </div></div></section>;
}