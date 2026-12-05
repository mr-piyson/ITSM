"use client";

import {
	Background,
	BackgroundVariant,
	Panel,
	ReactFlow,
	ReactFlowProvider,
	useReactFlow,
	useViewport,
} from "@xyflow/react";
import {
	ChevronDown,
	LayoutPanelLeft,
	Maximize,
	Minus,
	Plus,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { EmployeeCombobox } from "@/components/employee-combobox";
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
import { cn } from "@/lib/utils";
import type { EmployeeOrgNode } from "../employees/router";
import {
	buildOrgChart,
	collapsedForDepth,
	EMPLOYEE_NODE_SIZE,
	type OrgChartDirection,
} from "./org-chart-layout";
import { EmployeeNode, OrgChartContext } from "./org-chart-node";

import "@xyflow/react/dist/style.css";

const nodeTypes = { employee: EmployeeNode };

type Level = "1" | "2" | "3" | "all";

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
	const { zoom } = useViewport();
	const [collapsed, setCollapsed] = useState<Set<string>>(() =>
		collapsedForDepth(employees, 2),
	);
	const [activeLevel, setActiveLevel] = useState<Level | null>("2");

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
		setActiveLevel(null);
	}, []);

	const selectEmployee = useCallback(
		(code: string) => {
			router.push(`/itsm/employees/${encodeURIComponent(code)}`);
		},
		[router],
	);

	const employeeOptions = useMemo(
		() =>
			employees.map((e) => ({
				emplCode: e.emplCode,
				name: e.name ?? e.emplCode,
				image: e.picPath,
			})),
		[employees],
	);

	const [pendingFocus, setPendingFocus] = useState<string | null>(null);
	const focusEmployee = useCallback((code: string) => {
		// Expand the chain so the target is actually on the canvas.
		setCollapsed(new Set());
		setActiveLevel("all");
		setPendingFocus(code);
	}, []);

	useEffect(() => {
		if (!pendingFocus) return;
		const node = nodes.find((n) => n.id === pendingFocus);
		if (!node) return;
		rf.setCenter(
			node.position.x + EMPLOYEE_NODE_SIZE / 2,
			node.position.y + EMPLOYEE_NODE_SIZE / 2,
			{ zoom: 1.1, duration: 500 },
		);
		setPendingFocus(null);
	}, [pendingFocus, nodes, rf]);

	const fitPending = useRef(false);
	const applyLevel = useCallback(
		(level: Level) => {
			fitPending.current = true;
			setCollapsed(
				level === "all" ? new Set() : collapsedForDepth(employees, Number(level)),
			);
			setActiveLevel(level);
		},
		[employees],
	);

	useEffect(() => {
		if (!fitPending.current) return;
		fitPending.current = false;
		rf.fitView({ padding: 0.12, duration: 300 });
	}, [collapsed, rf]);

	const actions = useMemo(
		() => ({ toggleCollapse, selectEmployee }),
		[toggleCollapse, selectEmployee],
	);

	return (
		<OrgChartContext.Provider value={actions}>
			<div className="relative h-full min-h-0 w-full flex-1">
				<div className="absolute left-4 top-4 z-10 w-72">
					<EmployeeCombobox
						value={null}
						onSelect={(employee) => {
							if (employee) focusEmployee(employee.emplCode);
						}}
						employees={employeeOptions}
						placeholder="Find employee…"
						className="bg-background/95 shadow-sm backdrop-blur"
					/>
				</div>

				<ReactFlow
					nodes={nodes}
					edges={edges}
					nodeTypes={nodeTypes}
					fitView
					fitViewOptions={{ padding: 0.12 }}
					minZoom={0.1}
					proOptions={{ hideAttribution: true }}
				>
					<Panel position="top-right" className="flex items-center gap-2">
						<div className="flex items-center gap-1.5 rounded-md border bg-background/95 p-1 shadow-sm backdrop-blur">
							<span className="px-1 text-xs text-muted-foreground">Levels</span>
							<div className="flex overflow-hidden rounded-md border">
								{(["1", "2", "3", "all"] as const).map((level) => (
									<button
										key={level}
										type="button"
										aria-pressed={activeLevel === level}
										onClick={() => applyLevel(level)}
										className={cn(
											"h-7 min-w-8 px-2 text-xs font-medium transition-colors",
											"border-l first:border-l-0",
											activeLevel === level
												? "bg-primary text-primary-foreground"
												: "bg-background text-foreground hover:bg-muted",
										)}
										title={
											level === "all"
												? "Expand everything"
												: `${level} level${level === "1" ? "" : "s"}`
										}
									>
										{level === "all" ? "All" : level}
									</button>
								))}
							</div>
						</div>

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

					<Panel
						position="bottom-right"
						className="flex items-center gap-1 rounded-md border bg-background/95 p-1 shadow-sm backdrop-blur"
					>
						<Button
							variant="ghost"
							size="icon-sm"
							aria-label="Zoom out"
							onClick={() => rf.zoomOut({ duration: 200 })}
						>
							<Minus />
						</Button>
						<span className="min-w-11 text-center text-xs tabular-nums text-muted-foreground">
							{Math.round(zoom * 100)}%
						</span>
						<Button
							variant="ghost"
							size="icon-sm"
							aria-label="Zoom in"
							onClick={() => rf.zoomIn({ duration: 200 })}
						>
							<Plus />
						</Button>
						<Button
							variant="ghost"
							size="icon-sm"
							aria-label="Fit to screen"
							onClick={() => rf.fitView({ padding: 0.12, duration: 300 })}
						>
							<Maximize />
						</Button>
					</Panel>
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
