"use client";

import {
	Background,
	BackgroundVariant,
	Controls,
	MiniMap,
	ReactFlow,
	ReactFlowProvider,
	useReactFlow,
} from "@xyflow/react";
import { Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";

import { Input } from "@/components/ui/input";
import type { EmployeeOrgNode } from "../employees/router";
import { buildOrgChart } from "./org-chart-layout";
import { EmployeeNode, OrgChartContext } from "./org-chart-node";

import "@xyflow/react/dist/style.css";

const nodeTypes = { employee: EmployeeNode };
const SEARCH_LIMIT = 8;

function OrgChartInner({ employees }: { employees: EmployeeOrgNode[] }) {
	const router = useRouter();
	const rf = useReactFlow();
	const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
	const [search, setSearch] = useState("");

	const { nodes, edges } = useMemo(
		() => buildOrgChart(employees, collapsed),
		[employees, collapsed],
	);

	// Refit whenever the visible tree changes (collapse/expand).
	useEffect(() => {
		rf.fitView({ padding: 0.12, duration: 300 });
	}, [nodes, rf]);

	const toggleCollapse = useCallback((code: string) => {
		setCollapsed((prev) => {
			const next = new Set(prev);
			if (next.has(code)) next.delete(code);
			else next.add(code);
			return next;
		});
	}, []);

	const selectEmployee = useCallback(
		(code: string) => {
			router.push(`/itsm/employees/${encodeURIComponent(code)}`);
		},
		[router],
	);

	const matches = useMemo(() => {
		const q = search.trim().toLowerCase();
		if (!q) return [];
		return employees
			.filter(
				(e) =>
					e.name?.toLowerCase().includes(q) ||
					e.emplCode.toLowerCase().includes(q) ||
					e.email?.toLowerCase().includes(q),
			)
			.slice(0, SEARCH_LIMIT);
	}, [employees, search]);

	const focusEmployee = useCallback(
		(code: string) => {
			// Expand the chain so the target is actually on the canvas.
			setCollapsed(new Set());
			setSearch("");
			const node = nodes.find((n) => n.id === code);
			if (node) {
				rf.setCenter(node.position.x + 124, node.position.y + 46, {
					zoom: 1.1,
					duration: 500,
				});
			}
		},
		[nodes, rf],
	);

	const actions = useMemo(
		() => ({ toggleCollapse, selectEmployee }),
		[toggleCollapse, selectEmployee],
	);

	return (
		<OrgChartContext.Provider value={actions}>
			<div className="relative h-full min-h-0 w-full flex-1">
				<div
					role="search"
					className="absolute left-4 top-4 z-10 flex w-72 items-center gap-2 rounded-md border bg-background/95 px-2.5 shadow-sm backdrop-blur focus-within:border-ring"
				>
					<Search aria-hidden className="size-4 shrink-0 text-muted-foreground" />
					<Input
						type="search"
						value={search}
						onChange={(e) => setSearch(e.target.value)}
						placeholder="Find employee…"
						aria-label="Find employee"
						className="h-8 border-0 pl-0 shadow-none focus-visible:ring-0 [&::-webkit-search-cancel-button]:hidden"
					/>
					{search && (
						<button
							type="button"
							aria-label="Clear search"
							onClick={() => setSearch("")}
							className="text-muted-foreground hover:text-foreground"
						>
							<X className="size-4" />
						</button>
					)}
				</div>

				{search.trim() && (
					<div className="absolute left-4 top-[4.25rem] z-10 w-72 overflow-hidden rounded-md border bg-background/95 shadow-md backdrop-blur">
						{matches.length === 0 ? (
							<p className="px-3 py-2 text-xs text-muted-foreground">No matches.</p>
						) : (
							matches.map((e) => (
								<button
									key={e.emplCode}
									type="button"
									onClick={() => focusEmployee(e.emplCode)}
									className="flex w-full flex-col items-start px-3 py-1.5 text-left hover:bg-accent"
								>
									<span className="truncate text-sm">{e.name ?? e.emplCode}</span>
									<span className="truncate text-xs text-muted-foreground">
										{e.emplCode}
										{e.email ? ` · ${e.email}` : ""}
									</span>
								</button>
							))
						)}
					</div>
				)}

				<ReactFlow
					nodes={nodes}
					edges={edges}
					nodeTypes={nodeTypes}
					fitView
					fitViewOptions={{ padding: 0.12 }}
					minZoom={0.1}
					proOptions={{ hideAttribution: true }}
				>
					<Background variant={BackgroundVariant.Dots} gap={16} size={1} />
					<Controls />
					<MiniMap
						pannable
						zoomable
						nodeColor={() => "hsl(var(--primary))"}
						className="!bottom-4 !right-4"
					/>
				</ReactFlow>
			</div>
		</OrgChartContext.Provider>
	);
}

export function OrgChartCanvas({ employees }: { employees: EmployeeOrgNode[] }) {
	return (
		<ReactFlowProvider>
			<OrgChartInner employees={employees} />
		</ReactFlowProvider>
	);
}
