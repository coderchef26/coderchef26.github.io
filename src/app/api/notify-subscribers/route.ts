import { NextResponse } from "next/server";
import { getPost } from "@/lib/content/provider";
import { notifySubscribers } from "@/lib/subscribe";

/**
 * Manual trigger: after publishing a post in the Supabase dashboard, call
 *   curl -X POST https://<site>/api/notify-subscribers \
 *     -H "x-notify-secret: $NOTIFY_SECRET" \
 *     -H "content-type: application/json" \
 *     -d '{"slug":"my-new-post"}'
 *
 * Not wired to a database webhook or cron on purpose — see
 * docs/AZMARA_DB_MIGRATION.md §6 for why this is a manual v1 step and
 * what a webhook/pg_cron-driven v2 would look like.
 */
export async function POST(request: Request) {
	const secret = process.env.NOTIFY_SECRET;
	if (!secret || request.headers.get("x-notify-secret") !== secret) {
		return NextResponse.json({ ok: false, message: "Unauthorized" }, { status: 401 });
	}

	let slug: unknown;
	try {
		({ slug } = await request.json());
	} catch {
		return NextResponse.json({ ok: false, message: "Invalid request." }, { status: 400 });
	}
	if (typeof slug !== "string") {
		return NextResponse.json({ ok: false, message: "slug is required." }, { status: 400 });
	}

	const post = await getPost(slug);
	if (!post) {
		return NextResponse.json({ ok: false, message: "No published post with that slug." }, { status: 404 });
	}

	const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? new URL(request.url).origin;
	const result = await notifySubscribers(post, siteUrl);
	return NextResponse.json({ ok: true, ...result });
}
