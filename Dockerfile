# Imagem de produção do CryptoRadar (proposta 0006). Uma imagem para os dois
# serviços; a variável CRYPTORADAR_SERVICE escolhe qual roda:
#   api    -> API + site no mesmo endereço (porta em PORT, verificação em /health)
#   worker -> coleta da Binance e análises
# Nenhum segredo entra na imagem: todos vêm das variáveis do painel da hospedagem.
ARG NODE_IMAGE=node:22-bookworm-slim
FROM ${NODE_IMAGE}

RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates openssl \
  && rm -rf /var/lib/apt/lists/*
RUN corepack enable

WORKDIR /app

# Dependências primeiro (camada reaproveitada quando só o código muda).
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/worker/package.json apps/worker/
COPY packages/analysis/package.json packages/analysis/
COPY packages/binance/package.json packages/binance/
COPY packages/config/package.json packages/config/
COPY packages/core/package.json packages/core/
COPY packages/db/package.json packages/db/prisma.config.ts packages/db/
COPY packages/db/prisma packages/db/prisma
COPY packages/db/src/cli-url.ts packages/db/src/
COPY packages/engine/package.json packages/engine/
COPY packages/indicators/package.json packages/indicators/
COPY packages/ingestion/package.json packages/ingestion/
COPY packages/interpretation/package.json packages/interpretation/
COPY packages/logger/package.json packages/logger/
RUN pnpm install --frozen-lockfile

COPY . .
# Site ao vivo (sem VITE_SNAPSHOT): lê a API no mesmo endereço.
RUN pnpm --filter @cryptoradar/web build

ENV NODE_ENV=production
CMD ["sh", "/app/docker/start.sh"]
