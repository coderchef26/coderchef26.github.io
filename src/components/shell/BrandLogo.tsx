/**
 * CoderChef26 brand logo - inlined from the master SVG so the wordmark
 * inherits next/font's Orbitron (an external <img> can't see page fonts).
 * Cropped viewBox to content bounds; ids namespaced to avoid collisions.
 * Orbit rotation is CSS (.ccb-orbit) - SMIL transform animation is
 * unreliable on hydrated inline SVGs and ignores reduced-motion.
 */
export function BrandLogo({ className = "" }: { className?: string }) {
	return (
		<svg
			viewBox="120 195 545 105"
			xmlns="http://www.w3.org/2000/svg"
			className={className}
			role="img"
			aria-label="CoderChef26"
		>
			<title>CoderChef26</title>
			<defs>
				<radialGradient id="ccb-arc" cx="50%" cy="50%" r="50%">
					<stop offset="0%" stopColor="#00E5FF" />
					<stop offset="100%" stopColor="#0099CC" />
				</radialGradient>
				<linearGradient id="ccb-line" x1="0%" y1="0%" x2="100%" y2="0%">
					<stop offset="0%" stopColor="#00E5FF" />
					<stop offset="100%" stopColor="#0099CC" />
				</linearGradient>
				<filter id="ccb-glow" x="-50%" y="-50%" width="200%" height="200%">
					<feGaussianBlur stdDeviation="3.5" result="blur" />
					<feMerge>
						<feMergeNode in="blur" />
						<feMergeNode in="SourceGraphic" />
					</feMerge>
				</filter>
				<radialGradient id="ccb-pulse" cx="50%" cy="50%" r="50%">
					<stop offset="0%" stopColor="#00E5FF">
						<animate
							attributeName="stop-opacity"
							values="1;0.4;1"
							dur="2s"
							repeatCount="indefinite"
						/>
					</stop>
					<stop offset="100%" stopColor="#0099CC" stopOpacity="0" />
				</radialGradient>
			</defs>

			{/* Reverse tick overlay - master vector, behind the text */}
			<path
				transform="translate(623.7 0) scale(1.104 1) translate(-623.7 0) translate(42 0) rotate(-178.981 409.652 249.573)"
				fill="url(#ccb-arc)"
				fillOpacity="0.2"
				strokeWidth="0"
				filter="url(#ccb-glow)"
				d="m237.64867,287.58665c139.5742,-106.3371 100.17179,-90.77204 45.53651,-16.88103 l298.47088,-5.09136l-344.0074,21.97239z"
			>
				<animate
					attributeName="fill-opacity"
					values="0.2;0.5;0.2"
					dur="4s"
					repeatCount="indefinite"
				/>
			</path>

			{/* Arc-reactor C mark */}
			<path
				transform="rotate(180 193.762 246.128)"
				strokeWidth="8"
				stroke="url(#ccb-arc)"
				fill="none"
				strokeLinecap="round"
				filter="url(#ccb-glow)"
				d="m173.76211,206.12848a40,40 0 1 1 0,80"
			/>
			<path
				transform="rotate(180 201.262 246.128)"
				strokeWidth="3"
				stroke="url(#ccb-arc)"
				fill="none"
				strokeLinecap="round"
				filter="url(#ccb-glow)"
				d="m188.76214,221.12848a25,25 0 1 1 0,50"
			/>
			<circle
				cx="213.762"
				cy="246.128"
				r="14"
				fill="#00E5FF"
				opacity="0.2"
				filter="url(#ccb-glow)"
			/>
			<circle
				cx="213.762"
				cy="246.128"
				r="10"
				fill="url(#ccb-pulse)"
				stroke="url(#ccb-arc)"
				strokeWidth="2"
				filter="url(#ccb-glow)"
			>
				<animate
					attributeName="r"
					values="10;12;10"
					dur="2s"
					repeatCount="indefinite"
				/>
			</circle>
			{/* Orbiting ticks - rotation driven by CSS (.ccb-orbit) */}
			<g stroke="#00E5FF" strokeWidth="2" filter="url(#ccb-glow)">
				<g className="ccb-orbit">
					<line x1="213.762" y1="232.128" x2="213.762" y2="216.128" />
					<line x1="227.762" y1="246.128" x2="243.762" y2="246.128" />
					<line x1="213.762" y1="260.128" x2="213.762" y2="276.128" />
					<line x1="199.762" y1="246.128" x2="183.762" y2="246.128" />
				</g>
			</g>

			{/* Wordmark - font via CSS var so next/font resolves it */}
			<text
				transform="matrix(0.734116 0 0 0.733296 73.4815 61.0744)"
				fill="url(#ccb-line)"
				fontWeight="bold"
				fontSize="48"
				style={{ fontFamily: "var(--font-orbitron), sans-serif" }}
				y="276.12848"
				x="227.62051"
				filter="url(#ccb-glow)"
			>
				CODERCHEF26
			</text>
		</svg>
	);
}
