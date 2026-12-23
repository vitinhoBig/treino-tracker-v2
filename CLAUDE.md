# treino-tracker v2

Cross-platform fitness app for strength training, sports and nutrition. It grows out of a Python CLI that tracked 16
weeks of real training.

**Current state: MVP in progress, foundations done.** The database (schema, RLS, PR detection, viewer masking) and the
API skeleton (error format, token verification, `/v1/me`) are built and tested. The mobile app has sign-up, sign-in and
sign-out behind a route guard, a session kept in secure storage, the query layer with its retry rule, and a home screen
that shows the account ID from `/v1/me`, in English and Brazilian Portuguese. It has automated tests, and it passed the
phone checklist in [docs/MOBILE.md](docs/MOBILE.md) on an iPhone on 2026-12-21 (Expo Go SDK 58, local Supabase). It has
not been checked on Android, in a production build, or with a missing `.env` on a phone. No training features exist
yet. Folders in the map below that are not on disk yet arrive with their features. See
[docs/ROADMAP.md](docs/ROADMAP.md) for what is done.

## Read before changing things

- [docs/PRODUCT_SPEC.md](docs/PRODUCT_SPEC.md): what we are building and in which phase
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): what lives where, and why
- [docs/DATA_MODEL.md](docs/DATA_MODEL.md): schema, RLS and the v1 import rules
- [docs/ROADMAP.md](docs/ROADMAP.md): delivery checklists
- [docs/API_AUTH.md](docs/API_AUTH.md): how the API verifies Supabase tokens, and what the app does on each auth error
- [docs/API_ERRORS.md](docs/API_ERRORS.md): the one error shape, and every error code
- [docs/MOBILE.md](docs/MOBILE.md): running the app on a phone against local services, and the phone checklist

## How to work with Victor

Victor is a CS student who knows Python, pandas, NumPy, Matplotlib and scikit-learn well, and is new to TypeScript and
mobile.

- Act as a senior engineer and mentor. Explain the **why** of each architectural decision in 2–4 sentences.
- Work in small, reviewable steps: one feature per commit.
- Commit with conventional messages: `feat:`, `fix:`, `docs:`, `test:`, `chore:`.
- Ask at most one question at a time, and only when the decision is genuinely Victor's. Otherwise pick the sensible
  default and say what you picked.
- Leave 1–2 small, well-scoped `TODO(victor):` items with a hint in each module. They must never break the build.
- Write all code, comments, commits and docs in English. User-facing strings go through i18n (`en`, `pt-BR`).

## Stack

| Area | Choice |
|---|---|
| Client | Expo (React Native), TypeScript, Expo Router, TanStack Query |
| API | Python 3.12, FastAPI, Pydantic, pandas, NumPy, scikit-learn |
| Data, auth, storage | Supabase: PostgreSQL, Auth, Storage, RLS |
| Food data | USDA FoodData Central, Open Food Facts |
| Food recognition | Claude API vision |
| Package managers | npm (client), uv (API) |

## Folder map

```text
apps/mobile/
  src/app/              Routes. Every file here becomes a page, so tests must not go here
    (auth)/             Signed-out screens: sign-in, sign-up
    (app)/              Signed-in screens: home, and every feature after it
  src/components/       Shared UI building blocks, such as the form fields and buttons
  src/lib/auth/         Session provider, route guard, auto-refresh, auth error messages
  src/lib/api/          Our API's client, its error codes, its provider and hooks such as useMe
  src/lib/query/        TanStack Query client, the retry rule and the app-state focus binding
  src/lib/storage/      Secure session storage, split into chunks (a web variant is not secure)
  src/lib/i18n/         Translations (en, pt-BR) and the voice rule for Portuguese
  src/lib/config.ts     Reads and checks EXPO_PUBLIC_ variables
  src/lib/supabase.ts   The one Supabase client, made on first use
  src/__tests__/        Client tests
  src/test-support/     Fakes and render helpers shared by tests. Outside __tests__, so Jest doesn't run them
services/api/
  app/routers/          HTTP only
  app/services/         Orchestration
  app/analytics/        Pure functions: training math
  app/nutrition/        Pure functions: diet math and guardrails
  app/db/admin.py       The only module that may use the Supabase secret key
  scripts/import_v1.py  v1 data import
  tests/
supabase/
  migrations/           Schema changes, the only way the database changes
  seed/                 Exercise catalog and muscle groups
  tests/                pgTAP tests
fixtures/               Test cases shared across languages, such as e1rm_cases.json
data/v1/                Victor's v1 files (gitignored)
docs/
```

## Commands

Run these from the repo root. Local Supabase needs Docker running. `python3` on this machine is 3.9, so always go
through `uv`, which uses the pinned 3.12.

```bash
# First-time setup
npm install                                          # Pinned Supabase CLI
npm --prefix apps/mobile install
uv --directory services/api sync
cp apps/mobile/.env.example apps/mobile/.env         # Public values only
cp services/api/.env.example services/api/.env       # Server secrets

# Run
npx supabase start                                   # Local database, auth and storage
npx supabase stop                                    # Free its containers when finished
uv --directory services/api run fastapi dev app/main.py
npm --prefix apps/mobile start                       # Press w for web, or scan the QR code

# Test
uv --directory services/api run pytest               # Analytics, nutrition, API
npx supabase test db                                 # RLS and database functions
bash scripts/check_masking_breaks.sh                 # Breaks each masking rule to prove the tests notice (resets the local DB)
npm --prefix apps/mobile test                        # Client

# Lint and types
uv --directory services/api run ruff check .
npm --prefix apps/mobile run lint
(cd apps/mobile && npx expo customize tsconfig.json)  # Route types without the dev server, as CI does
npm --prefix apps/mobile run typecheck
(cd apps/mobile && npx expo-doctor)                  # Full check. Required after changing mobile dependencies

# Database
npx supabase migration new <name>
npx supabase db reset                                # Rebuild locally from migrations and seed
```

## Non-negotiable rules

**Privacy and security**

- Authorization lives in RLS. Never treat a UI or API check as the protection for health data.
- Every new table enables RLS and gets policies in the same migration, plus pgTAP tests for each sharing tier.
- RLS hides rows, not columns. Data with a different sensitivity goes in its own table.
- Clients never write `personal_records` or `feed_events`.
- Viewers read sets only through `get_shared_sets`. Never give them direct access to `workout_sets`, because they could
  filter on hidden columns. Anything readable at the `workouts` scope must exclude body weight and values derived from it.
- `SECURITY DEFINER` functions set `search_path = ''`, qualify every name and revoke `EXECUTE` from `public` and `anon`.
- The Supabase secret key stays in `app/db/admin.py` and the import script. Secrets never get an `EXPO_PUBLIC_` prefix.
- Never commit `.env` or anything in `data/`.
- Feed payloads must not contain anything above the event's `required_scope`.

**Health and safety**

- Diet targets never go below the calorie floor. Weight loss above ~1% of body weight a week gets flagged. Users under
  18 get general guidance only, never a deficit.
- Each guardrail has a test that fails if the guardrail is removed.
- Nutrition and supplement screens show "not medical advice".
- AI food estimates are labeled, editable and never saved without confirmation. Nutrients come from food databases,
  never from the model.
- Supplement results use the defined verdicts and always state that correlation is not causation.

**Data correctness**

- Store kg and keep what the user typed in `entered_load` and `entered_unit`. Show the entered value.
- 1 lb = 0.45359237 kg. Use this constant everywhere.
- Weekly buckets use `local_date`, never a UTC timestamp.
- Missing data is `null`, never `0`. Averages and verdicts must handle sparse weeks.
- e1RM and volume are defined in generated columns. Read them rather than recomputing.
- The word "PR" means an all-time record against the user's own history. The first log of an exercise is a baseline.
- Client-facing database errors use `PT404`-style codes. PostgREST reports most other codes as HTTP 500, and pgTAP can't
  see that, so also check new functions over HTTP.

## Testing expectations

CI (`.github/workflows/ci.yml`) runs the API, API integration, mobile and database checks on every push. When you change a command in the
Commands section, change the workflow to match. Node is pinned in `.nvmrc`, and actions are pinned to commit SHAs.

**After changing mobile dependencies, run the full `npx expo-doctor` in `apps/mobile`.** Push CI skips its version check,
so that a new Expo release doesn't turn unrelated commits red. The weekly `expo-drift.yml` workflow runs the full check
against `main`.

Database tests live in `supabase/tests/` and share data through `helpers/fixtures.psql`. A new table needs its fixture row
and a row in `rls_read_matrix_test.sql`; if it holds a user's data, it also goes in `rls_write_test.sql`. Once a migration
is on `main`, never edit it: add a new one and update `docs/DATA_MODEL.md` to match.

Business logic ships with tests: analytics, nutrition math, guardrails, schedule suggestions and PR detection. Keep
analytics and nutrition as pure functions so they can be tested without a database. Mock external APIs in tests, and
never call USDA, Open Food Facts or Claude from the test suite.
