"use client";

import { AlertCircle, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { trpc } from "@/trpc/react";

import { OrgChartCanvas } from "./org-chart-canvas";

export function OrgChartPage() {
	const { data: employees = [], isPending, isError, refetch } =
		trpc.employees.orgChart.useQuery();

	return (
		<div className="flex h-full min-h-0 flex-col p-4 md:p-6">
			<div className="mb-4">
				<h1 className="text-xl font-semibold tracking-tight">Org Chart</h1>
				<p className="text-xs text-muted-foreground" aria-live="polite">
					{isPending
						? "Loading…"
						: isError
							? "Couldn’t load the reporting hierarchy."
							: `${employees.length} people`}
				</p>
			</div>

			<div className="min-h-0 flex-1 overflow-hidden rounded-md border">
				{isPending ? (
					<div
						className="flex h-full items-center justify-center"
						role="status"
						aria-label="Loading org chart"
					>
						<Loader2 className="size-6 animate-spin text-muted-foreground" />
					</div>
				) : isError ? (
					<div className="flex h-full flex-col items-center justify-center gap-3 text-center">
						<AlertCircle className="size-6 text-destructive" />
						<p className="text-sm text-muted-foreground">
							Couldn&apos;t load the reporting hierarchy.
						</p>
						<Button variant="outline" size="sm" onClick={() => refetch()}>
							Try again
						</Button>
					</div>
				) : employees.length === 0 ? (
					<div className="flex h-full items-center justify-center text-sm text-muted-foreground">
						No employees found.
					</div>
				) : (
					<OrgChartCanvas employees={employees} />
				)}
			</div>
		</div>
	);
}