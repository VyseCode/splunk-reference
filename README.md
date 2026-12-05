# Splunk Reference

A local Splunk Enterprise/Security operations console reference built with Next.js App Router, React, TypeScript, Tailwind CSS, Mongoose, and Zod. The workspace includes a dense event explorer, dashboards, saved searches, alert rules, investigation cases, and simulated index health.

This is an original, unauthenticated reference app. It is not affiliated with Splunk and does not connect to Splunk products or external log sources.

## Run locally

Requirements: Node.js 22+, npm, and a local MongoDB server.

```bash
npm install
cp .env.example .env.local
npm run seed
npm run dev -- --hostname 127.0.0.1 --port 4046
```

The default database URI is `mongodb://127.0.0.1:27017/splunk_ref`. Open `http://127.0.0.1:4046`. For a production-mode local run, use `npm run build` followed by `npm run start -- --hostname 127.0.0.1 --port 4046`.

The app is intended for loopback use. It has no authentication; do not expose it to a public network or enter real logs, credentials, personal information, or confidential incident data.

## Demo data and persistence

`src/fixtures/v1/events.ts` contains 36 synthetic, versioned security and operations events. Seed with `npm run seed`. The seed uses upserts only, does not drop collections, and can be run repeatedly without duplicating fixture records. It also inserts starter saved searches, dashboards, alert rules, and cases only when their seed keys are absent.

MongoDB stores indexed events, saved searches, dashboard panels, alert rules, and investigation cases. Recent search history is kept in the current browser's local storage. All fixture timestamps and network addresses are illustrative; no live telemetry is ingested or sent.

## Search language

The event search and dashboard panels accept a deliberately restricted filter grammar. A query may contain up to 10 allow-listed field comparisons joined by `AND`:

```text
severity="error" AND index="security"
risk_score>=80 AND action contains "blocked"
status_code>=500
```

Supported operators are `=`, `!=`, `>`, `>=`, `<`, `<=`, and `contains` (text fields only). Text values must be quoted; numeric values are unquoted. The available fields are defined in `src/lib/search-query.ts`. `OR`, pipelines, arbitrary SPL, Mongo operators, shell commands, and code are rejected before the event set is searched.

Alert rules are evaluated against the local synthetic event set and can be paused or resumed. They do not send notifications. Dashboard visualizations use locally computed counts and illustrative chart previews. Cases can be opened, assigned, linked to fixture event IDs, and closed locally.

## Checks

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm run seed
npm run smoke:browser
npm audit --omit=dev
```

`npm run smoke:browser` expects the production server at `127.0.0.1:4046` and uses `/usr/bin/google-chrome` when available (override with `CHROME_PATH` or `SMOKE_BASE_URL`). It removes only the uniquely named records it creates during the smoke run.
This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
