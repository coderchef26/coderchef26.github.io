import type { Metadata } from "next";
import { HomeWorkspace } from "@/components/workspaces/HomeWorkspace";
import { createClient } from "@/prismicio";

/** ISR: content comes from Supabase via the provider; refresh every 5 min. */
export const revalidate = 300;

/** Identity (name / role) now comes from the content provider's profile. */
export default function Home() {
	return <HomeWorkspace />;
}

export async function generateMetadata(): Promise<Metadata> {
	const client = createClient();
	const homepage = await client.getSingle("home").catch(() => null);

	return {
		title:
			homepage?.data.meta_title || "Alshafaraz Gazi - Full-Stack Developer",
		description:
			homepage?.data.meta_description ||
			"A command-center portfolio: projects, experience, skills and an AI assistant on one glass surface.",
		openGraph: {
			title:
				homepage?.data.meta_title || "Alshafaraz Gazi - Full-Stack Developer",
			description:
				homepage?.data.meta_description ||
				"A command-center portfolio on one glass surface.",
			url: "https://coderchef26.github.io",
			images: homepage?.data.meta_image?.url
				? [homepage.data.meta_image.url]
				: [],
		},
	};
}
