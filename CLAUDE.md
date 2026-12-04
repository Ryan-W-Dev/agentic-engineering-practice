# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Taskr — a task-management REST API (Node.js, Express 5, SQLite via `better-sqlite3`, Jest + supertest). This repo is a deliberately messy starter used for agentic-engineering practice.

### Known structural problems (intentional, pending a future refactor)

The codebase has deliberate structural flaws that will be addressed in a planned refactor. Understand them as the current state, but **do not reinforce them** in new code — and don't silently refactor them while doing unrelated work either.

- **No layering:** handlers in `routes.js` run SQL inline and validate inline. New logic should not add more inline SQL to route handlers; prefer a small, separate module for queries/validation.
- **One giant route file:** `routes.js` holds every resource. Don't keep growing it with new resources; and don't add more routes directly in `index.js` (as `/` and the webhook were).
- **Inconsistent patterns:** users use a controller, everything else is inline; query helpers are scattered across `DB.js`, `get-tasks.js`, `projectHelpers.js`, and `routes.js`. Don't copy whichever pattern is nearest — pick the cleaner one and keep it consistent.
- **Misplaced code:** query functions in `DB.js`, helpers in `misc/constants.js`, email side effects in `UserController.js`. Don't add more to these spots.
- **Circular dependency** between `routes.js` and `projectHelpers.js`. Don't introduce new cross-requires between route and helper modules.
- **Duplicated schema** (`db/seed.js` and `tests/schema.js`) and **inconsistent file naming** (`DB.js`, `UserController.js`, `get-tasks.js`, `userTest.js`, `test-projects.js`). Use kebab-case and `*.test.js` for new files.
- **Dead code** in `misc/oldRoutes.js` and `misc/temp.js` — never import from these.
- Many files carry TODO comments describing the intended refactor; treat them as the target direction.

## Context files

Read the relevant file before starting work:

- **Any task involving API routes or endpoints:** `.claude/skills/api-conventions/SKILL.md`
- **Any task involving tests or test coverage:** `.claude/skills/testing-standards/SKILL.md`

## Never do these things

- **Never add new route logic to `routes.js`.** It is already too large; any new routes belong in a dedicated route file.
- **Never add new utility functions to `utils.js`** without first checking whether they belong in a more specific module.
- **Never import from any file in the `misc/` directory.** That code is dead and scheduled for removal.

## Commands

```bash
npm install
npm run db:seed        # create schema + sample data in taskr.db
npm run db:reset       # delete taskr.db and re-seed (uses `rm -f`; needs a POSIX shell)
npm run dev            # node --watch, port 3000 (override with PORT)
npm start
npm test               # all Jest suites
npx jest tests/tasks.test.js            # single file
npx jest tests/tasks.test.js -t "returns all tasks"   # single test by name
```

There is no linter or build step.

## Architecture

- `index.js` builds the Express app and exports it (only calls `listen` when run directly), so tests import the app without starting a server. A couple of routes (`/`, `/webhooks/task-update`) live here rather than in `routes.js`.
- `routes.js` holds nearly all endpoints (health, users, projects, tasks, comments, tags) in one router. Most handlers run SQL inline against `db` with inline validation — there is no service/repository layer.
- Exceptions to the inline pattern:
  - Users go through `UserController.js`, which throws errors with an `err.status` field that the route maps to the response code. `createUser` also sends a welcome email via the stub `sendEmail.js` (console log only).
  - Task listing/detail use `get-tasks.js` (`getTaskById` attaches `tags` and `comments`).
  - `GET /projects/:id` lazily requires `projectHelpers.js` for stats. `projectHelpers.formatProjectSummary` requires `routes.js` back (`getTasksForProject`) — a known circular dependency; keep those requires lazy.
- `DB.js` opens the single shared connection (WAL, foreign keys on). `NODE_ENV=test` → `:memory:`; otherwise `DB_PATH` or `taskr.db`.
- `auth.js`: `authenticate` checks the `x-api-key` header against `API_KEY` (default `dev-key`). It is only applied to `DELETE /users/:id` and `DELETE /projects/:id`.
- `misc/constants.js` holds `PORT`, `VALID_TASK_STATUSES` (`active|completed|archived`), and page-size limits. `misc/oldRoutes.js` and `misc/temp.js` are dead code (not loaded).
- Setting a task's status to `completed` stamps `completed_at`; moving it away clears it (logic in `PUT /tasks/:id`).

## Schema and tests

- The schema is defined **twice**: in `db/seed.js` (for the real DB) and in `tests/schema.js` (for tests). Any schema change must be made in both.
- Each test file sets `process.env.NODE_ENV = 'test'` *before* requiring the app, calls `createSchema(db)` in `beforeAll`, and wipes all tables in `beforeEach`. Follow that pattern for new test files.
- Test files should be named `<resource>.test.js` (e.g. `tasks.test.js`, `comments.test.js`). The current inconsistent naming in `tests/` (`userTest.js`, `test-projects.js`) is a known problem that will be standardized — don't copy it.
- Jest only picks up files matching `testMatch` in `package.json`: `tests/*.test.js`, plus the two legacy names above listed explicitly. A file not following `<resource>.test.js` won't run.
