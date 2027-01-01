/**
 * On Vercel the function filesystem is read-only except /tmp, so the
 * @azmr audit log must be pointed there before the adapter loads.
 */
import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { auditLogPath } from "../src/lib/content/runtime-env.ts";

describe("auditLogPath", () => {
	beforeEach(() => {
		delete process.env.VERCEL;
		delete process.env.AZMARA_AUDIT_LOG;
	});

	it("moves the audit log to /tmp on Vercel", () => {
		process.env.VERCEL = "1";
		assert.equal(auditLogPath(), "/tmp/azmara/audit.log");
		assert.equal(process.env.AZMARA_AUDIT_LOG, "/tmp/azmara/audit.log");
	});

	it("keeps an explicit setting", () => {
		process.env.VERCEL = "1";
		process.env.AZMARA_AUDIT_LOG = "/var/log/custom.log";
		assert.equal(auditLogPath(), "/var/log/custom.log");
	});

	it("leaves local runs alone", () => {
		assert.equal(auditLogPath(), undefined);
		assert.equal(process.env.AZMARA_AUDIT_LOG, undefined);
	});
});
