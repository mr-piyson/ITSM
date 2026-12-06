"use client";

import { useRouter } from "next/navigation";
import type { Route } from "next";
import { useEffect } from "react";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MarketingNavbar } from "@/apps/itsm/shell/marketing-navbar";
import { resolveLoginDestination } from "@/lib/auth-destinations";
import { trpc } from "@/trpc/react";

import { SignInForm } from "./sign-in-form";

export function AuthPage({ next }: { next?: string }) {
	const router = useRouter();
	const destination = resolveLoginDestination(next);
	const { data: user, isLoading } = trpc.auth.me.useQuery();

	useEffect(() => {
		if (user) {
			router.replace(destination as Route);
		}
	}, [user, destination, router]);

	if (isLoading || user) {
		return null;
	}

	return (
		<div className="flex min-h-screen flex-col bg-background text-card-foreground">
			<MarketingNavbar hideSignIn />
			<div className="flex w-full flex-1 items-center justify-center p-10 max-sm:p-4">
				<Tabs
					defaultValue="Sign-In"
					className="max-sm:w-full max-sm:p-2 sm:w-[420px]"
				>
					<TabsList className="grid w-full grid-cols-1">
						<TabsTrigger value="Sign-In">Sign In</TabsTrigger>
					</TabsList>
					<TabsContent value="Sign-In">
						<SignInForm next={next} />
					</TabsContent>
				</Tabs>
			</div>
		</div>
	);
}
