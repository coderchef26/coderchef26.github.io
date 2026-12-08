/**
 * Resume engine — mock generator data (plan §4 screen D / §7 phase 5).
 * TODO(payload): replace `RESUME_VERSIONS` with the Payload `Post`/vault
 * collection once the resume-vault schema exists; stages stay client-only
 * (no real PDF/DOCX generation yet — see backlog item 3).
 */
export type ResumeStageKey = "SCANNING" | "MATCHING" | "BUILDING" | "EXPORTING";

export type ResumeStage = {
	key: ResumeStageKey;
	title: string;
	subtitle: string;
};

export const RESUME_STAGES: ResumeStage[] = [
	{
		key: "SCANNING",
		title: "Scanning",
		subtitle: "Reading target role & job description signal",
	},
	{
		key: "MATCHING",
		title: "Matching",
		subtitle: "Cross-referencing skills radar against requirements",
	},
	{
		key: "BUILDING",
		title: "Building",
		subtitle: "Assembling sections from the experience log",
	},
	{
		key: "EXPORTING",
		title: "Exporting",
		subtitle: "Rendering versioned PDF + DOCX artifacts",
	},
];

export const RESUME_VERSIONS = [
	{ label: "v3.2", values: ["Senior Full-Stack", "2026-07-01"] },
	{ label: "v3.1", values: ["Platform Engineer", "2026-05-14"] },
	{ label: "v3.0", values: ["General", "2026-02-03"] },
];

export const RESUME_STATUS = [
	{ label: "Target role", values: ["Senior", "Full-Stack"] },
	{ label: "Format", values: ["PDF", "DOCX"] },
	{ label: "Vault", values: ["3", "versions"] },
	{ label: "Source", values: ["Experience", "log"] },
];
