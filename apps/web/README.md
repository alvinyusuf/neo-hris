---
id: WEB-README
type: engineering-guide
status: draft
owner: orchestrator
tags: [hris]
updated: 2026-12-31
---

# @neo-hris/web

Next.js App Router frontend for Neora (web). See [[TASK-QA-001#Founder acceptance and final CI gate]] for controlled-demo evidence and [[DEVELOPMENT]] for local setup.

## Requirements

- Node.js >= 22 (the project runs on Node 24)
- pnpm 12.9.1

## Commands

Run from this directory (or with `pnpm --filter @neo-hris/web <script>` from the root):

```bash
pnpm dev        # start the development server
pnpm build      # production build
pnpm start      # serve the production build
pnpm lint       # ESLint (next lint)
pnpm typecheck  # TypeScript, no emit
```

Dependencies are installed once at the workspace root by the orchestrator. Do not run `pnpm install` inside this package.

## Design system playground

From the workspace root, start the development server and open
[the NDS playground](http://127.0.0.1:3100/nds-playground).

```sh
pnpm --filter @neo-hris/web dev --hostname 127.0.0.1 --port 3100
pnpm --filter @neo-hris/web exec playwright test --config playwright.nds.config.ts
```

The playground uses synthetic data and runs without the API or database. The
route returns 404 outside development. The Playwright suite starts the
development server if needed and saves screenshots under `test-results/nds`.

Import `components/nds/tokens.css` from the consuming route or layout when
adopting the reusable components. Inter 4.1 is loaded locally, with the upstream
SIL OFL 1.1 notice beside the font. See [[NEORA-DESIGN-SYSTEM-FOUNDATION]].

## Environment

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_API_URL` | Origin of the NestJS API, used by `lib/api.ts`. Public by design; never put secrets in `NEXT_PUBLIC_*`. |

Create `apps/web/.env.local` for local development:

```dotenv
NEXT_PUBLIC_API_URL=http://localhost:3001
```

The port must match the API configuration.

## Historical scaffold structure

This directory map describes the initial Web scaffold.

```
app/
  layout.tsx            root layout (lang="id")
  page.tsx              redirects to /login
  login/page.tsx        placeholder login form (no API call yet)
  (app)/layout.tsx      authenticated shell placeholder
  (app)/employees/      employee list, loading, error, detail placeholders
lib/
  api.ts                thin fetch wrapper + problem+json error mapping
  session.ts            in-memory session placeholder (no web storage)
```

## Historical scaffold limitations

- No authentication guard or API integration yet; screens are placeholders.
- No business rules live in the UI; the backend remains authoritative.
- Permission gating, shared Zod schemas, and the provisioning flow described in
  the frontend architecture are not implemented in this scaffold.

## Change history

| Date | Change | Author |
|---|---|---|
| 2026-12-30 | Updated the product display name under D-059. | orchestrator |
| 2026-12-30 | Labelled the original scaffold map and limitations as historical. | orchestrator |
| 2026-12-31 | Documented the Web design system playground and component tests. | orchestrator |
