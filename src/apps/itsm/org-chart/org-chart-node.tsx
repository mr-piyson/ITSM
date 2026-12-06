"use client";

import { ChevronDown, ChevronUp, TriangleAlert } from "lucide-react";
import { createContext, useContext } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";

import { EmployeeAvatar } from "@/components/employee-avatar";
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
				<span
					className="absolute left-2 top-2 z-10 inline-flex size-6 items-center justify-center rounded-full bg-amber-100 text-amber-600 ring-1 ring-amber-200"
					title={reportingStatusLabel[employee.reportingToStatus]}
					aria-label={reportingStatusLabel[employee.reportingToStatus]}
				>
					<TriangleAlert className="size-3.5" aria-hidden="true" />
				</span>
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
