-- Session rotation families, absolute lifetime cap, and reuse detection.
-- Additive only: existing AuthSession rows, user IDs, and relationships are preserved.
-- familyId anchors the rotation chain (first session id); absoluteExpiresAt caps
-- sliding renewal at createdAt + 90 days; replacedById marks rotation revocations
-- so replay of an already-rotated token can be distinguished from logout/expiry.
ALTER TABLE "AuthSession" ADD COLUMN "familyId" TEXT;
ALTER TABLE "AuthSession" ADD COLUMN "absoluteExpiresAt" DATETIME;
ALTER TABLE "AuthSession" ADD COLUMN "replacedById" TEXT;

UPDATE "AuthSession"
SET "familyId" = "id"
WHERE "familyId" IS NULL;

UPDATE "AuthSession"
SET "absoluteExpiresAt" = datetime("createdAt", '+90 days')
WHERE "absoluteExpiresAt" IS NULL;

CREATE INDEX "AuthSession_familyId_idx" ON "AuthSession"("familyId");
