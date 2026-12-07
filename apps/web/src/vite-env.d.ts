/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** URL pública da API (ex.: https://api.exemplo.com). Não é segredo. */
  readonly VITE_API_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
