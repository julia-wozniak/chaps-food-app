# CHAPS — Low FODMAP meal planner

CHAPS is a web app for people on a low FODMAP diet. It helps them plan meals, mark what they ate and reach their daily calorie, macro and water goals.

> **North star:** people on a low FODMAP diet eat their planned meals and reach their daily goals.
> **Metric:** meals marked as eaten each day.

The interface is in Polish by default. You can switch it to English in **Profile**. Recipes and PDF contents are never translated and stay as you entered or imported them.

## Features

| Screen | Route | What it does |
| --- | --- | --- |
| Today | `/` | The day's meal plan, calories, macros from eaten meals, water and drink tracking, wellbeing and daily notes |
| Week | `/tydzien` | Weekly meal grid and shopping list |
| Meals | `/posilki` | Daily meal plan, your recipe collection and filtering by ingredient |
| Discover | `/odkrywaj` | Browse low FODMAP recipes and save favourites |
| FODMAP list | `/fodmap` | Search products by FODMAP level (low, moderate, high), with safe portion sizes |
| PDF import | `/import` | Upload a meal-plan PDF; AI extracts the recipes for you to review and edit before saving |
| Progress | `/postepy` | Weight goal and progress |
| History | `/historia` | Day-by-day log of meals, drinks and notes |
| Profile | `/profil` | Calorie, meal count, water and weight goals; language; reminders; account |
| Account | `/auth`, `/reset-password` | Email or Google sign-in, sign-up and password recovery |

Other features:

- **AI recipe photos.** Generate a photo for a recipe on demand with Fal.ai FLUX Schnell. Photos are stored privately for your account.
- **Swap and mark eaten.** Recipes imported from a PDF go to the meal the PDF named. They count toward calories and macros, and show up in the week grid, shopping list and day history.
- **Sync across devices.** Settings, daily logs and recipes are saved to your account. Guests can use the app with data stored on their device.
- **Reminders.** Opt-in meal and water reminders, shown while the app is open. There are no background push notifications.

## Tech stack

- [TanStack Start](https://tanstack.com/start) (React 19, file-based routing, server functions) on Vite
- Tailwind CSS 4 and shadcn/ui (Radix UI)
- Supabase via Lovable Cloud for auth, Postgres with row-level security and storage
- Drizzle for schema and migrations (`drizzle/`)
- Lovable AI Gateway for extracting recipes from PDFs
- Fal.ai for recipe photos
- Vitest for unit tests

Built with [Lovable](https://lovable.dev). This repository is connected to the Lovable project, so commits pushed to `main` sync back to the editor.

## Getting started

Requirements: [Bun](https://bun.sh) (the repo uses `bun.lock`) or Node.js 22+.

```bash
bun install
bun run dev
```

### Environment variables

Create a `.env` file in the project root. It is gitignored.

```bash
# Supabase (public, used in the browser)
VITE_SUPABASE_URL=
VITE_SUPABASE_PUBLISHABLE_KEY=
VITE_SUPABASE_PROJECT_ID=

# Supabase (server)
SUPABASE_URL=
SUPABASE_PUBLISHABLE_KEY=
SUPABASE_PROJECT_ID=
SUPABASE_SERVICE_ROLE_KEY=      # server only, never expose

# Optional, only for the features below
FAL_KEY=                        # AI recipe photos
LOVABLE_CRON_SECRET=            # scheduled jobs
LOVABLE_CRON_SECRET_PREVIOUS=
LOVABLE_DB_MIGRATION_URL=       # drizzle-kit migrations
```

PDF import uses the Lovable AI Gateway, which only works inside Lovable Cloud.

## Scripts

| Command | Description |
| --- | --- |
| `bun run dev` | Start the dev server |
| `bun run build` | Production build |
| `bun run preview` | Preview the production build |
| `bun run lint` | ESLint |
| `bun run format` | Prettier |
| `bunx vitest run` | Unit tests (`src/**/*.test.ts`) |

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
- Uploaded PDFs stay in the browser and are not stored after extraction.
- Paid AI calls (PDF extraction and photos) are deduplicated by file or recipe hash. Calls with an uncertain result are never retried automatically, so you are not charged twice.

## Roadmap

See [roadmap.md](roadmap.md). Next up: filling in missing nutrition data (USDA) and adding more recipe fields and processing statuses.
