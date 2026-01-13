# Life Timeline

Life Timeline is a web app for planning your life on a timeline. Create events and milestones—single-day moments, multi-day timeframes, or ongoing chapters—and connect them with dependencies so your plans reflect reality.

## The problem

If you struggle with indecision, staying organised, keeping focused on what’s important, or following through on goals, traditional to‑do lists and calendars can feel either too short-term or too granular. Big life plans often span months or years, and it’s hard to see how everything fits together.

## The idea

Life Timeline helps you plan far into the future by turning “life plans” into a visual timeline.

### Core concepts

- **Events**: something that happens on a single date or across a date range.
  - **Point-in-time** (single date): “Quit my job”
  - **Timeframe** (start + end): “School term”, “Holiday”
  - **Ongoing** (start date, end optional): “Current job”, “Current lease”
- **Milestones**: meaningful markers or target dates (often goal-oriented).
- **Dependencies**: model “this happens after that”.
  - Example: “Move countries” depends on “Current job” ending.

### Example events people might track

- The birth of a baby (timeframe)
- A lease (ongoing)
- A holiday (timeframe)
- A job (ongoing)
- Quitting a job (milestone)
- Moving countries (event)
- Starting a new career (milestone/event)
- School terms (timeframe)
- Achieving a goal by a target date (milestone)

## Who it’s for

Life Timeline is designed for people who want extra support with long-term planning and prioritisation—especially folks who experience ADHD, anxiety, or depression.

Note: This project is not medical advice and isn’t a replacement for professional care. It’s a planning tool.

## Product principles

- **Clarity over clutter**: big-picture planning first; detail when you want it
- **Flexible plans**: life changes—your timeline should too
- **Gentle guidance**: highlight conflicts and dependencies without judgment
- **Privacy-minded**: your life plans are personal

## Status

This project is under active development.

## Tech stack

- Next.js 16 (App Router)
- TypeScript
- Tailwind CSS v4
- Shared design-token system for theming (light/dark)

For design-token details, see `Theme/README.md`.

## Getting started

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

Common commands:

- `npm run dev` – development server
- `npm run build` – production build
- `npm run start` – start production server
- `npm run lint` – ESLint

Start editing at `src/app/page.tsx`.
