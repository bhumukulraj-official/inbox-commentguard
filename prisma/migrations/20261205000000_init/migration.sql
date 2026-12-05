-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "CommentStatus" AS ENUM ('received', 'classified', 'queued', 'hidden_or_allowed', 'appealed');

-- CreateEnum
CREATE TYPE "SeedSource" AS ENUM ('synthetic', 'client_approved');

-- CreateEnum
CREATE TYPE "WordListStatus" AS ENUM ('active', 'superseded');

-- CreateEnum
CREATE TYPE "ClassificationStatus" AS ENUM ('flagged', 'unflagged');

-- CreateEnum
CREATE TYPE "DecisionKind" AS ENUM ('hide', 'allow', 'unhide');

-- CreateEnum
CREATE TYPE "AppealStatus" AS ENUM ('open', 'upheld', 'overturned');

-- CreateEnum
CREATE TYPE "AuditOutcome" AS ENUM ('success', 'denied', 'failed');

-- CreateTable
CREATE TABLE "Business" (
    "id" UUID NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Business_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Comment" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "seedCommentId" VARCHAR(64) NOT NULL,
    "source" "SeedSource" NOT NULL,
    "authorLabel" VARCHAR(100) NOT NULL,
    "text" VARCHAR(2000) NOT NULL,
    "postedAt" TIMESTAMPTZ(3) NOT NULL,
    "postRef" VARCHAR(200),
    "status" "CommentStatus" NOT NULL DEFAULT 'received',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Comment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WordList" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "status" "WordListStatus" NOT NULL,
    "createdBy" VARCHAR(100) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "WordList_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WordEntry" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "wordListId" UUID NOT NULL,
    "value" VARCHAR(100) NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "WordEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Classification" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "commentId" UUID NOT NULL,
    "wordListId" UUID NOT NULL,
    "wordListVersion" INTEGER NOT NULL,
    "status" "ClassificationStatus" NOT NULL,
    "matches" JSONB NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Classification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ModerationDecision" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "commentId" UUID NOT NULL,
    "classificationId" UUID NOT NULL,
    "appealId" UUID,
    "decision" "DecisionKind" NOT NULL,
    "reason" VARCHAR(500),
    "actor" VARCHAR(100) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "redactedAt" TIMESTAMPTZ(3),

    CONSTRAINT "ModerationDecision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Appeal" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "commentId" UUID NOT NULL,
    "status" "AppealStatus" NOT NULL DEFAULT 'open',
    "reason" VARCHAR(500),
    "createdBy" VARCHAR(100) NOT NULL,
    "resolvedBy" VARCHAR(100),
    "resolvedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Appeal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditEntry" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "actor" VARCHAR(100) NOT NULL,
    "action" VARCHAR(64) NOT NULL,
    "resource" VARCHAR(200) NOT NULL,
    "outcome" "AuditOutcome" NOT NULL,
    "detail" JSONB,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IdempotencyKey" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "actor" VARCHAR(100) NOT NULL,
    "scope" VARCHAR(64) NOT NULL,
    "key" VARCHAR(100) NOT NULL,
    "requestHash" VARCHAR(64) NOT NULL,
    "responseStatus" INTEGER NOT NULL,
    "responseBody" JSONB NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "IdempotencyKey_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Comment_businessId_status_idx" ON "Comment"("businessId", "status");

-- CreateIndex
CREATE INDEX "Comment_businessId_postedAt_id_idx" ON "Comment"("businessId", "postedAt" DESC, "id");

-- CreateIndex
CREATE UNIQUE INDEX "Comment_businessId_seedCommentId_key" ON "Comment"("businessId", "seedCommentId");

-- CreateIndex
CREATE UNIQUE INDEX "WordList_businessId_version_key" ON "WordList"("businessId", "version");

-- CreateIndex
CREATE INDEX "WordEntry_wordListId_idx" ON "WordEntry"("wordListId");

-- CreateIndex
CREATE INDEX "WordEntry_businessId_idx" ON "WordEntry"("businessId");

-- CreateIndex
CREATE INDEX "Classification_wordListId_idx" ON "Classification"("wordListId");

-- CreateIndex
CREATE INDEX "Classification_businessId_idx" ON "Classification"("businessId");

-- CreateIndex
CREATE UNIQUE INDEX "Classification_commentId_wordListVersion_key" ON "Classification"("commentId", "wordListVersion");

-- CreateIndex
CREATE INDEX "ModerationDecision_commentId_createdAt_idx" ON "ModerationDecision"("commentId", "createdAt");

-- CreateIndex
CREATE INDEX "ModerationDecision_classificationId_idx" ON "ModerationDecision"("classificationId");

-- CreateIndex
CREATE INDEX "ModerationDecision_appealId_idx" ON "ModerationDecision"("appealId");

-- CreateIndex
CREATE INDEX "ModerationDecision_businessId_idx" ON "ModerationDecision"("businessId");

-- CreateIndex
CREATE INDEX "Appeal_commentId_idx" ON "Appeal"("commentId");

-- CreateIndex
CREATE INDEX "Appeal_businessId_idx" ON "Appeal"("businessId");

-- CreateIndex
CREATE INDEX "AuditEntry_businessId_createdAt_id_idx" ON "AuditEntry"("businessId", "createdAt", "id");

-- CreateIndex
CREATE UNIQUE INDEX "IdempotencyKey_businessId_actor_scope_key_key" ON "IdempotencyKey"("businessId", "actor", "scope", "key");

-- AddForeignKey
ALTER TABLE "Comment" ADD CONSTRAINT "Comment_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WordList" ADD CONSTRAINT "WordList_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WordEntry" ADD CONSTRAINT "WordEntry_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WordEntry" ADD CONSTRAINT "WordEntry_wordListId_fkey" FOREIGN KEY ("wordListId") REFERENCES "WordList"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Classification" ADD CONSTRAINT "Classification_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Classification" ADD CONSTRAINT "Classification_commentId_fkey" FOREIGN KEY ("commentId") REFERENCES "Comment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Classification" ADD CONSTRAINT "Classification_wordListId_fkey" FOREIGN KEY ("wordListId") REFERENCES "WordList"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModerationDecision" ADD CONSTRAINT "ModerationDecision_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModerationDecision" ADD CONSTRAINT "ModerationDecision_commentId_fkey" FOREIGN KEY ("commentId") REFERENCES "Comment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModerationDecision" ADD CONSTRAINT "ModerationDecision_classificationId_fkey" FOREIGN KEY ("classificationId") REFERENCES "Classification"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModerationDecision" ADD CONSTRAINT "ModerationDecision_appealId_fkey" FOREIGN KEY ("appealId") REFERENCES "Appeal"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Appeal" ADD CONSTRAINT "Appeal_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Appeal" ADD CONSTRAINT "Appeal_commentId_fkey" FOREIGN KEY ("commentId") REFERENCES "Comment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditEntry" ADD CONSTRAINT "AuditEntry_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IdempotencyKey" ADD CONSTRAINT "IdempotencyKey_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- CG-03: non-empty seed identifiers and text.
ALTER TABLE "Comment" ADD CONSTRAINT "Comment_text_not_blank" CHECK (char_length(btrim("text")) > 0);
ALTER TABLE "Comment" ADD CONSTRAINT "Comment_seedCommentId_not_blank" CHECK (char_length(btrim("seedCommentId")) > 0);
ALTER TABLE "Comment" ADD CONSTRAINT "Comment_authorLabel_not_blank" CHECK (char_length(btrim("authorLabel")) > 0);

-- CG-04: one active list per business, positive versions, entry bounds and case-insensitive duplicates.
ALTER TABLE "WordList" ADD CONSTRAINT "WordList_version_positive" CHECK ("version" > 0);
CREATE UNIQUE INDEX "WordList_one_active_per_business" ON "WordList" ("businessId") WHERE "status" = 'active';
ALTER TABLE "WordEntry" ADD CONSTRAINT "WordEntry_value_bounds" CHECK (char_length(btrim("value")) BETWEEN 1 AND 100);
CREATE UNIQUE INDEX "WordEntry_wordListId_normalised_value_key" ON "WordEntry" ("wordListId", lower(btrim("value")));

ALTER TABLE "Classification" ADD CONSTRAINT "Classification_wordListVersion_positive" CHECK ("wordListVersion" > 0);

-- CG-05: one open appeal per comment.
CREATE UNIQUE INDEX "Appeal_one_open_per_comment" ON "Appeal" ("commentId") WHERE "status" = 'open';
ALTER TABLE "Appeal" ADD CONSTRAINT "Appeal_resolution_consistent"
  CHECK (("status" = 'open') = ("resolvedAt" IS NULL));

-- ADR-002: audit entries are append-only.
CREATE FUNCTION "cg_reject_audit_change"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'AuditEntry is append-only' USING ERRCODE = '42501';
END;
$$;

CREATE TRIGGER "AuditEntry_append_only"
  BEFORE UPDATE OR DELETE ON "AuditEntry"
  FOR EACH ROW EXECUTE FUNCTION "cg_reject_audit_change"();

-- ADR-002: decisions are append-only. CG-06 erasure may only redact the reason once (reason -> NULL, redactedAt set).
CREATE FUNCTION "cg_reject_decision_change"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE'
     AND OLD."redactedAt" IS NULL
     AND NEW."redactedAt" IS NOT NULL
     AND NEW."reason" IS NULL
     AND (NEW."id", NEW."businessId", NEW."commentId", NEW."classificationId", NEW."appealId",
          NEW."decision", NEW."actor", NEW."createdAt")
         IS NOT DISTINCT FROM
         (OLD."id", OLD."businessId", OLD."commentId", OLD."classificationId", OLD."appealId",
          OLD."decision", OLD."actor", OLD."createdAt")
  THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'ModerationDecision is append-only' USING ERRCODE = '42501';
END;
$$;

CREATE TRIGGER "ModerationDecision_append_only"
  BEFORE UPDATE OR DELETE ON "ModerationDecision"
  FOR EACH ROW EXECUTE FUNCTION "cg_reject_decision_change"();
