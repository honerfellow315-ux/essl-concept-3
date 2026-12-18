import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Runtime guard: this module holds the service-role key and must never run in a browser.
if (typeof window !== "undefined") {
  throw new Error(
    "src/lib/supabase/server.ts is server-only and must not be imported from browser code.",
  );
}

type EnvBag = Record<string, string | undefined>;

function readEnv(name: string): string | undefined {
  const fromProcess = typeof process !== "undefined" ? (process.env as EnvBag)[name] : undefined;
  if (fromProcess) return fromProcess;
  const meta = import.meta as ImportMeta & { env?: EnvBag };
  return meta.env?.[name];
}

let cached: SupabaseClient | undefined;

/** Service-role client. Bypasses RLS, so only call it from server functions after authorising the caller. */
export function getServiceClient(): SupabaseClient {
  if (cached) return cached;

  const url = readEnv("VITE_SUPABASE_URL") ?? readEnv("SUPABASE_URL");
  const serviceKey = readEnv("SUPABASE_SERVICE_ROLE_KEY");

  if (!url || !serviceKey) {
    throw new Error(
      "Missing server Supabase configuration. Set VITE_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY on the server.",
    );
  }

  cached = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return cached;
}
