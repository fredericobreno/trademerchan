# release/13 · Go-live

- **Depends on:** release/12

## Goal

Put the first company in production with its real data.

## Scope

1. **SUPER_ADMIN:** on the VPS, `docker compose run --rm api node dist/scripts/create-super-admin.js --name "<name>" --email <e-mail>` (password asked on the terminal).
2. **Smoke test** on a throwaway company (`teste`), then delete it (soft delete):
   - create the company and its ADMIN on `admin.<domain>`; open the first access e-mail and set the password;
   - white-label with logo, colors and PWA icon; image upload of a brand;
   - branch, client, product, stock entry; an order created, approved, delivered; real time in the BACK_OFFICE list;
   - push on Android Chrome and on iPhone with the PWA installed (iOS 16.4+);
   - an order created offline and synced.
3. **Real company:** create it with the agreed subdomain and its ADMIN(s).
4. **Data:** the ADMIN downloads the template, fills it with the current spreadsheet data and imports it; fix the reported errors until it goes through.
5. **White-label** of the real company.
6. **Operators:** install the PWA on each phone, log in, allow notifications.
7. **First week:** watch GlitchTip, the uptime monitor and the logs daily; keep a list of issues.

## Acceptance criteria

- [ ] Every smoke test item passed and is checked off here with the date.
- [ ] The real company's data is imported and its users received the first access e-mail.
- [ ] One week without unresolved GlitchTip errors.
