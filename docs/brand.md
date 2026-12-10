# Marca: CryptoK (antigo CryptoRadar)

Em dezembro de 2026 o produto passou a se chamar **CryptoK**. A mudança é só de
**nome comercial e identidade visual**: banco, API, integrações, login e
histórico continuam os mesmos.

> Em 09/12/2026 o nome saiu publicado por um dia como "CRYPTK" (erro de digitação
> no pedido); corrigido para **CryptoK** em 10/12/2026. Cópias de favoritos feitas
> nesse dia (`app: "CRYPTK"`) continuam aceitas na importação.

## Identidade

| Item            | Valor                                                          |
| --------------- | -------------------------------------------------------------- |
| Escrita oficial | `CryptoK` (sempre assim: logotipo, títulos, metadados e texto) |
| Logotipo        | Símbolo + "Crypto" em grafite e "K" no verde da marca          |
| Descrição       | Plataforma de inteligência e análise de criptoativos.          |
| Cor de destaque | Emerald `#087F5B` (design system em [web.md](web.md))          |
| Símbolo         | "K" geométrico (haste + seta) com um ponto verde-claro         |

**Fonte única:** `packages/core/src/brand.ts` (`BRAND`). Leem dali:

- o logotipo e o rodapé do site (`apps/web/src/components/brand.tsx`, `layout.tsx`);
- o `<title>`, a descrição, Open Graph, Twitter Card, cor do navegador, ícones e
  o manifest, injetados no `index.html` pelo plugin `apps/web/brand-plugin.ts`;
- a página de preferências (texto e nome do arquivo de favoritos exportado);
- o `appName` do login do painel (Better Auth), que é só exibição.

Os ícones ficam em `apps/web/public/`: `favicon.svg` (mesmo desenho do
componente `BrandMark`) e os PNG `apple-touch-icon.png` (180), `icon-192.png` e
`icon-512.png`, gerados a partir do SVG. Se o símbolo mudar, gere-os de novo.

### Linguagem

O posicionamento fala em inteligência de mercado e análise técnica. O site
**não** usa "oportunidades", "sinal de compra" nem probabilidade: a regra de
produto (proposta 0003, F4) continua valendo, porque o CryptoK é só informativo.

## Mantidos de propósito (identificadores técnicos)

Trocar estes nomes não muda nada para quem usa o site e exigiria migração com
risco. Ficam como estão:

| Identificador                                            | Onde                              | Por que fica                                                                 |
| -------------------------------------------------------- | --------------------------------- | ---------------------------------------------------------------------------- |
| Pacotes `@cryptoradar/*`                                 | `package.json` de todo o monorepo | Nomes internos (privados); trocar mexe em centenas de imports e no lockfile. |
| Schema `cryptoradar` do PostgreSQL                       | Prisma, migrações, Supabase       | Renomear schema em produção é migração arriscada, sem ganho.                 |
| Chave `cryptoradar:prefs:v1` no navegador                | `apps/web/src/lib/preferences.ts` | Trocar apagaria os favoritos já guardados pelos usuários.                    |
| `app: "CryptoRadar"` / `"CRYPTK"` em cópias de favoritos | Importação de favoritos           | Arquivos antigos continuam aceitos (cópias novas usam `CryptoK`).            |
| `cryptoradar-api` / `cryptoradar-worker`                 | `application_name` das conexões   | Identifica conexões no banco e nos logs; usado para diagnóstico.             |
| User-Agent `cryptoradar`                                 | Cliente HTTP da Binance           | Identificação técnica nas chamadas públicas; sem efeito para o usuário.      |
| Banco de teste `cryptoradar_test`, Docker                | `docker-compose.yml`, `.env`      | Ambiente local; trocar obriga recriar o banco de cada desenvolvedor.         |
| Repositório `Radar-Crypto` e endereço do demo            | GitHub                            | Externo: só o dono pode renomear (ver abaixo).                               |
| Projeto "Crypto Radar" no Supabase                       | Painel do Supabase                | Externo: nome de exibição no painel, não afeta conexões.                     |
| Propostas e ADRs antigos                                 | `docs/proposals/`, `docs/adr/`    | Registros históricos: descrevem o que foi aprovado na época.                 |
| Relatório e notas de inteligência competitiva            | `reports/`, `research_notes/`     | Pesquisa datada de 08/12/2026, feita com o nome da época.                    |
| Página "Radar" do site                                   | Menu e rota `/`                   | É o nome da funcionalidade (lista de ativos), não da marca.                  |

## Pendências externas (manuais)

Nada abaixo é necessário para o site funcionar; são ajustes de apresentação:

1. **Repositório no GitHub** (`Radar-Crypto`): renomear é opcional. O GitHub
   redireciona o endereço antigo, mas o endereço do site de demonstração
   (`kaduferreira10.github.io/Radar-Crypto/`) muda junto e **não** redireciona.
2. **Projeto no Supabase**: o nome de exibição "Crypto Radar" pode ser trocado no
   painel (Settings → General). Não altera conexões nem dados.
3. **Imagem de compartilhamento** (`og:image`) e **URL canônica**: exigem endereço
   absoluto. Serão adicionadas quando houver domínio próprio (proposta 0006).
4. **Domínio e e-mail da marca**: não existem ainda; nada foi inventado.

Não há e-mails transacionais, notificações nem relatórios exportados no produto
hoje; quando surgirem, devem ler o nome de `BRAND`.
