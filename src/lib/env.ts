import { z } from "zod";

/**
 * Validated environment variables. Importing this module triggers Zod parsing
 * and will throw at startup if any required value is missing or malformed.
 *
 * Client-safe values must be prefixed with `NEXT_PUBLIC_` and are validated in
 * the `clientSchema`. Server-only values are validated in the `serverSchema`
 * and are not exposed to the browser bundle.
 */
const clientSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
});

const serverSchema = z.object({
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  R2_ACCESS_KEY: z.string().min(1),
  R2_SECRET_KEY: z.string().min(1),
  R2_BUCKET_NAME: z.string().min(1),
  R2_ENDPOINT: z.string().url(),
  RESEND_API_KEY: z.string().min(1),
});

const isServer = typeof window === "undefined";

const clientEnv = clientSchema.parse({
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
});

const serverEnv = isServer
  ? serverSchema.parse({
      SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
      R2_ACCESS_KEY: process.env.R2_ACCESS_KEY,
      R2_SECRET_KEY: process.env.R2_SECRET_KEY,
      R2_BUCKET_NAME: process.env.R2_BUCKET_NAME,
      R2_ENDPOINT: process.env.R2_ENDPOINT,
      RESEND_API_KEY: process.env.RESEND_API_KEY,
    })
  : ({} as z.infer<typeof serverSchema>);

export const env = { ...clientEnv, ...serverEnv };
