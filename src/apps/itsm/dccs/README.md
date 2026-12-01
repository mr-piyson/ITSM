# DCC connectivity monitoring

Automatic connectivity checks are executed by the BullMQ job `dcc-connectivity` in `src/jobs/worker.ts`. The browser no longer writes connectivity logs; it only refreshes the view while monitoring is enabled.

The BullMQ worker reads the singleton row in `dcc_monitor_settings` (`src/lib/dcc-monitor-settings.ts`). The Pause/Resume control writes that row, so the setting survives reloads and applies to every session and to the worker. While paused, the worker skips all log writes. A Redis lock prevents overlapping worker processes from running the check twice.

`Check now` remains a manual tRPC call and intentionally bypasses the pause flag.

The interval buttons (15s / 30s / 60s) control the browser refresh cadence and are persisted in the same settings row. The server job runs every 15 seconds and uses each DCC's own `check_interval_seconds` to decide which devices are due.
