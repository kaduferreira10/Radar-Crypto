-- Proposta 0002 (docs/proposals/0002-motor-de-confluencia.md), aprovada em 2026-12-07 (E1–E7).
-- Histórico de análises: engine_config, analysis_run, analysis. Apenas cria objetos novos.

-- CreateEnum
CREATE TYPE "cryptoradar"."Strategy" AS ENUM ('DAY_TRADE', 'SWING_TRADE', 'POSITION_TRADE');

-- CreateEnum
CREATE TYPE "cryptoradar"."Horizon" AS ENUM ('DAILY', 'WEEKLY', 'MONTHLY');

-- CreateEnum
CREATE TYPE "cryptoradar"."Direction" AS ENUM ('BULLISH', 'BEARISH', 'NEUTRAL');

-- CreateEnum
CREATE TYPE "cryptoradar"."AnalysisStatus" AS ENUM ('COMPLETE', 'PARTIAL', 'INSUFFICIENT_DATA', 'STALE', 'FAILED');

-- CreateTable
CREATE TABLE "cryptoradar"."engine_config" (
    "version" VARCHAR(20) NOT NULL,
    "config_hash" CHAR(64) NOT NULL,
    "config" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "engine_config_pkey" PRIMARY KEY ("version")
);

-- CreateTable
CREATE TABLE "cryptoradar"."analysis_run" (
    "id" BIGSERIAL NOT NULL,
    "engine_version" VARCHAR(20) NOT NULL,
    "strategy" "cryptoradar"."Strategy" NOT NULL,
    "trigger_interval" "cryptoradar"."KlineInterval" NOT NULL,
    "trigger_open_time" TIMESTAMPTZ(3) NOT NULL,
    "status" "cryptoradar"."RunStatus" NOT NULL DEFAULT 'RUNNING',
    "started_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finished_at" TIMESTAMPTZ(3),
    "assets_total" INTEGER NOT NULL DEFAULT 0,
    "with_direction" INTEGER NOT NULL DEFAULT 0,
    "without_direction" INTEGER NOT NULL DEFAULT 0,
    "failed" INTEGER NOT NULL DEFAULT 0,
    "error_code" VARCHAR(80),

    CONSTRAINT "analysis_run_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cryptoradar"."analysis" (
    "id" BIGSERIAL NOT NULL,
    "run_id" BIGINT NOT NULL,
    "spot_instrument_id" INTEGER NOT NULL,
    "usdm_instrument_id" INTEGER,
    "strategy" "cryptoradar"."Strategy" NOT NULL,
    "horizon" "cryptoradar"."Horizon" NOT NULL,
    "as_of" TIMESTAMPTZ(3) NOT NULL,
    "status" "cryptoradar"."AnalysisStatus" NOT NULL,
    "direction" "cryptoradar"."Direction",
    "score" SMALLINT,
    "coverage" SMALLINT,
    "factors" JSONB,
    "data_window" JSONB,
    "context" JSONB,
    "flags" VARCHAR(60)[],
    "engine_version" VARCHAR(20) NOT NULL,
    "error_code" VARCHAR(80),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "analysis_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "engine_config_config_hash_key" ON "cryptoradar"."engine_config"("config_hash");

-- CreateIndex
CREATE INDEX "analysis_run_strategy_trigger_open_time_idx" ON "cryptoradar"."analysis_run"("strategy", "trigger_open_time");

-- CreateIndex
CREATE INDEX "analysis_strategy_as_of_idx" ON "cryptoradar"."analysis"("strategy", "as_of" DESC);

-- CreateIndex
CREATE INDEX "analysis_spot_instrument_id_strategy_as_of_idx" ON "cryptoradar"."analysis"("spot_instrument_id", "strategy", "as_of" DESC);

-- CreateIndex
CREATE INDEX "analysis_run_id_idx" ON "cryptoradar"."analysis"("run_id");

-- CreateIndex
CREATE UNIQUE INDEX "analysis_spot_instrument_id_strategy_as_of_engine_version_key" ON "cryptoradar"."analysis"("spot_instrument_id", "strategy", "as_of", "engine_version");

-- AddForeignKey
ALTER TABLE "cryptoradar"."analysis_run" ADD CONSTRAINT "analysis_run_engine_version_fkey" FOREIGN KEY ("engine_version") REFERENCES "cryptoradar"."engine_config"("version") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cryptoradar"."analysis" ADD CONSTRAINT "analysis_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "cryptoradar"."analysis_run"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cryptoradar"."analysis" ADD CONSTRAINT "analysis_spot_instrument_id_fkey" FOREIGN KEY ("spot_instrument_id") REFERENCES "cryptoradar"."instrument"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cryptoradar"."analysis" ADD CONSTRAINT "analysis_usdm_instrument_id_fkey" FOREIGN KEY ("usdm_instrument_id") REFERENCES "cryptoradar"."instrument"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cryptoradar"."analysis" ADD CONSTRAINT "analysis_engine_version_fkey" FOREIGN KEY ("engine_version") REFERENCES "cryptoradar"."engine_config"("version") ON DELETE RESTRICT ON UPDATE CASCADE;


-- ---------------------------------------------------------------------------
-- Complementos escritos à mão (Prisma não gera CHECK nem trigger).
-- ---------------------------------------------------------------------------

ALTER TABLE "cryptoradar"."analysis"
    ADD CONSTRAINT "analysis_score_range" CHECK ("score" BETWEEN -100 AND 100),
    ADD CONSTRAINT "analysis_coverage_range" CHECK ("coverage" BETWEEN 0 AND 100),
    -- Direção só existe quando a análise é publicável.
    ADD CONSTRAINT "analysis_direction_status" CHECK ("direction" IS NULL OR "status" IN ('COMPLETE', 'PARTIAL')),
    ADD CONSTRAINT "analysis_direction_required" CHECK ("status" NOT IN ('COMPLETE', 'PARTIAL') OR "direction" IS NOT NULL),
    -- Falha: sem score, com código do erro. Demais: score e cobertura obrigatórios.
    ADD CONSTRAINT "analysis_failed_shape" CHECK (
        ("status" = 'FAILED' AND "score" IS NULL AND "coverage" IS NULL AND "error_code" IS NOT NULL)
        OR ("status" <> 'FAILED' AND "score" IS NOT NULL AND "coverage" IS NOT NULL)
    );

ALTER TABLE "cryptoradar"."analysis_run"
    ADD CONSTRAINT "analysis_run_counts" CHECK (
        "assets_total" >= 0 AND "with_direction" >= 0 AND "without_direction" >= 0 AND "failed" >= 0
        AND "with_direction" + "without_direction" + "failed" <= "assets_total"
    );

-- Imutabilidade: análises e configurações do motor nunca são alteradas.
-- (A retenção pode apagar análises antigas; UPDATE é sempre recusado.)
CREATE FUNCTION "cryptoradar"."reject_update"() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path = ''
AS $$
BEGIN
    RAISE EXCEPTION 'registro imutável: % não pode ser alterado', TG_TABLE_NAME
        USING ERRCODE = 'integrity_constraint_violation';
END;
$$;

CREATE TRIGGER "analysis_immutable" BEFORE UPDATE ON "cryptoradar"."analysis"
    FOR EACH ROW EXECUTE FUNCTION "cryptoradar"."reject_update"();

CREATE TRIGGER "engine_config_immutable" BEFORE UPDATE ON "cryptoradar"."engine_config"
    FOR EACH ROW EXECUTE FUNCTION "cryptoradar"."reject_update"();

-- Defesa em profundidade no Supabase (sem efeito no PostgreSQL local).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON ALL TABLES IN SCHEMA cryptoradar FROM anon, authenticated';
    EXECUTE 'REVOKE ALL ON ALL FUNCTIONS IN SCHEMA cryptoradar FROM anon, authenticated, public';
  END IF;
END $$;
