/**
 * Identidade da marca: fonte única do nome comercial. Interfaces, metadados,
 * manifest e login leem daqui. Identificadores técnicos (pacotes @cryptoradar/*,
 * schema "cryptoradar" do banco, chaves do navegador, nomes de conexão) NÃO
 * seguem o nome comercial e não devem mudar junto: ver docs/brand.md.
 */
export const BRAND = {
  /** Escrita oficial (logotipo, títulos, metadados). */
  name: 'CRYPTK',
  /** Forma em texto corrido, quando a caixa-alta pesar demais. */
  displayName: 'Cryptk',
  /** Nome curto (ícone na tela inicial). */
  shortName: 'CRYPTK',
  description: 'Plataforma de inteligência e análise de criptoativos.',
  /** Cor de destaque (Emerald), usada no ícone e no manifest. */
  themeColor: '#087F5B',
  backgroundColor: '#F5F7F6',
  /** Nome anterior: aceito só onde há compatibilidade com dados já gravados. */
  formerName: 'CryptoRadar',
} as const;

/** Frase de apresentação para metadados (SEO e compartilhamento). */
export const BRAND_META_DESCRIPTION =
  `${BRAND.name}: ${BRAND.description.charAt(0).toLowerCase()}${BRAND.description.slice(1, -1)}, ` +
  'com alinhamento de evidências técnicas da Binance Spot. Conteúdo informativo; não é recomendação de investimento.';
