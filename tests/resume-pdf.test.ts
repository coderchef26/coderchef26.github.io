/**
 * Resume PDF: render a model, read the text back the way an ATS would.
 * Fixtures are fictional.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { extractText, getDocumentProxy } from "unpdf";
import type { ResumeModel, ResumeRole } from "../src/lib/resume/model.ts";
import { renderResumePdf } from "../src/lib/resume/pdf.ts";

const role = (n: number, bullets = 2): ResumeRole => ({
	title: `Role ${n} title`,
	org: `Org ${n}`,
	dates: "Aug 2026 – Present",
	details: n === 1 ? "Hybrid · Full-time · Whangārei, NZ" : "",
	bullets: Array.from(
		{ length: bullets },
		(_, i) => `Did thing ${i + 1} at role ${n} using C# & React`,
	),
});

const model: ResumeModel = {
	name: "Kiri Example",
	headline: "Software Engineer",
	label: "Software Engineer",
	contact: ["Ōtautahi, New Zealand", "kiri@example.com", "example.dev"],
	summary: "Builds tidy, well-tested software.",
	skills: [
		{ domain: "Backend", names: ["C#", ".NET"] },
		{ domain: "Frontend", names: ["React"] },
	],
	experience: [role(1), role(2)],
	volunteering: [role(3, 1)],
	projects: [{ name: "Cafe site", year: "2021", href: "https://cafe.example" }],
	education: [
		{
			credential: "Master of Examples",
			institution: "Example University",
			years: "2025 – 2026",
			notes: ["Graduation April 2027"],
		},
	],
};

async function read(m: ResumeModel) {
	const pdf = await getDocumentProxy(new Uint8Array(await renderResumePdf(m)));
	const { totalPages, text } = await extractText(pdf, { mergePages: true });
	const meta = await pdf.getMetadata();
	return { totalPages, text, info: meta.info as Record<string, unknown> };
}

const order = (text: string, parts: string[]) => {
	let at = -1;
	for (const p of parts) {
		const i = text.indexOf(p, at + 1);
		assert.ok(i > at, `"${p}" should come after position ${at}`);
		at = i;
	}
};

describe("renderResumePdf", () => {
	it("reads back headings and roles in order", async () => {
		const { text } = await read(model);
		order(text, [
			"Kiri Example",
			"Software Engineer",
			"Summary",
			"Skills",
			"Experience",
			"Role 1 title",
			"Role 2 title",
			"Volunteering",
			"Role 3 title",
			"Projects",
			"Cafe site",
			"Education",
			"Master of Examples",
		]);
	});

	it("keeps macrons, en dashes, C# and & intact", async () => {
		const { text } = await read(model);
		for (const s of [
			"Ōtautahi",
			"Whangārei",
			"Aug 2026 – Present",
			"C# & React",
		]) {
			assert.ok(text.includes(s), `missing "${s}"`);
		}
	});

	it("never prints a phone number", async () => {
		const { text } = await read(model);
		assert.ok(!/\+?\d[\d\s-]{8,}\d/.test(text));
	});

	it("sets document metadata", async () => {
		const { info } = await read(model);
		assert.equal(info.Title, "Kiri Example — Resume");
		assert.equal(info.Author, "Kiri Example");
		assert.equal(info.Subject, "Software Engineer");
	});

	it("flows a long profile onto more pages", async () => {
		const long = {
			...model,
			experience: Array.from({ length: 12 }, (_, i) => role(i + 1, 6)),
		};
		const { totalPages, text } = await read(long);
		assert.ok(totalPages >= 2, `got ${totalPages} page(s)`);
		order(text, ["Role 11 title", "Role 12 title", "Education"]);
	});

	it("never strands a bullet marker at the foot of a page", async () => {
		const wordy = (n: number): ResumeRole => ({
			...role(n, 0),
			bullets: Array.from(
				{ length: 14 },
				(_, i) =>
					`Bullet ${i + 1} of role ${n}: ${"delivered a long and detailed piece of work ".repeat((i % 3) + 1)}`,
			),
		});
		for (const count of [3, 4, 5]) {
			const m = {
				...model,
				experience: Array.from({ length: count }, (_, i) => wordy(i + 1)),
			};
			const pdf = await getDocumentProxy(
				new Uint8Array(await renderResumePdf(m)),
			);
			const { text } = await extractText(pdf, { mergePages: false });
			for (const [i, page] of text.entries()) {
				assert.ok(
					!page.trimEnd().endsWith("•"),
					`page ${i + 1} of ${count}-role resume ends with a bare bullet`,
				);
			}
		}
	});

	it("shows the empty note on one page when no roles match", async () => {
		const { totalPages, text } = await read({
			...model,
			experience: [],
			volunteering: [],
			emptyNote: "No roles match this version yet.",
		});
		assert.equal(totalPages, 1);
		assert.ok(text.includes("No roles match this version yet."));
		assert.ok(!text.includes("Volunteering"));
	});
});
