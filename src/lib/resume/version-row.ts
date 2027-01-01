/**
 * Maps a `resume_versions` row to version rules. Pure, so it is unit tested.
 */
import { parseEmploymentType } from "../content/role-details.ts";
import type { EmploymentType, ResumeVersionRules } from "../content/types";

const text = (v: unknown): string | undefined =>
	typeof v === "string" && v.trim() ? v.trim() : undefined;

const strings = (v: unknown): string[] =>
	Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];

/** Null means "no filter". */
const filter = <T>(v: unknown, keep: (s: string) => T | undefined) =>
	Array.isArray(v)
		? strings(v)
				.map(keep)
				.filter((x): x is T => x !== undefined)
		: undefined;

export function parseVersionRow(
	row: Record<string, unknown>,
): ResumeVersionRules | null {
	const slug = text(row.slug);
	const label = text(row.label);
	if (!slug || !label || row.published !== true) return null;
	return {
		slug,
		label,
		headline: text(row.headline),
		summary: text(row.summary),
		employmentTypes: filter<EmploymentType>(
			row.employment_types,
			parseEmploymentType,
		),
		kinds: filter<string>(row.kinds, text),
		excludeExperience: strings(row.exclude_experience),
		excludeWorkItems: strings(row.exclude_work_items),
		includeProjects: row.include_projects === true,
		issuedAt: text(row.issued_at) ?? "",
	};
}
