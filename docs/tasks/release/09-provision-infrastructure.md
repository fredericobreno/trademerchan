# release/09 · Provision the infrastructure

- **Depends on:** the domain chosen
- **Rules:** [technical.md › Produção](../../technical.md#produção)

## Goal

Create the accounts and resources production runs on. Mostly console work; record every value created in the password manager, not in the repository.

## Scope

- **Domain and DNS (Cloudflare):** zone for the domain; API token limited to DNS edit of that zone (for Caddy DNS-01).
- **VPS** (AWS EC2, `us-east-2`), small instance: Docker and the compose plugin, firewall open only on 22, 80 and 443, SSH by key only, unattended security updates, a `deploy` user (first boot: `deploy/vps-init.sh`).
- **Managed Postgres 18** (AWS RDS) in the same region: private network to the VPS, TLS; daily backups and point-in-time recovery on.
- **AWS:**
  - S3 bucket (block public ACLs; public read through CloudFront only), versioning on, CORS allowing `POST` from `https://*.<domain>`;
  - CloudFront distribution for the bucket (Origin Access Control), its URL becomes `S3_PUBLIC_URL`;
  - IAM role of the VPS with `s3:PutObject` on the bucket only (no access keys; the API only signs presigned POSTs).
- **Resend:** verify the sending domain (SPF, DKIM, DMARC records in Cloudflare); create the SMTP API key.
- **GlitchTip (hosted):** organization and two projects (api, web); get both DSNs.
- **GitHub:** a `production` environment with required reviewers; GHCR enabled.

## Acceptance criteria

- [x] `ssh deploy@<vps>` works by key only; `docker compose version` answers. (2026-11-29: password and root logins refused; Docker Compose v5.8.1.)
- [x] From the VPS, `psql` connects to the managed Postgres with the owner user. (2026-11-29: role `trademerchan` with `LOGIN CREATEROLE` and database `trademerchan` owned by it, created as `dbadmin`; `select current_user` answered `trademerchan`.)
- [x] A presigned POST to the bucket works and the object loads from the CloudFront URL. (2026-11-29, from the VPS with its IAM role: 1 KB PNG → 204 and 200 on CloudFront; 5 MB → 400; direct S3 read → 403.)
- [x] Resend shows the domain as verified. (2026-12-05, after the registro.br delegation to Cloudflare was published.)

## Notes

- Created by the AWS CLI on 2026-11-29 in account `trademerchan` (member of the user's AWS Organization), all tagged `Project=trademerchan`:
  - security groups `trademerchan-vps` (22, 80, 443 TCP/UDP) and `trademerchan-db` (5432 from the VPS group only);
  - EC2 `trademerchan-vps` (`t3.micro`, Ubuntu 24.04, 20 GB gp3 encrypted, CPU credits `standard`, IMDSv2 with hop limit 2) with an Elastic IP and the SSH key pair `trademerchan-admin`;
  - IAM role and instance profile `trademerchan-vps`;
  - RDS `trademerchan-db` (PostgreSQL 18.6, `db.t4g.micro`, 20 GB gp3 up to 50 GB, encrypted, not public, deletion protection, admin `dbadmin` with the password in Secrets Manager);
  - S3 bucket `trademerchan-uploads-<account id>` and a CloudFront distribution with Origin Access Control (price class All, for edges in Brazil).
- The account is on the AWS Free plan: RDS backups are capped at 1 day of retention. After upgrading to the paid plan (before go-live), raise it to 7 days.
- The VPS is a `t3.micro` (1 GB + 2 GB swap) to keep the cost low; if memory gets tight, stop it and change the type to `t3.small`.
- Domain: `trademerchanbr.com.br` (registro.br), DNS on Cloudflare (zone on the Free plan, nameservers `aiden`/`rita.ns.cloudflare.com`). Records: `A *` to the VPS Elastic IP (DNS only); the zone came with null MX, `v=spf1 -all` and DMARC `p=reject` on the root, kept because Resend signs with DKIM on the root domain (DMARC aligns on DKIM) and uses `send.` for the return path.
- Cloudflare API token for Caddy: `DNS: Edit` on the `trademerchanbr.com.br` zone only, no expiry; kept in the password manager.
- Resend: domain in São Paulo (`sa-east-1`), click and open tracking off. Records `resend._domainkey` (TXT, DKIM), `rsend` and `send` (CNAME). SMTP API key `trademerchan-production-smtp` (sending access, this domain only), created after the domain was verified: a pending domain cannot be picked as the key's scope.
- GlitchTip (hosted, US server, Free plan with 1,000 events/month): organization `TradeMerchan`, team `trademerchan`, projects `api` (Node.js) and `web` (React). The DSNs point at `app.glitchtip.com`, already in `CSP_CONNECT_SRC`; the api DSN goes to `api.env` (`SENTRY_DSN`), the web DSN to the GitHub variable `VITE_SENTRY_DSN`.
- The presigned POST with `content-length-range` is what limits uploads to 4 MB; AWS S3 supports it. Do not swap S3 for a provider without presigned POST.
