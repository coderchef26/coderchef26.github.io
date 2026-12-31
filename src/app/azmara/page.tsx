import type { Metadata } from "next";
import { AzmaraConsole } from "@/components/workspaces/AzmaraConsole";
import type { ConsoleKnowledge } from "@/lib/console/engine";
import {
	getEducation,
	getExperience,
	getProfile,
	getProjects,
	getSkillDomains,
	getSkills,
} from "@/lib/content/provider";
import { NAV_ITEMS } from "@/lib/nav";

export const metadata: Metadata = {
	title: "Azmara — Command Console | Alshafaraz Gazi",
	description:
		"Query Alshafaraz Gazi's projects, career log and capability matrix from a command-line console, or ask in plain English.",
};

/**
 * /azmara — server shell for the Azmara command console (Phase 8).
 * Builds one serializable knowledge snapshot from the content provider
 * and hands it to the client island; the island never imports data.
 */
export default async function AzmaraPage() {
	const [profile, projects, experience, domains, skills, education] =
		await Promise.all([
			getProfile(),
			getProjects(),
			getExperience(),
			getSkillDomains(),
			getSkills(),
			getEducation(),
		]);

	const kb: ConsoleKnowledge = {
		profile,
		projects,
		experience,
		domains,
		skills,
		educationCount: education.length,
		// Icons are components — strip them so the snapshot stays serializable.
		routes: NAV_ITEMS.map(({ href, label }) => ({ href, label })),
	};

	return <AzmaraConsole kb={kb} />;
}
