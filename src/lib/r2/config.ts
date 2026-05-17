/**
 * Lightweight check that R2 env vars are present without triggering the
 * strict env validator. Used by upload API routes so the feature can
 * gracefully no-op when R2 isn't configured (instead of crashing the server).
 */
export function r2IsConfigured(): boolean {
  return Boolean(
    process.env.R2_ACCESS_KEY &&
    process.env.R2_SECRET_KEY &&
    process.env.R2_BUCKET_NAME &&
    process.env.R2_ENDPOINT,
  );
}
