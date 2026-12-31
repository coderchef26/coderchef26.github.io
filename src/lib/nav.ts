import {
	Briefcase,
	Cpu,
	FileDown,
	FolderKanban,
	GraduationCap,
	HandHeart,
	Home,
	type LucideIcon,
	Mail,
	Rss,
	Sparkles,
	UserRound,
} from "lucide-react";

/** Single source of truth for dock + home app grid (plan §4). */
export type NavItem = {
	href: string;
	label: string;
	icon: LucideIcon;
};

export const NAV_ITEMS: NavItem[] = [
	{ href: "/", label: "Home", icon: Home },
	{ href: "/projects", label: "Projects", icon: FolderKanban },
	{ href: "/experience", label: "Experience", icon: Briefcase },
	{ href: "/resume", label: "Resume", icon: FileDown },
	{ href: "/skills", label: "Skills", icon: Cpu },
	{ href: "/education", label: "Education", icon: GraduationCap },
	{ href: "/about", label: "About", icon: UserRound },
	{ href: "/blog", label: "Blog", icon: Rss },
	{ href: "/contact", label: "Contact", icon: Mail },
	{ href: "/sponsor", label: "Sponsor", icon: HandHeart },
	{ href: "/azmara", label: "Azmara", icon: Sparkles },
];

/** Grid tiles = everything except Home itself. */
export const GRID_ITEMS = NAV_ITEMS.filter((i) => i.href !== "/");
