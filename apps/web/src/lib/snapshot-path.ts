/**
 * Nome do arquivo da foto (modo demonstração) para um caminho da API. Usado pelo
 * app e pelo script que tira a foto, por isso não depende do Vite.
 */
export function snapshotFile(path: string): string {
  return `snapshot/${path.replace(/^\/v1\//, '').replace(/[^A-Za-z0-9]+/g, '_')}.json`;
}
