/**
 * Response headers for resume PDF downloads.
 */

/** Published versions: edge-cached like the pages (about 5 minutes). */
const PUBLIC_CACHE =
	"public, max-age=0, s-maxage=300, stale-while-revalidate=3600";

export function pdfHeaders(
	fileName: string,
	cache: "public" | "no-store",
): Record<string, string> {
	const safe = fileName.replace(/["\r\n\\]/g, "");
	return {
		"Content-Type": "application/pdf",
		"Content-Disposition": `attachment; filename="${safe}"`,
		"Cache-Control": cache === "public" ? PUBLIC_CACHE : "private, no-store",
		"X-Content-Type-Options": "nosniff",
	};
}
