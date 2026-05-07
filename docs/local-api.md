# Local API Notes

GitHub Pages serves this project as a static export, so the public site cannot run Next route handlers.

The original local API surface was:

- `GET /api/collectors`: list configured public collectors.
- `POST /api/collectors`: run a collector for a ticker.
- `POST /api/import`: validate import rows.
- `POST /api/calls/:id/review`: update a call review status in Prisma.
- `POST /api/intelligence/query`: answer a local ledger query from the Prisma dataset.

To restore these for a server-hosted deployment, add the route handlers back under `app/api`, remove `output: "export"` from `next.config.mjs`, and deploy to a runtime that supports Next server functions.
