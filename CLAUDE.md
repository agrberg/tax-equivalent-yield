# CLAUDE.md

Guidance for Claude Code when working in this repository.

## Repository visibility

This repo (`agrberg/tax-equivalent-yield`) is public. Use synthetic figures in issues, commits, and docs. Never commit personal tax details.

## Commands

See `README.md`. Run `npm run format:check`, `npm run lint`, `npm test`, and `npm run build` before you finish a change.

## Architecture

Frontend-only SPA. No backend, no API, no network calls. `src/tax/` is a pure TypeScript engine with no React and no DOM. It was copied from `agrberg/tax-visualizer`; the same conventions apply (newest-first effective dating, one input sanitizer in `src/tax/input.ts`, tests through public entry points, named regex constants).

Planned layout: `src/tax/states/` for state jurisdictions, `src/tey/` for the yield solver. See the design doc in `docs/superpowers/specs/`.

## Git worktrees

Parallel workstreams live in git worktrees under `.claude/worktrees/` (gitignored). Use the `EnterWorktree` tool.
