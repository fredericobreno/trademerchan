# release/09 · Provision the infrastructure

- **Depends on:** the domain chosen
- **Rules:** [technical.md › Produção](../../technical.md#produção)

## Goal

Create the accounts and resources production runs on. Mostly console work; record every value created in the password manager, not in the repository.

## Scope

- **Domain and DNS (Cloudflare):** zone for the domain; API token limited to DNS edit of that zone (for Caddy DNS-01).
- **VPS** (Hetzner or DigitalOcean), small instance in a region close to the users: Docker and the compose plugin, firewall open only on 22, 80 and 443, SSH by key only, unattended security updates, a `deploy` user.
- **Managed Postgres 18** in the same region: private network to the VPS when available, otherwise TLS plus an IP allowlist; daily backups and point-in-time recovery on.
- **AWS:**
  - S3 bucket (block public ACLs; public read through CloudFront only), versioning on, CORS allowing `POST` from `https://*.<domain>`;
  - CloudFront distribution for the bucket (Origin Access Control), its URL becomes `S3_PUBLIC_URL`;
  - IAM user for the API with `s3:PutObject`/`s3:GetObject` on the bucket only.
- **Resend:** verify the sending domain (SPF, DKIM, DMARC records in Cloudflare); create the SMTP API key.
- **GlitchTip (hosted):** organization and two projects (api, web); get both DSNs.
- **GitHub:** a `production` environment with required reviewers; GHCR enabled.

## Acceptance criteria

- [ ] `ssh deploy@<vps>` works by key only; `docker compose version` answers.
- [ ] From the VPS, `psql` connects to the managed Postgres with the owner user.
- [ ] A presigned POST to the bucket works and the object loads from the CloudFront URL.
- [ ] Resend shows the domain as verified.

## Notes

- The presigned POST with `content-length-range` is what limits uploads to 4 MB; AWS S3 supports it. Do not swap S3 for a provider without presigned POST.
