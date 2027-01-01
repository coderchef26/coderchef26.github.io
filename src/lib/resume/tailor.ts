/**
 * Private tailoring screen: one passphrase (RESUME_TAILOR_SECRET, server
 * only), a signed 12-hour session cookie, and strict request validation.
 */
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { HEADLINE_MAX, SUMMARY_MAX } from "./limits.ts";

export const SESSION_COOKIE = "resume_tailor";
export const SESSION_MS = 12 * 60 * 60 * 1000;

const digest = (s: string) => createHash("sha256").update(s).digest();

/** Constant-time comparison; never matches when no secret is set. */
export function checkPassphrase(input: string, secret: string): boolean {
	if (!secret) return false;
	return timingSafeEqual(digest(input), digest(secret));
}

const mac = (secret: string, exp: number) =>
	createHmac("sha256", secret).update(`tailor:${exp}`).digest("base64url");

/** "<expiry ms>.<hmac>" */
export function signSession(secret: string, now: number): string {
	const exp = now + SESSION_MS;
	return `${exp}.${mac(secret, exp)}`;
}

export function verifySession(
	token: string | undefined,
	secret: string,
	now: number,
): boolean {
	if (!token || !secret) return false;
	const [rawExp, sig] = token.split(".");
	const exp = Number(rawExp);
	if (!Number.isSafeInteger(exp) || !sig) return false;
	if (exp <= now || exp > now + SESSION_MS) return false;
	const expected = Buffer.from(mac(secret, exp));
	const given = Buffer.from(sig);
	return given.length === expected.length && timingSafeEqual(given, expected);
}

export interface TailorRequest {
	version: string;
	excludeExperience: string[];
	excludeWorkItems: string[];
	headline?: string;
	summary?: string;
}

export type Parsed =
	{ ok: true; value: TailorRequest } | { ok: false; error: string };

export function parseTailorRequest(
	body: unknown,
	known: {
		versions: Set<string>;
		experience: Set<string>;
		workItems: Set<string>;
	},
): Parsed {
	if (!body || typeof body !== "object" || Array.isArray(body)) {
		return { ok: false, error: "Expected a JSON object." };
	}
	const b = body as Record<string, unknown>;

	if (typeof b.version !== "string" || !known.versions.has(b.version)) {
		return { ok: false, error: "Unknown version." };
	}

	const ids = (v: unknown, allowed: Set<string>, what: string) => {
		if (v === undefined) return [] as string[];
		if (!Array.isArray(v) || !v.every((x) => typeof x === "string")) {
			throw new Error(`${what} must be a list of ids.`);
		}
		const unknown = v.find((x) => !allowed.has(x));
		if (unknown !== undefined) throw new Error(`Unknown ${what} id.`);
		return [...new Set(v as string[])];
	};

	const text = (v: unknown, max: number, what: string) => {
		if (v === undefined || v === null) return undefined;
		if (typeof v !== "string") throw new Error(`${what} must be text.`);
		const t = v.trim();
		if (t.length > max) throw new Error(`${what} is too long.`);
		return t || undefined;
	};

	try {
		return {
			ok: true,
			value: {
				version: b.version,
				excludeExperience: ids(b.excludeExperience, known.experience, "role"),
				excludeWorkItems: ids(b.excludeWorkItems, known.workItems, "work item"),
				headline: text(b.headline, HEADLINE_MAX, "Headline"),
				summary: text(b.summary, SUMMARY_MAX, "Summary"),
			},
		};
	} catch (error) {
		return { ok: false, error: (error as Error).message };
	}
}
