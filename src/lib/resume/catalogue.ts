/**
 * The resume versions offered for download, and a one-line description of
 * each version's rules. Pure, so it is unit tested.
 */
import { employmentLabel } from "../content/role-details.ts";
import type {
	EmploymentType,
	ExperienceEntry,
	ResumeVersionRules,
} from "../content/types";
import { includesRole } from "./model.ts";

export interface DownloadableVersion {
	slug: string;
	label: string;
	description: string;
	issuedAt: string;
	href: string;
}

const PAID: EmploymentType[] = [
	"full_time",
	"part_time",
	"contract",
	"freelance",
	"casual",
];

/** "a", "a and b", "a, b and c". */
const list = (items: string[]) =>
	items.length < 2
		? (items[0] ?? "")
		: `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** e.g. "Paid roles · Software and web work", "Every role · With projects". */
export function describeRules(v: ResumeVersionRules): string {
	const parts: string[] = [];
	const types = v.employmentTypes;
	if (types) {
		const paidOnly =
			types.length === PAID.length && PAID.every((t) => types.includes(t));
		parts.push(
			paidOnly
				? "Paid roles"
				: `${list(types.map((t, i) => (i === 0 ? employmentLabel(t) : employmentLabel(t).toLowerCase())))} roles`,
		);
	}
	if (v.kinds?.length) parts.push(`${capitalise(list(v.kinds))} work`);
	if (parts.length === 0) parts.push("Every role");
	if (v.includeProjects) parts.push("With projects");
	return parts.join(" · ");
}

/** Versions that pick at least one role; empty ones are not offered. */
export function downloadable(
	versions: ResumeVersionRules[],
	experience: ExperienceEntry[],
): DownloadableVersion[] {
	return versions
		.filter((v) => experience.some((e) => includesRole(v, e)))
		.map((v) => ({
			slug: v.slug,
			label: v.label,
			description: describeRules(v),
			issuedAt: v.issuedAt,
			href: `/resume/${v.slug}/pdf`,
		}));
}
