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
- Update `README.md` (English only; there is no `README_zh.md` any more).
- New or changed algorithm: add/update its row in the algorithm table, and the "struck through when" table if it is gated (e.g. needs numeric edge weights).
- Strings in the README should match the UI labels (`algoRegistry.ts`, `algoInfo.ts`).
- Screenshots live in `screenshots/`; only add an image reference if the file exists.

## Language
- UI and docs are English only. Do not add Chinese (or any other) translations or a language toggle; write UI strings as plain English, not `{ en, cn }` pairs.
- The last Chinese version is preserved on the branch `archive/zh-final` (tag `zh-final`). **Never delete, rename, rebase or force-push it, and do not merge it back into `main`.** It is unmaintained: do not backport fixes to it.

## CI / Vercel
- `.github/workflows/ci.yml` runs lint, test and build on every push and PR to `main`.
- Vercel deploys from `main`. For docs-only commits, add `[vercel skip]` to the commit message.
