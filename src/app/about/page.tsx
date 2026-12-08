import type { Metadata } from "next";
import { AboutWorkspace } from "@/components/workspaces/AboutWorkspace";

export const metadata: Metadata = {
	title: "About — Personnel File | Alshafaraz Gazi",
	description:
		"Profile, service record and capability summary for Alshafaraz Gazi — full-stack engineer and system architect.",
};

/** ISR: content comes from Supabase via the provider; refresh every 5 min. */
export const revalidate = 300;

export default function AboutPage() {
	return <AboutWorkspace />;
}
