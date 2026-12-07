-- PROPOSTA 0001 — NÃO APLICADA. SQL gerado por:
--   prisma migrate diff --from-empty --to-schema docs/proposals/0001-market-data-schema.prisma --script
-- (Prisma 7.10.1) + complementos manuais ao final.

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "cryptoradar";

-- CreateEnum
CREATE TYPE "cryptoradar"."Market" AS ENUM ('SPOT', 'USDM');

-- CreateEnum
CREATE TYPE "cryptoradar"."KlineInterval" AS ENUM ('15m', '1h', '4h', '1d', '1w');

-- CreateEnum
CREATE TYPE "cryptoradar"."IngestSource" AS ENUM ('REST', 'WEBSOCKET');

-- CreateEnum
CREATE TYPE "cryptoradar"."LongShortKind" AS ENUM ('GLOBAL_ACCOUNT', 'TOP_TRADER_POSITION');

-- CreateEnum
CREATE TYPE "cryptoradar"."LiquidationSide" AS ENUM ('BUY', 'SELL');

-- CreateEnum
CREATE TYPE "cryptoradar"."GapStatus" AS ENUM ('OPEN', 'FILLED', 'UNFILLABLE');

-- CreateEnum
CREATE TYPE "cryptoradar"."RunStatus" AS ENUM ('RUNNING', 'SUCCEEDED', 'PARTIAL', 'FAILED');

-- CreateTable
CREATE TABLE "cryptoradar"."instrument" (
    "id" SERIAL NOT NULL,
    "market" "cryptoradar"."Market" NOT NULL,
    "symbol" VARCHAR(40) NOT NULL,
    "base_asset" VARCHAR(40) NOT NULL,
    "quote_asset" VARCHAR(20) NOT NULL,
    "status" VARCHAR(20) NOT NULL,
    "contract_type" VARCHAR(30),
    "onboard_date" TIMESTAMPTZ(3),
    "tick_size" DECIMAL(38,18),
    "step_size" DECIMAL(38,18),
    "first_seen_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_synced_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "instrument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cryptoradar"."universe_snapshot" (
    "id" SERIAL NOT NULL,
    "as_of" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "criteria" JSONB NOT NULL,
    "exclusions" JSONB NOT NULL,
    "eligible_count" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "universe_snapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cryptoradar"."universe_member" (
    "snapshot_id" INTEGER NOT NULL,
    "rank" INTEGER NOT NULL,
    "spot_instrument_id" INTEGER NOT NULL,
    "usdm_instrument_id" INTEGER NOT NULL,
    "median_quote_volume" DECIMAL(38,18) NOT NULL,

    CONSTRAINT "universe_member_pkey" PRIMARY KEY ("snapshot_id","rank")
);

-- CreateTable
CREATE TABLE "cryptoradar"."candle" (
    "instrument_id" INTEGER NOT NULL,
    "interval" "cryptoradar"."KlineInterval" NOT NULL,
    "open_time" TIMESTAMPTZ(3) NOT NULL,
    "open" DECIMAL(38,18) NOT NULL,
    "high" DECIMAL(38,18) NOT NULL,
    "low" DECIMAL(38,18) NOT NULL,
    "close" DECIMAL(38,18) NOT NULL,
    "volume" DECIMAL(38,18) NOT NULL,
    "quote_volume" DECIMAL(38,18) NOT NULL,
    "trades" INTEGER NOT NULL,
    "taker_buy_base_volume" DECIMAL(38,18) NOT NULL,
    "taker_buy_quote_volume" DECIMAL(38,18) NOT NULL,
    "source" "cryptoradar"."IngestSource" NOT NULL,
    "ingested_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "candle_pkey" PRIMARY KEY ("instrument_id","interval","open_time")
);

-- CreateTable
CREATE TABLE "cryptoradar"."funding_rate" (
    "instrument_id" INTEGER NOT NULL,
    "funding_time" TIMESTAMPTZ(3) NOT NULL,
    "funding_rate" DECIMAL(38,18) NOT NULL,
    "mark_price" DECIMAL(38,18),
    "ingested_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "funding_rate_pkey" PRIMARY KEY ("instrument_id","funding_time")
);

-- CreateTable
CREATE TABLE "cryptoradar"."open_interest_stat" (
    "instrument_id" INTEGER NOT NULL,
    "period" "cryptoradar"."KlineInterval" NOT NULL,
    "period_end" TIMESTAMPTZ(3) NOT NULL,
    "sum_open_interest" DECIMAL(38,18) NOT NULL,
    "sum_open_interest_value" DECIMAL(38,18) NOT NULL,
    "ingested_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "open_interest_stat_pkey" PRIMARY KEY ("instrument_id","period","period_end")
);

-- CreateTable
CREATE TABLE "cryptoradar"."long_short_ratio" (
    "instrument_id" INTEGER NOT NULL,
    "kind" "cryptoradar"."LongShortKind" NOT NULL,
    "period" "cryptoradar"."KlineInterval" NOT NULL,
    "period_end" TIMESTAMPTZ(3) NOT NULL,
    "long_short_ratio" DECIMAL(38,18) NOT NULL,
    "long_account" DECIMAL(38,18) NOT NULL,
    "short_account" DECIMAL(38,18) NOT NULL,
    "ingested_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "long_short_ratio_pkey" PRIMARY KEY ("instrument_id","kind","period","period_end")
);

-- CreateTable
CREATE TABLE "cryptoradar"."liquidation_bucket" (
    "instrument_id" INTEGER NOT NULL,
    "bucket_start" TIMESTAMPTZ(3) NOT NULL,
    "side" "cryptoradar"."LiquidationSide" NOT NULL,
    "event_count" INTEGER NOT NULL,
    "sum_quantity" DECIMAL(38,18) NOT NULL,
    "sum_notional" DECIMAL(38,18) NOT NULL,
    "max_notional" DECIMAL(38,18) NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "liquidation_bucket_pkey" PRIMARY KEY ("instrument_id","bucket_start","side")
);

-- CreateTable
CREATE TABLE "cryptoradar"."data_gap" (
    "id" BIGSERIAL NOT NULL,
    "instrument_id" INTEGER NOT NULL,
    "series" VARCHAR(30) NOT NULL,
    "interval" "cryptoradar"."KlineInterval",
    "from_time" TIMESTAMPTZ(3) NOT NULL,
    "to_time" TIMESTAMPTZ(3) NOT NULL,
    "status" "cryptoradar"."GapStatus" NOT NULL DEFAULT 'OPEN',
    "reason" VARCHAR(200),
    "detected_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolved_at" TIMESTAMPTZ(3),

    CONSTRAINT "data_gap_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cryptoradar"."ingestion_run" (
    "id" BIGSERIAL NOT NULL,
    "job" VARCHAR(60) NOT NULL,
    "status" "cryptoradar"."RunStatus" NOT NULL DEFAULT 'RUNNING',
    "started_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finished_at" TIMESTAMPTZ(3),
    "items_written" INTEGER NOT NULL DEFAULT 0,
    "error_code" VARCHAR(80),
    "details" JSONB,

    CONSTRAINT "ingestion_run_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cryptoradar"."worker_heartbeat" (
    "worker_id" VARCHAR(80) NOT NULL,
    "version" VARCHAR(40) NOT NULL,
    "started_at" TIMESTAMPTZ(3) NOT NULL,
    "last_beat_at" TIMESTAMPTZ(3) NOT NULL,
    "details" JSONB,

    CONSTRAINT "worker_heartbeat_pkey" PRIMARY KEY ("worker_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "instrument_market_symbol_key" ON "cryptoradar"."instrument"("market", "symbol");

-- CreateIndex
CREATE INDEX "universe_snapshot_as_of_idx" ON "cryptoradar"."universe_snapshot"("as_of");

-- CreateIndex
CREATE UNIQUE INDEX "universe_member_snapshot_id_spot_instrument_id_key" ON "cryptoradar"."universe_member"("snapshot_id", "spot_instrument_id");

-- CreateIndex
CREATE INDEX "data_gap_status_instrument_id_idx" ON "cryptoradar"."data_gap"("status", "instrument_id");

-- CreateIndex
CREATE INDEX "ingestion_run_job_started_at_idx" ON "cryptoradar"."ingestion_run"("job", "started_at");

-- AddForeignKey
ALTER TABLE "cryptoradar"."universe_member" ADD CONSTRAINT "universe_member_snapshot_id_fkey" FOREIGN KEY ("snapshot_id") REFERENCES "cryptoradar"."universe_snapshot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cryptoradar"."universe_member" ADD CONSTRAINT "universe_member_spot_instrument_id_fkey" FOREIGN KEY ("spot_instrument_id") REFERENCES "cryptoradar"."instrument"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cryptoradar"."universe_member" ADD CONSTRAINT "universe_member_usdm_instrument_id_fkey" FOREIGN KEY ("usdm_instrument_id") REFERENCES "cryptoradar"."instrument"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cryptoradar"."candle" ADD CONSTRAINT "candle_instrument_id_fkey" FOREIGN KEY ("instrument_id") REFERENCES "cryptoradar"."instrument"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cryptoradar"."funding_rate" ADD CONSTRAINT "funding_rate_instrument_id_fkey" FOREIGN KEY ("instrument_id") REFERENCES "cryptoradar"."instrument"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cryptoradar"."open_interest_stat" ADD CONSTRAINT "open_interest_stat_instrument_id_fkey" FOREIGN KEY ("instrument_id") REFERENCES "cryptoradar"."instrument"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cryptoradar"."long_short_ratio" ADD CONSTRAINT "long_short_ratio_instrument_id_fkey" FOREIGN KEY ("instrument_id") REFERENCES "cryptoradar"."instrument"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cryptoradar"."liquidation_bucket" ADD CONSTRAINT "liquidation_bucket_instrument_id_fkey" FOREIGN KEY ("instrument_id") REFERENCES "cryptoradar"."instrument"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cryptoradar"."data_gap" ADD CONSTRAINT "data_gap_instrument_id_fkey" FOREIGN KEY ("instrument_id") REFERENCES "cryptoradar"."instrument"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- ---------------------------------------------------------------------------
-- Complementos escritos à mão (Prisma não gera CHECK nem índice parcial).
-- Entram na MESMA migração inicial após a aprovação.
-- ---------------------------------------------------------------------------

-- No máximo um snapshot de universo vigente.
CREATE UNIQUE INDEX "universe_snapshot_single_active"
    ON "cryptoradar"."universe_snapshot" ("is_active") WHERE "is_active";

-- Integridade dos candles (mesmas regras de checkKlineInvariants).
ALTER TABLE "cryptoradar"."candle"
    ADD CONSTRAINT "candle_high_low" CHECK ("high" >= "low"),
    ADD CONSTRAINT "candle_open_range" CHECK ("open" BETWEEN "low" AND "high"),
    ADD CONSTRAINT "candle_close_range" CHECK ("close" BETWEEN "low" AND "high"),
    ADD CONSTRAINT "candle_non_negative" CHECK ("low" >= 0 AND "volume" >= 0 AND "quote_volume" >= 0 AND "trades" >= 0),
    ADD CONSTRAINT "candle_taker_base" CHECK ("taker_buy_base_volume" BETWEEN 0 AND "volume"),
    ADD CONSTRAINT "candle_taker_quote" CHECK ("taker_buy_quote_volume" BETWEEN 0 AND "quote_volume");

ALTER TABLE "cryptoradar"."data_gap"
    ADD CONSTRAINT "data_gap_range" CHECK ("to_time" >= "from_time");

ALTER TABLE "cryptoradar"."liquidation_bucket"
    ADD CONSTRAINT "liquidation_bucket_counts" CHECK ("event_count" > 0 AND "sum_quantity" >= 0 AND "sum_notional" >= 0 AND "max_notional" >= 0);

-- Defesa em profundidade no Supabase: mesmo que o schema venha a ser exposto
-- por engano no Data API, anon/authenticated não têm acesso. No PostgreSQL
-- local esses papéis não existem e o bloco não faz nada.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON SCHEMA cryptoradar FROM anon, authenticated';
    EXECUTE 'REVOKE ALL ON ALL TABLES IN SCHEMA cryptoradar FROM anon, authenticated';
  END IF;
END $$;
