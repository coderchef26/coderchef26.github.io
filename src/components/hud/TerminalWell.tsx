/**
 * Darker inset well with monospace telemetry rows.
 * Video pattern: the TCP connection log inside the Terminal panel.
 *
 * When `animated` is true each row reveals with a sequential stagger
 * (~40ms/row) on first mount — CSS animation-delay only, zero JS.
 * Plan §5 "Terminal type-in" spec.
 */
export type WellRow = {
	/** Leading column, rendered accented (e.g. protocol, year). */
	head?: string;
	cells: string[];
};

export function TerminalWell({
	heading,
	rows,
	animated = false,
	className = "",
	children,
}: {
	/** Optional dim first line (e.g. a "*SYSTEM ... OVERRIDE" banner). */
	heading?: string;
	rows?: WellRow[];
	/** Sequential row-reveal on mount (staggered CSS animation). */
	animated?: boolean;
	className?: string;
	children?: React.ReactNode;
}) {
	const wellClass = ["hud-well", animated ? "hud-well-animated" : "", className]
		.filter(Boolean)
		.join(" ");

	return (
		<div className={wellClass}>
			{heading ? (
				<div
					className="hud-well-row text-text-dim"
					style={
						animated ? ({ "--row-i": 0 } as React.CSSProperties) : undefined
					}
				>
					{heading}
				</div>
			) : null}
			{rows?.map((row, i) => (
				<div
					className="hud-well-row"
					// biome-ignore lint/suspicious/noArrayIndexKey: rows are a plain array with no stable id, order never changes after mount
					key={`${row.head}-${row.cells[0]}-${i}`}
					style={
						animated
							? ({ "--row-i": heading ? i + 1 : i } as React.CSSProperties)
							: undefined
					}
				>
					{row.head ? <b>{row.head}</b> : null}
					{row.cells.map((cell) => (
						<span key={cell}>{cell}</span>
					))}
				</div>
			))}
			{children}
		</div>
	);
}
