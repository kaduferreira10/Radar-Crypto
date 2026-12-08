-- Proposta 0008: ações tokenizadas (bStocks) numa seção separada.
-- Só acréscimos: nenhum dado existente é alterado ou apagado. As seleções e os
-- instrumentos existentes ficam como CRYPTO (valor padrão).

CREATE TYPE "cryptoradar"."UniverseSegment" AS ENUM ('CRYPTO', 'TOKENIZED_STOCK');

CREATE TYPE "cryptoradar"."AssetClass" AS ENUM ('CRYPTO', 'TOKENIZED_STOCK');

ALTER TABLE "cryptoradar"."instrument"
    ADD COLUMN "asset_class" "cryptoradar"."AssetClass" NOT NULL DEFAULT 'CRYPTO';

ALTER TABLE "cryptoradar"."universe_snapshot"
    ADD COLUMN "segment" "cryptoradar"."UniverseSegment" NOT NULL DEFAULT 'CRYPTO';

-- No máximo uma seleção vigente POR SEGMENTO (antes: uma no total).
-- Trocar o índice não toca em nenhuma linha.
DROP INDEX "cryptoradar"."universe_snapshot_single_active";
CREATE UNIQUE INDEX "universe_snapshot_single_active"
    ON "cryptoradar"."universe_snapshot" ("segment") WHERE "is_active";
