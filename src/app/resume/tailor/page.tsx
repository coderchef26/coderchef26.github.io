import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { DisplayTitle, Panel } from "@/components/hud";
import { Rise, Workspace } from "@/components/motion/Workspace";
import {
	getExperience,
	getProfile,
	getResumeVersions,
} from "@/lib/content/provider";
import { formatRange, includesRole } from "@/lib/resume/model";
import { SESSION_COOKIE, verifySession } from "@/lib/resume/tailor";
import { TailorForm, type TailorRole, type TailorVersion } from "./TailorForm";
import { UnlockForm } from "./UnlockForm";

export const metadata: Metadata = {
	title: "Resume — Tailor",
	robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

/** Private tailoring screen. Does not exist until RESUME_TAILOR_SECRET is set. */
export default async function TailorPage() {
	const secret = process.env.RESUME_TAILOR_SECRET;
	if (!secret) notFound();

	const token = (await cookies()).get(SESSION_COOKIE)?.value;
	const unlocked = verifySession(token, secret, Date.now());

	let body: React.ReactNode = <UnlockForm />;
	if (unlocked) {
		const [versions, experience, profile] = await Promise.all([
			getResumeVersions(),
			getExperience(),
			getProfile(),
		]);
		const roles: TailorRole[] = experience.map((e) => ({
			id: e.id,
			title: e.role,
			org: e.org,
			dates: formatRange(e.start, e.end),
			items: e.work.map((w) => ({ id: w.id, text: w.description })),
		}));
		const options: TailorVersion[] = versions.map((v) => ({
			slug: v.slug,
			label: v.label,
			headline: v.headline ?? profile.role,
			summary: v.summary ?? profile.bio ?? "",
			roleIds: experience.filter((e) => includesRole(v, e)).map((e) => e.id),
			droppedItems: v.excludeWorkItems,
		}));
		body = <TailorForm versions={options} roles={roles} />;
	}

	return (
		<Workspace>
			<Rise>
				<DisplayTitle eyebrow="Resume Engine" as="h1">
					Tailor
				</DisplayTitle>
			</Rise>
			<Rise>
				<Panel
					eyebrow={unlocked ? "Private" : "Locked"}
					title={unlocked ? "Tailor a resume" : "Enter passphrase"}
					marked
				>
					{body}
				</Panel>
			</Rise>
		</Workspace>
	);
}
