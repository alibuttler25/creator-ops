import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

import { env } from "@/lib/env";
import type { Database } from "@/types/database";

/**
 * Browser-side Supabase client. Use inside Client Components / hooks.
 * Reads `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`
 * (validated in `src/lib/env.ts`).
 *
 * The cast normalises the generic signature: `@supabase/ssr` returns the
 * legacy `SupabaseClient<Database, SchemaName, Schema>` shape, while the
 * current `@supabase/supabase-js` uses `SupabaseClient<Database, ...>` with
 * a different generic ordering. The runtime client is identical.
 */
export function createClient(): SupabaseClient<Database> {
  return createBrowserClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  ) as unknown as SupabaseClient<Database>;
}
