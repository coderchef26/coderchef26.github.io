/**
 * POST /resume/tailor/pdf — a one-off tailored resume for the owner.
 * Needs the tailor session cookie; never cached; not saved anywhere.
 */
import { cookies } from "next/headers";
import {
	getExperience,
	getResumeContent,
	getResumeVersions,
} from "@/lib/content/provider";
import { pdfHeaders } from "@/lib/resume/http";
import { buildResume, resumeFileName } from "@/lib/resume/model";
import { renderResumePdf } from "@/lib/resume/pdf";
import {
	parseTailorRequest,
	SESSION_COOKIE,
	verifySession,
} from "@/lib/resume/tailor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const plain = (status: number, body: string) =>
	new Response(body, {
		status,
		headers: {
			"Content-Type": "text/plain; charset=utf-8",
			"Cache-Control": "no-store",
		},
	});

export async function POST(request: Request) {
	const secret = process.env.RESUME_TAILOR_SECRET;
	if (!secret) return plain(404, "Not found.");

	const token = (await cookies()).get(SESSION_COOKIE)?.value;
	if (!verifySession(token, secret, Date.now())) {
		return plain(401, "Your session has ended. Reload and unlock again.");
	}

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return plain(400, "Expected a JSON body.");
	}

	const [versions, experience] = await Promise.all([
		getResumeVersions(),
		getExperience(),
	]);
	const parsed = parseTailorRequest(body, {
		versions: new Set(versions.map((v) => v.slug)),
		experience: new Set(experience.map((e) => e.id)),
		workItems: new Set(experience.flatMap((e) => e.work.map((w) => w.id))),
	});
	if (!parsed.ok) return plain(400, parsed.error);

	const req = parsed.value;
	const version = versions.find((v) => v.slug === req.version);
	if (!version) return plain(400, "Unknown version.");

	try {
		const content = await getResumeContent(version.includeProjects);
		const model = buildResume(content, {
			...version,
			excludeExperience: [
				...version.excludeExperience,
				...req.excludeExperience,
			],
			excludeWorkItems: [...version.excludeWorkItems, ...req.excludeWorkItems],
			headline: req.headline ?? version.headline,
			summary: req.summary ?? version.summary,
		});
		const bytes = await renderResumePdf(model);
		return new Response(bytes as BodyInit, {
			headers: pdfHeaders(
				resumeFileName(model.name, version.label),
				"no-store",
			),
		});
	} catch (error) {
		console.error("[resume] tailored PDF render failed", error);
		return plain(500, "The resume could not be generated. Please try again.");
	}
}
