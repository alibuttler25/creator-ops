import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

import { env } from "@/lib/env";
import { getR2Client } from "@/lib/r2/client";

const DEFAULT_EXPIRES_IN_SECONDS = 60 * 10; // 10 minutes

export async function presignUpload(params: {
  key: string;
  contentType: string;
  expiresIn?: number;
}) {
  const command = new PutObjectCommand({
    Bucket: env.R2_BUCKET_NAME,
    Key: params.key,
    ContentType: params.contentType,
  });

  return getSignedUrl(getR2Client(), command, {
    expiresIn: params.expiresIn ?? DEFAULT_EXPIRES_IN_SECONDS,
  });
}

export async function presignDownload(params: { key: string; expiresIn?: number }) {
  const command = new GetObjectCommand({
    Bucket: env.R2_BUCKET_NAME,
    Key: params.key,
  });

  return getSignedUrl(getR2Client(), command, {
    expiresIn: params.expiresIn ?? DEFAULT_EXPIRES_IN_SECONDS,
  });
}
