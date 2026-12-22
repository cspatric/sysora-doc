interface ImportMetaEnv {
  readonly VITE_MCP_URL?: string
  readonly VITE_SITE_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
