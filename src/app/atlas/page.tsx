import type { Metadata } from "next";
import { AtlasConsole } from "@/components/workspaces/AtlasConsole";
import {
	getEducation,
	getExperience,
	getProfile,
	getProjects,
	getSkillDomains,
	getSkills,
} from "@/lib/content/provider";
import type { ConsoleKnowledge } from "@/lib/console/engine";
import { NAV_ITEMS } from "@/lib/nav";

export const metadata: Metadata = {
	title: "Atlas — Command Console | Alshafaraz Gazi",
	description:
		"Query Alshafaraz Gazi's projects, career log and capability matrix from a command-line console, or ask in plain English.",
};

/**
 * /atlas — server shell for the Atlas command console (Phase 8).
 * Builds one serializable knowledge snapshot from the content provider
 * and hands it to the client island; the island never imports data.
 */
export default async function AtlasPage() {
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

	return <AtlasConsole kb={kb} />;
}
