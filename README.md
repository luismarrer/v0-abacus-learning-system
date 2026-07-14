# Soroban Studio

Soroban Studio is a tactile, responsive learning environment for the Japanese abacus. It combines a nine-rod soroban, an eight-bit comparison instrument, guided lessons, technique-focused practice, and local progress tracking.

## Highlights

- Realistic heaven and earth geometry with group drag, two-finger pinch, keyboard, spatial sound, and supported haptics
- Guided progression from bead movement and place value through direct, five, ten, combined, carry, and borrow techniques
- Addition and subtraction practice that checks the physical exchange as well as the final number
- Tablet-first layout with an immersive instrument focus, safe-area support, 200% text reflow, and compact landscape profiles
- Theme choices, reduced-motion and forced-colors support, offline PWA shell, and local-only session history

## Local development

Use Node.js 24 (`nvm use`) and pnpm because their versions and the lockfile are committed.

```bash
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000). The application uses the Next.js App Router; the main controlled state lives in `app/page.tsx`.

## Validation

Run every quality gate before opening a pull request:

```bash
pnpm exec vitest run
pnpm lint
pnpm exec tsc --noEmit
pnpm build
```

Tests are colocated with their source and use Vitest plus Testing Library. See `AGENTS.md` for the full contributor conventions.

## Controls and privacy

Drag a bead toward or away from the reckoning bar, or tap it to move its group. A real two-finger gesture can pinch heaven and earth toward the bar together. With keyboard focus on the instrument, use Left/Right to select a rod, Up for heaven, Down to add earth, and `S` to clear earth. Press `P` for a coordinated 6; keep it held and press Down up to three more times for 7–9. Press `R` to retry the current Training challenge. Number keys set the selected rod only in Explore, so guided practice cannot be bypassed.

Instrument focus removes guides, readout, and surrounding chrome so the tablet becomes the abacus surface; press Escape or its collapse control to leave. After the first successful production load, the installed app shell can start offline.

Themes, sensory preferences, and training history stay in browser storage on the current device. No account is required. Production hosting uses Vercel Analytics for aggregate page-view telemetry; it does not receive abacus values, lesson answers, preferences, or training history from the application.

This repository remains linked to its [v0 project](https://v0.app/chat/projects/prj_5Du4mihu9fb988pgcAWxBPB0Uawu); merges to `main` deploy automatically.
