# Ghép lại các tệp gốc

Trong thư mục này, chạy các lệnh sau bằng Bash để ghép các phần theo thứ tự và khôi phục tệp UTF-8 nguyên văn.

```bash
cat README.md.part-1 README.md.part-2 README.md.part-3 > README.md
cat n8n-workflow-lead.json.part-1 n8n-workflow-lead.json.part-2 > n8n-workflow-lead.json
cat n8n-workflow-content.json.part-1 n8n-workflow-content.json.part-2 > n8n-workflow-content.json
```

Kiểm tra SHA-256 của ba tệp đã ghép bằng lệnh sau.

```bash
sha256sum -c <<'EOF'
df97797d76906e5b53e821ea58f21d67f52f9e8c5e5fc1a7f08da2e7a8c84a1c  README.md
c357c14a2bdb410426c593f097f84407ca0487b0353504bf4c4c7936bd961336  n8n-workflow-lead.json
30bb22416141428d995472aa5f99be3de29a45a961f2b551fc08d1b0fa69d501  n8n-workflow-content.json
EOF
```

Import các tệp JSON đã ghép vào n8n theo hướng dẫn trong README.md.
