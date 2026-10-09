import type { Metadata } from "next";
import { AboutWorkspace } from "@/components/workspaces/AboutWorkspace";

export const metadata: Metadata = {
	title: "About — Personnel File | Alshafaraz Gazi",
	description:
		"Profile, service record and capability summary for Alshafaraz Gazi — full-stack engineer and system architect.",
};

export default function AboutPage() {
	return <AboutWorkspace />;
}
