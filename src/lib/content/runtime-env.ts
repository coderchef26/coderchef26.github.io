/**
 * Runtime environment fixes that must run before @azmr/db-supabase loads.
 *
 * @azmr/security writes its audit log to `.azmara/audit.log` under the
 * working directory by default. On Vercel that is /var/task, which is
 * read-only, so loading the adapter outside the build threw EROFS. Point
 * the log at /tmp there unless AZMARA_AUDIT_LOG is already set.
 * Import this module first, for its side effect.
 */
export function auditLogPath(): string | undefined {
	if (process.env.VERCEL && !process.env.AZMARA_AUDIT_LOG) {
		process.env.AZMARA_AUDIT_LOG = "/tmp/azmara/audit.log";
	}
	return process.env.AZMARA_AUDIT_LOG;
}

auditLogPath();
