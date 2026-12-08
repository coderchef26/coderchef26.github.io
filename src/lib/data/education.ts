/**
 * Training ledger — education, certifications and substantial courses.
 *
 * ┌───────────────────────────────────────────────────────────────────┐
 * │ THIS FILE SHIPS EMPTY ON PURPOSE.                                 │
 * │                                                                   │
 * │ Everything else on this site is either verifiable (the career     │
 * │ log, the public repos) or a self-assessment (skill levels).       │
 * │ Credentials are neither: a degree you did not earn, written on    │
 * │ your own portfolio, is a factual claim about your qualifications. │
 * │ No source in this repo records Alshafaraz's actual qualifications,│
 * │ so nothing was invented to fill the page.                         │
 * │                                                                   │
 * │ The route renders a designed "no records on file" state until     │
 * │ this array has entries. Add real ones — the shape is below.       │
 * └───────────────────────────────────────────────────────────────────┘
 *
 * Template (copy into EDUCATION, fill, delete the ones you don't need):
 *
 *   {
 *     id: "bsc-cs",
 *     institution: "University of the South Pacific",
 *     credential: "Bachelor of Science in Computer Science",
 *     kind: "degree",
 *     startYear: "2010",
 *     endYear: "2013",
 *     field: "Computer Science",
 *     location: "Suva, Fiji",
 *     notes: ["Majors: software engineering, information systems"],
 *   }
 *
 * `kind` is one of: "degree" | "diploma" | "certificate" | "course".
 * Omit `endYear` for anything still in progress — the ledger renders it
 * as an open record with an ACTIVE tag.
 *
 * Consumed only via `@/lib/content/provider` (`getEducation()`), never
 * imported directly by a workspace. TODO(supabase): `education` table —
 * schema is in docs/AZMARA_DB_MIGRATION.md.
 */

import type { EducationRecord } from "@/lib/content/types";

export const EDUCATION: EducationRecord[] = [];
