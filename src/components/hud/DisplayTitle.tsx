import { Eyebrow } from "./Eyebrow";

/**
 * Eyebrow + oversized thin display title.
 * Video pattern: "SIGNAL OVERRIDE" (small) over "TERMINAL" (huge, 60-85% opacity).
 */
export function DisplayTitle({
	eyebrow,
	children,
	as: Tag = "h1",
	className = "",
}: {
	eyebrow?: string;
	children: React.ReactNode;
	as?: "h1" | "h2" | "h3";
	className?: string;
}) {
	return (
		<div className={className}>
			{eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
			<Tag className="hud-display-title">{children}</Tag>
		</div>
	);
}
