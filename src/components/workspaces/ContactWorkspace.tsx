import { DisplayTitle, Panel, StatusTable } from "@/components/hud";
import { Rise, Workspace } from "@/components/motion/Workspace";
import { getProfile } from "@/lib/content/provider";
import { ContactForm } from "./ContactForm";

/**
 * Contact — "Comms Channel" workspace (fills the missing 8th Home tile).
 *
 * Channels are read from the provider profile; nothing is invented. If no
 * public email is configured the form degrades to "copy message" so the
 * visitor is never sent to a dead address.
 */
export async function ContactWorkspace() {
	const profile = await getProfile();
	const channels = Object.entries(profile.social ?? {}).filter(
		(entry): entry is [string, string] => Boolean(entry[1]),
	);

	return (
		<Workspace>
			<Rise>
				<DisplayTitle eyebrow="Comms Channel" as="h1">
					Contact
				</DisplayTitle>
			</Rise>

			<div className="grid gap-[var(--space-4)] lg:grid-cols-[minmax(0,1.8fr)_minmax(16rem,1fr)]">
				<Rise>
					<Panel eyebrow="Transmit" title="Open a channel" marked>
						<ContactForm email={profile.email} />
					</Panel>
				</Rise>

				<div className="grid content-start gap-[var(--space-4)]">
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

					{channels.length > 0 ? (
						<Rise>
							<Panel eyebrow="Direct links">
								<ul className="grid gap-[var(--space-2)]">
									{channels.map(([name, href]) => (
										<li key={name}>
											<a
												className="hud-link"
												href={href}
												rel="noreferrer"
												target="_blank"
											>
												{name}
											</a>
										</li>
									))}
								</ul>
							</Panel>
						</Rise>
					) : null}
				</div>
			</div>
		</Workspace>
	);
}
