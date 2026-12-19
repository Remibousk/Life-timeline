# WARP.md

This file provides guidance to WARP (warp.dev) when working with code in this repository.

## Commands

- **Development Server**: `npm run dev` (starts on http://localhost:3000)
- **Type Check**: `npx tsc --noEmit`
- **Lint**: `npm run lint`
- **Unit & API Tests**: `npm test`
- **Build**: `npm run build`
- **Production Start**: `npm run start`
- **Regenerate Theme Tokens**: `npm run generate-theme`

## Architecture

- **Framework**: Next.js 16 (App Router) with `src/proxy.ts` for Clerk request authentication and handler-level `requireAuth()` in `src/lib/api-auth.ts`.
- **Language**: Strict TypeScript (`@/*` mapped to `./src/*`).
- **Styling**: Tailwind CSS v4 with generated theme tokens in `src/app/theme-tokens.css` imported by `src/app/globals.css`.
- **Persistence**: User-scoped MongoDB (`src/lib/mongodb.ts` + `src/lib/storage.ts`) when `MONGODB_URI` is set, with locked atomic per-user JSON files in `data/users/` for local development.
- **Dates**: Canonical `YYYY-MM-DD` calendar date helpers in `src/lib/dates.ts` (DST- and timezone-safe).
- **Testing**: Vitest `unit` project in `vitest.config.ts` covering date utilities, Zod schemas, filters, storage isolation/locking, timeline math, and API routes.
