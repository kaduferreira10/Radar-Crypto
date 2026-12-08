/**
 * Tira uma "foto" da API real para o build de demonstração (VITE_SNAPSHOT=1).
 * Grava exatamente as respostas da API, sem alterar nenhum valor, mais um
 * arquivo com o horário da foto. Uso:
 *
 *   tsx scripts/snapshot.ts <URL da API> <pasta de saída>
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { snapshotFile } from '../src/lib/snapshot-path.ts';

const [base = 'http://localhost:3000', out = 'dist-demo'] = process.argv.slice(2);
const STRATEGIES = ['DAY_TRADE', 'SWING_TRADE', 'POSITION_TRADE'] as const;

async function save(path: string): Promise<unknown> {
  const res = await fetch(`${base}${path}`);
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  const body: unknown = await res.json();
  const file = join(out, snapshotFile(path));
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(body));
  return body;
}

const meta = (await save('/v1/meta')) as {
  strategies: { id: string; principal: string }[];
};
const symbols = new Set<string>();
// Os mesmos caminhos que api.radar pede: cripto sem parâmetro, ações com assetClass.
for (const s of STRATEGIES) {
  for (const path of [
    `/v1/radar?strategy=${s}`,
    `/v1/radar?strategy=${s}&assetClass=TOKENIZED_STOCK`,
  ]) {
    const radar = (await save(path)) as { items: { symbol: string }[] };
    for (const item of radar.items) symbols.add(item.symbol);
  }
}
// Os mesmos parâmetros que a página do ativo pede (asset.tsx).
for (const symbol of symbols) {
  await save(`/v1/assets/${symbol}`);
  for (const s of STRATEGIES) await save(`/v1/assets/${symbol}/history?strategy=${s}&limit=500`);
  for (const { principal } of meta.strategies)
    await save(`/v1/assets/${symbol}/candles?interval=${principal}&limit=600`);
}
const info = { takenAt: new Date().toISOString(), symbols: symbols.size };
await writeFile(join(out, snapshotFile('/v1/snapshot-info')), JSON.stringify(info));
process.stdout.write(`foto gravada: ${symbols.size} ativos em ${out}\n`);
