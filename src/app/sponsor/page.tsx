import type { Metadata } from "next";
import { SponsorWorkspace } from "@/components/workspaces/SponsorWorkspace";

export const metadata: Metadata = {
	title: "Sponsor — Support Channel | Alshafaraz Gazi",
	description:
		"Sponsor Alshafaraz Gazi's open-source work through GitHub Sponsors, Buy Me a Coffee or PayPal.",
};

/** ISR: listing state and sponsors come from GitHub; refresh hourly. */
export const revalidate = 3600;

export default function SponsorPage() {
	return <SponsorWorkspace />;
}
