import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { stubApi, syntheticMeta } from '../testing/fixtures.ts';
import { renderAt } from '../testing/render.tsx';

describe('Metodologia', () => {
  it('lê pesos, limiares, versão e hash de /v1/meta', async () => {
    stubApi({ '/v1/meta': () => ({ body: syntheticMeta(new Date().toISOString()) }) });
    renderAt('/metodologia');
    expect(await screen.findByText('O que o score é e o que não é')).toBeTruthy();
    expect(screen.getByText(/Não é previsão nem probabilidade de alta/)).toBeTruthy();
    expect(screen.getByText(/Positivo com score ≥ 30/)).toBeTruthy();
    expect(screen.getByText(/Abaixo de 60% não há leitura/)).toBeTruthy();
    expect(screen.getByText(`Hash da configuração (SHA-256): ${'f'.repeat(64)}`)).toBeTruthy();
    // Regras de seleção (números de @cryptoradar/core, conferidos com os critérios reais).
    expect(screen.getByText('Quais ativos entram no radar')).toBeTruthy();
    expect(screen.getByText(/Critérios v2\.2\.0/)).toBeTruthy();
    expect(screen.getByText(/Critérios v1\.1\.0/)).toBeTruthy();
    expect(screen.getByText(/tira o ativo por 90 dias/)).toBeTruthy();
  });
});
