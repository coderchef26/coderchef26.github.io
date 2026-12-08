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
			{caption ? <caption className="hud-eyebrow">{caption}</caption> : null}
			<tbody>
				{rows.map((row) => (
					<tr key={row.label}>
						<th scope="row">{row.label}</th>
						{row.values.map((v, i) => (
							// biome-ignore lint/suspicious/noArrayIndexKey: values are a plain string[] with no stable id, row order never changes after mount
							<td key={`${row.label}-${i}-${v}`}>{v}</td>
						))}
					</tr>
				))}
			</tbody>
		</table>
	);
}
