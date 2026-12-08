# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Taskr — a task-management REST API (Node.js, Express 5, SQLite via `better-sqlite3`, Jest + supertest), used for agentic-engineering practice. It started as a deliberately messy starter and has been refactored into a layered `src/` structure; keep it that way.

## Context files

Read the relevant file before starting work:

- **Any task involving API routes or endpoints:** `.claude/skills/api-conventions/SKILL.md`
- **Any task involving tests or test coverage:** `.claude/skills/testing-standards/SKILL.md`

## Active Plugins

- **`my-standards`** is active, and its conventions apply to all code in this project.
- **Adding new routes:** use the `my-standards:api-endpoints` skill.
- Where they differ from this file or `.claude/skills/api-conventions`, the project's existing conventions win.

## Never do these things

- **Never put SQL or business logic in a route file.** Routes call services; services call queries; only `src/db/queries/` touches `db`.
- **Never call `db.prepare` from a service** — add a function to the matching `src/db/queries/<resource>.js` instead.
- **Never open a second database connection.** Everything must use `db` from `src/db/connection.js` (a second module would get its own `:memory:` DB in tests).
- **Never define routes inline in `src/app.js`** — add a router in `src/routes/` and mount it there.
- **Never create a catch-all module** (`utils.js`, `helpers.js`, `misc/`). Put code in the most specific module for its domain.

## Commands

```bash
npm install
npm run db:seed        # create schema + sample data in taskr.db
npm run db:reset       # delete taskr.db and re-seed (uses `rm -f`; needs a POSIX shell)
npm run dev            # node --watch src/index.js, port 3000 (override with PORT)
npm start
npm test               # all Jest suites
npx jest tests/tasks.test.js            # single file
npx jest tests/tasks.test.js -t "returns all tasks"   # single test by name
```

There is no linter or build step.

## Verification

- After completing any significant change, run `/verify-app` before committing (see `.claude/commands/verify-app.md`).
- **Do not commit if any tests are failing.**
- The test suite uses supertest and covers all API endpoints, so a passing run confirms the full application is working correctly.

## Architecture

Request flow: `src/routes/<r>.js` → `src/services/<r>.js` → `src/db/queries/<r>.js` → `src/db/connection.js`.

- `src/app.js` builds and exports the Express app: `express.json()` → `request-logger` → every router via `app.use(path, router)` → `error-handler` last. Tests import this file; it never listens.
- `src/index.js` is the server entry point (`app.listen(PORT)`).
- `src/routes/` — one named router per resource (`tasksRouter`, `usersRouter`, …). Handlers only read `req`, call a service, and respond; failures go to `next(err)`. Nested resources use `express.Router({ mergeParams: true })` and are mounted at `/tasks/:id/comments` and `/tasks/:id/tags`. `health.js` and `root.js` return static payloads and have no service.
- `src/services/` — validation, business rules, side effects, error translation. Expected failures are thrown as `httpError(status, message)` (`src/utils/http-error.js`). `users.createUser` sends the welcome email via the stub `services/email.js` (console log only). `tasks.updateTask` stamps `completed_at` when a task becomes `completed` and clears it when it leaves. `tasks.listTasks` accepts `tag` (trimmed, lowercased; a repeated value is a 400) and its list items carry `tags`. `tasks.deleteTask` removes the task's tag links and comments with it.
- `src/db/queries/` — SQL only, one function per statement. Cross-resource reads reuse each other (e.g. task detail uses `comments.listCommentsForTask` and `tags.listTagsForTask`).
- `src/db/connection.js` — the single shared connection (WAL, foreign keys on). `NODE_ENV=test` → `:memory:`; otherwise `DB_PATH` or `taskr.db`.
- `src/db/schema.js` — `createSchema(db)`, the only schema definition; used by `src/db/seed.js` and by the tests.
- `src/middleware/` — `auth.js` (`authenticate` checks `x-api-key` against `API_KEY`, default `dev-key`; applied only to `DELETE /users/:id` and `DELETE /projects/:id`), `request-logger.js`, `error-handler.js` (`err.status || 500`, body `{ error: message }`).
- `src/config/constants.js` — `PORT`, `DEFAULT_PAGE_SIZE`, `MAX_PAGE_SIZE`, `VALID_TASK_STATUSES` (`active|completed|archived`).
- `src/utils/` — `http-error.js`, `validation.js` (`validateEmail`, `isNonEmptyString`).

New files use kebab-case; route, service, query and test files are named after the resource in lowercase plural.

## Tests

- One file per resource: `tests/<resource>.test.js`. Jest's `testMatch` only picks up `tests/*.test.js`.
- Each file sets `process.env.NODE_ENV = 'test'` *before* requiring `../src/app`, calls `createSchema(db)` (from `../src/db/schema`) in `beforeAll`, and wipes all tables in `beforeEach`.

## Known behaviour quirks (preserved by the refactor, candidates for follow-up)

- Non-numeric ids go through `parseInt` → `NaN` → 404 rather than 400.
- `DELETE /tasks/:id` is not behind `authenticate`.
- UNIQUE violations are detected by matching `'UNIQUE'` in the SQLite error message.
- The error handler logs a stack trace for every error, including 4xx.
- `POST /projects` does not check that `owner_id` exists.
