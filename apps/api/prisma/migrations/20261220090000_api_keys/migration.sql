-- Partner API credentials (see ApiKey in schema.prisma).
CREATE TYPE "parcelo"."ApiMode" AS ENUM ('LIVE', 'TEST');

CREATE TABLE "parcelo"."api_keys" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "mode" "parcelo"."ApiMode" NOT NULL,
    "client_id" TEXT NOT NULL,
    "secret_hash" TEXT NOT NULL,
    "secret_last4" TEXT NOT NULL,
    "webhook_url" TEXT,
    "webhook_secret" TEXT NOT NULL,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_used_at" TIMESTAMPTZ(3),
    "revoked_at" TIMESTAMPTZ(3),

    CONSTRAINT "api_keys_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "api_keys_client_id_key" ON "parcelo"."api_keys"("client_id");
CREATE INDEX "api_keys_user_id_idx" ON "parcelo"."api_keys"("user_id");

-- Parcels booked through the API: which credentials, the partner's order
-- number, and whether it's a sandbox (test) parcel.
ALTER TABLE "parcelo"."parcels" ADD COLUMN "api_key_id" UUID,
ADD COLUMN "external_ref" TEXT,
ADD COLUMN "is_test" BOOLEAN NOT NULL DEFAULT false;

CREATE UNIQUE INDEX "parcels_customer_id_is_test_external_ref_key" ON "parcelo"."parcels"("customer_id", "is_test", "external_ref");

ALTER TABLE "parcelo"."parcels" ADD CONSTRAINT "parcels_api_key_id_fkey" FOREIGN KEY ("api_key_id") REFERENCES "parcelo"."api_keys"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Defence in depth on Supabase (see the first migration).
ALTER TABLE "parcelo"."api_keys" ENABLE ROW LEVEL SECURITY;
