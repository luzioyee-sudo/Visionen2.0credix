# APEX Finance Dashboard

A macOS-inspired personal finance web app for tracking income, expenses, and generating financial reports.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/apex-dashboard run dev` — run the frontend (port from `$PORT`)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string, `SESSION_SECRET` — session signing

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite, Tailwind CSS v4, wouter (routing), Recharts (charts), shadcn/ui
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Auth: Replit Auth (OpenID Connect + PKCE), session-based via PostgreSQL sessions table
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — source-of-truth API contract
- `lib/api-client-react/src/generated/` — generated React Query hooks
- `lib/api-zod/src/generated/` — generated Zod schemas
- `lib/db/src/schema/auth.ts` — users + sessions tables
- `lib/db/src/schema/transactions.ts` — transactions table
- `artifacts/api-server/src/routes/` — all API route handlers
- `artifacts/apex-dashboard/src/pages/` — all frontend pages
- `artifacts/apex-dashboard/src/components/layout/` — sidebar + layout
- `artifacts/apex-dashboard/src/lib/theme.tsx` — dark/light mode context

## Architecture decisions

- Contract-first API: OpenAPI spec drives all types, hooks, and Zod validators — never edit generated files
- Session auth stored in PostgreSQL `sessions` table (not JWT); `SESSION_SECRET` signs cookies
- Transactions `amount` stored as numeric string in DB, converted to JS `number` on read
- `useAuth()` from `@workspace/replit-auth-web` handles auth state; do NOT use generated API hooks for auth
- All protected routes redirect to `/` if unauthenticated via `ProtectedRoute` wrapper

## Product

- Landing page with sign-in flow (Replit OAuth)
- Dashboard: stat cards (income, expenses, net profit, count), monthly area chart, category bar chart, recent transactions
- Transactions: full list with search/filter, inline edit, delete
- Add Transaction: form with type toggle, description, amount, category, date
- Reports: date-range financial reports with income statement and trend charts
- Profile: view/edit name, email, bio with avatar
- Settings: dark/light mode toggle, account info
- Sidebar: macOS traffic-light dots, collapsible, dark/light mode toggle, user info

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- Always run `pnpm --filter @workspace/api-spec run codegen` after editing `openapi.yaml`
- Always run `pnpm --filter @workspace/db run push` after editing schema files in `lib/db/src/schema/`
- The `bio` column was added to `usersTable` after initial migration — always push schema before running
- Do NOT add leaf workspace packages to root `tsconfig.json` references (libs only)

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
- See the `replit-auth` skill for auth setup details
