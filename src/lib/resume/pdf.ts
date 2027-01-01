/**
 * Resume PDF renderer (server only). One column, plain headings, embedded
 * font, no tables or images: what applicant tracking systems read cleanly.
 * Written with createElement, not JSX, so `node --test` can load it.
 */
import path from "node:path";
import {
	Document,
	Font,
	Page,
	renderToBuffer,
	StyleSheet,
	Text,
	View,
} from "@react-pdf/renderer";
import { createElement as h, type ReactNode } from "react";
import type { ResumeModel, ResumeRole } from "./model";

const FAMILY = "Source Sans 3";
const fontDir = path.join(process.cwd(), "src", "lib", "resume", "fonts");

Font.register({
	family: FAMILY,
	fonts: [
		{ src: path.join(fontDir, "SourceSans3-Regular.ttf"), fontWeight: 400 },
		{ src: path.join(fontDir, "SourceSans3-SemiBold.ttf"), fontWeight: 600 },
		{ src: path.join(fontDir, "SourceSans3-Bold.ttf"), fontWeight: 700 },
	],
});
// No hyphenation: a word split across lines reads as two words to an ATS.
Font.registerHyphenationCallback((word) => [word]);

const INK = "#1a1a1a";
const MUTED = "#4a4a4a";

const s = StyleSheet.create({
	page: {
		fontFamily: FAMILY,
		fontSize: 10.5,
		lineHeight: 1.35,
		color: INK,
		paddingVertical: 48,
		paddingHorizontal: 51, // about 18 mm
	},
	name: { fontSize: 20, fontWeight: 700, lineHeight: 1.2 },
	headline: { fontSize: 12, fontWeight: 600, marginTop: 2 },
	contact: { fontSize: 9.5, color: MUTED, marginTop: 4 },
	section: { marginTop: 12 },
	heading: {
		fontSize: 11.5,
		fontWeight: 700,
		borderBottomWidth: 0.75,
		borderBottomColor: MUTED,
		paddingBottom: 2,
		marginBottom: 5,
	},
	strong: { fontWeight: 600 },
	role: { marginBottom: 7 },
	roleTitle: { fontWeight: 600 },
	meta: { color: MUTED },
	bullet: { flexDirection: "row", marginTop: 1.5 },
	dot: { width: 10 },
	bulletText: { flex: 1 },
	entry: { marginBottom: 4 },
});

const section = (title: string, ...children: ReactNode[]) =>
	h(
		View,
		{ style: s.section },
		h(Text, { style: s.heading, minPresenceAhead: 30 }, title),
		...children,
	);

const bullet = (text: string, key: number) =>
	h(
		View,
		// A bullet never splits: the marker and its text stay on one page.
		{ key, style: s.bullet, wrap: false },
		h(Text, { style: s.dot }, "•"),
		h(Text, { style: s.bulletText }, text),
	);

/** The role's header and first bullet never split across a page. */
const role = (r: ResumeRole, key: number) => {
	const [first, ...rest] = r.bullets;
	return h(
		View,
		{ key, style: s.role },
		h(
			View,
			{ wrap: false },
			h(Text, { style: s.roleTitle }, r.title),
			h(Text, { style: s.meta }, `${r.org} | ${r.dates}`),
			r.details ? h(Text, { style: s.meta }, r.details) : null,
			first === undefined ? null : bullet(first, 0),
		),
		...rest.map((b, i) => bullet(b, i + 1)),
	);
};

function resumeDocument(m: ResumeModel) {
	const roles = (list: ResumeRole[]) => list.map(role);
	return h(
		Document,
		{
			title: `${m.name} — Resume`,
			author: m.name,
			subject: m.label,
			creator: "coderchef26.dev",
			producer: "coderchef26.dev",
			language: "en-NZ",
		},
		h(
			Page,
			{ size: "A4", style: s.page },
			h(Text, { style: s.name }, m.name),
			h(Text, { style: s.headline }, m.headline),
			h(Text, { style: s.contact }, m.contact.join(" | ")),
			m.summary ? section("Summary", h(Text, null, m.summary)) : null,
			m.skills.length
				? section(
						"Skills",
						...m.skills.map((g, i) =>
							h(
								Text,
								{ key: i, style: s.entry },
								h(Text, { style: s.strong }, `${g.domain}: `),
								g.names.join(", "),
							),
						),
					)
				: null,
			m.experience.length || m.emptyNote
				? section(
						"Experience",
						...(m.emptyNote && !m.experience.length
							? [h(Text, { key: "empty" }, m.emptyNote)]
							: roles(m.experience)),
					)
				: null,
			m.volunteering.length
				? section("Volunteering", ...roles(m.volunteering))
				: null,
			m.projects.length
				? section(
						"Projects",
						...m.projects.map((p, i) =>
							h(
								Text,
								{ key: i, style: s.entry },
								h(Text, { style: s.strong }, p.name),
								[p.year && ` (${p.year})`, p.href && ` | ${p.href}`]
									.filter(Boolean)
									.join(""),
							),
						),
					)
				: null,
			m.education.length
				? section(
						"Education",
						...m.education.map((e, i) =>
							h(
								View,
								{ key: i, style: s.entry, wrap: false },
								h(Text, { style: s.roleTitle }, e.credential),
								h(Text, { style: s.meta }, `${e.institution} | ${e.years}`),
								...e.notes.map((n, j) => h(Text, { key: j }, n)),
							),
						),
					)
				: null,
		),
	);
}

export async function renderResumePdf(m: ResumeModel): Promise<Uint8Array> {
	return renderToBuffer(resumeDocument(m));
}
