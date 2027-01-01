import type { Metadata } from "next";
import { ResumeEngine } from "@/components/workspaces/ResumeEngine";
import { getExperience, getResumeVersions } from "@/lib/content/provider";
import { downloadable } from "@/lib/resume/catalogue";

export const metadata: Metadata = {
	title: "Resume — Downloads | Alshafaraz Gazi",
	description:
		"Download a resume PDF, built from the verified work history on this site.",
};

/** ISR: content comes from Supabase via the provider; refresh every 5 min. */
export const revalidate = 300;

export default async function ResumePage() {
	const [versions, experience] = await Promise.all([
		getResumeVersions(),
		getExperience(),
	]);
	return <ResumeEngine versions={downloadable(versions, experience)} />;
}
