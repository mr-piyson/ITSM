"use client";

import { AlertCircle, Loader2 } from "lucide-react";
import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { trpc } from "@/trpc/react";

import { OrgChartCanvas } from "./org-chart-canvas";
import { getEmployeeBranch, type OrgChartDirection } from "./org-chart-layout";

const reportingStatusLabel = {
	root: "Top of tree",
	active: "Manager active",
	left: "Manager has left",
	"off-payroll": "Manager off payroll",
	"non-staff": "Manager is not staff",
	missing: "Manager not found",
} as const;

export function OrgChartPage() {
	const {
		data: employees = [],
		isPending,
		isError,
		refetch,
	} = trpc.employees.orgChart.useQuery();
	const [selectedTree, setSelectedTree] = useState<string | null>(null);
	const [direction, setDirection] = useState<OrgChartDirection>("TB");

	const roots = useMemo(
		() => employees.filter((employee) => employee.reportingToStatus === "root"),
		[employees],
	);
	const needsAttention = useMemo(
		() =>
			employees.filter(
				(employee) =>
					employee.reportingToStatus !== "root" &&
					employee.reportingToStatus !== "active",
			),
		[employees],
	);
	const visibleEmployees = useMemo(() => {
		if (selectedTree) return getEmployeeBranch(employees, selectedTree);

		const byCode = new Map(employees.map((e) => [e.emplCode, e]));
		const childrenOf = new Map<string, string[]>();
		for (const e of employees) {
			const manager = e.reportingTo?.trim();
			if (!manager || !byCode.has(manager)) continue;
			const list = childrenOf.get(manager);
			if (list) list.push(e.emplCode);
			else childrenOf.set(manager, [e.emplCode]);
		}

		const blocked = new Set<string>();
		const queue: string[] = [];
		for (const e of employees) {
			if (e.reportingToStatus !== "root" && e.reportingToStatus !== "active") {
				blocked.add(e.emplCode);
				queue.push(e.emplCode);
			}
		}
		while (queue.length > 0) {
			const code = queue.shift();
			if (!code) continue;
			for (const child of childrenOf.get(code) ?? []) {
				if (blocked.has(child)) continue;
				blocked.add(child);
				queue.push(child);
			}
		}

		return employees.filter((e) => !blocked.has(e.emplCode));
	}, [employees, selectedTree]);

	return (
		<div className="flex h-full min-h-0 flex-col p-2 md:p-4">
			<div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-md border md:flex-row">
				<aside
					aria-label="Org chart filters"
					className="flex h-48 min-h-0 shrink-0 flex-col border-b bg-muted/10 md:h-auto md:w-64 md:border-b-0 md:border-r"
				>
					<div className="border-b p-2">
						<button
							type="button"
							aria-pressed={selectedTree === null}
							onClick={() => setSelectedTree(null)}
							className={`flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-sm hover:bg-accent ${
								selectedTree === null ? "bg-accent font-medium" : ""
							}`}
						>
							<span>All employees</span>
							<span className="text-xs text-muted-foreground">
								{employees.length}
							</span>
						</button>
					</div>
					<ScrollArea className="min-h-0 flex-1">
						<div className="space-y-4 p-3">
							<section aria-labelledby="org-chart-roots">
								<h2
									id="org-chart-roots"
									className="mb-1.5 px-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground"
								>
									Root trees ({roots.length})
								</h2>
								{roots.length === 0 ? (
									<p className="px-2 py-1 text-xs text-muted-foreground">
										No roots found.
									</p>
								) : (
									<ul className="space-y-0.5">
										{roots.map((employee) => (
											<li key={employee.emplCode}>
												<button
													type="button"
													aria-pressed={selectedTree === employee.emplCode}
													onClick={() => setSelectedTree(employee.emplCode)}
													className={`flex w-full flex-col items-start rounded-md px-2.5 py-1.5 text-left hover:bg-accent ${
														selectedTree === employee.emplCode
															? "bg-accent"
															: ""
													}`}
												>
													<span className="w-full truncate text-sm">
														{employee.name ?? employee.emplCode}
													</span>
													<span className="text-xs text-muted-foreground">
														{employee.emplCode}
													</span>
												</button>
											</li>
										))}
									</ul>
								)}
							</section>

							<section aria-labelledby="org-chart-attention">
								<h2
									id="org-chart-attention"
									className="mb-1.5 px-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground"
								>
									Needs attention ({needsAttention.length})
								</h2>
								{needsAttention.length === 0 ? (
									<p className="px-2 py-1 text-xs text-muted-foreground">
										No reporting issues found.
									</p>
								) : (
									<ul className="space-y-0.5">
										{needsAttention.map((employee) => (
											<li key={employee.emplCode}>
												<button
													type="button"
													aria-pressed={selectedTree === employee.emplCode}
													onClick={() => setSelectedTree(employee.emplCode)}
													className={`flex w-full flex-col items-start rounded-md px-2.5 py-1.5 text-left hover:bg-accent ${
														selectedTree === employee.emplCode
															? "bg-accent"
															: ""
													}`}
												>
													<span className="w-full truncate text-sm">
														{employee.name ?? employee.emplCode}
													</span>
													<span className="w-full truncate text-xs text-destructive">
														{reportingStatusLabel[employee.reportingToStatus]}
														{employee.reportingTo
															? ` · ${employee.reportingTo.trim()}`
															: ""}
													</span>
												</button>
											</li>
										))}
									</ul>
								)}
							</section>
						</div>
					</ScrollArea>
				</aside>

				{isPending ? (
					<div
						className="flex min-h-0 min-w-0 flex-1 items-center justify-center"
						role="status"
						aria-label="Loading org chart"
					>
						<Loader2 className="size-6 animate-spin text-muted-foreground" />
					</div>
				) : isError ? (
					<div className="flex min-h-0 min-w-0 flex-1 flex-col items-center justify-center gap-3 text-center">
						<AlertCircle className="size-6 text-destructive" />
						<p className="text-sm text-muted-foreground">
							Couldn&apos;t load the reporting hierarchy.
						</p>
						<Button variant="outline" size="sm" onClick={() => refetch()}>
							Try again
						</Button>
					</div>
				) : employees.length === 0 ? (
					<div className="flex min-h-0 min-w-0 flex-1 items-center justify-center text-sm text-muted-foreground">
						No employees found.
					</div>
				) : (
					<OrgChartCanvas
						key={selectedTree ?? "all"}
						employees={visibleEmployees}
						direction={direction}
						onDirectionChange={setDirection}
					/>
				)}
			</div>
		</div>
	);
}
