# Termos de uso, privacidade e enquadramento informativo

> **Não é parecer jurídico.** Os textos e as regras abaixo foram redigidos como
> modelo e orientação geral. Revise com um advogado antes de cobrar, criar
> contas de usuário ou ligar pixels de anúncios.

## Antes de publicar

Preencha em `apps/web/src/lib/legal.ts`:

- `controller`: nome completo ou razão social do responsável;
- `document`: CPF ou CNPJ;
- `email`: canal de contato e de pedidos de titulares (LGPD, art. 41).

Enquanto algum campo começar com "[preencher", `/termos` e `/privacidade`
mostram uma faixa de rascunho.

## O que os documentos cobrem

- **Termos de uso** (`/termos`): natureza informativa (não é recomendação,
  consultoria nem análise de valores mobiliários), riscos, dados de terceiros,
  uso permitido, planos pagos futuros (o que se vende são recursos; direito de
  arrependimento de 7 dias, CDC art. 49), propriedade intelectual,
  responsabilidade, lei brasileira e foro do consumidor.
- **Política de privacidade** (`/privacidade`): o que o site trata hoje
  (preferências só no navegador, registros técnicos de hospedagem, cookie de
  sessão da área admin, contato), cookies e pixels só com consentimento prévio,
  contas e pagamentos futuros, compartilhamento, transferência internacional
  (art. 33), retenção, direitos do titular (art. 18), segurança e menores.

## Quando atualizar

Atualize os dois documentos (e `updatedAt`) **antes** de:

- ligar Google Analytics, Meta Pixel ou qualquer medição de audiência: liste as
  ferramentas e implemente um aviso de consentimento que permita recusar;
- criar contas de usuário ou cobrança: nomeie o intermediário de pagamento;
- trocar a hospedagem para um país não citado.

## Regras de linguagem do produto (redução de risco CVM)

- Mostrar dados e métricas; a leitura do score é Positivo/Negativo/Neutro,
  sem "alta/baixa" como leitura e sem setas de direção.
- Usar "dados" e "monitoramento", nunca "sinais" ou "oportunidades", também em
  anúncios.
- Sem ranking ou "destaques" de ativos por leitura.
- Cobrar só por recursos (histórico, exportação, alertas configurados pelo
  usuário, API).
- Aviso informativo visível no topo das páginas de dados e no rodapé.
