/**
 * Resume model: database content + version rules -> what goes on the page.
 * Pure (no I/O, no React) so any renderer (PDF now, Word later) can use it.
 * Spec: docs/superpowers/specs/2027-01-01-resume-generator-design.md
 */
import { detailsLine } from "../content/role-details.ts";
import type {
	EducationRecord,
	ExperienceEntry,
	Profile,
	Project,
	ResumeVersionRules,
	Skill,
	SkillDomain,
} from "../content/types";

export interface ResumeContent {
	profile: Profile;
	/** Newest first, as the provider returns it. */
	experience: ExperienceEntry[];
	skills: Pick<Skill, "id" | "name" | "domain">[];
	/** Display order of the Skills section. */
	domains: Pick<SkillDomain, "id" | "label">[];
	education: EducationRecord[];
	projects: Project[];
	/** The portfolio URL, listed with the contact details. */
	siteUrl: string;
}

export type ResumeRules = Omit<ResumeVersionRules, "slug" | "issuedAt">;

export interface ResumeRole {
	title: string;
	org: string;
	dates: string;
	/** "Hybrid · Full-time · Hamilton, NZ"; "" when nothing is known. */
	details: string;
	bullets: string[];
}

export interface ResumeModel {
	name: string;
	headline: string;
	label: string;
	/** Location, email and links, as visible text. Never a phone number. */
	contact: string[];
	summary?: string;
	skills: { domain: string; names: string[] }[];
	experience: ResumeRole[];
	volunteering: ResumeRole[];
	projects: { name: string; year?: string; href?: string }[];
	education: {
		credential: string;
		institution: string;
		years: string;
		notes: string[];
	}[];
	/** Set when no role matches, so the PDF says so instead of looking broken. */
	emptyNote?: string;
}

const MONTHS = [
	"Jan",
	"Feb",
	"Mar",
	"Apr",
	"May",
	"Jun",
	"Jul",
	"Aug",
	"Sep",
	"Oct",
	"Nov",
	"Dec",
];

const monthYear = (ym: string): string => {
	const [y, m] = ym.split("-");
	return `${MONTHS[Number(m) - 1] ?? ""} ${y}`.trim();
};

/** "Aug 2026 – Present", "Dec 2019 – Feb 2021". */
export function formatRange(start: string, end?: string): string {
	return `${monthYear(start)} – ${end ? monthYear(end) : "Present"}`;
}

/** "Alshafaraz_Gazi_Resume_Software_Engineer.pdf". */
export function resumeFileName(name: string, label: string): string {
	const part = (s: string) =>
		s
			.replace(/[^A-Za-z0-9 _-]/g, "")
			.trim()
			.replace(/\s+/g, "_");
	return `${part(name)}_Resume_${part(label)}.pdf`;
}

/** "https://www.linkedin.com/in/x/" -> "linkedin.com/in/x". */
const bareUrl = (u: string) =>
	u
		.replace(/^https?:\/\//, "")
		.replace(/^www\./, "")
		.replace(/\/+$/, "");

const matches = <T>(filter: T[] | undefined, value: T | undefined) =>
	!filter || (value !== undefined && filter.includes(value));

/** Whether a version's rules pick this role. Unknown values never match a filter. */
export function includesRole(
	r: Pick<ResumeRules, "excludeExperience" | "employmentTypes" | "kinds">,
	e: ExperienceEntry,
): boolean {
	return (
		!r.excludeExperience.includes(e.id) &&
		matches(r.employmentTypes, e.employmentType) &&
		matches(r.kinds, e.kind)
	);
}

export function buildResume(c: ResumeContent, r: ResumeRules): ResumeModel {
	const droppedItems = new Set(r.excludeWorkItems);
	const roles = c.experience.filter((e) => includesRole(r, e));

	const usedSkills = new Set<string>();
	const toRole = (e: ExperienceEntry): ResumeRole => {
		const work = e.work.filter((w) => !droppedItems.has(w.id));
		for (const w of work) for (const s of w.skills) usedSkills.add(s);
		return {
			title: e.role,
			org: e.org,
			dates: formatRange(e.start, e.end),
			details: detailsLine(e),
			bullets: work.map((w) => w.description),
		};
	};
	const isVoluntary = (e: ExperienceEntry) => e.employmentType === "voluntary";
	const experience = roles.filter((e) => !isVoluntary(e)).map(toRole);
	const volunteering = roles.filter(isVoluntary).map(toRole);

	const skills = c.domains
		.map((d) => ({
			domain: d.label,
			names: c.skills
				.filter((s) => s.domain === d.id && usedSkills.has(s.id))
				.map((s) => s.name),
		}))
		.filter((g) => g.names.length > 0);

	const p = c.profile;
	const contact = [
		p.location,
		p.email,
		p.social?.linkedin && bareUrl(p.social.linkedin),
		p.social?.github && bareUrl(p.social.github),
		bareUrl(c.siteUrl),
	].filter((x): x is string => Boolean(x?.trim()));

	return {
		name: p.name,
		headline: r.headline ?? p.role,
		label: r.label,
		contact,
		summary: r.summary ?? p.bio,
		skills,
		experience,
		volunteering,
		projects: r.includeProjects
			? c.projects
					.filter((pr) => !pr.repo)
					.map((pr) => ({ name: pr.name, year: pr.year, href: pr.href }))
			: [],
		education: c.education.map((e) => ({
			credential: e.credential,
			institution: e.institution,
			years:
				e.endYear === e.startYear
					? e.startYear
					: `${e.startYear} – ${e.endYear ?? "Present"}`,
			notes: e.notes ?? [],
		})),
		emptyNote:
			roles.length === 0 ? "No roles match this version yet." : undefined,
	};
}
