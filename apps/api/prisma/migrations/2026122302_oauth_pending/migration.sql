CREATE TABLE "oauth_pending" ("id" TEXT NOT NULL, "stateHash" TEXT NOT NULL, "workspaceId" TEXT NOT NULL, "provider" TEXT NOT NULL, "encryptedCodeVerifier" TEXT NOT NULL, "redirectUri" TEXT NOT NULL, "expiresAt" TIMESTAMP(3) NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "oauth_pending_pkey" PRIMARY KEY ("id"));
CREATE UNIQUE INDEX "oauth_pending_stateHash_key" ON "oauth_pending"("stateHash");
CREATE INDEX "oauth_pending_expiresAt_idx" ON "oauth_pending"("expiresAt");
