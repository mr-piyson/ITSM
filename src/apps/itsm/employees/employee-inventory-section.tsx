"use client";

import { HandHelping, Laptop, Loader2 } from "lucide-react";

import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { assetImageUrl, assetTypeBadge } from "@/lib/assets-constants";
import { ImageWithFallback } from "@/components/image-with-fallback";
import { itemImageUrl } from "@/lib/stock-constants";
import { cn } from "@/lib/utils";
import { trpc } from "@/trpc/react";

type EmployeeInventorySectionProps = {
	code: string;
};

function SectionCard({
	title,
	icon: Icon,
	count,
	pending,
	empty,
	children,
}: {
	title: string;
	icon: typeof Laptop;
	count: number;
	pending: boolean;
	empty: string;
	children: React.ReactNode;
}) {
	return (
		<div className="space-y-3">
			<div className="flex items-center gap-2">
				<Icon className="size-4 text-muted-foreground" />
				<h3 className="text-sm font-semibold">{title}</h3>
				<span className="text-xs text-muted-foreground">
					({pending ? "…" : count})
				</span>
			</div>
			<div className="overflow-hidden rounded-none border">
				{pending ? (
					<div className="flex items-center justify-center gap-2 p-6 text-sm text-muted-foreground">
						<Loader2 className="size-4 animate-spin" />
						Loading…
					</div>
				) : count === 0 ? (
					<p className="p-6 text-center text-sm text-muted-foreground">
						{empty}
					</p>
				) : (
					children
				)}
			</div>
		</div>
	);
}

export function EmployeeInventorySection({
	code,
}: EmployeeInventorySectionProps) {
	const { data: assets = [], isPending: assetsPending } =
		trpc.assets.byOwner.useQuery({ code }, { enabled: !!code });
	const { data: provides = [], isPending: providesPending } =
		trpc.provide.byEmployee.useQuery({ code }, { enabled: !!code });

	const providedLines = provides.flatMap((provide) =>
		provide.items.map((item) => ({ provide, item })),
	);

	return (
		<div className="space-y-6">
			<SectionCard
				title="Assets"
				icon={Laptop}
				count={assets.length}
				pending={assetsPending}
				empty="No assets assigned to this employee."
			>
				<div className="grid gap-3 p-3 sm:grid-cols-2 xl:grid-cols-3">
					{assets.map((asset) => {
						const image = assetImageUrl(asset.image);
						return (
							<div
								key={asset.id}
								className="overflow-hidden border bg-background"
							>
								<ImageWithFallback
									src={image}
									alt={asset.code}
									className="h-32 w-full border-b bg-muted object-contain"
									fallback={
										<div className="flex h-32 w-full items-center justify-center border-b bg-muted text-xs text-muted-foreground">
											No image
										</div>
									}
								/>
								<div className="space-y-2 p-3">
									<div className="flex items-start justify-between gap-2">
										<div className="min-w-0">
											<p className="truncate font-mono text-xs font-medium">
												{asset.code}
											</p>
											<p className="truncate text-sm font-medium">
												{asset.deviceName || asset.model || "-"}
											</p>
										</div>
										{asset.type ? (
											<span
												className={cn(
													"inline-flex shrink-0 px-2 py-0.5 text-xs font-medium",
													assetTypeBadge(asset.type),
												)}
											>
												{asset.type}
											</span>
										) : null}
									</div>
									<dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
										<div>
											<dt className="text-muted-foreground">Status</dt>
											<dd className="font-medium">
												{asset.deviceStatus || "-"}
											</dd>
										</div>
										<div>
											<dt className="text-muted-foreground">Location</dt>
											<dd className="truncate font-medium">
												{asset.location || "-"}
											</dd>
										</div>
									</dl>
								</div>
							</div>
						);
					})}
				</div>
			</SectionCard>

			<SectionCard
				title="Provided Items"
				icon={HandHelping}
				count={providedLines.length}
				pending={providesPending}
				empty="No stock items provided to this employee."
			>
				<div className="max-h-[26rem] overflow-auto">
					<Table>
						<TableHeader className="sticky top-0 z-10 bg-popover">
							<TableRow>
								<TableHead>Item</TableHead>
								<TableHead>Brand</TableHead>
								<TableHead className="w-20">Qty</TableHead>
								<TableHead>Provided</TableHead>
								<TableHead>Provider</TableHead>
								<TableHead>Notes</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{providedLines.map(({ provide, item }) => {
								const image = itemImageUrl(item.itemImg);
								return (
									<TableRow key={item.id}>
										<TableCell>
											<div className="flex items-center gap-2">
												<ImageWithFallback
													src={image}
													alt={item.itemName}
													className="h-8 w-11 shrink-0 object-cover"
													fallback={
														<span className="flex h-8 w-11 shrink-0 items-center justify-center border bg-muted text-[10px] text-muted-foreground">
															No img
														</span>
													}
												/>
												<span className="font-medium">
													{item.itemName || "-"}
												</span>
											</div>
										</TableCell>
										<TableCell className="text-xs text-muted-foreground">
											{item.itemBrand || "-"}
										</TableCell>
										<TableCell className="font-mono text-xs">
											{item.quantity}
										</TableCell>
										<TableCell className="whitespace-nowrap text-xs">
											{provide.date || "-"}
										</TableCell>
										<TableCell className="text-xs">
											{provide.provideBy || "-"}
										</TableCell>
										<TableCell className="max-w-48 truncate text-xs text-muted-foreground">
											{provide.notes || "-"}
										</TableCell>
									</TableRow>
								);
							})}
						</TableBody>
					</Table>
				</div>
			</SectionCard>
		</div>
	);
}
