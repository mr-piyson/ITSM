# DCC connectivity monitoring

Two workers can write `dcc_connectivity_logs`:

- the browser polling loop in `use-dcc-realtime.tsx` (calls `dccs.checkAllConnectivity`),
- the cron endpoint `GET /api/cron/dcc-connectivity`, invoked by an external scheduler.

Both read the singleton row in `dcc_monitor_settings` (see `src/lib/dcc-monitor-settings.ts`). The Pause/Resume control writes that row, so the setting survives reloads and applies to both workers. While paused, neither worker writes logs; `Check now` still runs on demand.

The interval buttons (15s / 30s / 60s) control only the browser polling loop and are persisted in the same row. The cron endpoint continues to use each DCC's own `check_interval_seconds`.
