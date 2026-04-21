-- CreateTable
CREATE TABLE "shipments" (
    "id" UUID NOT NULL,
    "orderId" UUID NOT NULL,
    "carrier" TEXT NOT NULL,
    "carrierHandle" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "codAmountMinor" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deliveredAt" TIMESTAMP(3),

    CONSTRAINT "shipments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shipping_fee_rules" (
    "governorate" TEXT NOT NULL,
    "weightBandKg" TEXT NOT NULL,
    "feeMinor" INTEGER NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shipping_fee_rules_pkey" PRIMARY KEY ("governorate","weightBandKg")
);

-- CreateIndex
CREATE UNIQUE INDEX "shipments_orderId_key" ON "shipments"("orderId");

-- CreateIndex
CREATE UNIQUE INDEX "shipments_carrierHandle_key" ON "shipments"("carrierHandle");

-- CreateIndex
CREATE INDEX "shipments_status_idx" ON "shipments"("status");
