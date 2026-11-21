-- DropForeignKey
ALTER TABLE "branch_groups" DROP CONSTRAINT "branch_groups_tenant_id_fkey";

-- DropForeignKey
ALTER TABLE "branches" DROP CONSTRAINT "branches_tenant_id_fkey";

-- DropForeignKey
ALTER TABLE "memberships" DROP CONSTRAINT "memberships_tenant_id_fkey";

-- DropForeignKey
ALTER TABLE "password_tokens" DROP CONSTRAINT "password_tokens_tenant_id_fkey";

-- DropForeignKey
ALTER TABLE "refresh_tokens" DROP CONSTRAINT "refresh_tokens_tenant_id_fkey";

-- DropForeignKey
ALTER TABLE "users" DROP CONSTRAINT "users_tenant_id_fkey";

-- CreateTable
CREATE TABLE "tenant_access_codes" (
    "id" UUID NOT NULL,
    "code_hash" TEXT NOT NULL,
    "platform_user_id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "used_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tenant_access_codes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "tenant_access_codes_code_hash_key" ON "tenant_access_codes"("code_hash");
