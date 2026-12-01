"use client";

import { Pause, Play, RefreshCw } from "lucide-react";
import { parseAsString, useQueryState } from "nuqs";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import type {
	DccMonitorInterval,
	DccMonitorSettings,
} from "@/lib/dcc-monitor-settings";
import { cn } from "@/lib/utils";
import { trpc } from "@/trpc/react";

export const INTERVAL_OPTIONS = [
	{ label: "15s", value: 15_000 },
	{ label: "30s", value: 30_000 },
	{ label: "60s", value: 60_000 },
] as const;

const SETTINGS_STORAGE_KEY = "dcc-monitor-settings";
const DEFAULT_SETTINGS: DccMonitorSettings = {
	enabled: true,
	intervalMs: INTERVAL_OPTIONS[0].value,
};

function readCachedSettings(): DccMonitorSettings {
	if (typeof window === "undefined") return DEFAULT_SETTINGS;
	try {
		const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
		if (!raw) return DEFAULT_SETTINGS;
		const parsed = JSON.parse(raw) as Partial<DccMonitorSettings>;
		const intervalMs = parsed.intervalMs as DccMonitorInterval;
		return {
			enabled:
				typeof parsed.enabled === "boolean" ? parsed.enabled : DEFAULT_SETTINGS.enabled,
			intervalMs: INTERVAL_OPTIONS.some((opt) => opt.value === intervalMs)
				? intervalMs
				: DEFAULT_SETTINGS.intervalMs,
		};
	} catch {
		return DEFAULT_SETTINGS;
	}
}

function writeCachedSettings(settings: DccMonitorSettings): void {
	try {
		window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
	} catch {
		// Storage may be disabled; the DB remains the source of truth.
	}
}

export function useDccRealtime() {
	const utils = trpc.useUtils();

	const [fromDate, setFromDate] = useQueryState("dccFrom", {
		...parseAsString,
		history: "replace",
	});
	const [toDate, setToDate] = useQueryState("dccTo", {
		...parseAsString,
		history: "replace",
	});

	const { data: dccs = [], isPending } = trpc.dccs.listWithRecentLogs.useQuery({
		limit: 50,
		from: fromDate ?? undefined,
		to: toDate ?? undefined,
	});
	const { data: dashboard } = trpc.dccs.dashboard.useQuery();
	const checkAllMutation = trpc.dccs.checkAllConnectivity.useMutation();
	const settingsQuery = trpc.dccs.monitorSettings.get.useQuery(undefined, {
		staleTime: 30_000,
	});
	const saveSettings = trpc.dccs.monitorSettings.save.useMutation();

	const [cachedSettings] = useState(readCachedSettings);
	const [pollingEnabled, setPollingEnabledState] = useState(
		cachedSettings.enabled,
	);
	const [intervalMs, setIntervalMsState] = useState<DccMonitorInterval>(
		cachedSettings.intervalMs,
	);
	const [countdown, setCountdown] = useState(cachedSettings.intervalMs / 1000);
	const [lastChecked, setLastChecked] = useState<Date | null>(null);
	const [isChecking, setIsChecking] = useState(false);

	const pollingRef = useRef(pollingEnabled);
	const intervalMsRef = useRef(intervalMs);
	const isCheckingRef = useRef(isChecking);
	const settingsHydratedRef = useRef(false);
	const saveQueueRef = useRef<Promise<unknown>>(Promise.resolve());
	pollingRef.current = pollingEnabled;
	intervalMsRef.current = intervalMs;
	isCheckingRef.current = isChecking;

	// Load the persisted pause/interval state once. The cached value is used on
	// first paint; the DB value becomes authoritative as soon as it arrives.
	const settings = settingsQuery.data;
	useEffect(() => {
		if (settingsHydratedRef.current || !settings) return;
		settingsHydratedRef.current = true;
		setPollingEnabledState(settings.enabled);
		setIntervalMsState(settings.intervalMs);
		setCountdown(settings.intervalMs / 1000);
		writeCachedSettings({
			enabled: settings.enabled,
			intervalMs: settings.intervalMs,
		});
	}, [settings]);

	// If the settings read fails, fall back to the defaults rather than leaving
	// the UI permanently frozen with a paused-but-unsaved state.
	const settingsReady = !!settings || settingsQuery.isError;

	const persistSettings = (
		next: DccMonitorSettings,
		previous: DccMonitorSettings,
	) => {
		saveQueueRef.current = saveQueueRef.current
			.then(() => saveSettings.mutateAsync(next))
			.then(async () => {
				// Re-apply after the save so an early click cannot be overwritten
				// by the settings query hydrating with the pre-save value.
				setPollingEnabledState(next.enabled);
				setIntervalMsState(next.intervalMs);
				setCountdown(next.intervalMs / 1000);
				writeCachedSettings(next);
				try {
					await utils.dccs.monitorSettings.get.invalidate();
				} catch {
					// The save succeeded; a failed refetch is not a save failure.
				}
			})
			.catch(() => {
				// tRPC already surfaces the error; keep the UI in sync with the DB.
				setPollingEnabledState(previous.enabled);
				setIntervalMsState(previous.intervalMs);
				setCountdown(previous.intervalMs / 1000);
				writeCachedSettings(previous);
			});
	};

	const setPollingEnabled = (enabled: boolean) => {
		const previous: DccMonitorSettings = {
			enabled: pollingRef.current,
			intervalMs: intervalMsRef.current,
		};
		const next: DccMonitorSettings = {
			enabled,
			intervalMs: previous.intervalMs,
		};
		setPollingEnabledState(enabled);
		setCountdown(previous.intervalMs / 1000);
		writeCachedSettings(next);
		persistSettings(next, previous);
	};

	const setIntervalMs = (value: number) => {
		const interval = value as DccMonitorInterval;
		const previous: DccMonitorSettings = {
			enabled: pollingRef.current,
			intervalMs: intervalMsRef.current,
		};
		const next: DccMonitorSettings = {
			enabled: previous.enabled,
			intervalMs: interval,
		};
		setIntervalMsState(interval);
		setCountdown(interval / 1000);
		writeCachedSettings(next);
		persistSettings(next, previous);
	};

	const checkAllMutationRef = useRef(checkAllMutation);
	const utilsRef = useRef(utils);
	checkAllMutationRef.current = checkAllMutation;
	utilsRef.current = utils;

	// Manual "Check now" stays immediate; automatic checks run in BullMQ.
	const runCheck = useRef(async () => {
		if (isCheckingRef.current) return;
		isCheckingRef.current = true;
		setIsChecking(true);
		try {
			await checkAllMutationRef.current.mutateAsync();
			await utilsRef.current.dccs.listWithRecentLogs.invalidate();
			await utilsRef.current.dccs.dashboard.invalidate();
			setLastChecked(new Date());
		} catch {
			// tRPC surfaces the error.
		} finally {
			isCheckingRef.current = false;
			setIsChecking(false);
			setCountdown(intervalMsRef.current / 1000);
		}
	});

	// Countdown timer – cleared entirely while paused.
	useEffect(() => {
		if (!settingsReady || !pollingEnabled) return;
		const id = setInterval(() => {
			setCountdown((prev) =>
				prev <= 1 ? intervalMsRef.current / 1000 : prev - 1,
			);
		}, 1000);
		return () => clearInterval(id);
	}, [settingsReady, pollingEnabled]);

	// The worker owns automatic checks. This interval only refreshes the view so
	// logs written by BullMQ appear without a reload.
	useEffect(() => {
		if (!settingsReady || !pollingEnabled) return;
		const id = setInterval(() => {
			if (!pollingRef.current) return;
			void utilsRef.current.dccs.listWithRecentLogs.invalidate();
			void utilsRef.current.dccs.dashboard.invalidate();
		}, intervalMs);
		return () => clearInterval(id);
	}, [settingsReady, pollingEnabled, intervalMs]);

	// Keep the displayed time in sync with the newest log written by the worker.
	useEffect(() => {
		const times = dccs
			.flatMap((dcc) => dcc.recentLogs ?? [])
			.map((log) => (log.checkedAt ? new Date(log.checkedAt).getTime() : NaN))
			.filter((time) => Number.isFinite(time));
		if (times.length > 0) {
			setLastChecked(new Date(Math.max(...times)));
		}
	}, [dccs]);

	const checkNow = () => void runCheck.current();

	const invalidate = () => {
		utils.dccs.listWithRecentLogs.invalidate();
		utils.dccs.dashboard.invalidate();
	};

	return {
		dccs,
		dashboard,
		isPending,
		pollingEnabled,
		setPollingEnabled,
		intervalMs,
		setIntervalMs,
		countdown,
		lastChecked,
		isChecking,
		checkNow,
		invalidate,
		fromDate,
		setFromDate,
		toDate,
		setToDate,
	};
}

export function PollingControls({
	pollingEnabled,
	setPollingEnabled,
	intervalMs,
	setIntervalMs,
	countdown,
	lastChecked,
	isChecking,
	checkNow,
	variant = "full",
}: {
	pollingEnabled: boolean;
	setPollingEnabled: (v: boolean) => void;
	intervalMs: number;
	setIntervalMs: (v: number) => void;
	countdown: number;
	lastChecked: Date | null;
	isChecking: boolean;
	checkNow: () => void;
	variant?: "full" | "compact";
}) {
	if (variant === "compact") {
		return (
			<div className="flex flex-wrap items-center gap-2">
				<div className="flex items-center gap-1 rounded-none border">
					{INTERVAL_OPTIONS.map((opt) => (
						<Button
							key={opt.value}
							size="sm"
							variant={intervalMs === opt.value ? "default" : "ghost"}
							className="h-7 rounded-none px-2 text-xs"
							onClick={() => setIntervalMs(opt.value)}
						>
							{opt.label}
						</Button>
					))}
				</div>
				<Button
					size="sm"
					variant="outline"
					onClick={() => setPollingEnabled(!pollingEnabled)}
					className="h-7 gap-1 text-xs"
				>
					{pollingEnabled ? (
						<Pause className="size-3" />
					) : (
						<Play className="size-3" />
					)}
					{pollingEnabled ? "Pause" : "Resume"}
				</Button>
				<Button
					size="sm"
					variant="outline"
					disabled={isChecking}
					onClick={checkNow}
					className="h-7 gap-1 text-xs"
				>
					<RefreshCw className={cn("size-3", isChecking && "animate-spin")} />
					Check now
				</Button>
				{lastChecked && (
					<span className="text-xs text-muted-foreground">
						Last: {lastChecked.toLocaleTimeString()}
						{pollingEnabled && <> · Next {countdown}s</>}
					</span>
				)}
			</div>
		);
	}

	return (
		<div className="flex flex-wrap items-center gap-2">
			<div className="flex items-center gap-1 rounded-none border">
				{INTERVAL_OPTIONS.map((opt) => (
					<Button
						key={opt.value}
						size="sm"
						variant={intervalMs === opt.value ? "default" : "ghost"}
						className="h-7 rounded-none px-2 text-xs"
						onClick={() => setIntervalMs(opt.value)}
					>
						{opt.label}
					</Button>
				))}
			</div>
			<Button
				size="sm"
				variant="outline"
				onClick={() => setPollingEnabled(!pollingEnabled)}
				className="h-7 gap-1 text-xs"
			>
				{pollingEnabled ? (
					<Pause className="size-3" />
				) : (
					<Play className="size-3" />
				)}
				{pollingEnabled ? "Pause" : "Resume"}
			</Button>
			<Button
				size="sm"
				variant="outline"
				disabled={isChecking}
				onClick={checkNow}
				className="h-7 gap-1 text-xs"
			>
				<RefreshCw className={cn("size-3", isChecking && "animate-spin")} />
				Check now
			</Button>
			{lastChecked && (
				<span className="ml-auto hidden whitespace-nowrap text-xs text-muted-foreground sm:inline">
					Last check: {lastChecked.toLocaleTimeString()}
					{pollingEnabled && <> · Next in {countdown}s</>}
				</span>
			)}
			{lastChecked && (
				<div className="flex items-center text-xs text-muted-foreground sm:hidden">
					<span>
						Last check: {lastChecked.toLocaleTimeString()}
						{pollingEnabled && <> · Next in {countdown}s</>}
					</span>
				</div>
			)}
		</div>
	);
}
