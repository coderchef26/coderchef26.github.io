/**
 * On Vercel the function filesystem is read-only except /tmp, so the
 * @azmr audit log must be pointed there before the adapter loads.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

describe("runtime-env", () => {
	it("moves the audit log to /tmp on Vercel", async () => {
		process.env.VERCEL = "1";
		delete process.env.AZMARA_AUDIT_LOG;
		const { auditLogPath } = await import(
			"../src/lib/content/runtime-env.ts?vercel"
		);
		assert.equal(auditLogPath(), "/tmp/azmara/audit.log");
		assert.equal(process.env.AZMARA_AUDIT_LOG, "/tmp/azmara/audit.log");
	});

	it("keeps an explicit setting", async () => {
		const { auditLogPath } = await import(
			"../src/lib/content/runtime-env.ts?explicit"
		);
		process.env.AZMARA_AUDIT_LOG = "/var/log/custom.log";
		assert.equal(auditLogPath(), "/var/log/custom.log");
	});

	it("leaves local runs alone", async () => {
		delete process.env.VERCEL;
		delete process.env.AZMARA_AUDIT_LOG;
		const { auditLogPath } = await import(
			"../src/lib/content/runtime-env.ts?local"
		);
		assert.equal(auditLogPath(), undefined);
		assert.equal(process.env.AZMARA_AUDIT_LOG, undefined);
	});
});
