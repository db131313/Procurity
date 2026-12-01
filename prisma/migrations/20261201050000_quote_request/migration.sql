-- CreateEnum
CREATE TYPE "QuoteRequestStatus" AS ENUM ('new', 'contacted', 'quoted', 'won', 'lost');

-- CreateTable
CREATE TABLE "QuoteRequest" (
    "id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "QuoteRequestStatus" NOT NULL DEFAULT 'new',
    "name" TEXT NOT NULL,
    "company" TEXT NOT NULL DEFAULT '',
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "building" JSONB NOT NULL,
    "signs" JSONB NOT NULL,
    "look" JSONB NOT NULL,
    "site" JSONB NOT NULL,
    "timing" JSONB NOT NULL,
    "files" JSONB NOT NULL DEFAULT '[]',
    "source" TEXT NOT NULL DEFAULT 'commercial',
    "ipHash" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "QuoteRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "QuoteRequest_reference_key" ON "QuoteRequest"("reference");

-- CreateIndex
CREATE INDEX "QuoteRequest_createdAt_idx" ON "QuoteRequest"("createdAt");

-- CreateIndex
CREATE INDEX "QuoteRequest_status_idx" ON "QuoteRequest"("status");

-- CreateIndex
CREATE INDEX "QuoteRequest_email_idx" ON "QuoteRequest"("email");
