# foundation/06 · Web bootstrap

- **Depends on:** foundation/01
- **Prototype:** `apps/prototype/src/components/ui/*`, `index.css`, `components.json`, `layout/app-shell.tsx`, `layout/nav.ts`, `layout/tenant-theme.tsx`, `components/common.tsx`, `components/reason-dialog.tsx`, `lib/*`
- **Rules:** [technical.md › Apps cliente](../../technical.md#apps-cliente), [technical.md › Estrutura de pastas](../../technical.md#estrutura-de-pastas)

## Goal

Turn `apps/web` into the real app shell, reusing the validated UI base of the prototype, organized by feature.

## Scope

- Tailwind v4, shadcn (`components.json`, same style as the prototype) and the converted `components/ui/*` (arrow functions).
- `src/app/`: providers (theme, tooltip, Apollo, toasts), router (`react-router`), `AppShell` with sidebar, mobile bottom nav for OPERATOR, user menu, branch switcher placeholder, offline banner placeholder.
- `src/components/`: `PageHeader`, `StatusBadge`, `ActiveBadge`, `ScopeBadge`, `Stat`, `ReasonDialog`, `CrudPage`.
- `src/lib/`: Apollo Client (`/graphql` on the same origin, error link that shows toasts and maps `VALIDATION_FAILED` to form fields), pt-BR formatters, `cn`.
- `src/features/`: empty folders per feature with `routes.tsx` registered in the router.
- Vite dev proxy: `/graphql` (HTTP + WebSocket) to the API. Dev server reachable at `*.localhost:5173`.
- Remove the prototype-only pieces: mock store, persona panel.

## Acceptance criteria

- [ ] `pnpm --filter web dev` opens the shell at `aurora.localhost:5173` with light/dark theme.
- [ ] Layout works at 375 px and desktop widths.
- [ ] `tsc -b`, Biome and `vite build` pass.

## Dependencies to confirm

- The ones already used by the prototype: `tailwindcss`, `@tailwindcss/vite`, shadcn/radix packages, `cn`, `lucide-react`, `react-router`, `next-themes`, `sonner`, `@fontsource-variable/geist`; plus `@apollo/client` and `graphql`.
