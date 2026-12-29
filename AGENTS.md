<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Rules for agents working on this repo

Run `npm run check` before you call any change done. It runs lint, typecheck and
`ui:check`, which builds the app against a fake Supabase (`scripts/ui-check/`), drives every
page and admin flow in Chrome, and saves phone and desktop screenshots to
`.ui-check/shots/`. CI runs the same command. `npm test` needs Docker and the local
Supabase stack; it covers the database rules.

| Rule | Enforced by |
| --- | --- |
| UI work is verified in a real browser, not only by lint, types and build | `npm run check` (`ui:check`), locally and in `.github/workflows/check.yml` |
| Pages render, the survey, preview, delete and keep-alive flows behave | behaviour checks in `scripts/ui-check/run.mjs` |
| Past visual bugs stay fixed: bold typed text, rounded notice accent edge, empty image mosaic, small header compass, preview notice wider than the survey | `regression:` checks in `scripts/ui-check/run.mjs` |
| Body text is Montserrat and the wordmark is Forta | font checks in `scripts/ui-check/run.mjs` |
| Large surfaces are flat white: no tinted backgrounds, gradients or shadows | `keeps large surfaces flat white` check on every page |
| Every server-action form submits through `SubmitButton`, so a click shows a spinner and a second click does nothing | `busy` and `double-clicking` checks; a bare `<button>` in a form fails them |
| A link click answers at once: admin routes have `loading.tsx`, public links use `LinkPending` (a `loading.tsx` above `/s/[slug]` would turn its 404 into 200) | `loading state` checks and the `not-found` 404 check |
| Look at the phone and desktop screenshots in `.ui-check/shots/` before calling UI work done | judgment |
| Forta only for the wordmark, `.title` headings and question numbers; product names stay Montserrat | judgment |
| Animations and hover transforms sit inside `prefers-reduced-motion: no-preference` | judgment |
| A database migration reaches production only with the operator's approval | judgment |

When the operator corrects a UI mistake that `ui:check` missed, add a check that fails on
it, prove it fails on the old code, then fix it.
