# CLAUDE.md

Guidance for Claude Code when working in this repository.

## Repository visibility

This repo (`agrberg/tax-equivalent-yield`) is public. Use synthetic figures in issues, commits, and docs. Never commit personal tax details.

## Commands

See `README.md`. Run `npm run check` (format check, lint, build, unit tests) before you finish a change. `npm run all` adds the e2e and a11y suites.

## Architecture

Frontend-only SPA. No backend, no API, no network calls. The tax engine, year tables and state rules come from `ledger-tax`, a git dependency pinned to a release tag. It is pure TypeScript with no React and no DOM. Change tax code or figures in that repo, tag a release, and bump the pin in `package.json`. Its conventions are newest-first effective dating, one input sanitizer (`src/tax/input.ts` there), tests through public entry points, and named regex constants.

Layout: `src/tey/` holds the yield solver. `src/formState.ts` holds the form model and the URL hash codec. See README.md for the state list and the known limits.

## Git worktrees

Parallel workstreams live in git worktrees under `.claude/worktrees/` (gitignored). Use the `EnterWorktree` tool.

<!-- ledger-kit:start -->

## Shared standards

Managed by ledger-kit. Edit them in the ledger-kit repo, then run `npx ledger-kit sync` here.

- Before you finish, run `npm run check` (format, lint, build, test). CI adds `npm run all` (check plus both Playwright suites).
- The repository is public: use invented figures only, with no real names, pay, or tax figures in any file, commit message, or issue.
- The site makes no network request, runs no analytics, and loads no CDN font. The build adds a strict Content-Security-Policy, and an end-to-end test fails on any outside request.
- The Node version lives in `.tool-versions` and nowhere else. Docs do not name a version.
- Prettier sets the style: single quotes, 120 columns.
- Names carry the meaning. A comment explains a reason, never an action.
- Tests sit beside the source and go through its public entry points. Do not add an export only for a test.
- Shared styles and components change in ledger-kit, which is tagged. An app bumps its pin only when it needs the change.
- A change that moves code updates `ARCHITECTURE.md` in the same pull request.

<!-- ledger-kit:end -->
