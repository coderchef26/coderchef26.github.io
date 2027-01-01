# Resume generator — design

Status: draft for owner approval, 1 Jan 2027.

## Intent

/resume stops being a mock. It offers real, downloadable resume PDFs built from the same database the site already shows (experience, work items, skills, education, projects), so the resume and the site can never disagree.

Two audiences:

- **Recruiters** visiting the site pick a ready-made version (for example "Software Engineer", or a full profile that includes voluntary work) and download it. One click, no options.
- **The owner** tailors a resume for a particular Seek or LinkedIn application: start from a version, switch roles and work items on or off, adjust the headline and summary, download. This screen is private.

The owner also has voluntary work to add, and wants every role to carry its working details (employment type, work arrangement, location, kind of work) so versions can pick roles by them and the Experience page can show them.

Every PDF must parse cleanly in current applicant tracking systems (ATS).

## Goals

- Published versions download as PDFs from /resume, built on request from the database and cached like the pages (fresh within about 5 minutes of a data change).
- Each role records employment type, work arrangement, location and kind of work; the Experience page shows them (e.g. "Hybrid · Full-time · Hamilton").
- Voluntary roles are ordinary experience rows with employment type `voluntary`.
- A version is a set of rules stored in the database, not hand-picked copy: which employment types and kinds of work it includes, plus optional exclusions. New versions are added as rows, with no code change.
- A private tailoring screen produces a one-off PDF from a version plus the owner's changes.
- ATS-safe output (see "PDF rules").

## Non-goals

- No Word (.docx) output in this project. It can be added later as a second renderer fed by the same resume model.
- Tailored resumes are not saved. Saving would need database writes and the service role key, which isn't set up yet. Versions are added or changed in Supabase.
- No AI rewriting or keyword stuffing. The text is the owner's own, from the database or typed on the tailoring screen.
- No login system. The tailoring screen sits behind a single passphrase.
- No change to the hand-kept Word resume. Whether it is retired is the owner's decision, outside this project.

## Anti-goals (a failure even if it technically works)

- A PDF that looks right but extracts in the wrong order or with missing text in an ATS (columns, text boxes, text drawn as images, unembedded fonts).
- A resume that claims something the site doesn't back. Skills come only from work-item evidence, as on the Skills page.
- Phone number or citizenship appearing in a public download (standing rule).
- The recruiter path needing more than one click after choosing a version.
- PDF library code reaching the browser bundle, or hurting the site's Lighthouse 96+ budget.
- Made-up content filling gaps: a missing field is left out, never guessed.

## Constraints

- Stack: Next.js 16 (App Router), React 19, TypeScript, Biome, `node --test`, Vercel (team azmara-devs), Supabase project `coderchef-portfolio` read through `src/lib/content/provider.ts` with the anon key (read-only via RLS).
- One tech per job: `@react-pdf/renderer` (v4.9.x, React 19 peer) is the only PDF library.
- No secrets in code or `NEXT_PUBLIC_` vars. New server-only env var: `RESUME_TAILOR_SECRET`.
- No client identifiers in this public repo (tests use made-up fixtures).
- NZ English. A4 paper.
- Testing happens on Vercel previews, not a local dev server.

## Approaches considered

1. **Server-side PDF from React components with `@react-pdf/renderer` (chosen).** A route handler loads content, builds a resume model and renders it to a PDF. Light on Vercel, full control of text order and fonts. It doesn't write accessibility tags into the PDF; ATS parsing doesn't need them.
2. **Headless Chrome printing a resume web page** (`puppeteer-core` + `@sparticuz/chromium`). Reuses site CSS and adds tags, but bundles about 60 MB of Chromium into a function, starts slowly when idle and is fragile to build. Too heavy for a two-page document.
3. **Print page + the visitor's "Save as PDF".** No dependencies, but output varies by browser, browsers can add URL and date margins, and recruiters would have to work the print dialog. Dropped.

The owner picked approach 1, PDF first, and may revisit the PDF pipeline later for something more robust. Keeping the resume model (`buildResume`) separate from the renderer is what makes that swap cheap.

## Design

### Data model (one migration in `docs/migrations/`)

`experience`, new nullable columns (null = unknown, left out of every display):

| column | type | values |
|---|---|---|
| `employment_type` | text, check | `full_time`, `part_time`, `contract`, `freelance`, `casual`, `voluntary` |
| `arrangement` | text, check | `onsite`, `hybrid`, `remote` |
| `location` | text | free text, e.g. "Hamilton, NZ" |
| `kind` | text | free text tag for the kind of work, e.g. `software`, `web`, `people`, `community` |

`resume_versions` is empty today; it is rebuilt as:

| column | type | notes |
|---|---|---|
| `slug` | text, pk | used in the URL |
| `label` | text, not null | shown on /resume, e.g. "Software Engineer" |
| `headline` | text, null | overrides `profile.role` at the top of the PDF |
| `summary` | text, null | overrides `profile.bio` as the Summary paragraph |
| `employment_types` | text[], null | include only these; null = all |
| `kinds` | text[], null | include only these; null = all |
| `exclude_experience` | text[], not null default '{}' | experience ids to leave out |
| `exclude_work_items` | text[], not null default '{}' | work item ids to leave out |
| `include_projects` | boolean, not null default false | adds the Projects section (hand-written project rows only, not GitHub repos) |
| `published` | boolean, not null default false | only published versions appear and download |
| `sort_order` | integer, not null default 0 | |
| `issued_at` | date, not null default current_date | shown on /resume |

RLS: anon may select `resume_versions` rows where `published` is true. `experience` policies are unchanged.

### Resume model (pure, tested)

`buildResume(content, rules) → ResumeModel` in `src/lib/resume/`. It has no I/O and no React.

- **Roles:** filtered by `employment_types`, `kinds` and `exclude_experience`, with work items minus `exclude_work_items`. A role left with no work items still appears (title, org, dates).
- **Sections:** paid and contract roles go under **Experience**; `voluntary` roles go under **Volunteering**, after Experience. If Volunteering would be empty, it's left out.
- **Skills:** only skills tagged on the included work items, grouped by skill domain in the site's domain order. So a version never lists a skill its own roles don't evidence.
- **Education:** all records.
- **Projects:** when `include_projects` is set, the hand-written project rows (no repo) appear, name + year + link.
- **Contact:** name, headline (version override, else profile role), location, email, LinkedIn URL, GitHub URL, site URL, all as visible text. No phone.
- **Dates:** "Aug 2026 – Present" style; role line adds the known details joined with " · " (arrangement, employment type, location), skipping nulls.

The tailoring screen applies the owner's changes as a second rules object (extra exclusions, headline/summary text) on top of the chosen version, then calls the same function.

### PDF rules (ATS)

- One column, top-to-bottom reading order. No tables, columns, text boxes, icons or images.
- Plain section headings exactly: Summary, Skills, Experience, Volunteering, Projects, Education.
- Contact details in the body at the top, not in a page header or footer. Page numbers, if any, in a footer that holds nothing else.
- One open-licence sans font (e.g. Source Sans 3 or Inter, OFL), TTF files in the repo, registered with react-pdf so it is embedded. Not the built-in Helvetica, which isn't embedded.
- Body 10–11 pt, margins about 18 mm, A4. Aim for two pages. If it runs over, cut content; don't shrink the type.
- Bullets as text characters; links as visible URLs.
- PDF metadata: title "<Name> — Resume", author, subject = version label, language en-NZ.
- File name: `Alshafaraz_Gazi_Resume_<Label_With_Underscores>.pdf`.

### Routes

- `GET /resume/[slug]/pdf`: route handler, Node runtime. It loads the published version (404 if missing or unpublished), builds the model, renders it and returns `application/pdf` with `Content-Disposition: attachment`. It's cached with the same 300-second revalidation as the pages.
- `/resume/tailor`: private page, `noindex`. A passphrase form posts to a server action that compares it in constant time with `RESUME_TAILOR_SECRET` and sets an httpOnly, Secure, SameSite=Strict cookie holding an HMAC-signed expiry (12 hours). Without a valid cookie it shows only the form. With one, it shows:
  - base version picker
  - roles with checkboxes, and work items under each
  - headline and summary text fields, length-capped
  - a Download button
- `POST /resume/tailor/pdf`: checks the cookie, validates the body (known ids only, text caps), renders and returns the PDF with `Cache-Control: no-store`.
- If `RESUME_TAILOR_SECRET` is unset, the tailor routes return 404.

### Site changes

- **/resume:** `ResumeEngine` keeps the HUD look, but the fake run is removed. The Versions panel lists published versions, each showing its label, a short description of what it covers (derived from its rules, e.g. "Paid roles · software"), its issue date and a **Download PDF** button. The stage strip may animate while the real request is in flight and stops on the real result; the toast reports success or failure truthfully.
- **Experience page:** each role shows its details line (e.g. "Hybrid · Full-time · Hamilton, NZ") when any are set. Voluntary roles appear in the log with their type shown.
- **`ResumeTrigger` on the Experience page:** its end state offers the published versions' download links instead of only linking to /resume.
- **Stale mock data:** `getResumeStages` and `status_rows` scope `resume` are no longer read if the fake run goes. The tables stay; dropping them is a separate clean-up.

### Testing and acceptance

- Unit tests (`node --test`, made-up fixtures) for `buildResume`:
  - filtering by type, kind and exclusions
  - the Volunteering section split
  - skills limited to evidence from included items
  - null details left out
  - date formatting
- Render test: render a fixture model to a buffer and extract the text with a dev-only PDF text extractor. Headings and role titles must appear in the expected order, and no phone pattern may appear.
- Tailor tests:
  - the passphrase check rejects a wrong secret
  - a missing or expired cookie is refused
  - unknown ids and over-length text are rejected
- On the Vercel preview:
  - download each published version
  - select-all/copy the text from the PDF and check the order
  - check `/resume/tailor` answers 404 while the secret is unset, then works once it is set
- Owner acceptance: upload one PDF to a Seek profile or a test application and check the parsed fields.

### Launch versions and data

Seeded in the migration (or a follow-up data script), both published:

- `software-engineer`: label "Software Engineer". Employment types all except `voluntary`; kinds `software`, `web`.
- `full-profile`: label "Full profile". No filters; includes projects. Voluntary roles appear under Volunteering.

Role details, confirmed by the owner as proposed (change later if needed):

- CRV: hybrid.
- Azmara Labs: remote, freelance.
- Bupa: remote.
- Pride Lands: part-time.

Everything else stays null until the owner supplies it: GuestTraction, USP, the Fiji Development Bank, Bupa's employment type, every role's `kind`, and the voluntary roles themselves. The `software-engineer` version needs `kind` filled in before it lists any role, so the owner supplies kinds before that version is published.

## Left to the builder

- Exact file layout under `src/lib/resume/` and `src/app/resume/`, and component names.
- Whether react-pdf needs `serverExternalPackages` in `next.config.ts`. It must stay out of client bundles.
- How the render test handles JSX under `node --test` (type stripping does not compile JSX). Options: `React.createElement` in the PDF module, or a small build step for tests.
- Choice of the dev-only text extractor for the render test.
- Which open-licence font, as long as it is embedded and has NZ English glyphs.
- Copy wording on /resume and the tailor page (NZ English, HUD tone).

## Calls I made (owner to check)

- "Type of work" is a free-text `kind` tag on each role (software, web, people…), not an industry field.
- Voluntary roles go in their own Volunteering section after Experience, not mixed into Experience.
- Versions live in the database as rules. New versions are added in Supabase, not in code.
- Tailored resumes aren't saved (no service role key yet).
- The tailor screen uses one passphrase and a 12-hour signed cookie, not a login system.
- Skills in each PDF come only from the included roles' work items.
- File name pattern `Alshafaraz_Gazi_Resume_<Label>.pdf`.
- No phone number in any PDF, tailored ones included, for now. If it's wanted on tailored PDFs later, it becomes a server-only Vercel setting, never in the database or code.
- Launch versions: "Software Engineer" and "Full profile" as above.
- `resume_stages` and the resume status rows are left in place but unused.
