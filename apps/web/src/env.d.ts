/// <reference types="astro/client" />

interface ImportMetaEnv {
  readonly PUBLIC_SUPABASE_URL: string;
  readonly PUBLIC_SUPABASE_ANON_KEY: string;
}

// Worker bindings at request time (provided by the Cloudflare runtime; see src/server/runtime.ts).
declare module 'cloudflare:workers' {
  export const env: Record<string, unknown>;
}
