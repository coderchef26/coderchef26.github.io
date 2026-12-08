import type { Metadata } from "next";
import { BlogWorkspace } from "@/components/workspaces/BlogWorkspace";
import { getPosts } from "@/lib/content/provider";

export const metadata: Metadata = {
	title: "Blog — Dispatch Log | Alshafaraz Gazi",
	description:
		"Notes on building things — web platforms, AI systems, and the odd postmortem.",
};

/** ISR: content comes from Supabase via the provider; refresh every 5 min. */
export const revalidate = 300;

export default async function BlogPage() {
	const posts = await getPosts();
	return <BlogWorkspace posts={posts} />;
}
