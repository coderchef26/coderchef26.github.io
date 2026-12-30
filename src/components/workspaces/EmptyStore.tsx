import { TerminalWell } from "@/components/hud";

/**
 * Designed empty state for a provider-backed record store.
 *
 * Content on this site is never invented: when a store has no verified
 * records yet, the workspace says so plainly instead of showing filler.
 * Shared so every workspace's "nothing on file" reads the same way.
 */
export function EmptyStore({
	store,
	note,
}: {
	/** Path-like store name shown in the heading, e.g. "experience/". */
	store: string;
	/** Why it's empty / where records will come from — two short cells. */
	note: [string, string];
}) {
	return (
		<TerminalWell
			heading={`// ${store} — record store`}
			animated
			rows={[
				{ head: "SCAN", cells: ["record store", "0 entries"] },
				{ head: "STAT", cells: ["awaiting input", "NO RECORDS ON FILE"] },
				{ head: "NOTE", cells: note },
			]}
		/>
	);
}
