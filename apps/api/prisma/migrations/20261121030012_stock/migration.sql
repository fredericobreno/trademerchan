-- CreateEnum
CREATE TYPE "LedgerType" AS ENUM ('ENTRY', 'MANUAL_EXIT', 'TRANSFER_OUT', 'TRANSFER_IN', 'RESERVE', 'RELEASE', 'ORDER_OUT', 'ORDER_RETURN', 'IMPORT');

-- DropForeignKey
ALTER TABLE "clients" DROP CONSTRAINT "clients_tenant_id_fkey";

-- CreateTable
CREATE TABLE "exit_reasons" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL DEFAULT app_current_tenant(),
    "name" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "deactivated_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "exit_reasons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_balances" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL DEFAULT app_current_tenant(),
    "branch_id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "on_hand" INTEGER NOT NULL DEFAULT 0,
    "reserved" INTEGER NOT NULL DEFAULT 0,
    "location" TEXT,
    "minimum" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stock_balances_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_ledger" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL DEFAULT app_current_tenant(),
    "branch_id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "type" "LedgerType" NOT NULL,
    "on_hand_delta" INTEGER NOT NULL,
    "reserved_delta" INTEGER NOT NULL,
    "on_hand_after" INTEGER NOT NULL,
    "reserved_after" INTEGER NOT NULL,
    "order_id" UUID,
    "transfer_id" UUID,
    "reason_id" UUID,
    "note" TEXT,
    "actor_id" UUID,
    "actor_name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stock_ledger_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_transfers" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL DEFAULT app_current_tenant(),
    "product_id" UUID NOT NULL,
    "from_branch_id" UUID NOT NULL,
    "to_branch_id" UUID NOT NULL,
    "quantity" INTEGER NOT NULL,
    "justification" TEXT NOT NULL,
    "actor_id" UUID,
    "actor_name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stock_transfers_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "exit_reasons_tenant_id_name_key" ON "exit_reasons"("tenant_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "stock_balances_branch_id_product_id_key" ON "stock_balances"("branch_id", "product_id");

-- CreateIndex
CREATE INDEX "stock_ledger_branch_id_product_id_id_idx" ON "stock_ledger"("branch_id", "product_id", "id" DESC);

-- CreateIndex
CREATE INDEX "stock_ledger_order_id_idx" ON "stock_ledger"("order_id");

SELECT app_enable_tenant_rls('exit_reasons');
SELECT app_enable_tenant_rls('stock_balances');
SELECT app_enable_tenant_rls('stock_ledger');
SELECT app_enable_tenant_rls('stock_transfers');

ALTER TABLE stock_balances
  ADD CONSTRAINT stock_balances_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES branches(id),
  ADD CONSTRAINT stock_balances_product_id_fkey FOREIGN KEY (product_id) REFERENCES products(id),
  -- Safety net against overselling; the conditional UPDATE is the real guard.
  ADD CONSTRAINT stock_balances_reserved_le_on_hand CHECK (reserved <= on_hand),
  ADD CONSTRAINT stock_balances_reserved_ge_0 CHECK (reserved >= 0),
  ADD CONSTRAINT stock_balances_minimum_ge_0 CHECK (minimum >= 0);

ALTER TABLE stock_ledger
  ADD CONSTRAINT stock_ledger_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES branches(id),
  ADD CONSTRAINT stock_ledger_product_id_fkey FOREIGN KEY (product_id) REFERENCES products(id);

ALTER TABLE stock_transfers
  ADD CONSTRAINT stock_transfers_product_id_fkey FOREIGN KEY (product_id) REFERENCES products(id),
  ADD CONSTRAINT stock_transfers_quantity_gt_0 CHECK (quantity > 0);

REVOKE UPDATE, DELETE ON stock_ledger FROM trademerchan_app;
REVOKE UPDATE, DELETE ON stock_transfers FROM trademerchan_app;
