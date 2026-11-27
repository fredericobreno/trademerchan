# foundation/07 · File uploads

- **Depends on:** foundation/04, foundation/06
- **Rules:** [technical.md › Arquivos](../../technical.md#arquivos)

## Goal

Upload images straight to S3 with a presigned POST, validated on both sides.

## Scope

- **API `core/storage`:**
  - S3 client configured from env (`S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, credentials).
  - `createUploadUrl(kind)` mutation: returns the presigned POST (fields + URL) and the object key `tenants/<tenantId>/<kind>/<uuid>.<ext>`.
  - Policy conditions: `content-length-range` up to 4 MB and `Content-Type` in `image/jpeg`, `image/png`.
  - The mutation gets its auth guard in `auth/02`; until then it is only reachable in tests.
  - Public read URL built from a configurable base (CDN in production, SeaweedFS locally).
- **Local:** script that creates the bucket and its public-read policy (`pnpm db:up` follow-up), documented in `technical.md` (removes the note "O bucket ainda não é criado automaticamente").
- **Web `components/image-upload`:** validates format and size, resizes to fit 1680x1050 before upload (canvas), uploads with the presigned POST, shows preview and errors.

## Acceptance criteria

- [ ] Integration test (against SeaweedFS): a 5 MB file and a `.gif` are rejected by S3 itself.
- [ ] A 3000x2000 image is resized before upload.
- [ ] The database stores only the object key.

## Dependencies to confirm

- `@aws-sdk/client-s3`, `@aws-sdk/s3-presigned-post`.
