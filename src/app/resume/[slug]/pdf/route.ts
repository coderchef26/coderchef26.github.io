/**
 * GET /resume/<version>/pdf — a published resume version as a PDF download.
 * Built on request from the database; the CDN keeps it for about 5 minutes.
 */
import {
	getResumeContent,
	getResumeVersions,
	isContentBackendUp,
} from "@/lib/content/provider";
import { pdfHeaders } from "@/lib/resume/http";
import { buildResume, resumeFileName } from "@/lib/resume/model";
import { renderResumePdf } from "@/lib/resume/pdf";

export const runtime = "nodejs";

const plain = (status: number, body: string) =>
	new Response(body, {
		status,
		headers: {
			"Content-Type": "text/plain; charset=utf-8",
			"Cache-Control": "no-store",
		},
	});

export async function GET(
	_request: Request,
	{ params }: { params: Promise<{ slug: string }> },
) {
	const { slug } = await params;
	const version = (await getResumeVersions()).find((v) => v.slug === slug);
	if (!version) {
		return (await isContentBackendUp())
			? plain(404, "No published resume version by that name.")
			: plain(
					503,
					"Resume data is unavailable right now. Please try again shortly.",
				);
	}

	try {
		const content = await getResumeContent(version.includeProjects);
		const model = buildResume(content, version);
		const bytes = await renderResumePdf(model);
		return new Response(bytes as BodyInit, {
			headers: pdfHeaders(resumeFileName(model.name, version.label), "public"),
		});
	} catch (error) {
		console.error("[resume] PDF render failed", error);
		return plain(
			500,
			"The resume could not be generated. Please try again shortly.",
		);
	}
}
