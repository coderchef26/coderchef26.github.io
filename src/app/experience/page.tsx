import type { Metadata } from "next";
import { ExperienceTerminal } from "@/components/workspaces/ExperienceTerminal";

export const metadata: Metadata = {
	title: "Experience — Career Uplink | Alshafaraz Gazi",
	description:
		"Career history: roles, organisations and achievements across a decade of full-stack engineering.",
};

/** ISR: content comes from Supabase via the provider; refresh every 5 min. */
export const revalidate = 300;

export default function ExperiencePage() {
	return <ExperienceTerminal />;
}
