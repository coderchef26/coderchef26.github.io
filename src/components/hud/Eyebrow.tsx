/** Small-caps letter-spaced label (video: "SIGNAL OVERRIDE", "RADAR CONSOLE"). */
export function Eyebrow({
	children,
	className = "",
}: {
	children: React.ReactNode;
	className?: string;
}) {
	return <span className={`hud-eyebrow ${className}`}>{children}</span>;
}
