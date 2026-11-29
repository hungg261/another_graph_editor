# another_graph_editor

Graph editor / visualizer (React + Vite + TypeScript). Algorithms are registered in `src/components/algoRegistry.ts`, with help text in `algoInfo.ts`.

## Commands
- `npm run dev` — dev server
- `npm test` — Vitest (run before opening a PR)
- `npm run build` — `tsc -b && vite build`
- `npm run lint` — has known pre-existing errors; CI tolerates them

## Workflow
- Work on a branch, open a PR into `main`; never push straight to `main`.
- Commit messages: `feat:` / `fix:` / `docs:` / `test:` prefixes.

## Docs must ship with the feature
A user-visible change is not done until the docs match, in the **same PR**:
- Update both `README.md` and `README_zh.md` (keep them in sync).
- New or changed algorithm: add/update its row in the algorithm table, and the "struck through when" table if it is gated (e.g. needs numeric edge weights).
- Strings in the README should match the UI labels (`algoRegistry.ts`, `algoInfo.ts`; EN and CN).
- Screenshots live in `screenshots/`; only add an image reference if the file exists.

## CI / Vercel
- `.github/workflows/ci.yml` runs lint, test and build on every push and PR to `main`.
- Vercel deploys from `main`. For docs-only commits, add `[vercel skip]` to the commit message.
