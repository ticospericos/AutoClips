# AutoClips AI — platform foundation

This branch adds the first platform-management slice while preserving the existing clipping job pipeline.

## Included
- Persistent SQLite registry for creators and campaigns (outputs/autoclips_platform.sqlite3).
- Optional database override with AUTOCLIPS_PLATFORM_DB.
- FastAPI endpoints under /api/platform: GET /overview; GET/POST /creators and DELETE /creators/{id}; GET/POST /campaigns and DELETE /campaigns/{id}.
- Dashboard page at /platform for registering creators, tracking clipping permission status, and recording campaign platform, payout model, CPM/rate, budget, per-clip cap, status, brief URL and notes.

## Important operating rules
- A creator with permission status pending or restricted must not be treated as approved source material. Record authorized only after obtaining and retaining a clear permission/license outside this registry.
- Campaign records are manual tracking records; this implementation does not scrape Content Rewards, submit clips, or claim to verify campaign availability.
- Publishing integrations, account OAuth, multi-worker processing, earnings reconciliation and automated campaign discovery are not included yet.
- The existing clip job API and worker remain unchanged.

## Local verification
Run the existing test suite plus pytest tests/test_platform.py. Build the dashboard from web/dashboard with npm run build.
