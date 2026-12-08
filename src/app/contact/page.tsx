import type { Metadata } from "next";
import { ContactWorkspace } from "@/components/workspaces/ContactWorkspace";

export const metadata: Metadata = {
	title: "Contact — Comms Channel | Alshafaraz Gazi",
	description:
		"Contact details for Alshafaraz Gazi — full-stack engineer and system architect based in Auckland, New Zealand.",
};

/** ISR: content comes from Supabase via the provider; refresh every 5 min. */
export const revalidate = 300;

export default function ContactPage() {
	return <ContactWorkspace />;
}
