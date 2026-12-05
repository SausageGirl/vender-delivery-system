# vender-delivery-system

Delivery part for D1 Dryer Line — Tub/Drum and Motor tabs with per-lane plans, trips, and exports.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Local Next.js server |
| `npm run build` | `next build` **then** `node scripts/migrate.mjs` |
| `npm start` | Production server |
| `npm test` | Logic + repository tests |
| `npm run typecheck` | TypeScript check |

## Database migrations

SQL files live in `migrations/` (`001` … `010`, …).

`npm run build` always ends with `scripts/migrate.mjs`, which:

1. No-ops if `DATABASE_URL` is empty (local PGlite applies migrations in `src/lib/db.ts` instead).
2. Otherwise connects with `DATABASE_URL_UNPOOLED` (preferred) or `DATABASE_URL`.
3. Applies any file not yet recorded in `schema_migrations`.

**Vercel / Neon:** set `DATABASE_URL` (and ideally `DATABASE_URL_UNPOOLED`) on the project. Each production/preview build that runs `npm run build` will apply pending migrations (including `009_trip_lane.sql` and `010_trip_number_per_lane.sql`). Check the build log for `migrate: applied …`. If a migration was applied manually in Neon but not listed in `schema_migrations`, insert its filename there or re-run carefully.

Trip numbers are **per lane** (`tub_drum` / `motor`): each tab’s sequence starts at 1 for the day.
