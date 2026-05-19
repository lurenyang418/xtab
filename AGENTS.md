# Repository Guidelines

## Project Structure & Module Organization

This is a WXT browser extension for a custom new tab page. Source is split by extension entrypoint:

- `entrypoints/newtab/`: new tab HTML, CSS, and TypeScript UI logic.
- `entrypoints/background.ts`: background script and message handling entrypoint.
- `lib/`: shared types, storage helpers, API wrappers, and message contracts.
- `public/`: static extension assets.
- `wxt.config.ts`: manifest settings, permissions, and new tab override.

Generated directories such as `.wxt/`, `.output/`, `node_modules/`, and `temp/` are not source.

## Build, Test, and Development Commands

- `npm install`: install dependencies and run WXT preparation.
- `npm run dev`: start WXT development mode for Chromium-based browsers.
- `npm run dev:firefox`: start development mode targeting Firefox.
- `npm run compile`: run TypeScript type checking with `tsc --noEmit`.
- `npm run build`: build the Chromium extension output.
- `npm run build:firefox`: build the Firefox extension output.
- `npm run zip` / `npm run zip:firefox`: package extension artifacts.

Run `npm run compile` before handing off TypeScript changes.

## Coding Style & Naming Conventions

Use TypeScript modules with explicit exported types in `lib/` and entrypoint-local DOM logic in `entrypoints/*/main.ts`. Follow the existing style: two-space indentation, single quotes, semicolons, `camelCase` functions and variables, and `PascalCase` interfaces/types. Keep message names scoped and action-oriented, for example `search:add` or `shortcut:move`.

Prefer small helpers for sorting, normalization, and data transforms. Keep storage schema changes in `lib/types.ts` and `lib/storage.ts`.

## Testing Guidelines

There is no dedicated automated test suite yet. Use `npm run compile` as baseline verification. For UI changes, run the relevant dev command and manually verify the new tab drawer, search engine add/edit/default flows, shortcut add/edit/order flows, URL auto-prefixing, and persisted browser storage.

## Commit & Pull Request Guidelines

The current history uses short, lower-case conventional-style commits such as `init: a minimal tab browser extension`. Continue with `type: summary` messages, for example `fix: preserve shortcut order` or `feat: add theme setting`.

Pull requests should include a concise description, user-visible changes, verification steps, and screenshots or recordings for UI changes. Link issues when available and call out manifest permission or storage schema changes.

## Security & Configuration Tips

Keep extension permissions minimal; this project currently uses `storage`. Do not add network or host permissions without a clear feature requirement. User configuration should remain local to browser storage. Search engine URLs must preserve `{query}`, and saved URLs should normalize to `http://` or `https://`.
