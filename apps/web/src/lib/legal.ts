/**
 * Dados do responsável pelo site, usados nos Termos de uso e na Política de
 * privacidade. Enquanto algum campo começar com "[preencher", as duas páginas
 * mostram uma faixa de rascunho.
 *
 * Os textos foram redigidos como modelo e NÃO são parecer jurídico: revise com
 * um advogado antes de cobrar, criar contas ou ligar pixels de anúncios.
 */
export const LEGAL = {
  /** Nome completo (pessoa física) ou razão social (empresa). */
  controller: '[preencher: nome ou razão social]',
  /** CPF ou CNPJ. */
  document: '[preencher: CPF ou CNPJ]',
  /** Canal para dúvidas e pedidos de titulares (LGPD, art. 41). */
  email: '[preencher: e-mail de contato]',
  /** Data da versão em vigor dos dois documentos. */
  updatedAt: '09/12/2026',
} as const;

export function legalIsDraft(): boolean {
  return Object.values(LEGAL).some((v) => v.startsWith('[preencher'));
}
