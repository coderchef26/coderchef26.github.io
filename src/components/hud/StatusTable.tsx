/**
 * Key/value status table — video's radar console readout
 * (label : value [: value]). Mono, tabular numerals.
 */
export function StatusTable({
	caption,
	rows,
	className = "",
}: {
	caption?: string;
	rows: { label: string; values: string[] }[];
	className?: string;
}) {
	return (
		<table className={`hud-status-table ${className}`}>
			{caption ? (
				<caption className="hud-eyebrow">{caption}</caption>
			) : null}
			<tbody>
				{rows.map((row) => (
					<tr key={row.label}>
						<th scope="row">{row.label}</th>
						{row.values.map((v, i) => (
							<td key={`${row.label}-${i}-${v}`}>{v}</td>
						))}
					</tr>
				))}
			</tbody>
		</table>
	);
}
