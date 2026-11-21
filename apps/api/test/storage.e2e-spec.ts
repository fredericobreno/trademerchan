import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module.js';
import {
  MAX_UPLOAD_BYTES,
  StorageService,
} from '../src/core/storage/storage.service.js';

/** Runs against the local SeaweedFS (`pnpm db:up`, `pnpm --filter api s3:setup`). */
describe('file uploads (e2e)', () => {
  let app: INestApplication;
  let storage: StorageService;
  const tenantId = '0195f0a0-0000-7000-8000-00000000000a';

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    storage = app.get(StorageService);
  });

  afterAll(async () => {
    await app.close();
  });

  const upload = async (contentType: string, bytes: number) => {
    const ticket = await storage.createUpload(
      tenantId,
      'PRODUCT_IMAGE',
      contentType,
    );
    const form = new FormData();
    for (const f of ticket.fields) form.append(f.name, f.value);
    form.append(
      'file',
      new Blob([new Uint8Array(bytes)], { type: contentType }),
    );
    const res = await fetch(ticket.url, { method: 'POST', body: form });
    return { ticket, status: res.status };
  };

  it('accepts a small PNG and serves it publicly', async () => {
    const { ticket, status } = await upload('image/png', 1024);
    expect(status).toBeLessThan(300);
    expect(ticket.key).toMatch(
      new RegExp(`^tenants/${tenantId}/product_image/.+\\.png$`),
    );
    const read = await fetch(ticket.publicUrl);
    expect(read.status).toBe(200);
  });

  it('rejects a file above 4 MB at S3', async () => {
    const { status } = await upload('image/jpeg', MAX_UPLOAD_BYTES + 1024);
    expect(status).toBeGreaterThanOrEqual(400);
  });

  it('refuses to sign formats other than JPG and PNG', async () => {
    await expect(
      storage.createUpload(tenantId, 'PRODUCT_IMAGE', 'image/gif'),
    ).rejects.toThrow('Use imagens JPG ou PNG.');
  });

  it('only accepts keys of the same tenant and kind', () => {
    expect(() =>
      storage.assertOwnKey(
        tenantId,
        'PRODUCT_IMAGE',
        'tenants/other/product_image/x.png',
      ),
    ).toThrow('Imagem inválida.');
  });
});
