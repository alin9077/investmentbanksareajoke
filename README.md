# Investment Banks Are A Joke

A static GitHub Pages demo for an analyst accuracy dashboard. It tracks seed analyst calls, generated price histories, coverage readiness, and analyst or firm hit-rate tables across a top-100 stock universe.

## Run Locally

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

The public GitHub Pages deployment is a static export from checked-in seed data. Server-backed API routes and Prisma database workflows need a Next runtime rather than GitHub Pages; see [docs/local-api.md](docs/local-api.md).
