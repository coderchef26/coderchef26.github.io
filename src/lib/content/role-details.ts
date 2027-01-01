/**
 * Role details: employment type, work arrangement and location.
 * Pure (no I/O) so the Experience page and the resume share one wording.
 */
import type { Arrangement, EmploymentType } from "./types";

const EMPLOYMENT_LABELS: Record<EmploymentType, string> = {
	full_time: "Full-time",
	part_time: "Part-time",
	contract: "Contract",
	freelance: "Freelance",
	casual: "Casual",
	voluntary: "Voluntary",
};

const ARRANGEMENT_LABELS: Record<Arrangement, string> = {
	onsite: "On-site",
	hybrid: "Hybrid",
	remote: "Remote",
};

export const employmentLabel = (t: EmploymentType): string =>
	EMPLOYMENT_LABELS[t];

export function parseEmploymentType(v: unknown): EmploymentType | undefined {
	return typeof v === "string" && Object.hasOwn(EMPLOYMENT_LABELS, v)
		? (v as EmploymentType)
		: undefined;
}

export function parseArrangement(v: unknown): Arrangement | undefined {
	return typeof v === "string" && Object.hasOwn(ARRANGEMENT_LABELS, v)
		? (v as Arrangement)
		: undefined;
}

/** "Hybrid · Full-time · Hamilton, NZ"; unknown parts are left out. */
export function detailsLine(e: {
	arrangement?: Arrangement;
	employmentType?: EmploymentType;
	location?: string;
}): string {
	return [
		e.arrangement && ARRANGEMENT_LABELS[e.arrangement],
		e.employmentType && EMPLOYMENT_LABELS[e.employmentType],
		e.location?.trim(),
	]
		.filter(Boolean)
		.join(" · ");
}
