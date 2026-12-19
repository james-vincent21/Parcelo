-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "parcelo";

-- CreateEnum
CREATE TYPE "parcelo"."ParcelStatus" AS ENUM ('PENDING', 'ASSIGNED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "parcelo"."ParcelType" AS ENUM ('DOCUMENT', 'SMALL', 'MEDIUM', 'FRAGILE');

-- CreateEnum
CREATE TYPE "parcelo"."RiderState" AS ENUM ('OFFLINE', 'AVAILABLE', 'BUSY');

-- CreateEnum
CREATE TYPE "parcelo"."OfferStatus" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED', 'EXPIRED', 'WITHDRAWN');

-- CreateTable
CREATE TABLE "parcelo"."riders" (
    "id" TEXT NOT NULL,
    "state" "parcelo"."RiderState" NOT NULL DEFAULT 'OFFLINE',
    "current_parcel_id" UUID,
    "idle_since" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_assigned_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "riders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "parcelo"."parcels" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tracking_code" TEXT NOT NULL,
    "customer_id" TEXT NOT NULL,
    "status" "parcelo"."ParcelStatus" NOT NULL DEFAULT 'PENDING',
    "rider_id" TEXT,
    "pickup_name" TEXT NOT NULL,
    "pickup_phone" TEXT NOT NULL,
    "pickup_address" TEXT NOT NULL,
    "pickup_postcode" TEXT NOT NULL,
    "pickup_lat" DOUBLE PRECISION NOT NULL,
    "pickup_lng" DOUBLE PRECISION NOT NULL,
    "receiver_name" TEXT NOT NULL,
    "receiver_phone" TEXT NOT NULL,
    "drop_address" TEXT NOT NULL,
    "drop_postcode" TEXT NOT NULL,
    "drop_lat" DOUBLE PRECISION NOT NULL,
    "drop_lng" DOUBLE PRECISION NOT NULL,
    "parcel_type" "parcelo"."ParcelType" NOT NULL,
    "weight_grams" INTEGER NOT NULL,
    "note" TEXT,
    "distance_km" DOUBLE PRECISION NOT NULL,
    "delivery_charge_pence" INTEGER NOT NULL DEFAULT 0,
    "cod_pence" INTEGER NOT NULL DEFAULT 0,
    "delivery_otp" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "assigned_at" TIMESTAMPTZ(3),
    "picked_up_at" TIMESTAMPTZ(3),
    "in_transit_at" TIMESTAMPTZ(3),
    "delivered_at" TIMESTAMPTZ(3),
    "cancelled_at" TIMESTAMPTZ(3),
    "cancelled_by" TEXT,
    "cancel_reason" TEXT,
    "cod_collected_at" TIMESTAMPTZ(3),
    "cod_settled_at" TIMESTAMPTZ(3),
    "no_rider_alert_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "parcels_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "parcelo"."parcel_offers" (
    "id" BIGSERIAL NOT NULL,
    "parcel_id" UUID NOT NULL,
    "rider_id" TEXT NOT NULL,
    "status" "parcelo"."OfferStatus" NOT NULL DEFAULT 'PENDING',
    "distance_km" DOUBLE PRECISION NOT NULL,
    "radius_km" DOUBLE PRECISION NOT NULL,
    "score" DOUBLE PRECISION NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "responded_at" TIMESTAMPTZ(3),

    CONSTRAINT "parcel_offers_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "riders_current_parcel_id_key" ON "parcelo"."riders"("current_parcel_id");

-- CreateIndex
CREATE INDEX "riders_state_idx" ON "parcelo"."riders"("state");

-- CreateIndex
CREATE UNIQUE INDEX "parcels_tracking_code_key" ON "parcelo"."parcels"("tracking_code");

-- CreateIndex
CREATE INDEX "parcels_customer_id_created_at_idx" ON "parcelo"."parcels"("customer_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "parcels_rider_id_status_idx" ON "parcelo"."parcels"("rider_id", "status");

-- CreateIndex
CREATE INDEX "parcels_status_idx" ON "parcelo"."parcels"("status");

-- CreateIndex
CREATE INDEX "parcel_offers_parcel_id_rider_id_idx" ON "parcelo"."parcel_offers"("parcel_id", "rider_id");

-- AddForeignKey
ALTER TABLE "parcelo"."riders" ADD CONSTRAINT "riders_current_parcel_id_fkey" FOREIGN KEY ("current_parcel_id") REFERENCES "parcelo"."parcels"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "parcelo"."parcels" ADD CONSTRAINT "parcels_rider_id_fkey" FOREIGN KEY ("rider_id") REFERENCES "parcelo"."riders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "parcelo"."parcel_offers" ADD CONSTRAINT "parcel_offers_parcel_id_fkey" FOREIGN KEY ("parcel_id") REFERENCES "parcelo"."parcels"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "parcelo"."parcel_offers" ADD CONSTRAINT "parcel_offers_rider_id_fkey" FOREIGN KEY ("rider_id") REFERENCES "parcelo"."riders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- Rules Prisma's schema can't express. Postgres enforces them whatever the
-- application code does.
-- ---------------------------------------------------------------------------

-- Money and codes.
ALTER TABLE "parcelo"."parcels"
  ADD CONSTRAINT "parcels_money_check" CHECK ("delivery_charge_pence" >= 0 AND "cod_pence" >= 0),
  ADD CONSTRAINT "parcels_otp_check" CHECK ("delivery_otp" ~ '^[0-9]{4}$'),
  ADD CONSTRAINT "parcels_weight_check" CHECK ("weight_grams" > 0),
  ADD CONSTRAINT "parcels_cancelled_by_check" CHECK ("cancelled_by" IN ('customer', 'admin')),
  -- A PENDING parcel has no rider; an active or delivered one always has one.
  ADD CONSTRAINT "parcels_pending_has_no_rider" CHECK ("status" <> 'PENDING' OR "rider_id" IS NULL),
  ADD CONSTRAINT "parcels_active_has_rider"
    CHECK ("status" NOT IN ('ASSIGNED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED') OR "rider_id" IS NOT NULL);

-- A BUSY rider is on exactly one job; a free or offline one is on none.
ALTER TABLE "parcelo"."riders"
  ADD CONSTRAINT "riders_busy_has_parcel" CHECK (("state" = 'BUSY') = ("current_parcel_id" IS NOT NULL));

-- One rider, one active job, whatever the code does.
CREATE UNIQUE INDEX "parcels_one_active_job_per_rider" ON "parcelo"."parcels" ("rider_id")
  WHERE "status" IN ('ASSIGNED', 'PICKED_UP', 'IN_TRANSIT');

-- The dispatcher's queue: parcels still waiting for a rider, oldest first.
CREATE INDEX "parcels_pending_created_at_idx" ON "parcelo"."parcels" ("created_at")
  WHERE "status" = 'PENDING';

-- At most one open offer per parcel and per rider.
CREATE UNIQUE INDEX "parcel_offers_one_open_per_parcel" ON "parcelo"."parcel_offers" ("parcel_id")
  WHERE "status" = 'PENDING';
CREATE UNIQUE INDEX "parcel_offers_one_open_per_rider" ON "parcelo"."parcel_offers" ("rider_id")
  WHERE "status" = 'PENDING';

-- Status only moves forward, along one path:
--   PENDING -> ASSIGNED -> PICKED_UP -> IN_TRANSIT -> DELIVERED
--   PENDING | ASSIGNED -> CANCELLED
CREATE FUNCTION "parcelo"."parcels_guard_status"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status AND NOT (
    (OLD.status = 'PENDING' AND NEW.status IN ('ASSIGNED', 'CANCELLED')) OR
    (OLD.status = 'ASSIGNED' AND NEW.status IN ('PICKED_UP', 'CANCELLED')) OR
    (OLD.status = 'PICKED_UP' AND NEW.status = 'IN_TRANSIT') OR
    (OLD.status = 'IN_TRANSIT' AND NEW.status = 'DELIVERED')
  ) THEN
    RAISE EXCEPTION 'Parcel % cannot go from % to %', OLD.id, OLD.status, NEW.status
      USING ERRCODE = 'check_violation';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;

CREATE TRIGGER "parcels_guard_status" BEFORE UPDATE ON "parcelo"."parcels"
  FOR EACH ROW EXECUTE FUNCTION "parcelo"."parcels_guard_status"();

CREATE FUNCTION "parcelo"."touch_updated_at"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END $$;

CREATE TRIGGER "riders_touch_updated_at" BEFORE UPDATE ON "parcelo"."riders"
  FOR EACH ROW EXECUTE FUNCTION "parcelo"."touch_updated_at"();

-- Defence in depth on Supabase: no row is visible through the REST API even
-- if this schema were ever exposed. The API connects as the owner, which RLS
-- doesn't restrict.
ALTER TABLE "parcelo"."riders" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "parcelo"."parcels" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "parcelo"."parcel_offers" ENABLE ROW LEVEL SECURITY;
