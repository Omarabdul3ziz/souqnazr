-- CreateTable
CREATE TABLE "product_events" (
    "id" UUID NOT NULL,
    "viewerKind" TEXT NOT NULL,
    "viewerId" TEXT NOT NULL,
    "productId" UUID NOT NULL,
    "eventType" TEXT NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "product_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "product_events_viewerKind_viewerId_eventType_occurredAt_idx" ON "product_events"("viewerKind", "viewerId", "eventType", "occurredAt");

-- CreateIndex
CREATE INDEX "product_events_productId_eventType_idx" ON "product_events"("productId", "eventType");
