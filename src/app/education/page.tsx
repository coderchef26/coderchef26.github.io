import type { Metadata } from "next";
import { EducationWorkspace } from "@/components/workspaces/EducationWorkspace";

export const metadata: Metadata = {
	title: "Education — Training Log | Alshafaraz Gazi",
	description:
		"Qualifications, certifications and training records for Alshafaraz Gazi.",
};

export default function EducationPage() {
	return <EducationWorkspace />;
}
