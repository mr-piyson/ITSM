"use client";

import {
	Background,
	BackgroundVariant,
	Controls,
	MiniMap,
	Panel,
	ReactFlow,
	ReactFlowProvider,
	useReactFlow,
} from "@xyflow/react";
import { ChevronDown, LayoutPanelLeft, Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuLabel,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import type { EmployeeOrgNode } from "../employees/router";
import {
	buildOrgChart,
	EMPLOYEE_NODE_SIZE,
	type OrgChartDirection,
} from "./org-chart-layout";
import { EmployeeNode, OrgChartContext } from "./org-chart-node";

import "@xyflow/react/dist/style.css";

const nodeTypes = { employee: EmployeeNode };
const SEARCH_LIMIT = 8;

function OrgChartInner({
	employees,
	direction,
	onDirectionChange,
}: {
	employees: EmployeeOrgNode[];
	direction: OrgChartDirection;
	onDirectionChange: (direction: OrgChartDirection) => void;
}) {
	const router = useRouter();
	const rf = useReactFlow();
	const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
	const [search, setSearch] = useState("");

	const { nodes, edges } = useMemo(
		() => buildOrgChart(employees, collapsed, direction),
		[employees, collapsed, direction],
	);

	// Collapsing/expanding must not move the viewport, so only refit when the
	// layout direction flips (the initial fit comes from the `fitView` prop).
	const lastDirection = useRef(direction);
	useEffect(() => {
		if (lastDirection.current === direction) return;
		lastDirection.current = direction;
		rf.fitView({ padding: 0.12, duration: 300 });
	}, [direction, rf]);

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
				rf.setCenter(
					node.position.x + EMPLOYEE_NODE_SIZE / 2,
					node.position.y + EMPLOYEE_NODE_SIZE / 2,
					{
						zoom: 1.1,
						duration: 500,
					},
				);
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
					<Search
						aria-hidden
						className="size-4 shrink-0 text-muted-foreground"
					/>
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
							<p className="px-3 py-2 text-xs text-muted-foreground">
								No matches.
							</p>
						) : (
							matches.map((e) => (
								<button
									key={e.emplCode}
									type="button"
									onClick={() => focusEmployee(e.emplCode)}
									className="flex w-full flex-col items-start px-3 py-1.5 text-left hover:bg-accent"
								>
									<span className="truncate text-sm">
										{e.name ?? e.emplCode}
									</span>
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
					<Panel position="top-right">
						<DropdownMenu>
							<DropdownMenuTrigger
								render={
									<Button variant="outline" size="sm">
										<LayoutPanelLeft data-icon="inline-start" />
										{direction === "TB" ? "Top to bottom" : "Left to right"}
										<ChevronDown data-icon="inline-end" />
									</Button>
								}
							/>
							<DropdownMenuContent align="end">
								<DropdownMenuGroup>
									<DropdownMenuLabel>Organization view</DropdownMenuLabel>
								</DropdownMenuGroup>
								<DropdownMenuRadioGroup
									value={direction}
									onValueChange={(value) => {
										if (value === "TB" || value === "LR")
											onDirectionChange(value);
									}}
								>
									<DropdownMenuRadioItem value="TB" closeOnClick>
										Top to bottom
									</DropdownMenuRadioItem>
									<DropdownMenuRadioItem value="LR" closeOnClick>
										Left to right
									</DropdownMenuRadioItem>
								</DropdownMenuRadioGroup>
							</DropdownMenuContent>
						</DropdownMenu>
					</Panel>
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

export function OrgChartCanvas({
	employees,
	direction,
	onDirectionChange,
}: {
	employees: EmployeeOrgNode[];
	direction: OrgChartDirection;
	onDirectionChange: (direction: OrgChartDirection) => void;
}) {
	return (
		<ReactFlowProvider>
			<OrgChartInner
				employees={employees}
				direction={direction}
				onDirectionChange={onDirectionChange}
			/>
		</ReactFlowProvider>
	);
}
