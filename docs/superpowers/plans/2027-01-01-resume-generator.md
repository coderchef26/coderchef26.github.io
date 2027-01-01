# Resume generator Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Real, ATS-safe resume PDFs on /resume, built from the database, plus a private tailoring screen.

**Architecture:** A pure `buildResume(content, rules)` turns DB content plus version rules into a `ResumeModel`; a react-pdf renderer turns the model into bytes; route handlers serve published versions (cached) and tailored one-offs (no-store, passphrase cookie).

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, `@react-pdf/renderer` 4.9.x, Supabase (anon, RLS), `node --test`, Biome.

**Spec:** docs/superpowers/specs/2027-01-01-resume-generator-design.md (approved by the owner 1 Jan 2027; the owner reviewed a 25-line summary of this plan first).

## Global Constraints

- One PDF library: `@react-pdf/renderer`. It must not reach client bundles.
- Pure modules (tested under `node --test`) import with relative `.ts` paths, no `@/` alias, no JSX.
- No phone number in any PDF. No secrets in code; `RESUME_TAILOR_SECRET` is server-only.
- Test fixtures are fictional (public repo).
- NZ English; A4; body 10–11 pt; headings exactly Summary, Skills, Experience, Volunteering, Projects, Education.
- File name `Alshafaraz_Gazi_Resume_<Label_With_Underscores>.pdf`.
- Commits: conventional, no AI attribution.

## Review Focus

- A version that matches no roles: valid PDF with a short note, not a blank page.
- Macrons, en dashes, "C#", "&" render with the embedded font (no missing glyphs).
- A long profile breaks across pages without splitting a role heading from its first bullet.
- Tailor request with unknown ids or oversized text: rejected with 400, never rendered.
- Database down during a download: 503 with a plain message, not a broken PDF.

---

### Task 1: Data — role details and version rules

**Files:**
- Create: `docs/migrations/20270101_resume_generator.sql`, `src/lib/content/role-details.ts`, `src/lib/resume/version-row.ts`, `tests/role-details.test.ts`, `tests/version-row.test.ts`
- Modify: `src/lib/content/types.ts`, `src/lib/content/provider.ts`

**Interfaces:**
- Produces: `type EmploymentType = "full_time"|"part_time"|"contract"|"freelance"|"casual"|"voluntary"`; `type Arrangement = "onsite"|"hybrid"|"remote"`; `ExperienceEntry` gains optional `employmentType`, `arrangement`, `location`, `kind`.
- Produces: `parseEmploymentType(v: unknown): EmploymentType | undefined`, `parseArrangement(v: unknown): Arrangement | undefined`, `detailsLine(e: {arrangement?, employmentType?, location?}): string` ("Hybrid · Full-time · Hamilton, NZ"; "" when none).
- Produces: `interface ResumeVersionRules { slug; label; headline?; summary?; employmentTypes?: EmploymentType[]; kinds?: string[]; excludeExperience: string[]; excludeWorkItems: string[]; includeProjects: boolean; issuedAt: string }` and `parseVersionRow(row: Record<string, unknown>): ResumeVersionRules | null` (null when slug/label missing or unpublished).
- Produces (provider): `getResumeVersions(): Promise<ResumeVersionRules[]>` (published, by sort_order).

- [ ] Write failing tests: details line order and labels (`Part-time`, `Full-time`, `On-site`, `Voluntary`, `Freelance`, `Casual`, `Contract`), unknown enum → undefined, empty → ""; `parseVersionRow` maps snake_case columns, null arrays → undefined filters, unpublished → null.
- [ ] Run `node --test tests/role-details.test.ts tests/version-row.test.ts` — expect FAIL (modules missing).
- [ ] Implement both modules; run again — expect PASS.
- [ ] Migration: add the four nullable columns with check constraints; drop and recreate `resume_versions` (spec columns); RLS select for anon where `published`; seed `software-engineer` (types all but voluntary, kinds software+web) and `full-profile` (no filters, include_projects); set CRV hybrid, azmara-labs remote + freelance, bupa-care-nz remote, pride-lands part_time. Apply on Supabase; verify with a select.
- [ ] Extend types and `getExperience` mapping (via the parsers); add `getResumeVersions`. `npm run lint`, full `npm test`.
- [ ] Commit `feat: add role details and resume version rules`.

### Task 2: Resume model

**Files:** Create `src/lib/resume/model.ts`, `tests/resume-model.test.ts`

**Interfaces:**
- Consumes: Task 1 types, `detailsLine`.
- Produces: `interface ResumeContent { profile: Profile; experience: ExperienceEntry[]; skills: Pick<Skill,"id"|"name"|"domain">[]; domains: Pick<SkillDomain,"id"|"label">[]; education: EducationRecord[]; projects: Project[] }`; `type ResumeRules = Omit<ResumeVersionRules,"slug"|"issuedAt">`; `interface ResumeRole { title; org; dates; details; bullets: string[] }`; `interface ResumeModel { name; headline; label; contact: string[]; summary?; skills: {domain: string; names: string[]}[]; experience: ResumeRole[]; volunteering: ResumeRole[]; projects: {name; year?; href?}[]; education: {credential; institution; years; notes: string[]}[]; emptyNote?: string }`; `buildResume(c, r): ResumeModel`; `formatRange(start: string, end?: string): string`; `resumeFileName(name: string, label: string): string`.

- [ ] Failing tests (fictional fixture): type/kind/exclusion filters; voluntary → `volunteering`; skills only from included items, grouped in domain order; null details skipped; `formatRange("2026-08")` = "Aug 2026 – Present", `formatRange("2019-12","2021-02")` = "Dec 2019 – Feb 2021"; headline/summary overrides; projects only when `includeProjects` and only hand-written (no `repo`); `emptyNote` set when no roles; contact has email, LinkedIn, GitHub and site URL and never a phone; `resumeFileName("Alshafaraz Gazi","Software Engineer")` = "Alshafaraz_Gazi_Resume_Software_Engineer.pdf".
- [ ] Run — FAIL; implement; run — PASS; full suite; commit `feat: build resume model from content and rules`.

### Task 3: PDF renderer

**Files:** Create `src/lib/resume/pdf.ts` (React.createElement, no JSX), `src/lib/resume/fonts/*.ttf` (+ licence), `tests/resume-pdf.test.ts`. Modify `package.json` (dep `@react-pdf/renderer`; dev dep text extractor), `next.config.ts` (serverExternalPackages / output tracing for fonts if needed).

**Interfaces:** Consumes `ResumeModel`. Produces `renderResumePdf(m: ResumeModel): Promise<Uint8Array>`.

- [ ] Failing test: render a fixture with macrons, "C#" and an en dash; extract text; assert headings appear in order Summary → Skills → Experience → Volunteering → Education, role titles in model order, the special characters survive, no phone pattern; a long fixture gives ≥ 2 pages; an empty model gives 1 page containing `emptyNote`.
- [ ] Run — FAIL; implement (embedded OFL font, one column, metadata title/author/subject/language en-NZ, `wrap={false}` on role header + first bullet); run — PASS; lint, suite, `npm audit --audit-level=high`; commit `feat: render resume PDFs with react-pdf`.

### Task 4: Download route

**Files:** Create `src/app/resume/[slug]/pdf/route.ts`, `src/lib/resume/http.ts`, `tests/resume-http.test.ts`. Modify `src/lib/content/provider.ts` (`getResumeContent(): Promise<ResumeContent>`).

**Interfaces:** Produces `pdfHeaders(fileName: string, cache: "public" | "no-store"): Record<string,string>`.

- [ ] Failing test: headers carry `application/pdf`, `attachment; filename="…"`, and the right Cache-Control for each mode.
- [ ] Run — FAIL; implement helper and route (404 unknown/unpublished; 503 plain text when content can't load; `revalidate = 300`); PASS; lint, build; commit `feat: serve published resume versions as PDF`.

### Task 5: Tailor screen

**Files:** Create `src/lib/resume/tailor.ts`, `tests/tailor.test.ts`, `src/app/resume/tailor/{page.tsx,actions.ts,TailorForm.tsx}`, `src/app/resume/tailor/pdf/route.ts`.

**Interfaces:** Produces `checkPassphrase(input: string, secret: string): boolean` (constant time), `signSession(secret: string, now: number): string`, `verifySession(token: string|undefined, secret: string, now: number): boolean` (12 h), `parseTailorRequest(body: unknown, known: {versions: Set<string>; experience: Set<string>; workItems: Set<string>}): {ok: true; value: {version: string; excludeExperience: string[]; excludeWorkItems: string[]; headline?: string; summary?: string}} | {ok: false; error: string}` (headline ≤ 120, summary ≤ 1200 chars).

- [ ] Failing tests: wrong/empty passphrase false; tampered or expired token false; valid token true inside 12 h; unknown ids, oversized text, non-object body → `ok: false`.
- [ ] Run — FAIL; implement; PASS. Build page (noindex, 404 when secret unset), server action setting httpOnly Secure SameSite=Strict cookie, client form, POST route (no-store, 401 without session, 400 on bad input). Lint, suite, build; commit `feat: add private resume tailoring screen`.

### Task 6: Site wiring

**Files:** Modify `src/app/resume/page.tsx`, `src/components/workspaces/ResumeEngine.tsx`, `src/components/workspaces/ResumeTrigger.tsx`, `src/components/workspaces/ExperienceTerminal.tsx`, `src/lib/content/{provider,types}.ts` (drop `getResumeStages`, `getResumeStatus`, `getResumeVault`, old `ResumeVersion`/`ResumeStage` types).

- [ ] /resume lists published versions (label, rules summary, issued date, Download PDF link to `/resume/<slug>/pdf`), no fake run; Experience rows show `detailsLine` when non-empty; ResumeTrigger end state lists the download links.
- [ ] Lint, suite, build; commit `feat: wire resume downloads into the site`.

### Task 7: Ship

- [ ] `npm run lint`, `npm test`, `npm audit --audit-level=high`, `npm run build`.
- [ ] Push, PR to develop; on the Vercel preview download both versions, check extracted text order, check `/resume/tailor` is 404 with no secret.
- [ ] Final whole-branch review, fix pass, merge, release PR to main, production smoke test.
