import { DisplayTitle, Panel, StatusTable } from "@/components/hud";
import { Rise, Workspace } from "@/components/motion/Workspace";
import { getProfile } from "@/lib/content/provider";

type Channel = { label: string; value: string; href: string; external?: true };

/**
 * Contact — "Comms Channel" workspace.
 *
 * Plain contact details, no form: nothing to spam, nothing to break, and
 * every row is one tap on a phone. Channels come from the provider profile;
 * a row only renders when its value exists, so nothing is invented.
 */
export async function ContactWorkspace() {
	const profile = await getProfile();

	const channels: Channel[] = [
		profile.email
			? {
					label: "Email",
					value: profile.email,
					href: `mailto:${profile.email}`,
				}
			: null,
		profile.social?.linkedin
			? {
					label: "LinkedIn",
					value: profile.social.linkedin.replace(/^https?:\/\/(www\.)?/, ""),
					href: profile.social.linkedin,
					external: true as const,
				}
			: null,
		profile.social?.github
			? {
					label: "GitHub",
					value: profile.social.github.replace(/^https?:\/\/(www\.)?/, ""),
					href: profile.social.github,
					external: true as const,
				}
			: null,
		profile.social?.instagram
			? {
					label: "Instagram",
					value: profile.social.instagram
						.replace(/^https?:\/\/(www\.)?/, "")
						.replace(/\/$/, ""),
					href: profile.social.instagram,
					external: true as const,
				}
			: null,
	].filter((c): c is Channel => c !== null);

	return (
		<Workspace>
			<Rise>
				<DisplayTitle eyebrow="Comms Channel" as="h1">
					Contact
				</DisplayTitle>
			</Rise>

			<div className="grid gap-[var(--space-4)] lg:grid-cols-[minmax(0,1.8fr)_minmax(16rem,1fr)]">
				<Rise>
					<Panel eyebrow="Direct line" title="Contact details" marked>
						<p className="mb-[var(--space-3)] text-text-dim">
							The quickest way to reach me is email. I'm open to new work and
							happy to talk shop.
						</p>
						<ul className="contact-list">
							{channels.map((c) => (
								<li key={c.label}>
									<a
										className="contact-row"
										href={c.href}
										{...(c.external
											? { rel: "noreferrer", target: "_blank" }
											: {})}
									>
										<span className="contact-label">{c.label}</span>
										<span className="contact-value">{c.value}</span>
									</a>
								</li>
							))}
						</ul>
					</Panel>
				</Rise>

				<Rise>
					<Panel eyebrow="Status">
						<StatusTable
							caption="Channel status"
							rows={[
								{
									label: "Availability",
									values: [profile.availability ? "OPEN" : "CLOSED"],
								},
								{ label: "Location", values: [profile.location] },
								{ label: "Role", values: [profile.role] },
							]}
						/>
					</Panel>
				</Rise>
			</div>
		</Workspace>
	);
}
