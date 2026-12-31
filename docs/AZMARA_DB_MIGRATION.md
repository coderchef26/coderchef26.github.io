# Content backend — `@azmr/db-supabase` migration

**Status:** Phases 0–3 done — `@azmr/db-supabase` is live in `src/lib/content/provider.ts`, `coderchef-portfolio` is seeded, every route reads from it. **2026-12-31:** the static seed (`src/lib/data/*`) was removed — it held invented content; the fallback is now logic, not data (§6). Blog posts + subscribers (§11) added 2026-10-11, same provider, different rules.
**Decision date:** 2026-07-30
**Supersedes:** `docs/PAYLOAD_MIGRATION.md` (evaluated, deferred — see §9)
**Source reviewed:** `azmara-labs/platform@main`, `packages/db-supabase` v0.2.0 (`adapter.ts`, `index.ts`, package manifests)

---

## 1 — Why this instead of Payload

The portfolio has roughly fifteen documents, edited a handful of times a year, by one developer. Payload's value is its admin UI and editorial workflow; neither is needed here, and both cost a bundled `/admin` route, a Payload-managed schema, and a heavy dependency tree inside a site running to a <150KB initial-JS budget.

`@azmr/db-supabase` is a thin read path over PostgREST. Supabase's own table editor is the admin UI — free, zero bundle cost. And the portfolio becomes a production reference site for a first-party package, which is worth more than the convenience Payload was buying.

**This is a read-only integration.** Content is authored in the Supabase dashboard; the site never writes.

---

## 2 — Package review findings

Reviewed against what the content provider actually needs.

### 2.1 What the adapter gives us

| Capability | Verdict |
|---|---|
| `getAll(table)` → `select("*")` | Fine. Every table here is < 20 rows. |
| `findWhere(table, filter)` | Fine for slug lookups. `eq` operator, implicitly AND-combined. |
| Errors | **Good.** Never swallowed — throws `DbAdapterError` carrying the Postgres `code`/`details`/`hint` plus the raw error as `.cause`. Makes the fallback path in §6 clean to implement. |
| RLS | **Good.** The package never constructs its own client and never bypasses RLS — it enforces whatever JWT the injected `SupabaseClient` carries. With the anon key plus a public-read policy this is safe to call from server components. |
| Identifier safety | `assertSafeIdentifier` guards every table and column name before any call. |
| Audit logging | Only on writes (`insert`/`insertMany`/`truncateTable`/`deleteWhere`). We do no writes, so no audit noise. |
| `close()` | No-op, present for interface parity. Harmless. |

### 2.2 Limitations — all survivable at this scale

1. **No `update` or `upsert` method** on the `DbAdapter` interface at all. Writes are insert/delete only. Irrelevant here (authoring happens in the dashboard) but it means this adapter cannot back a write-capable CMS later without an upstream addition.
2. **`findWhere` is `select("*")` with no `order`, `limit`, or `single`.** Sorting and "first row" selection must happen in JS after the fetch. At < 20 rows per table that is free; if the blog ever grows into hundreds of posts, revisit.
3. **No `OR`, no joins, no nested selects.** Every table in §4 is flat by design, so this never bites.
4. **`createTable` always throws** — deliberate, PostgREST can't run DDL. Schema is managed by the SQL in §4. This is a feature, not a gap.
5. **v0.2.0, pre-1.0.** Pin the exact version; expect breaking changes between minors.
6. **ESM-only** (`"type": "module"`, only an `import` condition in `exports`). Fine for Next 16 server components.

### 2.3 Blocker to resolve first — the `better-sqlite3` leak

This is the one finding that needs action before install.

```
@azmr/db-supabase/src/adapter.ts
  → import { DbAdapterError } from "@azmr/db"     ← runtime value, not a type
      → @azmr/db/src/index.ts line 1:
          export { SQLiteAdapter } from "./adapter.js"
            → better-sqlite3 ^12.11.1              ← native node-gyp module
```

`@azmr/db-supabase` declares `@azmr/db` as a hard `dependency`, and `@azmr/db`'s entry point eagerly re-exports `SQLiteAdapter`. So importing the Supabase adapter drags `better-sqlite3` into the module graph of a Next.js app that has no use for SQLite. `@azmr/db` declares no `"sideEffects": false`, and `better-sqlite3` is CJS with a native binding, so a bundler cannot safely tree-shake it away.

**Two ways forward — the first is better:**

**(a) Fix upstream (recommended).** In `@azmr/db`, move `DbAdapterError`, `DbAdapter`, `Filter` and friends behind a subpath export that doesn't pull the SQLite adapter:

```jsonc
// packages/db/package.json
"exports": {
  ".":          { "import": "./dist/index.js",             "types": "./dist/index.d.ts" },
  "./interface": { "import": "./dist/adapter-interface.js", "types": "./dist/adapter-interface.d.ts" }
},
"sideEffects": false
```

then in `packages/db-supabase/src/adapter.ts`:

```typescript
import { DbAdapterError } from "@azmr/db/interface";
```

This makes `@azmr/db-supabase` usable in any serverless/edge runtime without a native dependency — worth doing for the package's own sake, not just for this site.

**(b) Work around locally.** Keep the dependency and tell Next not to bundle it:

```typescript
// next.config.ts
serverExternalPackages: ["better-sqlite3"],
```

This unblocks the build but still installs a native module the site never calls, and inflates cold-start install time on Vercel.

> **Do not start Phase 2 until (a) is released or (b) is verified building on Vercel.**

---

## 3 — Environment

Server-only. **No `NEXT_PUBLIC_` prefix** — these must never reach the browser.

```env
# .env.local (dev) and Vercel project settings (production)
SUPABASE_URL=https://<new-project-ref>.supabase.co
SUPABASE_ANON_KEY=<anon/publishable key>
```

The **anon key only**. The service-role key must never appear in this project — a read path with public-read RLS has no need for it, and a leaked service key is a full database compromise. Absence of `SUPABASE_URL` makes every list accessor return `[]`, so the site shows its empty states (§6).

---

## 4 — Schema

Run in the **new** Supabase project's SQL editor (see `PAYLOAD_MIGRATION.md §2` for the project-creation decision — dedicated project, ap-southeast-2, not `app.azmara.io`).

```sql
-- Projects ------------------------------------------------------------------
create table public.projects (
  id          text primary key,
  slug        text not null unique,
  name        text not null,
  caption     text not null,
  year        text not null,
  stack       text[] not null default '{}',
  highlights  text[] not null default '{}',
  href        text,
  image       text,
  repo_owner  text,
  repo_name   text,
  sort_order  int  not null default 0
);

-- Experience ----------------------------------------------------------------
create table public.experience (
  id          text primary key,
  slug        text not null unique,
  year        text not null,
  org         text not null,
  role        text not null,
  state       text not null check (state in ('ESTABLISHED','ACTIVE','SYN_SENT')),
  description text,
  sort_order  int  not null default 0
);

-- Profile (singleton) -------------------------------------------------------
create table public.profile (
  id           int primary key default 1 check (id = 1),
  name         text not null,
  role         text not null,
  location     text,
  availability boolean not null default true,
  bio          text,
  github       text,
  linkedin     text,
  twitter      text
);

-- Resume pipeline copy ------------------------------------------------------
create table public.resume_stages (
  key        text primary key check (key in ('SCANNING','MATCHING','BUILDING','EXPORTING')),
  title      text not null,
  subtitle   text not null,
  sort_order int  not null default 0
);

-- Versioned resume vault ----------------------------------------------------
create table public.resume_versions (
  label       text primary key,          -- "v3.2"
  target_role text not null,
  issued_at   date not null
);

-- Capability matrix — radar axes -------------------------------------------
-- `level` is a deliberate hand-set rollup, NOT an average of skill_domain's
-- members. Keep it editable independently of the skills table.
create table public.skill_domains (
  id         text primary key,
  label      text not null check (char_length(label) <= 12),  -- radar axis label
  level      int  not null check (level between 0 and 100),
  summary    text not null,
  sort_order int  not null default 0                          -- clockwise render order
);

-- Individual capabilities ---------------------------------------------------
create table public.skills (
  id     text primary key,
  name   text not null,
  domain text not null references public.skill_domains (id) on delete cascade,
  level  int  not null check (level between 0 and 100),
  years  int  not null check (years >= 0)
);

create index skills_domain_idx on public.skills (domain);

-- Training ledger — qualifications and certifications -----------------------
-- `end_year` NULL means in progress; the workspace renders those first with
-- an ACTIVE tag. Years are stored as smallint, not text, so the sort is real.
create table public.education (
  id          text     primary key,
  institution text     not null,
  credential  text     not null,
  kind        text     not null check (kind in ('degree','diploma','certificate','course')),
  start_year  smallint not null check (start_year between 1950 and 2100),
  end_year    smallint          check (end_year between 1950 and 2100),
  field       text,
  location    text,
  notes       text[]   not null default '{}',
  check (end_year is null or end_year >= start_year)
);

-- HUD status rows (presentational label : values pairs) ----------------------
-- One table, two scopes: 'system' feeds Home + Experience, 'resume' feeds /resume.
create table public.status_rows (
  id         bigint generated always as identity primary key,
  scope      text   not null check (scope in ('system','resume')),
  label      text   not null,
  values     text[] not null default '{}',
  sort_order int    not null default 0,
  unique (scope, label)
);
```

### 4.1 RLS — public read, no writes

```sql
alter table public.projects        enable row level security;
alter table public.experience      enable row level security;
alter table public.profile         enable row level security;
alter table public.resume_stages   enable row level security;
alter table public.resume_versions enable row level security;
alter table public.status_rows     enable row level security;
alter table public.skill_domains   enable row level security;
alter table public.skills          enable row level security;
alter table public.education       enable row level security;

create policy "public read" on public.projects        for select to anon using (true);
create policy "public read" on public.experience      for select to anon using (true);
create policy "public read" on public.profile         for select to anon using (true);
create policy "public read" on public.resume_stages   for select to anon using (true);
create policy "public read" on public.resume_versions for select to anon using (true);
create policy "public read" on public.status_rows     for select to anon using (true);
create policy "public read" on public.skill_domains   for select to anon using (true);
create policy "public read" on public.skills          for select to anon using (true);
create policy "public read" on public.education       for select to anon using (true);
```

No insert/update/delete policies are created, so the anon key cannot write even though the adapter exposes write methods. Authoring happens in the dashboard, which uses your authenticated session.

### 4.2 Seed

Port the current contents of `src/lib/data/{projects,career,resume,skills}.ts` as the first rows. *(Superseded 2026-12-31: those files and their seed rows were invented content and have been removed. Rows are now entered only from verified sources.)*

`education.ts` seeds `education` — but it **ships empty on purpose** (credentials are not generated by the build agent), so there is nothing to port until the real records are entered. Either table or file can be the first place they're written; the provider tolerates both being empty and the workspace renders a designed "no records on file" state.

`skills.ts` seeds two tables: `SKILL_DOMAINS` → `skill_domains` (its array index becomes `sort_order`, which is the clockwise radar order), and `SKILLS` → `skills`. The `domain` column must match a `skill_domains.id` or the FK rejects the row — that constraint is deliberate, since an orphaned skill would silently vanish from the workspace's domain rollup.

---

## 5 — Install

Run **locally**, not in the agent sandbox (no npm registry access there):

```bash
npm install @azmr/db-supabase@0.2.0 @supabase/supabase-js
```

`@supabase/supabase-js` is a peer dependency and must be installed explicitly. Pin `@azmr/db-supabase` exactly while it is pre-1.0.

---

## 6 — Provider adapter, with static fallback

The whole migration lands in **one file**: `src/lib/content/provider.ts`. No workspace or route changes — the seam was enforced on 2026-07-30 precisely so this step would be contained.

**The non-negotiable rule: the portfolio must never go dark because the content backend is unavailable.** Every accessor tries Supabase; on any failure list accessors return `[]` and each workspace renders a designed "no records on file" state (`EmptyStore`). *(Revised 2026-12-31: there is no static content set — only the identity constants in the provider. The code below is the original design.)*

```typescript
// src/lib/content/provider.ts  (sketch — server-only)
import "server-only";
import { createClient } from "@supabase/supabase-js";
import { SupabaseAdapter } from "@azmr/db-supabase";
import { PROJECTS as STATIC_PROJECTS } from "@/lib/data/projects";
import type { Project } from "./types";

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_ANON_KEY;

/** null when unconfigured → every accessor serves static content. */
const db = url && key ? new SupabaseAdapter(createClient(url, key)) : null;

type Row = Record<string, unknown>;

/** Try the backend; on ANY failure log once and serve the static fallback. */
async function withFallback<T>(
  label: string,
  live: () => Promise<T>,
  fallback: () => T,
): Promise<T> {
  if (!db) return fallback();
  try {
    return await live();
  } catch (error) {
    console.error(`[content] ${label} fell back to static data`, error);
    return fallback();
  }
}

export async function getProjects(): Promise<Project[]> {
  return withFallback(
    "getProjects",
    async () => {
      const rows = await db!.getAll<Row>("projects");
      return rows
        .sort((a, b) => Number(a.sort_order) - Number(b.sort_order))
        .map(toProject);
    },
    () => STATIC_PROJECTS.map(toStaticProject),
  );
}

/** DB row → CMS-agnostic Project. Note the repo_owner/repo_name → repo mapping. */
function toProject(r: Row): Project {
  return {
    id:         r.id as string,
    slug:       r.slug as string,
    name:       r.name as string,
    caption:    r.caption as string,
    year:       r.year as string,
    stack:      (r.stack as string[]) ?? [],
    highlights: (r.highlights as string[]) ?? [],
    href:       (r.href as string) ?? undefined,
    image:      (r.image as string) ?? undefined,
    repo:       r.repo_owner && r.repo_name
                  ? { owner: r.repo_owner as string, name: r.repo_name as string }
                  : undefined,
  };
}
```

Notes:

- **`import "server-only"`** at the top of the provider. This is the guard that turns an accidental client import of the Supabase key into a build error instead of a leak.
- `getProject(slug)` uses `findWhere("projects", [{ column: "slug", operator: "eq", value: slug }])` and takes `[0]` — the adapter has no `single()`.
- Ordering is JS-side (`sort_order`), since `findWhere`/`getAll` don't accept `order`.
- Postgres `text[]` columns arrive as JS arrays through PostgREST — `stack` and `highlights` map straight across.
- Repeat the same shape for `getExperience`, `getProfile`, `getSystemStatus`, `getResumeStages`, `getResumeStatus`, `getResumeVault`.

---

## 7 — Caching

Next 16 does not cache `fetch` by default, and supabase-js is fetch-based — so without this, every request hits PostgREST.

Set ISR at the route level for each content route (`app/page.tsx`, `app/projects/page.tsx`, `app/experience/page.tsx`, `app/resume/page.tsx`):

```typescript
export const revalidate = 3600; // content changes a few times a year
```

An hour is generous for this content and keeps the site fast and well inside Supabase's free-tier limits. A webhook-driven purge is unnecessary at this cadence; if you want one later, `app/api/revalidate` already exists (currently Prismic-shaped, and on the do-not-touch list — treat as a separate task).

---

## 8 — Phases: where to begin, where to end

### Done

**Phase 0 — unblock the dependency** — took §2.3(b), the local workaround: `next.config.ts` carries `serverExternalPackages: ["better-sqlite3"]`. `@azmr/db-supabase` installs and builds clean on Vercel. §2.3(a) (the upstream platform fix) was never filed — still worth doing for the package's own sake, but no longer blocking this site.

**Phase 1 — Supabase project and schema** — dedicated project `coderchef-portfolio` (`uammgkcxraecaxwldfvx`, ap-southeast-2), §4 DDL/RLS/seed all applied and verified (anon reads, anon writes rejected).

**Phase 2 — provider adapter** — `src/lib/content/provider.ts` implements every accessor from §6 with the fallback wrapper and `import "server-only"`. Verified: typecheck clean, site serves DB content with env vars set, falls back to static content with them unset.

**Phase 3 — caching** — content routes carry `export const revalidate` (300–3600s depending on how often that data changes). `grep -r "supabase" .next/static/` returns nothing — confirmed no key reaches a client bundle.

### Addendum — blog posts + subscribers, done 2026-10-11

This migration's own §8 originally scoped blog content out ("no blog in the database... a separate decision"). The decision was made: see §11. Two tables, both exceptions to this doc's "read-only, no writes" rule in different ways — `posts` is still read-only from the site's perspective (authored in the dashboard, same as everything else) but `subscribers` is genuinely public-write (that's the whole point of a subscribe form). §11 has the full detail; the short version is RLS does the enforcing, not application code — `subscribers` has no SELECT policy for `anon` at all, so the list can never be read back through the public key no matter what the application code does.

### Still out of scope — deliberately

- **No writes from the site to the original nine tables.** Projects/experience/skills/etc. stay dashboard-authored, no admin UI, no mutation path. `posts`/`subscribers` are the two documented exceptions (§11).
- **No client-side Supabase.** The provider and `src/lib/subscribe.ts` are both server-only; client islands (`ProjectQueue`, `ResumeEngine`, `SubscribeForm`) talk to a Next.js API route, never the Supabase client directly. Do not add `@supabase/supabase-js` to a `"use client"` file.
- **No auth, no realtime, no storage.** Images stay in `public/` until there's a reason not to.
- **~~Static data files are not deleted.~~** Reversed 2026-12-31: `src/lib/data/*` was removed with its seed rows. The database is the only source of content.
- **Payload is not removed from the docs** — it stays as an evaluated alternative (§9).

---

## 9 — What happens to the Payload plan

`docs/PAYLOAD_MIGRATION.md` stays in the repo as an evaluated-and-deferred record. Its collection schemas (§4 of that doc) map almost one-to-one onto the tables above, so if this site ever needs real editorial workflow — multiple authors, drafts, media pipeline — that document is the migration path and the provider seam makes it the same one-file swap.

Revisit Payload if any of these become true: a second person edits content; posts need drafts and scheduled publishing; images need upload + transformation rather than committed files.

---

## 10 — Upstream feedback for `azmara-labs/platform`

Findings from this review that are worth an issue on the platform repo, in priority order:

1. **`@azmr/db-supabase` pulls `better-sqlite3` transitively** (§2.3). This blocks every serverless/edge consumer of the Supabase adapter — arguably its primary audience. Subpath export + `"sideEffects": false`.
2. **No `update`/`upsert` on `DbAdapter`.** Insert-and-delete-only is a hard ceiling for CRUD consumers; PostgREST supports both natively.
3. **No `order`/`limit` on `findWhere`.** Forces full-table reads and JS-side sorting; PostgREST supports both, and adding them is backwards-compatible via an optional options argument.
4. **No `single()`/`maybeSingle()` equivalent** for slug lookups — minor, but every consumer will write `[0]`.
5. **README could state the peer/runtime footprint explicitly** — that `@azmr/db` comes along, and what that means for bundlers.

---

## 11 — Blog posts + subscribers (2026-10-11)

**Status:** schema live, tested end-to-end against the real database. Subscribe/unsubscribe work right now with zero extra setup. The one piece that needs you: sending the "new post" email.

### 11.1 Schema

```sql
-- Blog posts -----------------------------------------------------------
create table public.posts (
  id           text primary key,
  slug         text not null unique,
  title        text not null,
  excerpt      text not null,
  body         text not null,              -- markdown
  tags         text[] not null default '{}',
  cover_image  text,
  published_at timestamptz,                 -- null = draft, not publicly visible
  updated_at   timestamptz not null default now()
);

-- Subscribers -------------------------------------------------------------
create table public.subscribers (
  id                 uuid primary key default gen_random_uuid(),
  email              text not null unique,
  unsubscribe_token  uuid not null default gen_random_uuid(),
  subscribed_at      timestamptz not null default now(),
  unsubscribed_at    timestamptz,
  last_notified_post text references public.posts (id)
);
```

Full DDL including indexes, RLS policies and the `unsubscribe()` function is in the `blog_posts_and_subscribers` migration, already applied to `coderchef-portfolio`.

### 11.2 RLS — the one table in this project that's genuinely public-write

Every other table here is "public read, no writes" (§4.1). `subscribers` breaks that pattern on purpose:

- `posts`: `anon` can `SELECT` only where `published_at is not null and published_at <= now()` — drafts are invisible to the public key.
- `subscribers`: `anon` can `INSERT` and **nothing else** — no `SELECT` policy exists at all, so the subscriber list cannot be read back through the public key under any circumstance, by any client code.
- `unsubscribe(token uuid)`: a `security definer` function, `EXECUTE` granted to `anon`. It's the *only* way to act on a row without a SELECT/UPDATE policy — the public unsubscribe link carries nothing but the opaque per-row token.

### 11.3 Writing a post

Add a row to `posts` in the Supabase Table Editor. `body` is markdown (headings, lists, links, code fences, images all render — see `.hud-article` in `src/styles/hud.css`). Leave `published_at` null while drafting; set it to publish. `slug` drives the URL (`/blog/<slug>`).

### 11.4 Activating "notify subscribers" — do this when you're ready to send real emails

The subscribe form and the `posts`/`subscribers` tables work today with no further setup — I tested both live against the real database this session (a throwaway `test+claude-verify@example.com` subscribed, hit the real unsubscribe RPC, then was deleted). What's **not** wired up yet is actually *sending* an email when you publish — that needs three secrets only you can provide.

**Step 1 — Supabase service-role key.** `src/lib/subscribe.ts`'s `notifySubscribers()` needs to read the subscriber list, which `anon` is deliberately forbidden from doing (§11.2). Dashboard → `coderchef-portfolio` project → Project Settings → API → copy the **`service_role`** key (not `anon`/`publishable`).
⚠️ This key bypasses RLS entirely. Server-only, never `NEXT_PUBLIC_`, never logged, never committed.

**Step 2 — Resend account + sending domain.** If you don't already have one for this domain (app_azmara.io's AZM-26 set one up for `azmara.io` — check whether `coderchef26.dev`/wherever this site lives needs its own, or whether you want to send "blog updates" from an `@azmara.io` address instead). Resend dashboard → Domains → add and verify (SPF/DKIM DNS records at your registrar) → API Keys → create one scoped to sending only.

**Step 3 — set the env vars.** Locally in `.env.local` (gitignored) and in Vercel's project settings (Production + Preview):

```env
SUPABASE_SERVICE_ROLE_KEY=<service_role key from Step 1>
RESEND_API_KEY=<API key from Step 2>
RESEND_FROM="CoderChef OS <updates@yourdomain>"
NOTIFY_SECRET=<any long random string — e.g. `openssl rand -hex 32`>
NEXT_PUBLIC_SITE_URL=https://<this site's real production URL>
```

`NOTIFY_SECRET` isn't a Supabase/Resend value — it's one you invent, to stop anyone else from calling `/api/notify-subscribers` and spamming your list. `NEXT_PUBLIC_SITE_URL` is used to build the post link and unsubscribe link inside the email; without it the route falls back to the request's own origin, which is wrong for things like a Vercel preview URL triggering a send.

**Step 4 — after publishing a post, trigger the send:**

```bash
curl -X POST https://<your-site>/api/notify-subscribers \
  -H "x-notify-secret: $NOTIFY_SECRET" \
  -H "content-type: application/json" \
  -d '{"slug":"the-post-slug-you-just-published"}'
```

Returns `{"ok":true,"sent":<n>,"configured":true}`. If any of the four env vars above are missing, it instead returns `{"ok":true,"sent":0,"configured":false}` and logs a warning server-side — it will never throw or break publishing, by design.

### 11.5 Why this is a manual step, not automatic

A fully automatic "email goes out the instant you publish" needs either a Supabase Database Webhook (fires on `INSERT`/`UPDATE` to `posts`, calls the route itself) or a `pg_cron` sweep with `pg_net` (same pattern already used for `app_azmara.io`'s `mark_overdue_invoices()` — see that project's ATLAS notes). Either is a reasonable v2; skipped for v1 because it adds real complexity (webhook auth, or another cron job + the `pg_net` extension) for a blog that will publish rarely. The manual curl command is a 30-second step, not a burden, until posting frequency says otherwise.

### 11.6 Content ownership — the actual current split (verified against the live code, not assumed)

| Lives where | What | How you edit it |
|---|---|---|
| Supabase | Projects, experience, profile, skills, education, resume, **posts**, **subscribers** | Supabase dashboard Table Editor |
| Prismic — `home` singleton | Homepage SEO metadata only (title/description/OG image) — **not** page content | Slice Machine → Prismic |
| Prismic — `page` type | Any one-off freeform page outside the OS shell's fixed routes, served at `/<uid>` | Slice Machine → Prismic |
| Prismic — `blog`, `contact_page`, `settings` types | Schemas exist in `customtypes/`, **nothing in the live app queries them** — superseded by `posts`, `/contact`, and `src/lib/nav.ts` respectively | Orphaned; candidates to delete from Slice Machine once confirmed nothing live depends on them |

## 12 — GitHub project feed + `projects` as overrides (2026-12-31)

`/projects` is no longer a hand-entered list. `getProjects()` merges two sources:

1. **GitHub** (`src/lib/github/feed.ts`): every public, non-fork, non-archived repo of `coderchef26` (user) and `azmara-labs` (org), except `.github` and profile-README repos. Per repo it fetches 90-day commits on the default branch, check runs + commit statuses (build state), the latest release (or tag), and languages by bytes. npm weekly downloads for `@azmr/*` are summed onto the repo each package's `repository` field points at. Everything is cached by Next for an hour (npm for a day). The server reads optional `GITHUB_TOKEN` (fine-grained, public read only, server-only).
2. **`projects` table**: the override layer (migration `projects_as_github_overrides`):

```sql
alter table public.projects
  alter column id set default gen_random_uuid()::text,
  alter column slug drop not null, alter column name drop not null,
  alter column caption drop not null, alter column year drop not null,
  add column hidden boolean not null default false,
  add column pinned boolean not null default false;
-- repo_owner/repo_name both set or both null
-- a row is a repo override OR a complete hand-written project
-- one override per repo (case-insensitive unique index)
```

| Row has a repo? | Effect |
| --- | --- |
| yes, `hidden = true` | repo is left off the site |
| yes, `pinned = true` | repo is listed first, ordered by `sort_order` |
| yes, copy columns set | `name` / `caption` / `highlights` / `stack` / `href` replace GitHub's |
| no | a hand-written, non-GitHub project (needs `slug`, `name`, `caption`, `year`) |

Unpinned repos are ordered by most recent push. A project's "rating" is the set of real signals (stars, forks, commits, last push, build, release, npm reach, languages); there is no synthetic score. Pure logic is in `src/lib/github/feed-core.ts` and `stats-format.ts`, tested by `npm test`.

## 13 — Skills derived from work evidence (2026-12-31)

Skills are never rated by hand. Migration: `docs/migrations/20261231_skills_from_work_evidence.sql`.

```
experience (start_date, end_date — null = current)
  └─ work_items (what was done, in the owner's words)
       └─ work_item_skills ──> skills (name, domain, github_languages)
```

`src/lib/content/skill-evidence.ts` computes each skill's evidence: roles (jobs using it), months (union of those jobs, overlaps once), work items, public repos whose languages map to it (`skills.name` or `github_languages`), and last used. `skills.level`/`years` and `skill_domains.level` are dropped. `weight` (0–100 relative to the strongest) only sizes the radar and meters; the UI labels everything in years. Skills and domains with no evidence are not shown. `experience.year`/`state` are derived from the dates.
