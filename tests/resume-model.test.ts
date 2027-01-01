/**
 * Resume model: content + version rules -> what goes on the page.
 * Fixtures are fictional.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ExperienceEntry } from "../src/lib/content/types.ts";
import {
	buildResume,
	formatRange,
	includesRole,
	type ResumeContent,
	type ResumeRules,
	resumeFileName,
} from "../src/lib/resume/model.ts";

const job = (
	id: string,
	start: string,
	end: string | undefined,
	extra: Partial<ExperienceEntry>,
	work: [string, string[]][],
): ExperienceEntry => ({
	id,
	slug: id,
	year: start.slice(0, 4),
	org: `${id} org`,
	role: `${id} role`,
	state: end ? "ESTABLISHED" : "ACTIVE",
	start,
	end,
	work: work.map(([d, skills], i) => ({
		id: `${id}-0${i + 1}`,
		description: d,
		skills,
	})),
	...extra,
});

const content: ResumeContent = {
	siteUrl: "https://example.dev",
	profile: {
		name: "Kiri Example",
		role: "Developer",
		location: "Dunedin, New Zealand",
		availability: true,
		email: "kiri@example.com",
		bio: "Builds tidy software.",
		social: {
			github: "https://github.com/kiri-example",
			linkedin: "https://www.linkedin.com/in/kiri-example/",
		},
	},
	experience: [
		job(
			"lab",
			"2024-03",
			undefined,
			{
				employmentType: "full_time",
				arrangement: "hybrid",
				location: "Dunedin, NZ",
				kind: "software",
			},
			[
				["Built a C# service for sample tracking", ["csharp"]],
				["Wrote Māori-language UI strings", ["react"]],
			],
		),
		job(
			"club",
			"2022-01",
			"2023-06",
			{ employmentType: "voluntary", kind: "community" },
			[["Ran the club website", ["react"]]],
		),
		job("shop", "2019-12", "2021-02", { kind: "retail" }, [
			["Served customers", ["service"]],
		]),
	],
	skills: [
		{ id: "react", name: "React", domain: "frontend" },
		{ id: "csharp", name: "C#", domain: "backend" },
		{ id: "service", name: "Customer service", domain: "people" },
	],
	domains: [
		{ id: "backend", label: "Backend" },
		{ id: "frontend", label: "Frontend" },
		{ id: "people", label: "People" },
	],
	education: [
		{
			id: "msc",
			institution: "Example University",
			credential: "Master of Examples",
			kind: "degree",
			startYear: "2025",
			endYear: "2026",
			notes: ["Graduation April 2027"],
		},
		{
			id: "cert",
			institution: "Example Body",
			credential: "Example Candidate",
			kind: "certificate",
			startYear: "2026",
		},
	],
	projects: [
		{
			id: "p1",
			slug: "cafe-site",
			name: "Cafe site",
			caption: "",
			year: "2021",
			stack: [],
			highlights: [],
			href: "https://cafe.example",
		},
		{
			id: "p2",
			slug: "repo-thing",
			name: "Repo thing",
			caption: "",
			year: "2024",
			stack: [],
			highlights: [],
			repo: { owner: "kiri-example", name: "repo-thing" },
		},
	],
};

const all: ResumeRules = {
	label: "Full profile",
	excludeExperience: [],
	excludeWorkItems: [],
	includeProjects: true,
};

describe("includesRole", () => {
	it("applies the same filters as buildResume", () => {
		const [lab, club, shop] = content.experience;
		const rules = { ...all, employmentTypes: ["full_time" as const] };
		assert.equal(includesRole(rules, lab), true);
		assert.equal(includesRole(rules, club), false);
		assert.equal(includesRole(rules, shop), false);
		assert.equal(
			includesRole({ ...all, excludeExperience: ["lab"] }, lab),
			false,
		);
	});
});

describe("formatRange", () => {
	it("shows Present for a current role", () => {
		assert.equal(formatRange("2026-08"), "Aug 2026 – Present");
	});
	it("shows both ends for a past role", () => {
		assert.equal(formatRange("2019-12", "2021-02"), "Dec 2019 – Feb 2021");
	});
});

describe("resumeFileName", () => {
	it("joins name and label with underscores", () => {
		assert.equal(
			resumeFileName("Alshafaraz Gazi", "Software Engineer"),
			"Alshafaraz_Gazi_Resume_Software_Engineer.pdf",
		);
	});
	it("drops characters that are unsafe in a file name", () => {
		assert.equal(
			resumeFileName("Kiri Example", 'Full "profile" / v2'),
			"Kiri_Example_Resume_Full_profile_v2.pdf",
		);
	});
});

describe("buildResume", () => {
	it("splits voluntary roles into Volunteering", () => {
		const m = buildResume(content, all);
		assert.deepEqual(
			m.experience.map((r) => r.title),
			["lab role", "shop role"],
		);
		assert.deepEqual(
			m.volunteering.map((r) => r.title),
			["club role"],
		);
	});

	it("fills each role's dates, details and bullets", () => {
		const [lab, shop] = buildResume(content, all).experience;
		assert.equal(lab.org, "lab org");
		assert.equal(lab.dates, "Mar 2024 – Present");
		assert.equal(lab.details, "Hybrid · Full-time · Dunedin, NZ");
		assert.deepEqual(lab.bullets, [
			"Built a C# service for sample tracking",
			"Wrote Māori-language UI strings",
		]);
		assert.equal(shop.details, "");
	});

	it("filters by employment type and kind, strictly", () => {
		const m = buildResume(content, {
			...all,
			employmentTypes: ["full_time", "part_time"],
			kinds: ["software", "retail"],
		});
		// shop has no employment type, so it never matches a type filter.
		assert.deepEqual(
			m.experience.map((r) => r.title),
			["lab role"],
		);
		assert.deepEqual(m.volunteering, []);
	});

	it("honours excluded roles and work items", () => {
		const m = buildResume(content, {
			...all,
			excludeExperience: ["shop"],
			excludeWorkItems: ["lab-02"],
		});
		assert.deepEqual(
			m.experience.map((r) => r.title),
			["lab role"],
		);
		assert.deepEqual(m.experience[0].bullets, [
			"Built a C# service for sample tracking",
		]);
	});

	it("lists only skills evidenced by included work items, in domain order", () => {
		assert.deepEqual(buildResume(content, all).skills, [
			{ domain: "Backend", names: ["C#"] },
			{ domain: "Frontend", names: ["React"] },
			{ domain: "People", names: ["Customer service"] },
		]);
		const m = buildResume(content, {
			...all,
			excludeWorkItems: ["lab-02"],
			excludeExperience: ["club", "shop"],
		});
		assert.deepEqual(m.skills, [{ domain: "Backend", names: ["C#"] }]);
	});

	it("uses the version's headline and summary over the profile", () => {
		const plain = buildResume(content, all);
		assert.equal(plain.headline, "Developer");
		assert.equal(plain.summary, "Builds tidy software.");
		const m = buildResume(content, {
			...all,
			headline: "Software Engineer",
			summary: "Ships reliable systems.",
		});
		assert.equal(m.headline, "Software Engineer");
		assert.equal(m.summary, "Ships reliable systems.");
	});

	it("includes only hand-written projects, and only when asked", () => {
		assert.deepEqual(buildResume(content, all).projects, [
			{ name: "Cafe site", year: "2021", href: "https://cafe.example" },
		]);
		assert.deepEqual(
			buildResume(content, { ...all, includeProjects: false }).projects,
			[],
		);
	});

	it("lists education with year ranges and notes", () => {
		assert.deepEqual(buildResume(content, all).education, [
			{
				credential: "Master of Examples",
				institution: "Example University",
				years: "2025 – 2026",
				notes: ["Graduation April 2027"],
			},
			{
				credential: "Example Candidate",
				institution: "Example Body",
				years: "2026 – Present",
				notes: [],
			},
		]);
	});

	it("shows a single year when a course starts and ends in the same year", () => {
		const m = buildResume(
			{
				...content,
				education: [
					{
						id: "short",
						institution: "Example Body",
						credential: "Short course",
						kind: "course",
						startYear: "2023",
						endYear: "2023",
					},
				],
			},
			all,
		);
		assert.equal(m.education[0].years, "2023");
	});

	it("puts contact details in the body and never a phone number", () => {
		const m = buildResume(content, all);
		assert.equal(m.name, "Kiri Example");
		assert.deepEqual(m.contact, [
			"Dunedin, New Zealand",
			"kiri@example.com",
			"linkedin.com/in/kiri-example",
			"github.com/kiri-example",
			"example.dev",
		]);
		assert.ok(!m.contact.some((c) => /\+?\d[\d\s-]{7,}/.test(c)));
	});

	it("leaves a note instead of an empty page when no roles match", () => {
		const m = buildResume(content, { ...all, kinds: ["astronaut"] });
		assert.deepEqual(m.experience, []);
		assert.deepEqual(m.volunteering, []);
		assert.equal(m.emptyNote, "No roles match this version yet.");
		assert.equal(buildResume(content, all).emptyNote, undefined);
	});
});
