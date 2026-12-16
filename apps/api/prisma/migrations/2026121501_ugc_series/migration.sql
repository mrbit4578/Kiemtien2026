BEGIN;
-- AlterTable
ALTER TABLE "video_projects" ADD COLUMN     "actorId" TEXT,
ADD COLUMN     "seriesDay" INTEGER,
ADD COLUMN     "seriesPlanId" TEXT;

-- CreateTable
CREATE TABLE "ugc_actors" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "appearance" TEXT NOT NULL,
    "voiceStyle" TEXT NOT NULL,
    "anchorPrompt" TEXT NOT NULL,
    "seed" TEXT,
    "referenceUrl" TEXT,
    "realPerson" BOOLEAN NOT NULL DEFAULT false,
    "consentStatus" TEXT NOT NULL DEFAULT 'na',
    "status" TEXT NOT NULL DEFAULT 'active',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ugc_actors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ugc_series_plans" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "actorName" TEXT NOT NULL,
    "topic" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ugc_series_plans_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ugc_actors_workspaceId_updatedAt_idx" ON "ugc_actors"("workspaceId", "updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "ugc_actors_workspaceId_id_key" ON "ugc_actors"("workspaceId", "id");

-- CreateIndex
CREATE INDEX "ugc_series_plans_workspaceId_createdAt_idx" ON "ugc_series_plans"("workspaceId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ugc_series_plans_workspaceId_actorId_id_key" ON "ugc_series_plans"("workspaceId", "actorId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "video_projects_seriesPlanId_seriesDay_key" ON "video_projects"("seriesPlanId", "seriesDay");

-- AddForeignKey
ALTER TABLE "ugc_actors" ADD CONSTRAINT "ugc_actors_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ugc_series_plans" ADD CONSTRAINT "ugc_series_plans_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ugc_series_plans" ADD CONSTRAINT "ugc_series_plans_workspaceId_actorId_fkey" FOREIGN KEY ("workspaceId", "actorId") REFERENCES "ugc_actors"("workspaceId", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "video_projects" ADD CONSTRAINT "video_projects_workspaceId_actorId_seriesPlanId_fkey" FOREIGN KEY ("workspaceId", "actorId", "seriesPlanId") REFERENCES "ugc_series_plans"("workspaceId", "actorId", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- Giữ nguyên bản cũ. Không cho lưu một phần liên kết hoặc trùng ngày.
ALTER TABLE "video_projects" ADD CONSTRAINT "ugc_complete_day" CHECK (
  ("actorId" IS NULL AND "seriesPlanId" IS NULL AND "seriesDay" IS NULL)
  OR ("actorId" IS NOT NULL AND "seriesPlanId" IS NOT NULL AND "seriesDay" IS NOT NULL AND "seriesDay" BETWEEN 1 AND 7)
);
ALTER TABLE "ugc_actors" ADD CONSTRAINT "ugc_actor_status" CHECK ("status" IN ('active','archived')),
  ADD CONSTRAINT "ugc_actor_consent" CHECK (
    ("realPerson" AND "consentStatus" IN ('none','obtained'))
    OR (NOT "realPerson" AND "consentStatus" = 'na')
  );
COMMIT;
