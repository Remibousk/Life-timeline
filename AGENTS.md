# AGENTS.md

## Development Guide

### Overview

Life Timeline is a single Next.js 16 (App Router) web application for long-term life planning with React 19, TypeScript, Tailwind CSS v4, and Clerk authentication. Everything runs from one `package.json`.

### Common Commands

```bash
npm run dev            # Start Next.js dev server on http://localhost:3000
npm run lint           # Run ESLint across src/, scripts/, and .storybook/
npx tsc --noEmit       # Run strict TypeScript type check
npm test               # Run Vitest unit & API route tests
npm run generate-theme # Regenerate src/app/theme-tokens.css from Theme/*.tokens.json
npm run storybook      # Optional: Storybook component explorer on port 6006
```

### Authentication (Clerk)

- Route protection uses Next.js 16's `src/proxy.ts` (`clerkMiddleware`) plus defense-in-depth `requireAuth()` checks inside every `/api/**` route handler.
- Without `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY`, Clerk runs in keyless mode for local development.

### Data Storage

- **Production / Multi-user (`MONGODB_URI` set)**: Tasks, sections, and Google Calendar sync mappings are persisted in MongoDB, scoped and indexed by `userId` / `clerkUserId`.
- **Local development fallback (`MONGODB_URI` unset)**: Per-user hashed directories under `data/users/<hash>/` using in-process write locks and atomic temp-file renames.

### Design Tokens

- Semantic light/dark CSS tokens are generated into `src/app/theme-tokens.css` via `npm run generate-theme` and imported by `src/app/globals.css`. Do not edit `theme-tokens.css` manually.
