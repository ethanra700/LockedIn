# LockedIN

A social fitness app built with Next.js App Router, React, TypeScript, Tailwind, Prisma/PostgreSQL, and Supabase Auth/Storage.

## Local development

1. Install dependencies with `npm ci`.
2. Configure `.env.local` using `.env.example`; never commit actual secrets.
3. Generate the Prisma client: `npx prisma generate --config prisma7.config.ts`.
4. Apply existing migrations to your development database with `npx prisma migrate deploy --config prisma7.config.ts`. Prisma's config loads `.env`/process environment, so ensure `DATABASE_URL` is available to that command. Next.js itself loads `.env.local`.
5. Start `npm run dev` and open http://localhost:3000.

Storage needs `SUPABASE_SECRET_KEY` on the server. The workout-photo bucket defaults to `workout-photos`; `SUPABASE_STORAGE_BUCKET` overrides it. The public avatar bucket defaults to `avatars`; `SUPABASE_AVATAR_BUCKET` overrides it. Configure buckets before testing uploads. Permit your app's `/auth/callback` URLs in Supabase Auth redirect settings for verification and password recovery.

## Frontend destinations

| Route | Purpose |
| --- | --- |
| `/dashboard` | The Arena: social feed, text posting, likes, comments, author/workout links |
| `/search` | Username/display-name search, friend requests, removal, blocking/unblocking |
| `/create` | Explicit post creation with optional completed-workout and workout-photo attachment |
| `/activity` | Saved social interactions and PR events, plus friend-request management |
| `/profile` | Personal fitness dashboard: posts, history, progress, records, photos, milestones, friends |
| `/profile/[username]` | Another member's profile with backend privacy/block enforcement |
| `/workouts` | Start/resume sessions, exercise library, sets, weight adjustments, completion |
| `/workouts/[workoutId]` | Workout details, editing/deletion, records, photos, optional sharing |
| `/posts/[postId]` | A post and its conversation |
| `/prs`, `/streaks` | Record history/filtering and the existing streak/rest-day flow |
| `/settings` | Profile details, avatar upload/removal, account email/password and visibility |
| `/onboarding` | Optional profile setup after signup |
| `/login`, `/signup`, `/forgot-password`, `/reset-password` | Authentication and recovery |

The original root/feed redirects remain compatible. The Arena is the social feed; Profile is the personal fitness dashboard. Desktop and mobile share the five primary destinations: The Arena, Search, Create, Activity, Profile. The Create menu distinguishes private workout logging from publishing a social post. Completing a workout does not automatically publish it.

All displayed fitness data comes from saved workouts/records. Charts use pounds, the existing Epley rule, and the repository's established UTC week/streak policy. Editing/deleting workouts rebuilds PR history transactionally with the existing PR rules. A social post can only attach its author's completed workout. Deleting a post preserves its workout.

## Backend-dependent limitations

- There is no dedicated fitness-goals field. Biography is supported; separate goals need schema/API support.
- Photos attach to completed workouts. Standalone dated progress-photo posts, independent photo visibility and standalone post-image uploads require additional models/APIs.
- Milestones are calculated views of current saved history (1/5/10 workouts, first PR, 7/30-day streaks), not permanently awarded badge records.
- Activity is derived from saved likes/comments/PRs. Read status is local to the browser/account; cross-device read receipts and historical accepted-request/achievement notifications need notification storage.
- Avatar/photo storage and email recovery require the Supabase project configuration described above. Recovery links should be tested with a real account on the deployed origin.
- Workout file cleanup after deletion is best effort; the response exposes `mediaCleanupPending` when storage cleanup needs follow-up.

## Verification

- `npm run lint`
- `npx tsc --noEmit --incremental false`
- `npm test` (unit tests and frontend integration contracts; no database writes)
- `npm run test:integration` (requires a dedicated, migrated `TEST_DATABASE_URL`; test fixtures are rolled back)
- `npm run build` (downloads configured Google Fonts and requires a supported, security-patched Next.js version)

No schema migration is added by the frontend completion work. Existing migrations include workout sessions/PR history and rest-day passes. Before deploying, resolve the installed Next.js security-upgrade warning and perform an authenticated desktop/mobile walkthrough, including real storage uploads and email recovery.
