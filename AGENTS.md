# AGENTS.md

## Cursor Cloud specific instructions

### Overview

Life Timeline is a single Next.js 16 (App Router) web application for long-term life planning. There is no monorepo or multi-service setup; everything runs from one `package.json`.

### Running the dev server

```bash
npm run dev
```

Starts on `http://localhost:3000`. See `README.md` for other standard commands (`npm run lint`, `npm run build`, etc.).

### Authentication (Clerk)

The app uses Clerk for auth. Without `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` environment variables, Clerk automatically runs in **keyless mode**, which is sufficient for local development and testing. No `.env.local` file is needed to start the app.

### Data storage

Core data (tasks, sections, subtasks, milestones) is stored as flat JSON files in `data/*.json`. No database is required for core functionality. MongoDB is only needed for the optional Google Calendar sync feature (conditional on `MONGODB_URI`).

### Known issues

- `npm run build` fails with a pre-existing TypeScript error in `src/components/views/CalendarView.tsx` (line 167: type comparison mismatch for task status vs `'completed'`). The dev server (`npm run dev`) is unaffected since it uses on-demand compilation.
- `npm run lint` reports pre-existing errors/warnings (16 errors, 10 warnings). These are not introduced by Cloud agent work.

### Storybook

Storybook is available via `npm run storybook` (port 6006) but is optional for most development tasks.
