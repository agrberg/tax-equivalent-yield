# CLAUDE.md

Guidance for Claude Code when working in this repository.

## Repository visibility

This repo (`agrberg/tax-equivalent-yield`) is public. Use synthetic figures in issues, commits, and docs. Never commit personal tax details.

## Commands

See `README.md`. Run `npm run check` (format check, lint, build, unit tests) before you finish a change. `npm run all` adds the e2e and a11y suites.

## Architecture

Frontend-only SPA. No backend, no API, no network calls. `src/tax/` is a pure TypeScript engine with no React and no DOM. It was copied from `agrberg/tax-visualizer`; the same conventions apply (newest-first effective dating, one input sanitizer in `src/tax/input.ts`, tests through public entry points, named regex constants).

Layout: `src/tax/states/` holds one file per state plus the shared framework. `src/tey/` holds the yield solver. `src/formState.ts` holds the form model and the URL hash codec. See README.md for the state list and the known limits.

## Git worktrees

Parallel workstreams live in git worktrees under `.claude/worktrees/` (gitignored). Use the `EnterWorktree` tool.
