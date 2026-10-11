import type { Metadata } from "next";
import { SkillsWorkspace } from "@/components/workspaces/SkillsWorkspace";

export const metadata: Metadata = {
	title: "Skills — Capability Matrix | Alshafaraz Gazi",
	description:
		"Capability radar: frontend, backend, data, cloud, security, AI and architecture proficiency with years in service.",
};

/** ISR: content comes from Supabase via the provider; refresh every 5 min. */
export const revalidate = 300;

export default function SkillsPage() {
	return <SkillsWorkspace />;
}
