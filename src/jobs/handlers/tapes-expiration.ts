import type { RowDataPacket } from "mysql2";

import { formatDate, todayDateString } from "@/lib/cron";
import db from "@/lib/database";
import { sendMail } from "@/lib/mail";

import { claimDailyRun } from "../idempotency";
import { JOB_NAMES } from "../job-names";
import type { JobPayload, JobResult } from "../types";

type Row = RowDataPacket & Record<string, unknown>;

/** Emails IT a digest of backup tapes expiring in 90 days. */
export async function runTapesExpirationJob(
	payload: JobPayload,
): Promise<JobResult> {
	if (!(await claimDailyRun(JOB_NAMES.tapesExpiration, payload.force))) {
		return { ok: true, skipped: "already-run-today" };
	}

	const today = todayDateString();

	const [rows] = await db.iss.execute<Row[]>(
		`SELECT tapeID, location, lastWritten, expire
		 FROM tapes
		 WHERE inActive = 0 AND expire IS NOT NULL
		   AND DATE(DATE_SUB(expire, INTERVAL 90 DAY)) = ?`,
		[today],
	);

	if (rows.length === 0) {
		return { ok: true, expiring: 0 };
	}

	const digestRows = rows
		.map(
			(row) => `<tr>
				<td style="border:1px solid black;padding:4px;">${row.tapeID}</td>
				<td style="border:1px solid black;padding:4px;">${row.location ?? "-"}</td>
				<td style="border:1px solid black;padding:4px;">${formatDate(row.lastWritten)}</td>
				<td style="border:1px solid black;padding:4px;">${formatDate(row.expire)}</td>
			</tr>`,
		)
		.join("");

	const result = await sendMail({
		subject: "Tapes Expiration Reminder",
		html: `
			<p>The following backup tapes will expire within 90 days:-</p>
			<table style="border:1px solid black;border-collapse:collapse;">
				<tr>
					<td style="border:1px solid black;padding:4px;"><b>Tape ID</b></td>
					<td style="border:1px solid black;padding:4px;"><b>Location</b></td>
					<td style="border:1px solid black;padding:4px;"><b>Last Written</b></td>
					<td style="border:1px solid black;padding:4px;"><b>Expires On</b></td>
				</tr>
				${digestRows}
			</table>
			<br>
			<p>Please plan to rewrite or rotate these tapes.</p>
			<br>
			<p>Best Regards,<br><br><b>BFG IT Department</b></p>
		`,
	});

	return {
		ok: true,
		expiring: rows.length,
		emailSent: result.sent,
	};
}
