import dagre from "@dagrejs/dagre";
import type { Edge, Node } from "@xyflow/react";

import type { EmployeeOrgNode } from "../employees/router";

export type EmployeeNodeData = {
	employee: EmployeeOrgNode;
	hasChildren: boolean;
	collapsed: boolean;
	direction: OrgChartDirection;
};

export type EmployeeFlowNode = Node<EmployeeNodeData, "employee">;
export type OrgChartDirection = "TB" | "LR";

export const EMPLOYEE_NODE_SIZE = 176;

function buildGraph(employees: EmployeeOrgNode[]) {
	const byCode = new Map<string, EmployeeOrgNode>();
	for (const e of employees) {
		if (e.emplCode) byCode.set(e.emplCode, e);
	}

	const childrenOf = new Map<string, EmployeeOrgNode[]>();
	for (const e of employees) {
		const parent = e.reportingTo?.trim();
		if (!parent || parent === e.emplCode || !byCode.has(parent)) continue;
		const list = childrenOf.get(parent);
		if (list) list.push(e);
		else childrenOf.set(parent, [e]);
	}

	const roots = employees.filter((e) => {
		const parent = e.reportingTo?.trim();
		return !parent || parent === e.emplCode || !byCode.has(parent);
	});

	return { byCode, childrenOf, roots };
}

export function getEmployeeBranch(
	employees: EmployeeOrgNode[],
	rootCode: string,
): EmployeeOrgNode[] {
	const byCode = new Map(
		employees.map((employee) => [employee.emplCode, employee]),
	);
	const childrenOf = new Map<string, EmployeeOrgNode[]>();
	for (const employee of employees) {
		const manager = employee.reportingTo?.trim();
		if (!manager || !byCode.has(manager)) continue;
		const children = childrenOf.get(manager);
		if (children) children.push(employee);
		else childrenOf.set(manager, [employee]);
	}

	const branch: EmployeeOrgNode[] = [];
	const visited = new Set<string>();
	const visit = (code: string) => {
		if (visited.has(code)) return;
		const employee = byCode.get(code);
		if (!employee) return;
		visited.add(code);
		branch.push(employee);
		for (const child of childrenOf.get(code) ?? []) visit(child.emplCode);
	};
	visit(rootCode);
	return branch;
}

/**
 * Returns the set of node ids that should be collapsed to show `depth` levels.
 * Depth is 0-based from each root: level 1 collapses depth >= 1, etc.
 * "All" is represented by the caller as an empty set (no collapsing).
 */
export function collapsedForDepth(
	employees: EmployeeOrgNode[],
	depth: number,
): Set<string> {
	const { childrenOf, roots } = buildGraph(employees);
	const out = new Set<string>();
	const visited = new Set<string>();

	const walk = (node: EmployeeOrgNode, d: number) => {
		if (visited.has(node.emplCode)) return;
		visited.add(node.emplCode);
		const kids = childrenOf.get(node.emplCode) ?? [];
		if (kids.length === 0) return;
		if (d >= depth) {
			out.add(node.emplCode);
			return;
		}
		for (const child of kids) walk(child, d + 1);
	};

	for (const root of roots) walk(root, 0);
	// Cycle members not reachable from roots: treat as roots.
	for (const e of employees) {
		if (!visited.has(e.emplCode)) walk(e, 0);
	}

	return out;
}

/**
 * Turns the flat employee list into a parent → children tree and lays it out
 * with Dagre. Guards against cycles (a manager chain that loops back)
 * and orphans (a `reportingTo` code that isn't in the filtered set, e.g. a
 * manager who is a Worker or not on payroll) by promoting them to roots.
 */
export function buildOrgChart(
	employees: EmployeeOrgNode[],
	collapsed: Set<string>,
	direction: OrgChartDirection,
): { nodes: EmployeeFlowNode[]; edges: Edge[] } {
	const { byCode, childrenOf, roots } = buildGraph(employees);

	const visible: EmployeeOrgNode[] = [];
	const edges: Edge[] = [];
	const visited = new Set<string>();

	const walk = (node: EmployeeOrgNode) => {
		if (visited.has(node.emplCode)) return;
		visited.add(node.emplCode);
		visible.push(node);
		if (collapsed.has(node.emplCode)) return;
		for (const child of childrenOf.get(node.emplCode) ?? []) {
			edges.push({
				id: `${node.emplCode}->${child.emplCode}`,
				source: node.emplCode,
				target: child.emplCode,
				type: "smoothstep",
			});
			walk(child);
		}
	};

	for (const root of roots) walk(root);

	// Nodes still unvisited are either pure cycle members with no entry point
	// (promote them to roots) or employees hidden behind a collapsed ancestor.
	// Re-walking the latter would push the whole hidden subtree back onto the
	// canvas at the root level, so skip them.
	const hiddenByCollapse = (employee: EmployeeOrgNode) => {
		const seen = new Set<string>();
		let parent = employee.reportingTo?.trim();
		while (parent && byCode.has(parent) && !seen.has(parent)) {
			if (collapsed.has(parent)) return true;
			seen.add(parent);
			parent = byCode.get(parent)?.reportingTo?.trim();
		}
		return false;
	};
	for (const e of employees) {
		if (!hiddenByCollapse(e)) walk(e);
	}

	const g = new dagre.graphlib.Graph();
	g.setDefaultEdgeLabel(() => ({}));
	g.setGraph({
		rankdir: direction,
		nodesep: 24,
		ranksep: 88,
		marginx: 8,
		marginy: 8,
	});
	for (const n of visible)
		g.setNode(n.emplCode, {
			width: EMPLOYEE_NODE_SIZE,
			height: EMPLOYEE_NODE_SIZE,
		});
	for (const e of edges) g.setEdge(e.source, e.target);
	dagre.layout(g);

	const nodes: EmployeeFlowNode[] = visible.map((n) => {
		const { x, y } = g.node(n.emplCode);
		const hasChildren = (childrenOf.get(n.emplCode)?.length ?? 0) > 0;
		return {
			id: n.emplCode,
			type: "employee",
			position: {
				x: x - EMPLOYEE_NODE_SIZE / 2,
				y: y - EMPLOYEE_NODE_SIZE / 2,
			},
			data: {
				employee: n,
				hasChildren,
				collapsed: collapsed.has(n.emplCode),
				direction,
			},
		};
	});

	return { nodes, edges };
}
