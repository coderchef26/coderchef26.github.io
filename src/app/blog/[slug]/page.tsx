import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PostDossier } from "@/components/workspaces/PostDossier";
import { getPost, getPosts } from "@/lib/content/provider";

/**
 * /blog/[slug] — Dispatch detail.
 *
 * Server component over the content provider (seam rule: no `@/lib/data`
 * import). `dynamicParams` stays on so a post published in Supabase after
 * the last deploy still renders on demand.
 */

type Params = { slug: string };

export async function generateStaticParams(): Promise<Params[]> {
	const posts = await getPosts();
	return posts.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
	params,
}: {
	params: Promise<Params>;
}): Promise<Metadata> {
	const { slug } = await params;
	const posts = await getPosts();
	const post = posts.find((p) => p.slug === slug);
	if (!post) {
		return { title: "Dispatch not found | Alshafaraz Gazi" };
	}
	return {
		title: `${post.title} | Alshafaraz Gazi`,
		description: post.excerpt,
	};
}

export default async function BlogPostPage({
	params,
}: {
	params: Promise<Params>;
}) {
	const { slug } = await params;
	const posts = await getPosts();
	const index = posts.findIndex((p) => p.slug === slug);
	if (index === -1) notFound();

	// getPosts() strips `content` (list view only needs excerpts); the
	// detail route re-fetches the single post so the body loads once, here.
	const post = await getPost(slug);
	if (!post) notFound();

	return (
		<PostDossier
			post={post}
			index={index}
			total={posts.length}
			prev={index > 0 ? posts[index - 1] : null}
			next={index < posts.length - 1 ? posts[index + 1] : null}
		/>
	);
}
