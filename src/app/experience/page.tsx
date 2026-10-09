import type { Metadata } from "next";
import { ExperienceTerminal } from "@/components/workspaces/ExperienceTerminal";

export const metadata: Metadata = {
	title: "Experience — Career Uplink | Alshafaraz Gazi",
	description:
		"Career history: roles, organisations and achievements across a decade of full-stack engineering.",
};

export default function ExperiencePage() {
	return <ExperienceTerminal />;
}
