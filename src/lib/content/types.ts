/**
 * CMS-agnostic content interfaces (plan §CMS decision / Payload migration).
 *
 * These are the shapes that ALL workspaces consume — regardless of
 * whether the data comes from Supabase (`@azmr/db-supabase`),
 * or any future adapter.
 *
 * Convention: every type has an `id` (slug or UUID) and a `slug`
 * suitable for use in URL paths.
 */

// ---------------------------------------------------------------------------
// Shared primitives
// ---------------------------------------------------------------------------

/** A row in any HUD StatusTable (label : value [: value]). */
export interface StatusRow {
	label: string;
	values: string[];
}

/** Public GitHub repository coordinates, used for live deploy status. */
export interface Repo {
	owner: string;
	name: string;
}

// ---------------------------------------------------------------------------
// Project
// ---------------------------------------------------------------------------

export interface Project {
	id: string;
	slug: string;
	name: string;
	caption: string;
	year: string;
	stack: string[];
	highlights: string[];
	/** External URL (GitHub, live site, etc.) */
	href?: string;
	/** Featured image URL or relative path */
	image?: string;
	/**
	 * Public repo to query for live build/deploy status.
	 * Omit for private or non-GitHub work — the UI degrades silently.
	 */
	repo?: Repo;
	/** Live GitHub/npm signals. Absent for hand-written, non-GitHub projects. */
	stats?: ProjectStats;
}

/** Default-branch CI state, from check runs and commit statuses. */
export type BuildState = "passing" | "failing" | "pending" | "unknown";

/**
 * A project's "rating": separate, real signals rather than one invented
 * score. Optional fields are omitted when GitHub/npm didn't answer.
 */
export interface ProjectStats {
	stars: number;
	forks: number;
	/** ISO timestamp of the last push to any branch. */
	pushedAt: string;
	/** Commits on the default branch in the last 90 days. */
	commits90d?: number;
	/** True when the count hit the page cap — render as "100+". */
	commits90dCapped?: boolean;
	build: BuildState;
	/** Latest release tag, or latest git tag when there are no releases. */
	release?: string;
	/** Summed last-week npm downloads of packages published from the repo. */
	npmWeekly?: number;
	npmPackages?: number;
	/** Languages by bytes, largest first. */
	languages: { name: string; bytes: number }[];
}

// ---------------------------------------------------------------------------
// Experience / Career entry
// ---------------------------------------------------------------------------

export type ConnectionState = "ESTABLISHED" | "ACTIVE" | "SYN_SENT";

export interface ExperienceEntry {
	id: string;
	slug: string;
	year: string;
	/** Company / client name */
	org: string;
	/** Role title for display */
	role: string;
	/** TCP-state label used in the terminal log */
	state: ConnectionState;
	/** Full prose description (optional, for detail views) */
	description?: string;
}

// ---------------------------------------------------------------------------
// Profile (singleton — no list)
// ---------------------------------------------------------------------------

export interface Profile {
	name: string;
	role: string;
	location: string;
	availability: boolean;
	/** Public contact email. Omit until the owner supplies one. */
	email?: string;
	bio?: string;
	social?: {
		github?: string;
		linkedin?: string;
		instagram?: string;
		twitter?: string;
	};
}

// ---------------------------------------------------------------------------
// Skills / capability matrix
// ---------------------------------------------------------------------------

/**
 * One axis of the capability radar (plan §4: "categories around the sweep").
 * A radar needs at least three axes; consumers must guard shorter lists.
 */
export interface SkillDomain {
	id: string;
	/** Axis label — keep ≤ 12 chars so radar labels don't collide. */
	label: string;
	/** 0–100 aggregate proficiency; drives the polygon and the meters. */
	level: number;
	/** One-line description used in the readout column. */
	summary: string;
}

/** A single named capability, rolled up under a SkillDomain. */
export interface Skill {
	id: string;
	name: string;
	/** SkillDomain["id"] this skill belongs to. */
	domain: string;
	/** 0–100 proficiency. */
	level: number;
	/** Years of hands-on use. */
	years: number;
}

// ---------------------------------------------------------------------------
// Education / training ledger
// ---------------------------------------------------------------------------

/** What kind of record this is — drives the ledger's tag column. */
export type CredentialKind = "degree" | "diploma" | "certificate" | "course";

/**
 * One row of the training ledger: a qualification, certification or
 * substantial course. `endYear` omitted means "in progress".
 *
 * NOTE: these are public claims about your credentials. The static
 * records live only in the `education` table; there is no static set.
 */
export interface EducationRecord {
	id: string;
	institution: string;
	/** Award as it should be written, e.g. "Bachelor of Computer Science". */
	credential: string;
	kind: CredentialKind;
	/** Four-digit year the record started. */
	startYear: string;
	/** Four-digit year awarded; omit while in progress. */
	endYear?: string;
	field?: string;
	location?: string;
	/** Short factual bullets (majors, thesis, honours). */
	notes?: string[];
}

// ---------------------------------------------------------------------------
// Blog post
// ---------------------------------------------------------------------------

export interface Post {
	id: string;
	slug: string;
	title: string;
	excerpt: string;
	publishedAt: string; // ISO-8601 date string
	readingTimeMin: number;
	tags: string[];
	/** Hero image URL or relative path */
	image?: string;
	/** Full MDX/HTML content (only loaded on the detail route) */
	content?: string;
}

// ---------------------------------------------------------------------------
// Resume engine
// ---------------------------------------------------------------------------

export type ResumeStageKey = "SCANNING" | "MATCHING" | "BUILDING" | "EXPORTING";

export interface ResumeStage {
	key: ResumeStageKey;
	title: string;
	subtitle: string;
}

/** One entry in the versioned resume vault (rendered as a StatusTable row). */
export interface ResumeVersion extends StatusRow {
	/** e.g. "v3.2" — mirrored into `label` for table rendering. */
	label: string;
	/** [targetRole, isoDate] */
	values: string[];
}
