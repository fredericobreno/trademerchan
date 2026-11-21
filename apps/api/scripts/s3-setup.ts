/**
 * Creates the bucket with public read and CORS for browser uploads.
 * Idempotent. Usage: pnpm --filter api s3:setup
 */
import 'dotenv/config';
import {
  CreateBucketCommand,
  HeadBucketCommand,
  PutBucketCorsCommand,
  PutBucketPolicyCommand,
  S3Client,
} from '@aws-sdk/client-s3';

const bucket = process.env.S3_BUCKET ?? 'trademerchan';
const accessKeyId = process.env.AWS_ACCESS_KEY_ID ?? 'anonymous';
const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY ?? 'anonymous';

const client = new S3Client({
  endpoint: process.env.S3_ENDPOINT,
  region: process.env.S3_REGION ?? 'us-east-1',
  forcePathStyle: true,
  credentials: { accessKeyId, secretAccessKey },
});

const tryStep = async (label: string, fn: () => Promise<unknown>) => {
  try {
    await fn();
    console.log(`${label}: ok`);
  } catch (error) {
    console.warn(
      `${label}: ${(error as Error).name} ${(error as Error).message}`,
    );
  }
};

const exists = await client
  .send(new HeadBucketCommand({ Bucket: bucket }))
  .then(() => true)
  .catch(() => false);
if (!exists) {
  await client.send(new CreateBucketCommand({ Bucket: bucket }));
  console.log(`Created bucket ${bucket}`);
}

await tryStep('Public read policy', () =>
  client.send(
    new PutBucketPolicyCommand({
      Bucket: bucket,
      Policy: JSON.stringify({
        Version: '2012-10-17',
        Statement: [
          {
            Effect: 'Allow',
            Principal: '*',
            Action: ['s3:GetObject'],
            Resource: [`arn:aws:s3:::${bucket}/*`],
          },
        ],
      }),
    }),
  ),
);

await tryStep('CORS', () =>
  client.send(
    new PutBucketCorsCommand({
      Bucket: bucket,
      CORSConfiguration: {
        CORSRules: [
          {
            AllowedOrigins: ['*'],
            AllowedMethods: ['GET', 'POST'],
            AllowedHeaders: ['*'],
            MaxAgeSeconds: 3600,
          },
        ],
      },
    }),
  ),
);
