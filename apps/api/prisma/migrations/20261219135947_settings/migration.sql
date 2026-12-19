-- CreateTable
CREATE TABLE "parcelo"."settings" (
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "updated_by" TEXT,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "settings_pkey" PRIMARY KEY ("key")
);

-- Defence in depth on Supabase (see the first migration).
ALTER TABLE "parcelo"."settings" ENABLE ROW LEVEL SECURITY;
