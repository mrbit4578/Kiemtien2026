// Dữ liệu riêng cho test ngoại tuyến. Không dùng làm nội dung dự phòng.
export const profile = {
  name: 'Mai', appearance: 'Tóc ngang vai, áo xanh', voiceStyle: 'Nhẹ, ngắt câu rõ',
  anchorPrompt: 'Giữ dáng kính tròn', seed: '2042', referenceUrl: 'https://example.org/ref.png',
  realPerson: false, consentStatus: 'na', status: 'active',
}

export function week() {
  return ['Góc đọc', 'Màu ánh sáng', 'Cần đèn', 'Công tắc', 'Dây nguồn', 'Chân đế', 'Hướng chiếu']
    .map((angle, i) => ({
      angle, day: i + 1, seconds: 18, hook: `${angle} có phù hợp với bàn của bạn không?`,
      problem: 'Nếu chỗ ngồi thay đổi thì cách đặt đèn cũng cần được xem lại.',
      solution: 'Hãy đặt sách tại chỗ ngồi và kiểm tra vùng ánh sáng trên trang.',
      cta: 'Xem thông tin qua link trong bio.',
      hashtags: ['#denban', '#docsach', '#gochoc', '#noithat', '#anhsang'],
      frame: 'Sách mở trên bàn cạnh cửa sổ.', motion: 'Máy quay tiến gần vào trang sách.',
      claims: [{ field: 'problem', risk: 'medium' }],
    }))
}
