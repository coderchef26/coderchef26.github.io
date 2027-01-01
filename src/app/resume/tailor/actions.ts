"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
	checkPassphrase,
	SESSION_COOKIE,
	SESSION_MS,
	signSession,
} from "@/lib/resume/tailor";

export interface UnlockState {
	error?: string;
}

/** Checks the passphrase and starts a 12-hour session for /resume/tailor. */
export async function unlock(
	_prev: UnlockState,
	form: FormData,
): Promise<UnlockState> {
	const secret = process.env.RESUME_TAILOR_SECRET ?? "";
	const input = String(form.get("passphrase") ?? "");
	if (!checkPassphrase(input, secret)) {
		// Slow down guessing; the check itself is constant-time.
		await new Promise((r) => setTimeout(r, 800));
		return { error: "That passphrase isn't right." };
	}
	(await cookies()).set(SESSION_COOKIE, signSession(secret, Date.now()), {
		httpOnly: true,
		secure: true,
		sameSite: "strict",
		path: "/resume/tailor",
		maxAge: SESSION_MS / 1000,
	});
	redirect("/resume/tailor");
}
