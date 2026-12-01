"use client";

import { ChevronDown, ChevronRight } from "lucide-react";
import { createContext, useContext } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";

import { EmployeeAvatar } from "@/components/employee-avatar";
import { employeeStaffLabel } from "@/lib/employees-constants";

import type { EmployeeFlowNode } from "./org-chart-layout";

type OrgChartActions = {
	toggleCollapse: (code: string) => void;
	selectEmployee: (code: string) => void;
};

export const OrgChartContext = createContext<OrgChartActions | null>(null);

export function EmployeeNode({ id, data, selected }: NodeProps<EmployeeFlowNode>) {
	const actions = useContext(OrgChartContext);
	const { employee, hasChildren, collapsed } = data;

	return (
		<div
			className={`group relative flex h-[92px] w-[248px] items-center gap-3 rounded-md border bg-card px-3 text-left shadow-sm transition-colors ${
				selected ? "border-ring ring-1 ring-ring" : "border-border hover:border-ring/60"
			}`}
		>
			<Handle type="target" position={Position.Top} className="!size-2 !border-border !bg-background" />

			<button
				type="button"
				onClick={() => actions?.selectEmployee(id)}
				className="flex min-w-0 flex-1 items-center gap-3 text-left"
			>
				<EmployeeAvatar
					image={employee.picPath}
					name={employee.name}
					code={employee.emplCode}
					className="size-10 shrink-0"
				/>
				<span className="min-w-0 flex-1">
					<span className="block truncate text-sm font-medium leading-tight">
						{employee.name ?? employee.emplCode}
					</span>
					<span className="block truncate text-xs text-muted-foreground">
						{employee.emplCode} · {employeeStaffLabel(employee.staffType)}
					</span>
					{employee.email && (
						<span className="block truncate text-[11px] text-muted-foreground/80">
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
					{collapsed ? <ChevronRight className="size-3.5" /> : <ChevronDown className="size-3.5" />}
				</button>
			)}

			<Handle type="source" position={Position.Bottom} className="!size-2 !border-border !bg-background" />
		</div>
	);
}