import type { Metadata, Viewport } from "next";
import {
	Inter,
	JetBrains_Mono,
	Michroma,
	Orbitron,
	Rajdhani,
} from "next/font/google";
import "./globals.css";
import { Shell } from "@/components/shell/Shell";

/* New token fonts (plan §2) */
const michroma = Michroma({
	subsets: ["latin"],
	weight: "400",
	variable: "--font-michroma",
	display: "swap",
});

const rajdhani = Rajdhani({
	subsets: ["latin"],
	weight: ["300", "400", "500", "600", "700"],
	variable: "--font-rajdhani",
	display: "swap",
});

const jetbrains = JetBrains_Mono({
	subsets: ["latin"],
	variable: "--font-jetbrains",
	display: "swap",
});

/* Legacy fonts — still referenced by un-migrated slices */
const inter = Inter({
	subsets: ["latin"],
	variable: "--font-inter",
	display: "swap",
});

const orbitron = Orbitron({
	subsets: ["latin"],
	variable: "--font-orbitron",
	weight: ["400", "700", "900"],
	display: "swap",
});

export const viewport: Viewport = {
	themeColor: "#07090d",
	width: "device-width",
	initialScale: 1,
	viewportFit: "cover",
};

export const metadata: Metadata = {
	metadataBase: new URL("https://coderchef26.dev"),
	title: "Alshafaraz Gazi — Full-Stack Developer",
	description:
		"Portfolio of Alshafaraz Gazi: a futuristic command-center portfolio. React, Next.js, TypeScript, C#, and modern web engineering.",
	keywords: [
		"Alshafaraz Gazi",
		"Full-Stack Developer",
		"React",
		"Next.js",
		"TypeScript",
		"Node.js",
		"Portfolio",
	],
	authors: [{ name: "Alshafaraz Gazi" }],
	creator: "Alshafaraz Gazi",
	publisher: "Alshafaraz Gazi",
	robots: "index, follow",
	openGraph: {
		type: "website",
		locale: "en_US",
		title: "Alshafaraz Gazi — Full-Stack Developer",
		description:
			"A command-center portfolio: projects, experience, skills and an AI assistant on one glass surface.",
		siteName: "Alshafaraz Gazi Portfolio",
		images: [{ url: "/og.jpg", width: 2400, height: 1259, alt: "CoderChef26" }],
	},
	twitter: {
		card: "summary_large_image",
		title: "Alshafaraz Gazi — Full-Stack Developer",
		description:
			"A command-center portfolio: projects, experience, skills and an AI assistant on one glass surface.",
		images: ["/og.jpg"],
	},
	icons: {
		icon: "/favicon/favicon.ico",
		shortcut: "/favicon/favicon-16x16.png",
		apple: "/favicon/apple-touch-icon.png",
		other: [
			{
				rel: "icon",
				type: "image/png",
				sizes: "32x32",
				url: "/favicon/favicon-32x32.png",
			},
			{
				rel: "icon",
				type: "image/png",
				sizes: "16x16",
				url: "/favicon/favicon-16x16.png",
			},
		],
	},
};

export default function RootLayout({
	children,
}: Readonly<{
	children: React.ReactNode;
}>) {
	return (
		<html
			lang="en"
			className={`${michroma.variable} ${rajdhani.variable} ${jetbrains.variable} ${inter.variable} ${orbitron.variable}`}
			suppressHydrationWarning
		>
			{/* suppressHydrationWarning: browser extensions (e.g. Grammarly)
			    inject body attributes before React hydrates */}
			<body className="font-ui antialiased" suppressHydrationWarning>
				<Shell>{children}</Shell>
			</body>
		</html>
	);
}
