# Payload CMS Migration

> ## ⚠️ DEFERRED — 2026-07-30
>
> **This is no longer the active plan.** The content backend is moving to `@azmr/db-supabase` instead — see **`docs/AZMARA_DB_MIGRATION.md`**.
>
> Payload was evaluated and set aside because its value is editorial workflow and an admin UI, and this site has ~15 documents edited a few times a year by one developer. Supabase's own table editor covers that at zero bundle cost.
>
> This document is kept as the migration path if the situation changes — a second editor, drafts and scheduled publishing, or a real media pipeline. The collection schemas in §4 map close to one-to-one onto the tables in the Azmara doc, and the provider seam makes either backend a one-file swap.

**Original decision (superseded):** Migrate from Prismic → Payload 3.x with Supabase Postgres.

Payload 3 installs *inside* this Next.js app (admin at `/admin`, API in the same Vercel deployment). The database is a standard Supabase Postgres project accessed via `@payloadcms/db-postgres`.

---

## 1 — Install Payload packages

Run these commands **locally** (never in the CI sandbox — it has no npm registry access):

```bash
npm install payload @payloadcms/next @payloadcms/db-postgres @payloadcms/richtext-lexical
```

Optional extras:
```bash
npm install @payloadcms/plugin-cloud-storage       # S3 / Vercel Blob image uploads
npm install @payloadcms/plugin-redirects           # for Prismic redirect rules
```

---

## 2 — Supabase setup

> **Decision (2026-07-30):** the CMS gets its **own dedicated Supabase project** — it does *not* share the existing `app.azmara.io` project (`ikzvmjltfqghuyywcatt`, ap-southeast-2). Separate project = independent backups, quotas and blast radius; the portfolio CMS and the app never contend for the same connection pool.
>
> Supabase is provisioned **by hand, not by tooling** — nothing in this repo's automation touches your Supabase account.

1. Create a **new** project at https://supabase.com/dashboard — suggested name `coderchef-os-cms`, region **ap-southeast-2 (Sydney)** to match the existing project and keep latency low from NZ.
2. Go to **Project Settings → Database → Connection string**.
3. Choose **"Transaction pooler"** (port 6543) — this is the pooled connection safe for serverless/Vercel edge functions.
4. Copy the URI; it looks like:
   ```
   postgresql://postgres.xxxx:[PASSWORD]@aws-0-ap-southeast-2.pooler.supabase.com:6543/postgres
   ```

### Environment variables

Add to `.env.local` (dev) and Vercel project settings (production):

```env
DATABASE_URI=postgresql://postgres.xxxx:[PASSWORD]@aws-0-ap-southeast-2.pooler.supabase.com:6543/postgres
PAYLOAD_SECRET=<generate with: openssl rand -hex 32>
NEXT_PUBLIC_SERVER_URL=https://coderchef26.github.io   # or http://localhost:3005 for dev
```

---

## 3 — Payload config scaffold

Create `payload.config.ts` in the repo root:

```typescript
import { buildConfig } from "payload";
import { postgresAdapter } from "@payloadcms/db-postgres";
import { lexicalEditor } from "@payloadcms/richtext-lexical";
import { Projects } from "./src/payload/collections/Projects";
import { Experience } from "./src/payload/collections/Experience";
import { Posts } from "./src/payload/collections/Posts";
import { ProfileGlobal } from "./src/payload/globals/Profile";

export default buildConfig({
  editor: lexicalEditor({}),
  collections: [Projects, Experience, Posts],
  globals: [ProfileGlobal],
  db: postgresAdapter({
    pool: {
      connectionString: process.env.DATABASE_URI,
    },
  }),
  secret: process.env.PAYLOAD_SECRET ?? "",
  typescript: {
    outputFile: "src/payload/payload-types.ts",
  },
  admin: {
    user: "users",   // Payload creates a default users collection
    meta: {
      titleSuffix: "— CoderChef OS",
    },
  },
});
```

---

## 4 — Collection configs

### `src/payload/collections/Projects.ts`

```typescript
import type { CollectionConfig } from "payload";

export const Projects: CollectionConfig = {
  slug: "projects",
  admin: { useAsTitle: "name", defaultColumns: ["name", "year", "updatedAt"] },
  fields: [
    { name: "name",      type: "text",     required: true },
    { name: "slug",      type: "text",     required: true, unique: true, admin: { position: "sidebar" } },
    { name: "caption",   type: "text",     required: true },
    { name: "year",      type: "text",     required: true },
    { name: "stack",     type: "array",    fields: [{ name: "item", type: "text" }] },
    { name: "highlights",type: "array",    fields: [{ name: "item", type: "text" }] },
    { name: "href",      type: "text" },
    { name: "image",     type: "upload",   relationTo: "media" },
    {
      // Public GitHub repo → live build readout in the project queue.
      // Leave blank for private work; the UI shows nothing rather than a fake status.
      name: "repo", type: "group", fields: [
        { name: "owner", type: "text" },
        { name: "name",  type: "text" },
      ],
    },
  ],
};
```

### `src/payload/collections/Experience.ts`

```typescript
import type { CollectionConfig } from "payload";

export const Experience: CollectionConfig = {
  slug: "experience",
  admin: { useAsTitle: "org", defaultColumns: ["year", "org", "role", "state"] },
  fields: [
    { name: "year",  type: "text",   required: true },
    { name: "org",   type: "text",   required: true },
    { name: "role",  type: "text",   required: true },
    {
      name: "state", type: "select", required: true,
      options: ["ESTABLISHED", "ACTIVE", "SYN_SENT"],
    },
    { name: "description", type: "richText" },
  ],
};
```

### `src/payload/collections/Posts.ts`

```typescript
import type { CollectionConfig } from "payload";

export const Posts: CollectionConfig = {
  slug: "posts",
  admin: { useAsTitle: "title", defaultColumns: ["title", "publishedAt", "tags"] },
  fields: [
    { name: "title",          type: "text",   required: true },
    { name: "slug",           type: "text",   required: true, unique: true },
    { name: "excerpt",        type: "textarea" },
    { name: "publishedAt",    type: "date",   required: true },
    { name: "readingTimeMin", type: "number" },
    { name: "tags",           type: "array",  fields: [{ name: "tag", type: "text" }] },
    { name: "image",          type: "upload", relationTo: "media" },
    { name: "content",        type: "richText" },
  ],
};
```

### `src/payload/collections/ResumeVersions.ts`

Backs `getResumeVault()` — the versioned vault shown in the `/resume` right rail.

```typescript
import type { CollectionConfig } from "payload";

export const ResumeVersions: CollectionConfig = {
  slug: "resume-versions",
  admin: { useAsTitle: "label", defaultColumns: ["label", "targetRole", "issuedAt"] },
  fields: [
    { name: "label",      type: "text", required: true }, // "v3.2"
    { name: "targetRole", type: "text", required: true },
    { name: "issuedAt",   type: "date", required: true },
    { name: "file",       type: "upload", relationTo: "media" },
  ],
};
```

### `src/payload/globals/Resume.ts`

Backs `getResumeStages()` + `getResumeStatus()` — pipeline copy and generator readout.

```typescript
import type { GlobalConfig } from "payload";

export const ResumeGlobal: GlobalConfig = {
  slug: "resume",
  fields: [
    {
      name: "stages", type: "array", minRows: 1,
      fields: [
        { name: "key", type: "select", required: true,
          options: ["SCANNING", "MATCHING", "BUILDING", "EXPORTING"] },
        { name: "title",    type: "text", required: true },
        { name: "subtitle", type: "text", required: true },
      ],
    },
    { name: "targetRole", type: "text" },
    { name: "formats",    type: "array", fields: [{ name: "item", type: "text" }] },
  ],
};
```

### `src/payload/globals/Profile.ts`

```typescript
import type { GlobalConfig } from "payload";

export const ProfileGlobal: GlobalConfig = {
  slug: "profile",
  fields: [
    { name: "name",         type: "text", required: true },
    { name: "role",         type: "text", required: true },
    { name: "location",     type: "text" },
    { name: "availability", type: "checkbox" },
    { name: "bio",          type: "textarea" },
    {
      name: "social", type: "group", fields: [
        { name: "github",   type: "text" },
        { name: "linkedin", type: "text" },
        { name: "twitter",  type: "text" },
      ],
    },
  ],
};
```

---

## 5 — Next.js App Router wiring

Payload 3 plugs into the App Router via a catch-all route. Create:

```
src/app/(payload)/admin/[[...segments]]/page.tsx
src/app/(payload)/admin/[[...segments]]/not-found.tsx
src/app/(payload)/api/[...slug]/route.ts
```

Payload's `@payloadcms/next` package exports helpers to generate these — follow the [official Payload Next.js guide](https://payloadcms.com/docs/getting-started/installation#next-js-app-router) for the exact file content.

---

## 6 — Provider adapter (connecting the seam)

Once Payload is installed, replace the static implementations in `src/lib/content/provider.ts` with Payload API calls:

```typescript
// src/lib/content/provider.ts (Payload adapter)
import payload from "payload";
import type { Project, ExperienceEntry, Profile, Post } from "./types";

export async function getProjects(): Promise<Project[]> {
  const { docs } = await payload.find({ collection: "projects" });
  return docs.map((d) => ({
    id:         d.id as string,
    slug:       d.slug as string,
    name:       d.name as string,
    caption:    d.caption as string,
    year:       d.year as string,
    stack:      (d.stack as { item: string }[]).map((s) => s.item),
    highlights: (d.highlights as { item: string }[]).map((h) => h.item),
    href:       d.href as string | undefined,
    repo:       d.repo?.owner && d.repo?.name
                  ? { owner: d.repo.owner as string, name: d.repo.name as string }
                  : undefined,
  }));
}

export async function getResumeVault(): Promise<ResumeVersion[]> {
  const { docs } = await payload.find({
    collection: "resume-versions",
    sort: "-issuedAt",
  });
  // StatusTable renders { label, values } — keep that shape at the seam.
  return docs.map((d) => ({
    label:  d.label as string,
    values: [d.targetRole as string, (d.issuedAt as string).slice(0, 10)],
  }));
}

// ... repeat for getExperience(), getProfile(), getSystemStatus(),
//     getResumeStages(), getResumeStatus(), getPosts()
```

**The seam is enforced:** as of 2026-07-30 no component under `src/components/workspaces` and no route under `src/app` imports `@/lib/data/*` — every one of them goes through `@/lib/content/provider`. Swapping the implementations in that one file completes the migration; keep it that way when adding workspaces.

Client components (`ProjectQueue`, `ResumeEngine`) cannot call the provider directly — their route (`app/projects/page.tsx`, `app/resume/page.tsx`) awaits the provider server-side and passes plain props down. Follow that pattern for new client islands.

---

## 7 — Prismic data import (one-time)

1. Export all Prismic documents as JSON via the Prismic migration API or their GUI export tool.
2. Transform each document to match the Payload collection schema (fields map 1-to-1 with §4 above).
3. POST to `/api/projects`, `/api/experience`, `/api/posts` using Payload's Local API or REST API in a one-shot script:

```typescript
// scripts/import-from-prismic.ts  (run once with: npx ts-node scripts/import-from-prismic.ts)
import payload from "payload";
import config from "../payload.config";
import prismicProjects from "./prismic-export/projects.json";

async function main() {
  await payload.init({ config, local: true });
  for (const doc of prismicProjects) {
    await payload.create({
      collection: "projects",
      data: { /* map Prismic fields → Payload fields */ },
    });
  }
  process.exit(0);
}
main();
```

---

## 8 — Vercel deployment notes

- Add `DATABASE_URI` and `PAYLOAD_SECRET` to Vercel environment variables.
- Payload runs its migrations automatically on first boot (`payload migrate`).
- Use **"Transaction pooler"** (port 6543), not the direct connection (port 5432) — direct connections are rate-limited by Vercel's serverless concurrency.
- Set `PAYLOAD_CONFIG_PATH=payload.config.ts` in Vercel env if auto-detection fails.
