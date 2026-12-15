# ClientPortal — Lightweight White-Label Client Hub for Freelancers

ClientPortal replaces unstructured client email threads with a calm, password-protected, white-labeled client hub. Freelance developers and designers manage projects, weighted milestones, versioned deliverables, formal client sign-offs, and invoices from a single Studio Workbench while clients access a branded portal tailored to the studio's logo, color palette, and optional custom domain.

---

## Key Capabilities

- **White-Label Studio Identity**: Configure studio name, URL slug, custom domain (`client.yourname.com`), logo URL, WCAG contrast-verified brand accent color, welcome banner, and invoice billing address.
- **Hybrid Multi-Tenant Routing**: Next.js middleware resolves both custom domains / studio subdomains (`client.yourname.com`, `[studio].localhost:3000`) and zero-config branded links (`/p/[studio]/[project]`).
- **Password-Protected Client Portals**: Per-project passcodes hashed with `scrypt`, verified with `timingSafeEqual`, protected by a sliding-window rate limiter, and bound to `HttpOnly` HMAC-SHA256 session cookies. Rotating a password immediately revokes prior guest sessions.
- **Weighted Milestone Roadmap**: Assign percentage weights to project phases so clients always see accurate real-time completion progress.
- **Versioned Deliverables & Formal Approvals**: Combine direct Cloudinary file uploads with external design and staging links (Figma, Vercel, Loom, PDFs, images). Track `v1 -> v2 -> v3` revisions, host contextual feedback threads, and capture immutable client sign-off records (`Approved` / `Changes Requested`).
- **Hybrid Stripe Invoicing & Branded PDF Engine**: All financial calculations use exact integer cents (`subtotal_cents`, `tax_bps`, `total_cents`). Integrates with Stripe Invoicing + verified webhooks (`invoice.paid`) while generating native white-labeled PDF invoices downloadable directly inside the client portal.
- **Clean Multi-Tenant & Single Dev Testing Mode**: Every newly signed-up freelancer account begins cleanly with an empty workspace (`0` fake projects or invoices). For evaluation and local verification, strictly one Dev Studio account (`dev@clientportal.local` / `DevPortal2026!`) and one Dev Client Portal (`/p/dev-studio/client-hub-demo`, passcode `client-dev-2026`) are provisioned when dev testing mode is enabled.
- **Strict Tenant Isolation & Signed Sessions**: HMAC-SHA256 signed cookies (`HttpOnly`), `scrypt` passcodes, per-route object-level ownership guards (`src/services/ownership.ts`), and `BO-7` free-tier cap of `10` active portals per studio.
- **Full SDLC Traceability**: See [docs/SDLC_ARCHITECTURE_TRACEABILITY.md](docs/SDLC_ARCHITECTURE_TRACEABILITY.md) linking requirements (`BO-1`..`BO-7`) through deployment and health maintenance.

---

## Architecture Overview

```text
src/
  domain/               Pure business logic (integer-cents money, weighted milestones, FSMs, Zod schemas, WCAG contrast)
  infrastructure/
    config/             Runtime mode, dev test account constants, and environment detection
    security/           scrypt passcodes, HMAC session cookies, sliding-window rate limiter
    repositories/       PortalRepository contract + Supabase PostgreSQL adapter + Multi-tenant Sandbox adapter
    media/              Cloudinary signed direct-upload signature generator
    billing/            Stripe Invoicing + webhook verification + pdf-lib white-label PDF generator
  services/             Freelancer Server Actions, signed auth service, and ownership authorization guards
  components/           Minimalist Atelier UI primitives, Studio Workbench, and Client Portal Hub
  app/                  Next.js 15 App Router pages and REST/Portal API Route Handlers
docs/                   Unified SDLC Requirements-to-Code traceability & operations runbook
supabase/migrations/    PostgreSQL DDL, constraints, indexes, and Row-Level Security policies
tests/                  Vitest unit, invariant, API tenant-isolation security, and PDF verification suites
```

---

## Quick Start (Local Development & Testing Mode)

```bash
pnpm install
pnpm dev
```

Open `http://localhost:3000`:
- **Sign Up Clean Studio**: `http://localhost:3000/signup` (starts completely empty with `0` dummy projects)
- **Single Dev Studio Login**: `http://localhost:3000/login` (`dev@clientportal.local` / `DevPortal2026!`)
- **Single Dev Client Portal**: `http://localhost:3000/p/dev-studio/client-hub-demo` (Passcode: `client-dev-2026`)

---

## Connecting Live Cloud Services ($0.00/mo Free Tiers)

Copy `.env.example` to `.env.local` and supply credentials as needed:

1. **Supabase (PostgreSQL + Auth + RLS)**
   - Create a free project at `supabase.com`.
   - Run `supabase/migrations/0001_initial_schema.sql` in the Supabase SQL Editor.
   - Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`.
2. **Cloudinary (Direct Signed File Uploads)**
   - Create a free account at `cloudinary.com`.
   - Set `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`.
3. **Stripe Invoicing (Online Payment Links & Webhooks)**
   - Create a Stripe account and enable Test Mode.
   - Set `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`.
   - Point a webhook endpoint to `https://your-domain.com/api/webhooks/stripe` listening for `invoice.paid`.
4. **Vercel Deployment & Custom Domains**
   - Import the repository to Vercel Hobby tier and add the environment variables above.
   - For custom client domains (`client.yourname.com`), add a CNAME record pointing to `cname.vercel-dns.com` and enter the hostname in **Dashboard -> Branding**.

---

## Verification Commands

```bash
pnpm typecheck
pnpm lint
pnpm test:coverage
pnpm build
```
