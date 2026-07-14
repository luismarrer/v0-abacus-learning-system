# Repository Guidelines

## Project Structure & Module Organization

This is a pnpm-managed Next.js 16 App Router application. `app/` contains the root layout, page, and global styles. Feature components live in `components/`; reusable shadcn/Radix primitives belong in `components/ui/`. Put shared hooks in `hooks/`, calculation and utility code in `lib/`, and static images or icons in `public/`. Tests are currently colocated with their source, for example `lib/abacus-math.test.ts`. The main application state is centralized in `SorobanApp` in `app/page.tsx`; keep `Abacus` and `BinaryAbacus` controlled.

## Build, Test, and Development Commands

Use Node.js 24 (`nvm use`) and pnpm, as their versions and `pnpm-lock.yaml` are committed.

- `pnpm install` installs the locked dependency set.
- `pnpm dev` starts the local development server at `http://localhost:3000`.
- `pnpm build` creates the production Next.js build.
- `pnpm start` serves a completed production build.
- `pnpm lint` runs ESLint across the repository.
- `pnpm exec vitest run` runs all tests once; use `pnpm exec vitest` for watch mode.
- `pnpm exec tsc --noEmit` performs the strict TypeScript check independently of the production build.

Before submitting changes, run tests, lint, type checking, and `pnpm build`.

## Coding Style & Naming Conventions

Write TypeScript/TSX with two-space indentation, double quotes, and no semicolons, matching existing files. Name React components and exported types in PascalCase, hooks with a `use-` filename and `useX` function, and other modules in kebab-case. Prefer the `@/` alias over deep relative imports. Treat arrays and objects as immutable, and calculate derived values during render instead of storing them in state. Use semantic `--soroban-*` CSS variables from `app/globals.css` for themed UI colors.

## Testing Guidelines

Vitest is the test framework. Name tests `*.test.ts` or `*.test.tsx` beside the unit under test. Cover normal cases, boundaries, and state conversions; calculation changes should include focused unit tests. There is no enforced coverage threshold, so prioritize meaningful assertions over snapshot volume.

## Commit & Pull Request Guidelines

Recent history uses concise Conventional Commit prefixes such as `feat:` and `fix:`. Keep subjects imperative and scoped to one logical change. Pull requests should explain behavior changes, list validation commands, link relevant issues, and include screenshots or recordings for visible UI changes. Note that merges to `main` deploy automatically, so avoid merging with known build or interaction regressions.
