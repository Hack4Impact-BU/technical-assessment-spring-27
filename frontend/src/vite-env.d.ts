// vite-env.d.ts — a TypeScript "declaration file" (.d.ts = types only, no runtime code).
// It tells TypeScript which environment variables exist, so that
// import.meta.env.VITE_MBTA_API_KEY gets autocomplete and type checking.

interface ImportMetaEnv {
  readonly VITE_MBTA_API_KEY?: string // "?" = optional: the app must still work if it's missing
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
