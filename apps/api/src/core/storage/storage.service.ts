import { randomUUID } from 'node:crypto';
import { S3Client } from '@aws-sdk/client-s3';
import { createPresignedPost } from '@aws-sdk/s3-presigned-post';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { validationFailed } from '../graphql/errors.js';

export const UPLOAD_KINDS = [
  'BRAND_IMAGE',
  'PRODUCT_IMAGE',
  'TENANT_LOGO',
  'TENANT_FAVICON',
  'TENANT_PWA_ICON',
] as const;

export type UploadKind = (typeof UPLOAD_KINDS)[number];

export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
};

export type UploadTicket = {
  url: string;
  fields: { name: string; value: string }[];
  key: string;
  publicUrl: string;
};

@Injectable()
export class StorageService {
  private readonly client: S3Client;
  private readonly bucket: string;
  private readonly publicUrl: string;

  constructor(config: ConfigService) {
    const accessKeyId = config.get<string>('AWS_ACCESS_KEY_ID');
    const secretAccessKey = config.get<string>('AWS_SECRET_ACCESS_KEY');
    const endpoint = config.get<string>('S3_ENDPOINT');
    this.client = new S3Client({
      endpoint,
      region: config.getOrThrow<string>('S3_REGION'),
      forcePathStyle: true,
      // Explicit keys win. Without them: anonymous for a local S3 (endpoint
      // set), else the AWS default chain (the IAM role of the VPS).
      ...(accessKeyId && secretAccessKey
        ? { credentials: { accessKeyId, secretAccessKey } }
        : endpoint
          ? {
              credentials: {
                accessKeyId: 'anonymous',
                secretAccessKey: 'anonymous',
              },
            }
          : {}),
    });
    this.bucket = config.getOrThrow<string>('S3_BUCKET');
    this.publicUrl = config
      .getOrThrow<string>('S3_PUBLIC_URL')
      .replace(/\/$/, '');
  }

  /** Public URL of an object key, or null. */
  url(key: string | null | undefined) {
    return key ? `${this.publicUrl}/${key}` : null;
  }

  /**
   * Presigned POST limited to 4 MB and to the given image type. S3 itself
   * rejects files outside the policy.
   */
  async createUpload(
    tenantId: string,
    kind: UploadKind,
    contentType: string,
  ): Promise<UploadTicket> {
    const ext = EXTENSIONS[contentType];
    if (!ext) {
      throw validationFailed([
        { path: 'contentType', message: 'Use imagens JPG ou PNG.' },
      ]);
    }
    const key = `tenants/${tenantId}/${kind.toLowerCase()}/${randomUUID()}.${ext}`;
    const post = await createPresignedPost(this.client, {
      Bucket: this.bucket,
      Key: key,
      Conditions: [
        ['content-length-range', 1, MAX_UPLOAD_BYTES],
        ['eq', '$Content-Type', contentType],
      ],
      Fields: { 'Content-Type': contentType },
      Expires: 300,
    });
    return {
      url: post.url,
      fields: Object.entries(post.fields).map(([name, value]) => ({
        name,
        value,
      })),
      key,
      publicUrl: `${this.publicUrl}/${key}`,
    };
  }

  /** Accepts only keys this tenant uploaded. */
  assertOwnKey(tenantId: string, kind: UploadKind, key: string) {
    if (!key.startsWith(`tenants/${tenantId}/${kind.toLowerCase()}/`)) {
      throw validationFailed([
        { path: 'imageKey', message: 'Imagem inválida.' },
      ]);
    }
  }
}
