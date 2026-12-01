import type { RowDataPacket } from "mysql2";

import db from "@/lib/database";

const TABLE = "dcc_monitor_settings";

export const DCC_MONITOR_INTERVALS = [15_000, 30_000, 60_000] as const;

export type DccMonitorInterval = (typeof DCC_MONITOR_INTERVALS)[number];

export type DccMonitorSettings = {
	enabled: boolean;
	intervalMs: DccMonitorInterval;
};

const DEFAULT_SETTINGS: DccMonitorSettings = {
	enabled: true,
	intervalMs: DCC_MONITOR_INTERVALS[0],
};

async function ensureSettingsTable(): Promise<void> {
	await db.iss.execute(`
		CREATE TABLE IF NOT EXISTS ${TABLE} (
			id INT PRIMARY KEY,
			enabled TINYINT(1) NOT NULL DEFAULT 1,
			interval_ms INT NOT NULL DEFAULT 15000
		)
	`);
}

export async function getDccMonitorSettings(): Promise<DccMonitorSettings> {
	await ensureSettingsTable();
	const [rows] = await db.iss.execute<RowDataPacket[]>(
		`SELECT enabled, interval_ms FROM ${TABLE} WHERE id = 1 LIMIT 1`,
	);
	const row = rows[0];
	if (!row) {
		return DEFAULT_SETTINGS;
	}

	const intervalMs = Number(row.interval_ms);
	return {
		enabled: Boolean(row.enabled),
		intervalMs: DCC_MONITOR_INTERVALS.includes(intervalMs as DccMonitorInterval)
			? (intervalMs as DccMonitorInterval)
			: DEFAULT_SETTINGS.intervalMs,
	};
}

export async function saveDccMonitorSettings(
	input: DccMonitorSettings,
): Promise<void> {
	await ensureSettingsTable();
	const intervalMs = DCC_MONITOR_INTERVALS.includes(
		input.intervalMs as DccMonitorInterval,
	)
		? input.intervalMs
		: DEFAULT_SETTINGS.intervalMs;

	await db.iss.execute(
		`INSERT INTO ${TABLE} (id, enabled, interval_ms)
		 VALUES (1, ?, ?)
		 ON DUPLICATE KEY UPDATE enabled = VALUES(enabled), interval_ms = VALUES(interval_ms)`,
		[input.enabled ? 1 : 0, intervalMs],
	);
}
