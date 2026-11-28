# AutoClips AI — platform foundation

This branch adds creator/campaign operations and a first batch-production workflow while preserving the existing clipping renderer.

## Included
- Persistent SQLite registry for creators and campaigns (outputs/autoclips_platform.sqlite3).
- Optional database override with AUTOCLIPS_PLATFORM_DB.
- FastAPI endpoints under /api/platform:
  - GET /overview
  - GET/POST /creators and DELETE /creators/{id}
  - GET/POST /campaigns and DELETE /campaigns/{id}
  - POST /batches to queue up to 20 source URLs for one creator
  - GET /batches to review grouped job progress
- Dashboard page at /platform for creator records, campaign payout details and batch production.
- Batch jobs use the existing job store, renderer and worker queue. The current worker intentionally processes one render job at a time.

## Batch-production behavior
- Batch creation is blocked unless the selected creator has permission_status set to authorized.
- Each batch accepts 1–20 unique HTTP(S) URLs, one supported source platform, and 1–30 requested clips per source.
- Jobs are queued through the existing pipeline; this is queueing, not parallel rendering.
- The batch screen reports queued, running, completed and failed jobs, plus the number of clips returned by each completed job.
- The initial batch form uses the existing job configuration defaults apart from source platform, clip count and 9:16 output ratio.

## Important operating rules
- The permission status is a manual internal record, not proof or verification. Only mark authorized after obtaining and retaining a clear permission/license outside this registry.
- Campaign records are manual tracking records; this implementation does not scrape Content Rewards, submit clips, or claim to verify campaign availability.
- Publishing integrations, account OAuth, multi-worker rendering, earnings reconciliation and automated campaign discovery are not included yet.
- The existing clip job API and worker implementation remain unchanged.

## Local verification
Run `pytest tests/test_platform.py`. Build the dashboard from `web/dashboard` with `npm run build`.
