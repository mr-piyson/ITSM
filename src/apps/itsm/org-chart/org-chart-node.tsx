"use client";

import { ChevronDown, ChevronUp, TriangleAlert } from "lucide-react";
import { createContext, useContext, useState } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";

import { EmployeeAvatar } from "@/components/employee-avatar";
import {
	HoverCard,
	HoverCardContent,
	HoverCardTrigger,
} from "@/components/ui/hover-card";
import { employeeStaffLabel } from "@/lib/employees-constants";
import { cn } from "@/lib/utils";

import type { EmployeeFlowNode } from "./org-chart-layout";

type OrgChartActions = {
	toggleCollapse: (code: string) => void;
	selectEmployee: (code: string) => void;
};

export const OrgChartContext = createContext<OrgChartActions | null>(null);

const reportingStatusLabel = {
	root: "Top of tree",
	active: "Manager active",
	left: "Manager has left",
	"off-payroll": "Manager off payroll",
	"non-staff": "Manager is not staff",
	missing: "Manager not found",
} as const;

const reportingStatusDetail = {
	root: "This employee is at the top of the reporting tree.",
	active: "The assigned manager is active.",
	left: "The assigned manager has left the company.",
	"off-payroll": "The assigned manager is off payroll.",
	"non-staff": "The assigned manager is not marked as staff.",
	missing: "The assigned manager could not be found in the employee list.",
} as const;

export function EmployeeNode({
	id,
	data,
	selected,
}: NodeProps<EmployeeFlowNode>) {
	const actions = useContext(OrgChartContext);
	const { employee, hasChildren, collapsed, direction } = data;
	const targetPosition = direction === "TB" ? Position.Top : Position.Left;
	const sourcePosition = direction === "TB" ? Position.Bottom : Position.Right;
	const needsAttention =
		employee.reportingToStatus !== "root" &&
		employee.reportingToStatus !== "active";

	return (
		<div
			className={cn(
				"group relative flex size-[176px] flex-col items-center rounded-md border bg-card p-3 text-center shadow-sm transition-colors",
				selected
					? "border-ring ring-1 ring-ring"
					: "border-border hover:border-ring/60",
			)}
		>
			<Handle
				type="target"
				position={targetPosition}
				isConnectable={false}
				className="!size-2 !border-border !bg-background"
			/>

			{needsAttention && (
				<HoverCard>
					<HoverCardTrigger
						render={
							<button
								type="button"
								aria-label={reportingStatusLabel[employee.reportingToStatus]}
								className="absolute left-2 top-2 z-10 inline-flex size-6 items-center justify-center rounded-full bg-amber-100 text-amber-600 ring-1 ring-amber-200 hover:bg-amber-200"
								onClick={(e) => e.stopPropagation()}
							/>
						}
					>
						<TriangleAlert className="size-3.5" aria-hidden="true" />
					</HoverCardTrigger>
					<HoverCardContent side="top" align="start" sideOffset={8} className="w-72">
						<div className="flex flex-col gap-2">
							<div className="flex items-center gap-2 text-sm font-medium text-amber-700">
								<TriangleAlert className="size-4" aria-hidden="true" />
								Needs attention
							</div>
							<p className="text-xs text-muted-foreground">
								{reportingStatusLabel[employee.reportingToStatus]}
							</p>
							<p className="text-xs text-foreground">
								{reportingStatusDetail[employee.reportingToStatus]}
							</p>
							<div className="rounded-sm bg-muted/50 px-2 py-1.5 text-xs">
								<p className="text-muted-foreground">
									<span className="font-medium text-foreground">Employee:</span>{" "}
									{employee.name ?? employee.emplCode} ({employee.emplCode})
								</p>
								<p className="text-muted-foreground">
									<span className="font-medium text-foreground">Reports to:</span>{" "}
									{employee.reportingTo?.trim() || "Not set"}
								</p>
							</div>
						</div>
					</HoverCardContent>
				</HoverCard>
			)}

			<button
				type="button"
				onClick={() => actions?.selectEmployee(id)}
				className="flex min-h-0 w-full flex-1 flex-col items-center justify-between gap-2 text-center"
			>
				<EmployeeAvatar
					image={employee.picPath}
					name={employee.name}
					code={employee.emplCode}
					className="size-16 shrink-0"
				/>
				<span className="w-full min-w-0">
					<span className="block truncate text-sm font-medium leading-tight">
						{employee.name ?? employee.emplCode}
					</span>
					<span className="block truncate text-[11px] text-muted-foreground">
						{employee.emplCode} · {employeeStaffLabel(employee.staffType)}
					</span>
					{employee.email && (
						<span className="block truncate text-[10px] text-muted-foreground/80">
							{employee.email}
						</span>
					)}
				</span>
			</button>

			{hasChildren && (
				<button
					type="button"
					aria-label={collapsed ? "Expand reports" : "Collapse reports"}
					onClick={() => actions?.toggleCollapse(id)}
					className="absolute -bottom-3 left-1/2 z-10 flex size-6 -translate-x-1/2 items-center justify-center rounded-full border border-border bg-background text-muted-foreground shadow-sm hover:text-foreground"
				>
					{collapsed ? (
						<ChevronDown className="size-3.5" />
					) : (
						<ChevronUp className="size-3.5" />
					)}
				</button>
			)}

			<Handle
				type="source"
				position={sourcePosition}
				isConnectable={false}
				className="!size-2 !border-border !bg-background"
			/>
		</div>
	);
}
