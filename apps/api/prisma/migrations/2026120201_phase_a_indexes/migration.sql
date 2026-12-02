-- Kaizen A5 (audit 02/12/2026): index cho các truy vấn nóng nhất.
--
-- 1) Truy vấn theo workspace (danh sách job của 1 workspace, đọc lịch sử).
CREATE INDEX "jobs_workspaceId_status_nextRunAt_idx" ON "jobs"("workspaceId", "status", "nextRunAt");

-- 2) Content list theo workspace, mới nhất trước (apps/api/nest-src/content/content.controller.ts:324-326).
CREATE INDEX "content_items_workspaceId_createdAt_idx" ON "content_items"("workspaceId", "createdAt");

-- 3) Audit log theo workspace, mới nhất trước.
CREATE INDEX "audit_logs_workspaceId_createdAt_idx" ON "audit_logs"("workspaceId", "createdAt");
