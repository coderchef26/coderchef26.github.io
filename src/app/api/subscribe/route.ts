import { NextResponse } from "next/server";
import { subscribe } from "@/lib/subscribe";

export async function POST(request: Request) {
	let email: unknown;
	try {
		({ email } = await request.json());
	} catch {
		return NextResponse.json({ ok: false, message: "Invalid request." }, { status: 400 });
	}
	if (typeof email !== "string") {
		return NextResponse.json({ ok: false, message: "Email is required." }, { status: 400 });
	}

	const result = await subscribe(email);
	return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
