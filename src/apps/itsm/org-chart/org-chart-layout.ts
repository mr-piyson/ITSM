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
const LEAF_WRAP_COUNT = 5;
const LEAF_GAP = 20;

function leafGridSize(count: number) {
	const cols = Math.min(count, LEAF_WRAP_COUNT);
	const rows = Math.ceil(count / cols);
	return {
		cols,
		rows,
		width: cols * EMPLOYEE_NODE_SIZE + (cols - 1) * LEAF_GAP,
		height: rows * EMPLOYEE_NODE_SIZE + (rows - 1) * LEAF_GAP,
	};
}

function leafGroupVirtualId(parentCode: string) {
	return `__leafgroup__:${parentCode}`;
}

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
	const edges: Edge[] = []; // rendered edges
	const layoutEdges: { source: string; target: string }[] = []; // dagre edges
	const visited = new Set<string>();
	// Parent code -> leaf children rendered as a wrapped grid (all siblings leaf-only).
	const leafGroups = new Map<string, EmployeeOrgNode[]>();

	const isLeafNode = (code: string) => (childrenOf.get(code)?.length ?? 0) === 0;

	const walk = (node: EmployeeOrgNode) => {
		if (visited.has(node.emplCode)) return;
		visited.add(node.emplCode);
		visible.push(node);
		if (collapsed.has(node.emplCode)) return;

		const kids = childrenOf.get(node.emplCode) ?? [];
		const allLeaves = kids.length > 0 && kids.every((child) => isLeafNode(child.emplCode));

		if (allLeaves) {
			// Render as a wrapped grid (5 across) instead of a long horizontal row.
			const leafs: EmployeeOrgNode[] = [];
			for (const child of kids) {
				if (visited.has(child.emplCode)) continue;
				visited.add(child.emplCode);
				visible.push(child);
				leafs.push(child);
			}
			if (leafs.length > 0) {
				leafGroups.set(node.emplCode, leafs);
				// One layout edge to the virtual group node so Dagre places the whole block.
				layoutEdges.push({
					source: node.emplCode,
					target: leafGroupVirtualId(node.emplCode),
				});
				// Real edges to each leaf so connectors render to the actual cards.
				for (const leaf of leafs) {
					edges.push({
						id: `${node.emplCode}->${leaf.emplCode}`,
						source: node.emplCode,
						target: leaf.emplCode,
						type: "smoothstep",
					});
				}
			}
			return;
		}

		for (const child of kids) {
			const edge = {
				id: `${node.emplCode}->${child.emplCode}`,
				source: node.emplCode,
				target: child.emplCode,
				type: "smoothstep" as const,
			};
			edges.push(edge);
			layoutEdges.push({ source: edge.source, target: edge.target });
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

	const leafMemberCodes = new Set<string>();
	for (const leafs of leafGroups.values())
		for (const leaf of leafs) leafMemberCodes.add(leaf.emplCode);

	// Real employee nodes (leaf-group members are positioned manually).
	for (const n of visible) {
		if (leafMemberCodes.has(n.emplCode)) continue;
		g.setNode(n.emplCode, {
			width: EMPLOYEE_NODE_SIZE,
			height: EMPLOYEE_NODE_SIZE,
		});
	}

	// Virtual nodes representing a wrapped leaf group, so Dagre reserves space.
	for (const [parentCode, leafs] of leafGroups) {
		const { width, height } = leafGridSize(leafs.length);
		g.setNode(leafGroupVirtualId(parentCode), { width, height });
	}

	for (const e of layoutEdges) g.setEdge(e.source, e.target);
	dagre.layout(g);

	const nodes: EmployeeFlowNode[] = visible.map((n) => {
		const hasChildren = (childrenOf.get(n.emplCode)?.length ?? 0) > 0;

		// Leaf-group members: place in a 5-column grid anchored to the virtual node.
		const parentCode = n.reportingTo?.trim();
		const group = parentCode ? leafGroups.get(parentCode) : undefined;
		let position: { x: number; y: number } | undefined;
		if (group) {
			const idx = group.findIndex((c) => c.emplCode === n.emplCode);
			if (idx >= 0) {
				const v = g.node(leafGroupVirtualId(parentCode!));
				const { width, height, cols } = leafGridSize(group.length);
				const originX = v.x - width / 2;
				const originY = v.y - height / 2;
				const col = idx % cols;
				const row = Math.floor(idx / cols);
				position = {
					x: originX + col * (EMPLOYEE_NODE_SIZE + LEAF_GAP),
					y: originY + row * (EMPLOYEE_NODE_SIZE + LEAF_GAP),
				};
			}
		}

		if (!position) {
			const { x, y } = g.node(n.emplCode);
			position = {
				x: x - EMPLOYEE_NODE_SIZE / 2,
				y: y - EMPLOYEE_NODE_SIZE / 2,
			};
		}

		return {
			id: n.emplCode,
			type: "employee",
			position,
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
