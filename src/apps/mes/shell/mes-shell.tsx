"use client";

import { BarChart3 } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { icon } from "@/apps/icons";
import { mesApp } from "@/apps/mes/app.config";
import { moduleHref } from "@/apps/registry";
import { cn } from "@/lib/utils";

/** MES has its own public shell — no ITSM auth query or user menu. */
const navItems = mesApp.modules
	.filter((mod) => mod.hasPage !== false && mod.section !== "settings" && mod.section !== "landing")
	.map((mod) => ({
		title: mod.title,
		href: moduleHref(mesApp, mod) as Route,
		Icon: icon(mod.icon),
	}));

export function MesShell({ children }: { children: React.ReactNode }) {
	const pathname = usePathname();

	return (
		<div className="flex h-svh flex-col bg-background">
			<header className="shrink-0 border-b bg-card">
				<div className="mx-auto flex w-full max-w-7xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2 md:px-6">
					<Link
						href="/mes"
						className="flex items-center gap-2 text-sm font-semibold tracking-tight"
					>
						<BarChart3 className="size-5 text-primary" />
						MES Reports
					</Link>
					<nav
						aria-label="MES reports"
						className="flex flex-1 flex-wrap items-center gap-1"
					>
						{navItems.map(({ href, title, Icon }) => {
							const isActive =
								href === "/mes"
									? pathname === href
									: pathname === href || pathname.startsWith(`${href}/`);

							return (
								<Link
									key={href}
									href={href}
									aria-current={isActive ? "page" : undefined}
									className={cn(
										"flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium transition-colors",
										"hover:bg-primary/10 hover:text-foreground",
										isActive && "bg-primary text-primary-foreground hover:bg-primary",
									)}
								>
									<Icon className="size-3.5 shrink-0" />
									<span>{title}</span>
								</Link>
							);
						})}
					</nav>
					<Link
						href="/itsm"
						className="rounded-md border px-2 py-1 text-xs font-medium hover:bg-primary/10"
					>
						ITSM
					</Link>
				</div>
			</header>
			<main className="min-h-0 flex-1 overflow-auto">{children}</main>
		</div>
	);
}
