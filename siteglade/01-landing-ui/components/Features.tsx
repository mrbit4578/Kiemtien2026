const steps = [
  ['Ghi lại ý tưởng', 'Nhập vài gạch đầu dòng về chủ đề, người đọc và điều bạn muốn truyền tải.'],
  ['Chọn định dạng và giọng điệu', 'Chọn bài đăng, email hoặc kịch bản; mô tả cách bạn muốn câu chữ thể hiện giọng điệu của bạn.'],
  ['Đọc lại và chỉnh sửa', 'Xem bản nháp, sửa các chi tiết và chọn câu chữ đúng với mình trước khi sử dụng.'],
];
const features = [
  ['✎','Viết bằng tiếng Việt','Bắt đầu từ ghi chú ngắn và phát triển thành bản nháp có bố cục.'],
  ['◎','Giữ giọng riêng','Mô tả cách xưng hô, nhịp văn và những từ bạn thường dùng.'],
  ['▤','Tổ chức theo dự án','Theo dõi các bản nháp theo chiến dịch, chủ đề hoặc kênh đăng.'],
];
export function Features() {
  return <>
    <section className="band"><div className="wrap section split"><div><div className="kicker">01 / VẤN ĐỀ</div><h2>Ý tưởng có rồi.<br/>Bắt đầu viết từ đâu?</h2></div><p>Từ vài dòng ghi chú đến bài viết hoàn chỉnh là cả một khoảng cách. Và khi dùng chung một mẫu có sẵn, câu chữ dễ mất đi cách nói đặc trưng của bạn. Kiemtien2026 được thiết kế để giúp bạn có bản nháp đầu tiên để chỉnh tiếp.</p></div></section>
    <section className="wrap section" id="cach-hoat-dong"><div className="kicker">02 / CÁCH HOẠT ĐỘNG</div><h2>Ba bước để có bản nháp</h2><ol className="grid bare">{steps.map(([title,text],i)=><li className="card" key={title}><span className="tile">0{i+1}</span><h3>{title}</h3><p>{text}</p></li>)}</ol></section>
    <section className="band"><div className="wrap section"><div className="kicker">03 / TÍNH NĂNG DỰ KIẾN</div><h2>Từ câu chữ đến quy trình</h2><div className="grid">{features.map(([icon,title,text])=><article className="card" key={title}><span className="tile" aria-hidden="true">{icon}</span><h3>{title}</h3><p>{text}</p></article>)}</div></div></section>
    <section className="wrap section"><div className="kicker">04 / DÀNH CHO AI</div><h2>Cho người tự tay làm nội dung</h2><div className="grid two"><article className="card"><h3>Nhà sáng tạo</h3><p>Lên dàn ý cho video, viết chú thích và chuẩn bị bài đăng theo giọng cá nhân.</p></article><article className="card"><h3>Doanh nghiệp nhỏ</h3><p>Soạn bài giới thiệu sản phẩm, email và nội dung chiến dịch nhất quán với cách thương hiệu trò chuyện.</p></article></div></section>
  </>;
}