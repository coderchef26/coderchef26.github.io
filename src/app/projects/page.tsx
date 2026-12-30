import type { Metadata } from "next";
import { DisplayTitle, Panel } from "@/components/hud";
import { Rise, Workspace } from "@/components/motion/Workspace";
import { EmptyStore } from "@/components/workspaces/EmptyStore";
import { ProjectQueue } from "@/components/workspaces/ProjectQueue";
import { getProjects } from "@/lib/content/provider";

export const metadata: Metadata = {
	title: "Projects — Mission Archive | Alshafaraz Gazi",
	description:
		"Selected projects: web platforms, AI assistants and engineering systems.",
};

/** ISR: content comes from Supabase via the provider; refresh every 5 min. */
export const revalidate = 300;

export default async function ProjectsPage() {
	const projects = await getProjects();

	return (
		<Workspace>
			<Rise>
				<DisplayTitle eyebrow="Mission Archive">Projects</DisplayTitle>
			</Rise>
			<Rise>
				{projects.length > 0 ? (
					<ProjectQueue projects={projects} />
				) : (
					<Panel eyebrow="Queue" title="Missions">
						<EmptyStore
							store="projects/"
							note={["projects are not generated", "verified entries only"]}
						/>
					</Panel>
				)}
			</Rise>
		</Workspace>
	);
}
