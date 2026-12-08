"use client";

import { useForm } from "@tanstack/react-form";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { EmployeeCombobox } from "@/components/employee-combobox";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import {
	ASSET_STATUSES,
	assetImageUrl,
	assetTypeBadge,
} from "@/lib/assets-constants";
import { ImageWithFallback } from "@/components/image-with-fallback";
import { cn } from "@/lib/utils";
import type {
	EmployeeItem,
	EmployeeTargetResult,
} from "@/apps/itsm/employees/router";
import { trpc } from "@/trpc/react";

function fieldError(state: {
	isTouched: boolean;
	errors: unknown;
}): string | null {
	if (!state.isTouched) {
		return null;
	}
	if (Array.isArray(state.errors) && state.errors.length > 0) {
		return state.errors.filter(Boolean).join(", ");
	}
	return null;
}

function describeTarget(name: string, result: EmployeeTargetResult): string {
	switch (result.status) {
		case "updated":
			return `${name}: updated`;
		case "skipped":
			return `${name}: skipped (${result.message ?? "no record"})`;
		case "failed":
			return `${name}: failed${result.message ? ` - ${result.message}` : ""}`;
	}
}

type EmployeeEditValues = {
	email: string;
};

function toValues(employee: EmployeeItem): EmployeeEditValues {
	return {
		email: employee.email ?? "",
	};
}

const STATUS_NONE = "__none__";

export function EmployeeEditDialog({
	employee,
	onOpenChange,
}: {
	employee: EmployeeItem;
	onOpenChange: (open: boolean) => void;
}) {
	const updateMutation = trpc.employees.update.useMutation();
	const utils = trpc.useUtils();

	const { data: assets = [], isPending: assetsPending } =
		trpc.assets.byOwner.useQuery(
			{ code: employee.emplCode },
			{ enabled: !!employee.emplCode },
		);
	const { data: employees = [] } = trpc.employees.pickList.useQuery();

	const updateAsset = trpc.assets.update.useMutation({
		onSuccess: async () => {
			toast.success("Asset updated");
			await Promise.all([
				utils.assets.byOwner.invalidate({ code: employee.emplCode }),
				utils.assets.list.invalidate(),
				utils.booking.availableAssets.invalidate(),
			]);
		},
		onError: (error) => toast.error(error.message),
	});

	const changeStatus = (id: number, deviceStatus: string) => {
		updateAsset.mutate({ id, data: { deviceStatus: deviceStatus || null } });
	};

	const changeOwner = (id: number, emplCode: string | null) => {
		updateAsset.mutate({ id, data: { emplCode } });
	};

	const form = useForm({
		defaultValues: toValues(employee),
		onSubmit: async ({ value }) => {
			try {
				const results = await updateMutation.mutateAsync({
					code: employee.emplCode,
					email: value.email.trim(),
				});

				const description = [
					describeTarget("Oracle", results.oracle),
					describeTarget("ISS", results.iss),
				].join(" · ");

				const hasFailure =
					results.oracle.status === "failed" || results.iss.status === "failed";

				if (hasFailure) {
					toast.warning("Employee partially updated", { description });
				} else {
					toast.success("Employee updated", { description });
				}

				utils.employees.byCode.invalidate();
				utils.employees.list.invalidate();
				onOpenChange(false);
			} catch (error) {
				toast.error(
					error instanceof Error ? error.message : "Failed to update employee",
				);
			}
		},
	});

	return (
		<Dialog open onOpenChange={onOpenChange}>
			<DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
				<DialogHeader>
					<DialogTitle>Edit Employee</DialogTitle>
					<DialogDescription>
						Update the email for {employee.name ?? employee.emplCode} and manage
						asset allocations. Email changes are saved to Oracle and ISS.
					</DialogDescription>
				</DialogHeader>

				<form
					onSubmit={(e) => {
						e.preventDefault();
						e.stopPropagation();
						form.handleSubmit();
					}}
					className="space-y-6"
				>
					<div className="space-y-2">
						<Label htmlFor="edit-employee-email">Email</Label>
						<form.Field
							name="email"
							validators={{
								onChange: ({ value }) =>
									value.trim() === "" ||
									/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
										? undefined
										: "Enter a valid email address",
							}}
						>
							{(field) => (
								<div>
									<Input
										id="edit-employee-email"
										type="email"
										placeholder="name@company.com"
										value={field.state.value}
										onBlur={field.handleBlur}
										onChange={(e) => field.handleChange(e.target.value)}
									/>
									{fieldError(field.state.meta) && (
										<p className="mt-1 text-xs text-destructive">
											{fieldError(field.state.meta)}
										</p>
									)}
								</div>
							)}
						</form.Field>
						<p className="text-[11px] text-muted-foreground">
							Saved to: Oracle · ISS
						</p>
					</div>

					<div className="space-y-3">
						<div className="flex items-center justify-between gap-2">
							<div>
								<h3 className="text-sm font-semibold">Asset Allocations</h3>
								<p className="text-xs text-muted-foreground">
									Change owner or status. Changes save immediately.
								</p>
							</div>
							<span className="text-xs text-muted-foreground">
								{assetsPending ? "…" : assets.length} asset
								{assets.length === 1 ? "" : "s"}
							</span>
						</div>

						{assetsPending ? (
							<div className="flex items-center gap-2 border border-dashed p-4 text-sm text-muted-foreground">
								<Loader2 className="size-4 animate-spin" />
								Loading assets…
							</div>
						) : assets.length === 0 ? (
							<div className="border border-dashed p-4 text-sm text-muted-foreground">
								No assets assigned to this employee.
							</div>
						) : (
							<div className="space-y-3">
								{assets.map((asset) => {
									const image = assetImageUrl(asset.image);
									return (
										<div key={asset.id} className="border p-3">
											<div className="flex gap-3">
												<ImageWithFallback
													src={image}
													alt={asset.code}
													className="h-20 w-24 shrink-0 border bg-muted object-contain"
													fallback={
														<div className="flex h-20 w-24 shrink-0 items-center justify-center border bg-muted text-[11px] text-muted-foreground">
															No image
														</div>
													}
												/>
												<div className="min-w-0 flex-1 space-y-3">
													<div className="flex flex-wrap items-start justify-between gap-2">
														<div className="min-w-0">
															<p className="font-mono text-xs font-medium">
																{asset.code}
															</p>
															<p className="truncate text-sm font-medium">
																{asset.deviceName || asset.model || "-"}
															</p>
															<p className="text-xs text-muted-foreground">
																{asset.location || "No location"}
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

													<div className="grid gap-3 sm:grid-cols-2">
														<div className="space-y-1">
															<Label className="text-xs">Status</Label>
															<Select
																value={asset.deviceStatus ?? STATUS_NONE}
																onValueChange={(value) =>
																	changeStatus(
																		asset.id,
																		value === STATUS_NONE ? "" : (value ?? ""),
																	)
																}
																disabled={updateAsset.isPending}
															>
																<SelectTrigger className="h-8 w-full">
																	<SelectValue placeholder="Set status" />
																</SelectTrigger>
																<SelectContent>
																	<SelectItem value={STATUS_NONE}>—</SelectItem>
																	{ASSET_STATUSES.map((status) => (
																		<SelectItem key={status} value={status}>
																			{status}
																		</SelectItem>
																	))}
																</SelectContent>
															</Select>
														</div>
														<div className="space-y-1">
															<Label className="text-xs">Owner</Label>
															<EmployeeCombobox
																value={asset.emplCode || null}
																onSelect={(picked) =>
																	changeOwner(asset.id, picked?.emplCode ?? null)
																}
																employees={employees}
																allowNone
																noneLabel="In IT (no owner)"
																noneHint="IT pool"
																className="h-8"
															/>
														</div>
													</div>
												</div>
											</div>
										</div>
									);
								})}
							</div>
						)}
					</div>

					<DialogFooter>
						<Button
							variant="outline"
							type="button"
							onClick={() => onOpenChange(false)}
						>
							Cancel
						</Button>
						<form.Subscribe
							selector={(state) => [state.canSubmit, state.isSubmitting]}
						>
							{([canSubmit, isSubmitting]) => (
								<Button
									type="submit"
									disabled={
										!canSubmit || isSubmitting || updateMutation.isPending
									}
								>
									{isSubmitting ? <Loader2 className="animate-spin" /> : null}
									Save Changes
								</Button>
							)}
						</form.Subscribe>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
