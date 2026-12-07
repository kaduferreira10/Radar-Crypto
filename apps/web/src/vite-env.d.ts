/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** URL pública da API (ex.: https://api.exemplo.com). Não é segredo. */
  readonly VITE_API_BASE_URL?: string;
  /** "1" = build de demonstração, lendo uma foto dos dados em arquivos. */
  readonly VITE_SNAPSHOT?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
