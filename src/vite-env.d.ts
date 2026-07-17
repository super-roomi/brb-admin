/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL of the backend API for a deployed admin (e.g. https://host). */
  readonly VITE_API_BASE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
