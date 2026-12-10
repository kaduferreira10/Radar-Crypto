# Proposta 0006 — Hospedagem do site ao vivo

- Status: **retomada em 2026-12-09** com a opção A (Railway, Amsterdã), a pedido
  do responsável. Itens 1 a 5 da seção 5 feitos em código; montagem e variáveis
  em [docs/deploy-railway.md](../deploy-railway.md). A conta e os serviços na
  Railway são criados pelo responsável. (Adiada em 2026-12-08.)
- Data: 2026-12-07
- Nada foi contratado nem configurado. **Todas as opções que funcionam bem têm
  custo mensal**; a gratuita exige cuidar de um servidor. A decisão é sua.

## 1. O que precisa ficar no ar

| Peça       | O que faz                                                      | Precisa ficar ligada 24 h?       |
| ---------- | -------------------------------------------------------------- | -------------------------------- |
| Worker     | Coleta candles da Binance e roda as análises a cada fechamento | **Sim** (se dormir, perde dados) |
| API + site | Responde às páginas do radar e ao painel do administrador      | Sim (para abrir na hora)         |
| Banco      | Supabase (já existe, plano Free, região **us-east-1**, EUA)    | Já está no ar                    |

## 2. Duas restrições que decidem o lugar

1. **Binance bloqueia servidores nos EUA.** Os termos da Binance listam como
   locais restritos os Estados Unidos, a Malásia e Ontário (Canadá), "e outros
   que a Binance designar". É o erro 451 que vimos aqui. Então o worker **não**
   pode rodar nos EUA, mesmo o banco estando lá.
2. **Derivativos (Futures) podem ter bloqueio próprio** em alguns países. Não
   achei lista oficial atualizada. Por isso o plano é: subir com Futures
   desligado, testar o acesso na região escolhida e só então ligar. Se der 451,
   o sistema continua só com Spot, como hoje, sem contornar nada.

Consequência: o servidor fica fora dos EUA (Europa é o mais perto do banco) e
conversa com o Supabase nos EUA. Isso acrescenta uns décimos de segundo por
página, aceitável para um radar que muda a cada 15 minutos.

## 3. Opções

Preços conferidos em 2026-12-07 nas páginas oficiais ou, quando indicado, em
fontes secundárias. Confirmar na hora de assinar.

### A. Railway (recomendada)

- Liga direto no seu repositório do GitHub pelo aplicativo deles; a cada
  atualização no GitHub, o site atualiza sozinho. **Nenhuma chave fica no
  GitHub.** Os segredos ficam no painel da Railway.
- Região **EU West (Amsterdã)** ou Singapura, disponíveis no plano Hobby.
- Preço: plano Hobby **US$ 5/mês, com US$ 5 de uso incluídos**. Acima disso,
  US$ 10 por GB de memória/mês e US$ 20 por vCPU/mês, cobrados pelo uso real.
- Estimativa para o CryptoRadar (worker + API, ~0,4 GB no total, CPU baixa):
  **cerca de US$ 5 a 10 por mês**. É estimativa; o valor real aparece na
  primeira semana e eu confiro com você.
- Precisa de cartão. O painel da Railway mostra o gasto do mês.

### B. Render

- Também liga no GitHub, sem chave no GitHub. Regiões fora dos EUA: Frankfurt e
  Singapura.
- O plano grátis só serve para site e **dorme após 15 minutos sem visitas**; o
  worker não tem versão grátis.
- Preço: fontes secundárias citam cerca de **US$ 7 por serviço/mês** (seriam
  dois: ~US$ 14/mês). Não consegui confirmar o valor do worker na página oficial.
- Preço fixo e previsível, porém mais caro que a Railway para este tamanho.

### C. Oracle Cloud "Always Free" (grátis, não recomendada agora)

- Uma máquina virtual grátis para sempre, inclusive em **São Paulo** (precisa
  ser a "região principal" escolhida no cadastro).
- Problemas: pede cartão para verificação; com frequência falta máquina grátis
  disponível ("out of host capacity") e é preciso tentar de novo; e **você
  teria um servidor Linux para manter** (atualizações de segurança, reinícios).
  Eu não consigo acessar essa máquina daqui; cada ajuste dependeria de você
  digitar comandos num computador. Há também relato (não confirmado pela
  Oracle) de redução do limite grátis em 2026.

### Descartadas

- **Fly.io** (~US$ 2,19 por máquina pequena/mês): o deploy automático exige
  guardar uma chave da Fly no GitHub, o que suas regras proíbem.
- **Koyeb**: só uma instância grátis, que dorme sem tráfego e não roda worker.
- **GitHub Actions/Pages**: só para a demonstração estática; as máquinas ficam
  nos EUA (bloqueio da Binance) e não ficam ligadas o tempo todo.

## 4. Como ficaria montado (vale para A ou B)

- **Dois serviços:** `worker` e `api`. A API também entrega o site, no **mesmo
  endereço**. Assim o login do painel funciona sem comprar domínio (o endereço
  gratuito da plataforma, tipo `cryptoradar.up.railway.app`, basta). Domínio
  próprio fica opcional para depois.
- **Execução:** os serviços rodam como hoje (TypeScript via `tsx`, já nas
  dependências), numa imagem Docker única (`Dockerfile`). O site é montado com
  `vite build` dentro da imagem.
- **Segredos** (você cola no painel da plataforma, nunca no chat nem no GitHub):
  `DATABASE_URL` do Supabase, o certificado do Supabase (`DATABASE_SSL_CA`),
  `BETTER_AUTH_SECRET`, `ADMIN_SETUP_CODE`. Lista exata em docs/deploy-railway.md.

## 5. O que eu faço antes de você assinar qualquer coisa

1. Fazer a API servir o site no mesmo endereço.
2. **Limite de requisições** na API pública (pendente da Fase 6), para ninguém
   sobrecarregar o servidor e aumentar a conta.
3. Ajustar o login para ler o IP real atrás do proxy da plataforma (o limite de
   tentativas de senha depende disso).
4. Arquivo de configuração da plataforma escolhida, com comandos de início e
   verificação de saúde (`/health`).
5. Testes de tudo isso aqui, como sempre.

Depois, com sua autorização separada:

6. Aplicar no Supabase a migração do painel (proposta 0005).
7. Você cria a conta na plataforma e conecta o GitHub; eu te guio passo a passo.
8. Subir com Futures desligado, conferir os logs, testar Futures na região.

## 6. Decisões para você

| #   | Decisão                                                                              |
| --- | ------------------------------------------------------------------------------------ |
| H1  | Plataforma: **A — Railway** (recomendada), B — Render ou C — Oracle grátis           |
| H2  | Região: **Amsterdã** (recomendada, mais perto do banco) ou Singapura                 |
| H3  | Montagem da seção 4 (API entrega o site no mesmo endereço; sem domínio por enquanto) |
| H4  | Eu faço os itens 1 a 5 da seção 5 agora, ainda sem contratar nada                    |

## Fontes

- Binance, termos de uso (locais restritos), via relatos da comunidade de
  desenvolvedores: https://dev.binance.vision/t/http-451-error-and-vps-location/14685
- Railway, planos e preços: https://docs.railway.com/pricing/plans
- Railway, regiões: https://docs.railway.com/deployments/regions e
  https://docs.railway.com/railway-metal
- Render, plano grátis: https://render.com/docs/free ; regiões:
  https://render.com/docs/regions ; preço de worker (secundária):
  https://temps.sh/blog/render-pricing-2026
- Oracle, recursos Always Free: https://docs.oracle.com/iaas/Content/FreeTier/resourceref.htm
- Fly.io, preços 2026: https://fly.io/pricing-update/
- Koyeb, instâncias: https://www.koyeb.com/docs/reference/instances
