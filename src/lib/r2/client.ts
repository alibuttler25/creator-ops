import { S3Client } from "@aws-sdk/client-s3";

import { env } from "@/lib/env";

/**
 * Cloudflare R2 client (S3-compatible). Server-only — never import from a
 * client component. Used exclusively for temporary upload handoffs; persisted
 * media should live in Supabase Storage.
 */
let cached: S3Client | null = null;

export function getR2Client(): S3Client {
  if (cached) return cached;

  cached = new S3Client({
    region: "auto",
    endpoint: env.R2_ENDPOINT,
    credentials: {
      accessKeyId: env.R2_ACCESS_KEY,
      secretAccessKey: env.R2_SECRET_KEY,
    },
  });

  return cached;
}
