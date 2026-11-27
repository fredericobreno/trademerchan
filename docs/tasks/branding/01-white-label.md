# branding/01 · White-label

- **Depends on:** platform/01, foundation/07
- **Prototype:** `apps/prototype/src/pages/company.tsx` (`WhiteLabelPage`), `layout/tenant-theme.tsx`
- **Rules:** [business-rules.md › Modelo do SaaS › White-label](../../business-rules.md#modelo-do-saas), [technical.md › White-label](../../technical.md#white-label)

## Goal

Each tenant shows its own logo, name, colors, favicon and PWA icon, in light and dark mode.

## Scope

- **API:**
  - Public `tenantBranding` query resolved from the subdomain (works before login).
  - `updateBranding` (ADMIN, company context): app name, primary and secondary colors (hex), logo, favicon, PWA icon (upload keys).
  - `GET /manifest.webmanifest` per tenant (name, icons, theme color), served on the tenant subdomain.
  - E-mail layout (`foundation/08`) reads the real branding.
- **Web:**
  - `TenantTheme` from the prototype: CSS variables with OKLCH relative colors for text contrast and dark mode.
  - Favicon and `<title>` set at runtime; login page uses the branding.
  - White-label page with live light/dark preview.

## Acceptance criteria

- [ ] Changing the primary color updates the app without reload for the ADMIN and on next load for others.
- [ ] Text over primary/secondary stays readable for very light and very dark colors (unit test of the color function with sample colors).
- [ ] Manifest returns the tenant name and icons.

## Dependencies to confirm

- None.
