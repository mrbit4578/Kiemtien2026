# Hướng dẫn ghép `faq-data.json`

Do giới hạn độ dài mỗi lần ghi của GitHub connector (~4.500 ký tự), tệp `faq-data.json` gốc (6.354 ký tự · 7.951 byte · 26 câu hỏi) được chia nguyên văn thành 2 phần không cắt bớt nội dung:

- `faq-data.json.part-1` (dòng 1–14 · 3.685 byte)
- `faq-data.json.part-2` (dòng 15–28 · 4.266 byte)

Chạy lệnh sau trong thư mục `siteglade/03-chatbot-faq/` để khôi phục tệp `faq-data.json` gốc trước khi gắn vào Next.js:

```sh
cat faq-data.json.part-1 faq-data.json.part-2 > faq-data.json
```

Trên Windows PowerShell:

```powershell
Get-Content -Encoding UTF8 -Raw faq-data.json.part-1, faq-data.json.part-2 | Set-Content -Encoding UTF8 -NoNewline faq-data.json
```
