"use client";

import NextLink from "next/link";
import { useRouter } from "next/navigation";
import type { ComponentProps } from "react";

type Props = ComponentProps<typeof NextLink>;

/**
 * Drop-in replacement for Next.js <Link> that wraps navigation
 * in the View Transitions API (plan §5 1a).
 *
 * Behaviour:
 *  - If View Transitions API is available: prevent default, add
 *    .vt-active to <html> (triggers reactor ripple in CSS), call
 *    startViewTransition → router.push. Remove class on finish.
 *  - Fallback (Safari/Firefox): NextLink navigates normally; the
 *    existing Framer Motion Rise/Workspace entrance still animates.
 *
 * NextLink still prefetches in all cases.
 */
export function ViewTransitionLink({
	href,
	onClick,
	children,
	...props
}: Props) {
	const router = useRouter();
	const hrefStr =
		typeof href === "string"
			? href
			: ((href as { pathname?: string }).pathname ?? "/");

	const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
		onClick?.(e);
		if (e.defaultPrevented) return;

		const doc = document as Document & {
			startViewTransition?: (cb: () => void) => { finished: Promise<void> };
		};

		if (!doc.startViewTransition) return; // Framer Motion entrance handles it

		e.preventDefault();

		// Trigger reactor ripple overlay via CSS class.
		document.documentElement.classList.add("vt-active");

		const vt = doc.startViewTransition(() => {
			router.push(hrefStr);
		});

		vt.finished.finally(() => {
			document.documentElement.classList.remove("vt-active");
		});
	};

	return (
		<NextLink href={href} onClick={handleClick} {...props}>
			{children}
		</NextLink>
	);
}
