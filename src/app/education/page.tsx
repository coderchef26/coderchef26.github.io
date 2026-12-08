import type { Metadata } from "next";
import { EducationWorkspace } from "@/components/workspaces/EducationWorkspace";

export const metadata: Metadata = {
	title: "Education — Training Log | Alshafaraz Gazi",
	description:
		"Qualifications, certifications and training records for Alshafaraz Gazi.",
};

/** ISR: content comes from Supabase via the provider; refresh every 5 min. */
export const revalidate = 300;

export default function EducationPage() {
	return <EducationWorkspace />;
}
