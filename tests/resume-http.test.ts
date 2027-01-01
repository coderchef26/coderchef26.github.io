/**
 * Resume PDF response headers.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { pdfHeaders } from "../src/lib/resume/http.ts";

describe("pdfHeaders", () => {
	it("serves a cached download for published versions", () => {
		const h = pdfHeaders("Kiri_Example_Resume_Full_profile.pdf", "public");
		assert.equal(h["Content-Type"], "application/pdf");
		assert.equal(
			h["Content-Disposition"],
			'attachment; filename="Kiri_Example_Resume_Full_profile.pdf"',
		);
		assert.equal(
			h["Cache-Control"],
			"public, max-age=0, s-maxage=300, stale-while-revalidate=3600",
		);
		assert.equal(h["X-Content-Type-Options"], "nosniff");
	});

	it("never caches a tailored download", () => {
		const h = pdfHeaders("Kiri_Example_Resume_Tailored.pdf", "no-store");
		assert.equal(h["Cache-Control"], "private, no-store");
	});

	it("strips quotes and line breaks from the file name", () => {
		const h = pdfHeaders('bad"\r\nname.pdf', "no-store");
		assert.equal(
			h["Content-Disposition"],
			'attachment; filename="badname.pdf"',
		);
	});
});
