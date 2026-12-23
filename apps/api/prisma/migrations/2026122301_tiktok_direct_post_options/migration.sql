-- TikTok Direct Post UX: lưu lựa chọn privacy/interactions/disclosure/music
-- do creator tự chốt cho từng job publish (JSON text, nullable cho provider khác).
ALTER TABLE "jobs" ADD COLUMN IF NOT EXISTS "publishOptionsJson" TEXT;
