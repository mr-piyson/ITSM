"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
	ArrowLeft,
	BadgeCheck,
	ChevronDown,
	Key,
	Loader2,
	Pencil,
	ShieldAlert,
	ShieldCheck,
	type LucideIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import {
	employeeImageUrl,
	employeeStaffLabel,
} from "@/lib/employees-constants";
import { cn } from "@/lib/utils";
import { trpc } from "@/trpc/react";
import { useAzureStatus } from "@/hooks/use-azure-status";
import { readCards } from "@/lib/ac/csv";
import { acEmpSourceLabel } from "@/lib/ac/labels";
import { formatAcDateTime } from "@/lib/ac/format";
import { useAcAccess } from "@/lib/ac/use-ac-access";
import { AcUserPhoto } from "@/apps/itsm/access-control/ac-photo";
import {
	AccessBadge,
	AdminBadge,
	ValidityBadge,
	VerifyModeBadge,
	CardTypeBadge,
} from "@/apps/itsm/access-control/ac-badges";
import { EmployeeInventorySection } from "./employee-inventory-section";
import { EmployeeEditDialog } from "./employee-edit-dialog";

type EmployeeDetailPageProps = {
	code: string;
};

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

/**
 * Friendly names for the most common Microsoft SKU part numbers.
 * Anything not listed falls back to the raw SKU part number, so this is safe
 * to extend whenever a new SKU shows up.
 */
const MS_LICENSE_NAMES: Record<string, string> = {
	// Microsoft 365
	SPE_E3: "Microsoft 365 E3",
	SPE_E5: "Microsoft 365 E5",
	SPE_F1: "Microsoft 365 F3",
	M365_F1: "Microsoft 365 F3",
	O365_BUSINESS_ESSENTIALS: "Microsoft 365 Business Basic",
	O365_BUSINESS_PREMIUM: "Microsoft 365 Business Standard",
	SPB: "Microsoft 365 Business Premium",
	// Office 365
	STANDARDPACK: "Office 365 E1",
	ENTERPRISEPACK: "Office 365 E3",
	ENTERPRISEPREMIUM: "Office 365 E5",
	DESKLESSPACK: "Office 365 F3",
	// Exchange Online
	EXCHANGESTANDARD: "Exchange Online (Plan 1)",
	EXCHANGEENTERPRISE: "Exchange Online (Plan 2)",
	EXCHANGEDESKLESS: "Exchange Online Kiosk",
	EXCHANGEARCHIVE_ADDON: "Exchange Online Archiving",
	// Security & identity
	EMS: "Enterprise Mobility + Security E3",
	EMSPREMIUM: "Enterprise Mobility + Security E5",
	AAD_PREMIUM: "Microsoft Entra ID P1",
	AAD_PREMIUM_P2: "Microsoft Entra ID P2",
	ATP_ENTERPRISE: "Defender for Office 365 (Plan 1)",
	// Teams, Power Platform, others
	TEAMS_EXPLORATORY: "Microsoft Teams Exploratory",
	MCOEV: "Microsoft Teams Phone Standard",
	POWER_BI_STANDARD: "Power BI (free)",
	POWER_BI_PRO: "Power BI Pro",
	FLOW_FREE: "Power Automate Free",
	PROJECTPREMIUM: "Project Plan 5",
	PROJECTPROFESSIONAL: "Project Plan 3",
	VISIOCLIENT: "Visio Plan 2",
};

function licenseName(sku: string | null | undefined): string {
	if (!sku) return "Unknown license";
	return MS_LICENSE_NAMES[sku] ?? sku;
}

function formatDate(value: string | null | undefined): string | null {
	if (!value) return null;
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) return value;
	return date.toLocaleDateString("en-GB", {
		day: "2-digit",
		month: "short",
		year: "numeric",
	});
}

function initials(name: string | null | undefined): string {
	const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
	const first = parts[0]?.charAt(0) ?? "";
	const last =
		parts.length > 1 ? (parts[parts.length - 1]?.charAt(0) ?? "") : "";
	return (first + last).toUpperCase() || "?";
}

/* -------------------------------------------------------------------------- */
/* Small presentational building blocks                                       */
/* -------------------------------------------------------------------------- */

const PILL_TONES = {
	success:
		"bg-green-50 text-green-700 dark:bg-green-900/30 dark:text-green-400",
	danger: "bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-400",
	info: "bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",
	muted: "bg-muted text-muted-foreground",
} as const;

function Pill({
	tone = "muted",
	children,
}: {
	tone?: keyof typeof PILL_TONES;
	children: ReactNode;
}) {
	return (
		<span
			className={cn(
				"inline-flex items-center gap-1 whitespace-nowrap px-2 py-0.5 text-xs font-medium",
				PILL_TONES[tone],
			)}
		>
			{children}
		</span>
	);
}

/** A label / value pair. Pass `children` to render something richer than text. */
function Field({
	label,
	value,
	mono,
	children,
}: {
	label: string;
	value?: string | null;
	mono?: boolean;
	children?: ReactNode;
}) {
	return (
		<div className="min-w-0 space-y-0.5">
			<dt className="text-xs text-muted-foreground">{label}</dt>
			<dd
				className={cn("break-words text-sm font-medium", mono && "font-mono")}
			>
				{children ?? (value || "-")}
			</dd>
		</div>
	);
}

/** A titled cluster of fields, with no boxes around each one. */
function FieldGroup({
	title,
	children,
}: {
	title: string;
	children: ReactNode;
}) {
	return (
		<div className="space-y-3">
			<h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
				{title}
			</h3>
			<dl className="space-y-3">{children}</dl>
		</div>
	);
}

/** Bordered card with a header bar; every main-column block uses this. */
function Section({
	icon: Icon,
	title,
	aside,
	children,
}: {
	icon: LucideIcon;
	title: string;
	aside?: ReactNode;
	children: ReactNode;
}) {
	return (
		<section className="border bg-card">
			<header className="flex items-center justify-between gap-3 border-b px-4 py-3">
				<div className="flex items-center gap-2">
					<Icon className="size-4 text-muted-foreground" />
					<h2 className="text-sm font-semibold">{title}</h2>
				</div>
				{aside}
			</header>
			<div className="p-4">{children}</div>
		</section>
	);
}

function Notice({
	icon: Icon,
	children,
}: {
	icon?: LucideIcon;
	children: ReactNode;
}) {
	return (
		<div className="flex flex-col items-center justify-center gap-2 border border-dashed px-4 py-6 text-center">
			{Icon ? <Icon className="size-5 text-muted-foreground" /> : null}
			<p className="text-sm text-muted-foreground">{children}</p>
		</div>
	);
}

function LoadingNotice({ children }: { children: ReactNode }) {
	return (
		<div className="flex items-center gap-2 px-1 py-2">
			<Loader2 className="size-4 animate-spin text-muted-foreground" />
			<span className="text-sm text-muted-foreground">{children}</span>
		</div>
	);
}

/* -------------------------------------------------------------------------- */
/* Page                                                                       */
/* -------------------------------------------------------------------------- */

export function EmployeeDetailPage({ code }: EmployeeDetailPageProps) {
	const router = useRouter();
	const [isEditOpen, setIsEditOpen] = useState(false);

	const { data: employee, isPending } = trpc.employees.byCode.useQuery(
		{ code },
		{ enabled: !!code },
	);
	const { data: me } = trpc.auth.me.useQuery();
	const isAdmin = me?.type === "admin";

	const { azure, isLoading: azureLoading } = useAzureStatus(
		employee?.email ?? null,
	);

	const canAccessControl = useAcAccess();
	const { data: acUserData } = trpc.ac.user.useQuery(
		{ personId: employee?.emplCode ?? "" },
		{ enabled: canAccessControl === true && !!employee?.emplCode },
	);

	const imageUrl = employee ? employeeImageUrl(employee.picPath) : null;
	const isLeft = !!employee?.leftDate;

	const cards = acUserData ? readCards(acUserData.user.cards) : [];

	// Microsoft licenses only, sorted by display name.
	const licenses = [...(azure?.licenses ?? [])].sort((a, b) =>
		licenseName(a.skuPartNumber).localeCompare(licenseName(b.skuPartNumber)),
	);

	return (
		<div className="flex h-full min-h-0 flex-col p-4 md:p-6">
			<div className="mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col gap-6">
				{/* Page header */}
				<div className="flex items-center justify-between gap-3">
					<div className="flex items-center gap-3">
						<Button
							variant="ghost"
							size="icon-sm"
							onClick={() => router.back()}
							aria-label="Go back"
						>
							<ArrowLeft />
						</Button>
						<div>
							<h1 className="text-xl font-semibold tracking-tight">
								Employee Details
							</h1>
							<p className="font-mono text-xs text-muted-foreground">{code}</p>
						</div>
					</div>
					{isAdmin && (
						<Button size="sm" onClick={() => setIsEditOpen(true)}>
							<Pencil data-icon="inline-start" />
							Edit
						</Button>
					)}
				</div>

				{isPending ? (
					<div className="flex flex-1 items-center justify-center">
						<Loader2 className="size-6 animate-spin text-muted-foreground" />
					</div>
				) : !employee ? (
					<div className="flex flex-1 flex-col items-center justify-center gap-2 border border-dashed py-16 text-center">
						<p className="text-sm text-muted-foreground">Employee not found</p>
						<Button variant="outline" size="sm" onClick={() => router.back()}>
							Go back
						</Button>
					</div>
				) : (
					<div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[18rem_minmax(0,1fr)]">
						{/* ------------------------- Profile sidebar ------------------------- */}
						<aside className="border border-t-2 border-t-primary bg-card lg:sticky lg:top-6">
							{imageUrl ? (
								<img
									src={imageUrl}
									alt={employee.name ?? "Employee photo"}
									className="aspect-square w-full border-b object-cover object-top"
								/>
							) : (
								<div
									aria-hidden
									className="flex aspect-square w-full items-center justify-center border-b bg-muted text-5xl font-semibold text-muted-foreground"
								>
									{initials(employee.name)}
								</div>
							)}

							<div className="space-y-5 p-4">
								<div className="space-y-2">
									<h2 className="text-lg font-semibold leading-tight">
										{employee.name ?? "Unknown"}
									</h2>
									<p className="font-mono text-xs text-muted-foreground">
										{employee.emplCode}
									</p>
									<div className="flex flex-wrap gap-1.5">
										<Pill tone="info">
											<BadgeCheck className="size-3.5" />
											{employeeStaffLabel(employee.staffType)}
										</Pill>
										<Pill tone={isLeft ? "danger" : "success"}>
											{isLeft ? "Left" : "Active"}
										</Pill>
									</div>
								</div>

								<FieldGroup title="Details">
									<Field label="Email">
										{employee.email ? (
											<a
												href={`mailto:${employee.email}`}
												className="break-all hover:underline"
											>
												{employee.email}
											</a>
										) : null}
									</Field>
									<Field
										label="On Payroll"
										value={
											employee.onPayroll
												? employee.onPayroll === "Y"
													? "Yes"
													: "No"
												: null
										}
									/>
									<Field
										label="Created On"
										value={formatDate(employee.createdOn)}
									/>
									{employee.leftDate && (
										<Field
											label="Left Date"
											value={formatDate(employee.leftDate)}
										/>
									)}
								</FieldGroup>
							</div>
						</aside>

						{/* --------------------------- Main column --------------------------- */}
						<div className="min-w-0 space-y-6">
							{/* Inventory (renders its own heading) */}
							<section className="border bg-card p-4">
								<EmployeeInventorySection code={employee.emplCode} />
							</section>

							{/* Access control */}
							<Section icon={ShieldCheck} title="Access Control">
								{canAccessControl === undefined ? (
									<LoadingNotice>
										Checking access control permission...
									</LoadingNotice>
								) : !canAccessControl ? (
									<Notice icon={ShieldAlert}>
										Access control permission required
									</Notice>
								) : !acUserData ? (
									<Notice>
										No access control account found for this employee (Person
										ID: {employee.emplCode})
									</Notice>
								) : (
									<div className="space-y-6">
										{/* Status + groups */}
										<div className="flex flex-wrap items-start gap-4">
											<div className="space-y-1">
												<AcUserPhoto
													name={acUserData.user.name}
													personId={acUserData.user.personId}
													photo={acUserData.photo}
													variant="full"
													size="lg"
													className="size-24 rounded-none"
												/>
												<p className="text-center text-[11px] text-muted-foreground">
													Device photo
												</p>
											</div>
											<div className="min-w-0 flex-1 space-y-3">
												<div className="flex flex-wrap items-center gap-1">
													<AccessBadge access={acUserData.user.access} />
													{acUserData.user.isAdmin === 1 && <AdminBadge />}
													<ValidityBadge endTime={acUserData.user.endTime} />
												</div>
												<div>
													<p className="text-xs text-muted-foreground">
														Groups
													</p>
													<div className="mt-1 flex flex-wrap gap-1">
														{acUserData.groups.length > 0 ? (
															acUserData.groups.map((group) => (
																<span
																	key={group.id}
																	className="inline-flex items-center border px-2 py-0.5 text-xs font-medium"
																>
																	{group.name}
																</span>
															))
														) : (
															<span className="text-xs text-muted-foreground">
																No group assigned
															</span>
														)}
													</div>
												</div>
											</div>
										</div>

										{/* Grouped details */}
										<div className="grid grid-cols-1 gap-6 border-t pt-5 sm:grid-cols-3">
											<FieldGroup title="Identity">
												<Field
													label="Person ID"
													value={acUserData.user.personId}
													mono
												/>
												<Field
													label="Employee ID"
													value={
														acUserData.user.employeeId === null
															? null
															: String(acUserData.user.employeeId)
													}
													mono
												/>
												<Field
													label="Employee Source"
													value={acEmpSourceLabel(acUserData.user.empSource)}
												/>
											</FieldGroup>

											<FieldGroup title="Device">
												<Field label="Model" value={acUserData.user.model} />
												<Field
													label="Device IP"
													value={acUserData.user.deviceIp}
													mono
												/>
												<Field label="Verify Mode">
													<VerifyModeBadge mode={acUserData.user.verifyMode} />
												</Field>
											</FieldGroup>

											<FieldGroup title="Validity">
												<Field
													label="Begin Time"
													value={formatAcDateTime(acUserData.user.beginTime)}
												/>
												<Field
													label="End Time"
													value={formatAcDateTime(acUserData.user.endTime)}
												/>
												<Field
													label="Synced At"
													value={formatAcDateTime(acUserData.user.syncDatetime)}
												/>
											</FieldGroup>
										</div>

										{/* Cards */}
										<div className="border-t pt-5">
											<h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
												Cards ({cards.length})
											</h3>
											{cards.length === 0 ? (
												<p className="text-xs text-muted-foreground">
													No cards stored for this user.
												</p>
											) : (
												<Table className="border">
													<TableHeader>
														<TableRow>
															<TableHead>Card No</TableHead>
															<TableHead>Type</TableHead>
														</TableRow>
													</TableHeader>
													<TableBody>
														{cards.map((card) => (
															<TableRow key={card.cardNo}>
																<TableCell className="font-mono text-xs">
																	{card.cardNo}
																</TableCell>
																<TableCell>
																	<CardTypeBadge type={card.cardType} />
																</TableCell>
															</TableRow>
														))}
													</TableBody>
												</Table>
											)}
										</div>
									</div>
								)}
							</Section>

							{/* Microsoft licenses (nothing else from Entra) */}
							<Section
								icon={Key}
								title="Microsoft Licenses"
								aside={
									azure ? (
										<Pill tone={licenses.length > 0 ? "info" : "muted"}>
											{licenses.length > 0
												? `${licenses.length} assigned`
												: "None"}
										</Pill>
									) : null
								}
							>
								{!employee.email ? (
									<Notice>
										No email on file, so Microsoft licenses can't be looked up.
									</Notice>
								) : azureLoading ? (
									<LoadingNotice>Checking Microsoft licenses...</LoadingNotice>
								) : !azure ? (
									<Notice>No Microsoft account found for this email.</Notice>
								) : licenses.length === 0 ? (
									<Notice>No Microsoft license assigned.</Notice>
								) : (
									<ul className="space-y-3">
										{licenses.map((license) => {
											const name = licenseName(license.skuPartNumber);
											const plans = [...license.servicePlans].sort((a, b) =>
												a.servicePlanName.localeCompare(b.servicePlanName),
											);
											const active = plans.filter(
												(sp) => sp.provisioningStatus === "Success",
											);
											const inactive = plans.filter(
												(sp) => sp.provisioningStatus !== "Success",
											);

											return (
												<li key={license.skuId} className="border p-3">
													<div className="flex flex-wrap items-start justify-between gap-2">
														<div className="min-w-0">
															<p className="text-sm font-medium">{name}</p>
															{name !== license.skuPartNumber && (
																<p className="font-mono text-xs text-muted-foreground">
																	{license.skuPartNumber}
																</p>
															)}
														</div>
														{plans.length > 0 && (
															<Pill
																tone={
																	inactive.length === 0 ? "success" : "muted"
																}
															>
																{active.length} of {plans.length} services
																active
															</Pill>
														)}
													</div>

													{plans.length > 0 && (
														<details className="group mt-3">
															<summary className="inline-flex cursor-pointer select-none list-none items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
																<ChevronDown className="size-3.5 transition-transform group-open:rotate-180" />
																View services
															</summary>
															<div className="mt-3 space-y-3">
																{active.length > 0 && (
																	<div>
																		<p className="mb-1.5 text-xs text-muted-foreground">
																			Active ({active.length})
																		</p>
																		<div className="flex flex-wrap gap-1.5">
																			{active.map((sp) => (
																				<Pill
																					key={sp.servicePlanName}
																					tone="success"
																				>
																					{sp.servicePlanName}
																				</Pill>
																			))}
																		</div>
																	</div>
																)}
																{inactive.length > 0 && (
																	<div>
																		<p className="mb-1.5 text-xs text-muted-foreground">
																			Not active ({inactive.length})
																		</p>
																		<div className="flex flex-wrap gap-1.5">
																			{inactive.map((sp) => (
																				<Pill key={sp.servicePlanName}>
																					{sp.servicePlanName} (
																					{sp.provisioningStatus})
																				</Pill>
																			))}
																		</div>
																	</div>
																)}
															</div>
														</details>
													)}
												</li>
											);
										})}
									</ul>
								)}
							</Section>
						</div>
					</div>
				)}
			</div>

			{isEditOpen && employee && (
				<EmployeeEditDialog employee={employee} onOpenChange={setIsEditOpen} />
			)}
		</div>
	);
}
