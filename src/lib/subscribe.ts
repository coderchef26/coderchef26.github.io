import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Post } from "@/lib/content/types";

/**
 * Blog subscriber mutations — deliberately separate from
 * `@/lib/content/provider` (read-only by contract; see its header).
 * Server-only: never import this from a client component.
 *
 * Uses the anon key for `subscribe`/`unsubscribe` (the RLS policies in
 * `docs/AZMARA_DB_MIGRATION.md` §5 grant exactly those two operations to
 * `anon` and nothing else — no public SELECT on `subscribers` is ever
 * possible). `notifySubscribers` needs to read the list, so it requires
 * the service-role key and no-ops with a clear log line if that env var
 * is unset, rather than throwing.
 */

const url = process.env.SUPABASE_URL;
const anonKey = process.env.SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const anon = url && anonKey ? createClient(url, anonKey) : null;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type SubscribeResult =
	| { ok: true; message: string }
	| { ok: false; message: string };

/** Insert a subscriber row. RLS allows anon INSERT only — see migration doc. */
export async function subscribe(email: string): Promise<SubscribeResult> {
	const trimmed = email.trim().toLowerCase();
	if (!EMAIL_RE.test(trimmed)) {
		return { ok: false, message: "That doesn't look like a valid email." };
	}
	if (!anon) {
		return {
			ok: false,
			message: "Subscriptions aren't configured on this deployment yet.",
		};
	}
	const { error } = await anon.from("subscribers").insert({ email: trimmed });
	if (error) {
		// Postgres unique_violation on the email column — already subscribed.
		if (error.code === "23505") {
			return { ok: true, message: "You're already on the list." };
		}
		console.error("[subscribe] insert failed", error);
		return {
			ok: false,
			message: "Couldn't subscribe right now — try again shortly.",
		};
	}
	return { ok: true, message: "Subscribed. You'll hear about new posts only." };
}

/** Calls the `unsubscribe(token)` RPC — the only way to act on the table without a SELECT policy. */
export async function unsubscribe(token: string): Promise<boolean> {
	if (!anon) return false;
	const { data, error } = await anon.rpc("unsubscribe", { token });
	if (error) {
		console.error("[unsubscribe] rpc failed", error);
		return false;
	}
	return data === true;
}

/**
 * Emails every active subscriber about a newly published post via the
 * Resend HTTP API directly (no SDK — matches `src/lib/github/status.ts`'s
 * plain-fetch convention). Requires SUPABASE_SERVICE_ROLE_KEY (to read the
 * subscriber list, which RLS otherwise denies to everyone) and
 * RESEND_API_KEY + RESEND_FROM. Missing config is logged and treated as
 * zero-sent, never thrown — this must never be able to break publishing.
 */
export async function notifySubscribers(
	post: Post,
	siteUrl: string,
): Promise<{ sent: number; configured: boolean }> {
	const resendKey = process.env.RESEND_API_KEY;
	const from = process.env.RESEND_FROM;
	if (!url || !serviceKey || !resendKey || !from) {
		console.warn(
			"[notifySubscribers] not configured — set SUPABASE_SERVICE_ROLE_KEY, RESEND_API_KEY, RESEND_FROM",
		);
		return { sent: 0, configured: false };
	}

	const admin = createClient(url, serviceKey);
	const { data: subscribers, error } = await admin
		.from("subscribers")
		.select("email, unsubscribe_token")
		.is("unsubscribed_at", null);
	if (error) {
		console.error("[notifySubscribers] fetch failed", error);
		return { sent: 0, configured: true };
	}

	const postUrl = `${siteUrl}/blog/${post.slug}`;
	let sent = 0;
	for (const s of subscribers ?? []) {
		const unsubscribeUrl = `${siteUrl}/unsubscribe?token=${s.unsubscribe_token}`;
		const res = await fetch("https://api.resend.com/emails", {
			method: "POST",
			headers: {
				Authorization: `Bearer ${resendKey}`,
				"Content-Type": "application/json",
			},
			body: JSON.stringify({
				from,
				to: s.email,
				subject: `New post: ${post.title}`,
				html: `<p>${post.excerpt}</p><p><a href="${postUrl}">Read it</a></p><p style="color:#888;font-size:12px"><a href="${unsubscribeUrl}">Unsubscribe</a></p>`,
			}),
		});
		if (res.ok) sent += 1;
		else console.error("[notifySubscribers] send failed", await res.text());
	}

	if (sent > 0) {
		await admin
			.from("subscribers")
			.update({ last_notified_post: post.id })
			.is("unsubscribed_at", null);
	}

	return { sent, configured: true };
}
