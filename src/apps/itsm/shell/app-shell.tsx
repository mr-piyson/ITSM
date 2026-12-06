"use client";

import type { Route } from "next";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

import {
	Sidebar,
	SidebarContent,
	SidebarHeader,
	SidebarProvider,
	SidebarRail,
} from "@/components/ui/sidebar";
import { trpc } from "@/trpc/react";

import { AppSidebarContent } from "./app-sidebar-content";
import { TeamSwitcher } from "./team-switcher";
import Toolbar from "./toolbar";

interface AppShellProps {
	children: React.ReactNode;
}

export default function AppShell(props: AppShellProps) {
	const router = useRouter();
	const pathname = usePathname();
	const { data: user, isPending } = trpc.auth.me.useQuery();

	useEffect(() => {
		if (isPending || user) return;
		// Preserve the current page so sign-in can return to it.
		const next = `${pathname}${window.location.search}`;
		router.replace(`/auth?next=${encodeURIComponent(next)}` as Route);
	}, [isPending, user, pathname, router]);

	if (isPending) {
		return null;
	}

	return (
		<SidebarProvider className="flex h-svh overflow-hidden">
			<AppSidebar />
			<div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
				<Toolbar className="sticky top-0 z-10" />
				<div className="relative min-h-0 flex-1 overflow-auto">
					{props.children}
				</div>
			</div>
		</SidebarProvider>
	);
}

export function AppSidebar({ ...props }: any) {
	return (
		<Sidebar collapsible="offcanvas" {...props}>
			<SidebarHeader>
				<TeamSwitcher />
			</SidebarHeader>
			<SidebarContent>
				<AppSidebarContent />
			</SidebarContent>
			<SidebarRail />
		</Sidebar>
	);
}
