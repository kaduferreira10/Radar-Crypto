# Foto dos dados para a demonstração (GitHub Pages)

`snapshot/` guarda as respostas da API **real** (Binance Spot, dados do banco
local) exatamente como vieram, gravadas por `scripts/snapshot.ts`. Não é dado
ao vivo: o site mostra no topo o horário da foto e avisa que ela não se atualiza.
Sem derivativos (Futures indisponível no ambiente onde a foto foi tirada).
Inclui a seção de ações tokenizadas (`radar_..._assetClass_TOKENIZED_STOCK.json`).

Para atualizar: com a API local rodando, rode o script de snapshot apontando
para uma pasta temporária e copie a subpasta `snapshot/` para cá.
