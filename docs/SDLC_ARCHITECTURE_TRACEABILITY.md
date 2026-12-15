# ClientPortal — Unified SDLC Architecture & RE Traceability Blueprint

**Project:** ClientPortal: Lightweight White-Label Client Hub for Freelancers (`PTUT-24-ST-055`)  
**Repository Baseline:** `https://github.com/Abdul-Monim/ClientPortal` (Vercel Deployment: `https://client-portal-three-bay.vercel.app/`)  
**Academic Documentation Companion:** `Brain/01_Projects/fyp_monim` (`https://github.com/Abdul-Monim/FYP-1`)

---

## 1. End-to-End SDLC Flow (RE -> Maintenance)

This document aligns formal Requirements Engineering (`BRD` / `SRS`) directly with the production Next.js 15 implementation, security boundaries, QA gates, and deployment operations.

### 1.1 Business Objectives -> System Implementation Matrix

| Business Objective | Requirement & Constraint | Implemented Code Module | Verification Coverage |
|:---|:---|:---|:---|
| **BO-1: Centralized Hubs** | Dedicated white-label hub at `/p/[studio]/[project]` and custom domains `/p/_domain/[host]` | `src/middleware.ts`, `src/app/p/[studio]/[project]/page.tsx` | SSR + custom domain rewriting |
| **BO-2: Weighted Milestones** | Deterministic milestone weight calculation (`sum <= 100%`, completed weight pct) | `src/domain/milestones.ts`, `src/app/api/v1/projects/[id]/milestones/route.ts` | `tests/domain/milestones.test.ts` |
| **BO-3: Formal Approval FSM** | Explicit 3-state transition graph (`in_review -> changes_requested / approved`) + audit trail | `src/domain/state-machines.ts`, `src/app/api/portal/deliverables/[id]/decision/route.ts` | `tests/domain/state-machines.test.ts` |
| **BO-4: Integer-Cents Billing** | Exact cents ledger (`subtotalCents`, `taxBps`, `totalCents`) + Stripe + native PDF receipt | `src/domain/money.ts`, `src/infrastructure/billing/pdf-invoice.ts`, `stripe.ts` | `tests/domain/money.test.ts`, `pdf-invoice.test.ts`, `invoice-settlement.test.ts` |
| **BO-5: White-Label Identity** | Studio branding, adaptive light/dark SVG mark, WCAG AA contrast tokens | `src/domain/theme.ts`, `src/components/dashboard/BrandingStudio.tsx` | `tests/domain/theme.test.ts` |
| **BO-6: Zero-Cost TCO ($0/mo)** | Vercel Hobby + Supabase Free + Cloudinary Free + Resend Free | `src/infrastructure/config/env.ts`, `supabase/migrations/0001_initial_schema.sql` | `GET /api/v1/health` probe |
| **BO-7: Operational Guardrails** | Max `10` active portals per studio; `50 MB` cloud asset cap / `5 MB` local fallback | `src/infrastructure/config/dev-accounts.ts`, `sandbox-repository.ts`, `supabase-repository.ts` | `tests/repositories/sandbox-repository.test.ts` |

---

## 2. Clean Multi-Tenant State & Dev Testing Isolation

1. **Zero Dummy Data Leakage for Real Users:**
   - Every newly signed-up freelancer account (whether via Supabase Auth or local repository fallback) initializes with an isolated, completely **empty studio** (`0` projects, `0` milestones, `0` deliverables, `0` invoices), presenting guided `FreshStartOnboarding`.
2. **Single Dedicated Dev Testing Accounts (Gated):**
   - **Dev Freelancer Account (1):** `dev@clientportal.local` (password-verified in `loginFreelancer`, disabled when `ENABLE_DEV_TEST_ACCOUNT=false` in production).
   - **Dev Client Portal (1):** `/p/dev-studio/client-hub-demo` (passcode: `client-dev-2026`).
   - All other accounts start empty with real user-created data only.

---

## 3. Security & Authorization Controls

- **Signed Session Cookies:** Both client passcode cookies (`cp_portal_<projectId>`) and freelancer session cookies (`cp_freelancer_session`) use HMAC-SHA256 signatures verified via `timingSafeEqual` (`src/infrastructure/security/session-cookie.ts`). Production runtime rejects missing `PORTAL_SESSION_SECRET`.
- **Per-Project Scrypt Passcodes & Revocation:** Client passcodes are hashed with `scrypt` + per-project salt (`src/infrastructure/security/passcode.ts`). Rotating a project passcode increments `passcodeVersion` and immediately invalidates all previously issued client cookies.
- **Cross-Tenant Ownership Enforcement:** Every API route handler (`/api/v1/projects/[id]/*`, `/api/v1/invoices`, `/api/invoices/[id]/pdf`, `/api/portal/*`) and every Server Action in `src/services/studio-actions.ts` verifies `studio.ownerUserId === freelancer.id` via `src/services/ownership.ts`.

---

## 4. Deployment & Maintenance Runbook

1. **Database Schema Migration:** Apply `supabase/migrations/0001_initial_schema.sql` in Supabase SQL Editor (`10` tables + RLS policies).
2. **Required Vercel Production Environment Variables:**
   - `NEXT_PUBLIC_APP_URL=https://client-portal-three-bay.vercel.app`
   - `NEXT_PUBLIC_APP_DOMAIN=client-portal-three-bay.vercel.app`
   - `PORTAL_STORAGE_MODE=cloud`
   - `ENABLE_DEV_TEST_ACCOUNT=false` (or `"true"` only for evaluation walkthroughs)
   - `PORTAL_SESSION_SECRET=<random-32+-char-hex>`
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
   - `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
   - `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `RESEND_API_KEY`
3. **CI/CD Quality Gate (`.github/workflows/ci.yml`):** Executes `pnpm install --frozen-lockfile`, `pnpm lint`, `pnpm typecheck`, `pnpm test:coverage`, and `pnpm build` on every push to `main`.
4. **Live Readiness Check:** Query `GET /api/v1/health` to confirm `status: "operational"`, `databaseReady: true`, and configured service integrations.
