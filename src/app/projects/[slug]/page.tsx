import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProjectDossier } from "@/components/workspaces/ProjectDossier";
import { getProjects } from "@/lib/content/provider";

/**
 * /projects/[slug] — Mission Dossier.
 *
 * Server component over the content provider (seam rule: no
 * `@/lib/data` import). Every known slug is prerendered; unknown slugs
 * 404. `dynamicParams` stays on so projects added later through the
 * provider (Supabase adapter) render on demand without a redeploy.
 */

type Params = { slug: string };

export async function generateStaticParams(): Promise<Params[]> {
	const projects = await getProjects();
	return projects.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
	params,
}: {
	params: Promise<Params>;
}): Promise<Metadata> {
	const { slug } = await params;
	const projects = await getProjects();
	const project = projects.find((p) => p.slug === slug);
	if (!project) {
		return { title: "Mission not found | Alshafaraz Gazi" };
	}
	return {
		title: `${project.name} — Mission Dossier | Alshafaraz Gazi`,
		description: `${project.caption}. Built with ${project.stack.join(", ")}.`,
	};
}

export default async function ProjectPage({
	params,
}: {
	params: Promise<Params>;
}) {
	const { slug } = await params;
	const projects = await getProjects();
	const index = projects.findIndex((p) => p.slug === slug);
	if (index === -1) notFound();

	return (
		<ProjectDossier
			project={projects[index]}
			index={index}
			total={projects.length}
			prev={projects[index - 1] ?? null}
			next={projects[index + 1] ?? null}
		/>
	);
}
