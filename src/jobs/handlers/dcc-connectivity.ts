import type { ResultSetHeader, RowDataPacket } from "mysql2";

import { runPing } from "@/lib/dcc-connectivity";
import { getDccMonitorSettings } from "@/lib/dcc-monitor-settings";
import db from "@/lib/database";

import { JOB_NAMES } from "../job-names";
import { withRedisLock } from "../locks";
import type { JobResult } from "../types";

type Row = RowDataPacket & Record<string, unknown>;

function toTimestamp(value: unknown): number | null {
	if (value instanceof Date && !Number.isNaN(value.getTime())) {
		return value.getTime();
	}
	if (typeof value === "string") {
		const iso = value.replace(" ", "T");
		const parsed = new Date(iso);
		return Number.isNaN(parsed.getTime()) ? null : parsed.getTime();
	}
	return null;
}

/**
 * Automatic DCC connectivity check. The UI pause flag is the source of truth;
 * "Check now" bypasses this handler and runs directly from the tRPC route.
 */
export async function runDccConnectivityJob(): Promise<JobResult> {
	const initialSettings = await getDccMonitorSettings();
	if (!initialSettings.enabled) {
		return { ok: true, checked: 0, skipped: 0, paused: true };
	}

	const result = await withRedisLock(JOB_NAMES.dccConnectivity, 180, async () => {
		// Pause may have been pressed between the first check and acquiring the lock.
		if (!(await getDccMonitorSettings()).enabled) {
			return { ok: true, checked: 0, skipped: 0, paused: true };
		}

		const [rows] = await db.iss.execute<Row[]>(
			`SELECT id, ip_address, card_reader_ip, check_interval_seconds, last_checked_at
			 FROM dccs
			 WHERE inActive = 0`,
		);

		if (rows.length === 0) {
			return { ok: true, checked: 0, skipped: 0 };
		}

		const now = Date.now();
		const rawRows = rows as {
			id: number;
			ip_address: string | null;
			card_reader_ip: string | null;
			check_interval_seconds: number;
			last_checked_at: unknown;
		}[];

		const due = rawRows.filter((row) => {
			const last = toTimestamp(row.last_checked_at);
			if (last === null) {
				return true;
			}
			const intervalMs = Number(row.check_interval_seconds || 300) * 1000;
			return now - last >= intervalMs;
		});

		const checks = await Promise.all(
			due.map(async (row) => {
				const [piPing, readerPing] = await Promise.all([
					row.ip_address
						? runPing(row.ip_address)
						: { reachable: false, latencyMs: null },
					row.card_reader_ip
						? runPing(row.card_reader_ip)
						: { reachable: false, latencyMs: null },
				]);

				const status: "connected" | "disconnected" =
					piPing.reachable && readerPing.reachable ? "connected" : "disconnected";

				return { row, status, piPing, readerPing };
			}),
		);

		// Pause may have been pressed while the pings were in flight.
		if (!(await getDccMonitorSettings()).enabled) {
			return {
				ok: true,
				total: rawRows.length,
				checked: 0,
				skipped: rawRows.length,
				paused: true,
			};
		}

		const results = await Promise.all(
			checks.map(async ({ row, status, piPing, readerPing }) => {
				await db.iss.execute<ResultSetHeader>(
					`INSERT INTO dcc_connectivity_logs
					 (dcc_id, status, dcc_reachable, dcc_ping_latency_ms,
					  reader_reachable, reader_ping_latency_ms, \`user\`)
					 VALUES (?, ?, ?, ?, ?, ?, 0)`,
					[
						row.id,
						status,
						piPing.reachable ? 1 : 0,
						piPing.latencyMs,
						readerPing.reachable ? 1 : 0,
						readerPing.latencyMs,
					],
				);

				await db.iss.execute(
					`UPDATE dccs SET last_checked_at = NOW(), last_status = ? WHERE id = ?`,
					[status, row.id],
				);

				return {
					id: row.id,
					status,
					dccReachable: piPing.reachable,
					readerReachable: readerPing.reachable,
				};
			}),
		);

		return {
			ok: true,
			total: rawRows.length,
			checked: results.length,
			skipped: rawRows.length - results.length,
			results,
		};
	});

	return result ?? { ok: true, skipped: "locked" };
}
