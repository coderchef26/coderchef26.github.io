import { revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/prismicio";

export async function POST(request: NextRequest) {
	try {
		const body = await request.json();

		// Verify the webhook secret if you have one
		const secret = request.headers.get("repository-name");
		if (secret !== "coderchef") {
			return NextResponse.json({ message: "Invalid secret" }, { status: 401 });
		}

		// Revalidate all Prismic content immediately (Next 16 requires a cache-life profile)
		revalidateTag("prismic", { expire: 0 });

		return NextResponse.json({ revalidated: true, now: Date.now() });
	} catch (error) {
		console.error("Revalidation error:", error);
		return NextResponse.json(
			{ message: "Error revalidating" },
			{ status: 500 }
		);
	}
}
