import type { Metadata } from "next";
import { SkillsWorkspace } from "@/components/workspaces/SkillsWorkspace";

export const metadata: Metadata = {
	title: "Skills — Capability Matrix | Alshafaraz Gazi",
	description:
		"Capability radar: frontend, backend, data, cloud, security, AI and architecture proficiency with years in service.",
};

export default function SkillsPage() {
	return <SkillsWorkspace />;
}
