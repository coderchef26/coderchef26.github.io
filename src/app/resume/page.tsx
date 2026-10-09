import type { Metadata } from "next";
import { ResumeEngine } from "@/components/workspaces/ResumeEngine";
import {
	getResumeStages,
	getResumeStatus,
	getResumeVault,
} from "@/lib/content/provider";

export const metadata: Metadata = {
	title: "Resume — Generator | Alshafaraz Gazi",
	description:
		"Role-targeted resume generator: scanning, matching, building and exporting a versioned resume vault.",
};

export default async function ResumePage() {
	const [stages, status, vault] = await Promise.all([
		getResumeStages(),
		getResumeStatus(),
		getResumeVault(),
	]);

	return <ResumeEngine stages={stages} status={status} vault={vault} />;
}
