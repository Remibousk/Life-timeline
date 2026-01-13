# WARP.md

This file provides guidance to WARP (warp.dev) when working with code in this repository.

# Commands

- **Development Server**: `npm run dev` (starts on http://localhost:3000)
- **Build**: `npm run build` (builds the application for production)
- **Production Start**: `npm run start` (starts the production server)
- **Lint**: `npm run lint` (runs ESLint)

# Architecture

## Framework & Tech Stack
- **Framework**: Next.js 16 (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS v4
  - Configured via `@theme` in `src/app/globals.css`.
  - Defines custom colors (e.g., `bone` palette) and CSS variables for background/foreground.
- **Package Manager**: npm (implied by `package-lock.json`)

## Directory Structure
This project uses the Next.js App Router structure located in `src/app`.
- `src/app/`: Contains routes, layouts, and pages.
  - `page.tsx`: The home page component.
  - `layout.tsx`: The root layout component.
  - `globals.css`: Global styles including Tailwind CSS directives and theme configuration.

## Key Concepts
- **Server vs Client Components**: Components in `src/app` are Server Components by default. Add `'use client'` at the top of a file to mark it as a Client Component (required for `useState`, `useEffect`, etc.).
- **Routing**: File-system based routing. Folders inside `src/app` define routes.
- **Fonts**: Uses `next/font` with Geist Sans and Mono variables mapped in `globals.css`.
