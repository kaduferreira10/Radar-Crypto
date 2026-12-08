-- Proposta 0007, etapa 2: seleção do universo só com Spot.
-- Somente acréscimos; nenhum dado existente é alterado ou apagado.

-- Idade do par Spot (openTime do primeiro candle diário), para não consultar a
-- Binance toda semana.
ALTER TABLE "cryptoradar"."instrument" ADD COLUMN "first_daily_open_time" TIMESTAMPTZ(3);

ALTER TABLE "cryptoradar"."instrument" ADD CONSTRAINT "instrument_first_daily_open_time_spot_only"
    CHECK ("first_daily_open_time" IS NULL OR "market" = 'SPOT');

-- Perpétuo opcional: a moeda pode ser acompanhada só pelo Spot.
-- Para desfazer é preciso que nenhuma linha tenha usdm_instrument_id nulo.
ALTER TABLE "cryptoradar"."universe_member" ALTER COLUMN "usdm_instrument_id" DROP NOT NULL;

-- Como a seleção foi feita e o que mudou em relação à anterior.
-- Ficam nulos nas seleções feitas antes desta migração.
ALTER TABLE "cryptoradar"."universe_snapshot"
    ADD COLUMN "changes" JSONB,
    ADD COLUMN "method" VARCHAR(30);

ALTER TABLE "cryptoradar"."universe_snapshot" ADD CONSTRAINT "universe_snapshot_method_check"
    CHECK ("method" IS NULL OR "method" IN ('SPOT_ONLY', 'SPOT_WITH_PERPETUAL'));
