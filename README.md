# CHAPS — Low FODMAP meal planner

CHAPS is a web app for people on a low FODMAP diet. It helps them plan meals, mark what they ate and reach their daily calorie, macro and water goals.

> **North star:** people on a low FODMAP diet eat their planned meals and reach their daily goals.
> **Metric:** meals marked as eaten each day.

The interface is in Polish by default. You can switch it to English in **Profile**. Recipes and PDF contents are never translated and stay as you entered or imported them.

## Features

| Screen | Route | What it does |
| --- | --- | --- |
| Today | `/` | The day's meal plan, calories, macros from eaten meals, water and drink tracking, wellbeing and daily notes |
| Plan | `/tydzien` | Meal grid for 1–14 days |
| Recipes | `/posilki` | Today's meals, your recipes imported from PDFs and filtering by ingredient |
| Recipes: catalogue | `/odkrywaj` | Browse built-in recipes and save favourites |
| Recipes: foods | `/fodmap` | FODMAP level by portion, only for foods with a recorded source (none yet) |
| Shopping | `/zakupy` | Ingredients for a chosen day, with items to tick off |
| PDF import | `/import` | Upload a meal-plan PDF and leave; AI reads it in the background. You check only the unclear places next to the PDF page, then approve the rest at once |
| Progress | `/postepy` | Weight goal and progress |
| History | `/historia` | Day-by-day log of meals, drinks and notes |
| Profile | `/profil` | Calorie, meal count, water and weight goals; language; reminders; account |
| Account | `/auth`, `/reset-password` | Email or Google sign-in, by invitation during testing, and password recovery |

Today, Plan, Recipes and Shopping are the four tabs. Profile opens from the icon at the top.

Other features:

- **AI recipe photos.** Order photos for your imported recipes with one click (Nano Banana 2.1 through Fal.ai), see the cost first, and accept each photo yourself. They are made in the background, so the page can be closed, and stored privately for your account.
- **Swap and mark eaten.** Recipes imported from a PDF go to the meal the PDF named. They count toward calories and macros, and show up in the week grid, shopping list and day history.
- **Sync across devices.** Settings, daily logs and recipes are saved to your account. Guests can use the app with data stored on their device.
- **Reminders.** Opt-in meal and water reminders, shown while the app is open. There are no background push notifications.

## Tech stack

- [TanStack Start](https://tanstack.com/start) (React 19, file-based routing, server functions) on Vite, built with Nitro
- Tailwind CSS 4 and shadcn/ui (Radix UI); design tokens in `src/styles.css`, self-hosted fonts
- [Supabase](https://supabase.com) for auth (email and Google), Postgres with row-level security and storage
- Drizzle for schema and migrations (`drizzle/`)
- [Claude API](https://platform.claude.com) for extracting recipes from PDFs
- Fal.ai for recipe photos
- Vitest for unit tests
- Hosted on [Vercel](https://vercel.com)

## Getting started

Requirements: [Bun](https://bun.sh) (the repo uses `bun.lock`) or Node.js 22+.

```bash
bun install
cp .env.example .env   # then fill in the values
bun run dev            # http://localhost:8080
```

### Environment variables

All variables are listed in [.env.example](.env.example).

| Variable | Needed for |
| --- | --- |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` | The app in the browser |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` | Server functions |
| `DATABASE_URL` | Running migrations only |
| `ANTHROPIC_API_KEY` | PDF recipe import |
| `FAL_KEY` | AI recipe photos |

### Setting up Supabase

1. Create a project at [supabase.com](https://supabase.com). Copy the project URL and publishable key into `.env`, and the Postgres connection string into `DATABASE_URL`.
2. Create the tables, security policies, triggers and the photo storage bucket:
   ```bash
   bun run db:migrate
   ```
3. In **Authentication > URL Configuration**, set the Site URL to your app's address, and add `http://localhost:8080/**` and your production URL followed by `/**` as redirect URLs.
4. For Google sign-in, turn on the Google provider in **Authentication > Sign In / Providers**, and add your Google OAuth client ID and secret. In Google Cloud, the authorized redirect URI is `https://YOUR-PROJECT.supabase.co/auth/v1/callback`.

### Deploying to Vercel

1. Import the GitHub repository in Vercel. It detects the build (`vite build`) and the Nitro output for Vercel on its own.
2. Add the variables from `.env.example` under **Project Settings > Environment Variables**. Leave `DATABASE_URL` out; it is only needed for migrations.
3. Deploy. Every push to `main` deploys again.
4. Add the production URL to the Supabase redirect URLs (step 3 above).

## Scripts

| Command | Description |
| --- | --- |
| `bun run dev` | Start the dev server |
| `bun run build` | Production build |
| `bun run preview` | Preview the production build |
| `bun run typecheck` | TypeScript check |
| `bun run test` | Unit tests (`src/**/*.test.ts`) |
| `bun run db:migrate` | Apply database migrations |
| `bun run lint` | ESLint |
| `bun run format` | Prettier |

## Project structure

```
src/
  routes/          # one file per page (TanStack file-based routing)
  components/      # app components and shadcn/ui
  lib/             # app logic: diet and FODMAP data, recipe import, photos, journal, reminders, i18n
  integrations/    # Supabase client and auth helpers
drizzle/           # database schema and SQL migrations
supabase/          # Supabase config
roadmap.md         # current scope and progress
```

## Privacy and costs

- Each user can read and write only their own data. Supabase row-level security enforces this.
- From their profile, people can download their data as a JSON file and delete their account with everything in it. A single PDF import can be deleted with its file, recipes and photos.
- Uploaded PDFs are read by the Claude API (Message Batches) and kept in a private Supabase bucket, so the page can be shown next to the recipe. Only the owner can open the file, and it can be deleted on its own at any time. Anthropic may keep a batch for up to 29 days; the app deletes it as soon as the recipes are saved.
- AI never fills gaps: missing data is shown as missing, and doubts become questions that must be settled before approval.
- Paid AI calls (PDF extraction and photos) are deduplicated by file or recipe hash. Calls are never retried automatically, even when the result is uncertain, so you are not charged twice. When some pages of a PDF fail, only those pages are ordered again.

## Roadmap

See [roadmap.md](roadmap.md). Next up: filling in missing nutrition data (USDA) and adding more recipe fields and processing statuses.
