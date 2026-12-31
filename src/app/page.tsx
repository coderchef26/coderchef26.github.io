import type { Metadata } from "next";
import { HomeWorkspace } from "@/components/workspaces/HomeWorkspace";

/** ISR: content comes from Supabase via the provider; refresh every 5 min. */
export const revalidate = 300;

const TITLE = "Alshafaraz Gazi - Full-Stack Developer";
const DESCRIPTION = "Full-Stack Developer & Creative Problem Solver";

export const metadata: Metadata = {
	title: TITLE,
	description: DESCRIPTION,
	openGraph: {
		type: "website",
		url: "/",
		title: TITLE,
		description: DESCRIPTION,
		siteName: "Alshafaraz Gazi Portfolio",
		images: [{ url: "/og.jpg", width: 2400, height: 1259, alt: "CoderChef26" }],
	},
};

/** Identity (name / role) now comes from the content provider's profile. */
export default function Home() {
	return <HomeWorkspace />;
}
