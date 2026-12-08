# Contributing to Taskr

Taskr is a task-management REST API (Node.js, Express 5, SQLite via `better-sqlite3`, Jest + supertest). This guide covers setting up a development environment, the commit message convention, running the tests, and what has to be true before you commit.

For the architecture and the layering rules (routes → services → queries), see [CLAUDE.md](CLAUDE.md). For endpoint and test conventions, see [.claude/skills/api-conventions/SKILL.md](.claude/skills/api-conventions/SKILL.md) and [.claude/skills/testing-standards/SKILL.md](.claude/skills/testing-standards/SKILL.md).

## Setting up from scratch

### Prerequisites

- **Node.js 20 or newer** (20, 22, 23, 24, 25 or 26 — the versions `better-sqlite3` supports), with npm.
- **Git.**
- **A POSIX shell for `npm run db:reset` only.** That script uses `rm -f`; on Windows run it from Git Bash, or delete `taskr.db` by hand and run `npm run db:seed`.

No external database is needed. SQLite runs in-process.

### Steps

```bash
git clone <repo-url>
cd agentic-engineering-practice
npm install
npm run db:seed
npm test
npm run dev
```

1. `npm install` installs the dependencies and builds the `better-sqlite3` native module.
2. `npm run db:seed` creates `taskr.db` with the schema and sample data. It ends with:

   ```
   Seeding complete.
     5 users, 3 projects, 20 tasks, 15 comments, 8 tags
   ```

3. `npm test` confirms the install works (see [Running the tests](#running-the-tests)).
4. `npm run dev` starts the server with file watching on port 3000. Open `http://localhost:3000/health` to confirm it is running.

`taskr.db` is git-ignored. To start over with fresh sample data, run `npm run db:reset`.

### Environment variables

All are optional.

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `3000` | Port the server listens on |
| `DB_PATH` | `taskr.db` | SQLite file to use (ignored when `NODE_ENV=test`, which uses an in-memory database) |
| `API_KEY` | `dev-key` | Value expected in the `x-api-key` header on `DELETE /users/:id` and `DELETE /projects/:id` |

### If `better-sqlite3` fails to load

`better-sqlite3` is a native module, compiled for one Node.js version. Two things can break it:

- **You changed Node.js versions after installing.** Every test suite fails with `was compiled against a different Node.js version using NODE_MODULE_VERSION …`. Rebuild it:

  ```bash
  npm rebuild better-sqlite3
  ```

- **You upgraded `better-sqlite3` on npm 12 or newer.** npm 12 blocks dependency install scripts unless `package.json` allows them. The `allowScripts` entry in `package.json` is pinned to the installed version, so after an upgrade, approve the new version and rebuild:

  ```bash
  npm install-scripts approve better-sqlite3
  npm rebuild better-sqlite3
  ```

  Commit the updated `allowScripts` entry with the upgrade.

## Commit messages

We use [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(<optional scope>): <subject>

<optional body>
```

| Type | Use for |
|---|---|
| `feat` | A new feature or endpoint |
| `fix` | A bug fix |
| `refactor` | A code change that keeps behaviour the same |
| `test` | Adding or changing tests only |
| `docs` | Documentation only (including `CLAUDE.md` and skills) |
| `chore` | Tooling, config, and housekeeping |

- **Scope** is the resource in lowercase plural when the change belongs to one: `tasks`, `users`, `projects`, `comments`, `tags`. Leave it out for changes that cut across resources.
- **Subject** is in the imperative mood, starts lowercase, has no trailing full stop, and keeps the whole first line under 72 characters.
- **Body** is optional. Use it to say what changed and why when the subject alone is not enough.
- One logical change per commit.

Examples from the history:

```
feat(tasks): filter the task list by tag name
fix(tasks): delete a task's comments with the task
refactor(users): move to route/service/query layers
test: rename legacy test files to <resource>.test.js
chore: ignore .claude/settings.local.json
```

With a body:

```
fix(tasks): delete a task's comments with the task

DELETE /tasks/:id returned 500 for a task that had comments, because
the comments still referenced it. The task's comments are now deleted
in the same transaction as its tag links and the task itself.
```

In Claude Code, `/commit-push-pr` writes a message in this format from the staged changes, pushes the branch, and opens a pull request.

## Running the tests

```bash
npm test                                              # all suites
npm test -- --runInBand                               # all suites, one at a time
npm run test:watch                                    # re-run on change
npx jest tests/tasks.test.js                          # one file
npx jest tests/tasks.test.js -t "returns all tasks"   # one test by name
```

The tests use Jest and supertest against the Express app in `src/app.js`, with an in-memory SQLite database. They need nothing beyond `npm install`: no seeded database and no running server. They never touch `taskr.db`.

There is one test file per resource in `tests/`, named `<resource>.test.js`. Jest only picks up `tests/*.test.js`.

### What a passing run looks like

Every suite is marked `PASS`, and the summary at the end shows no failures:

```
PASS tests/webhooks.test.js
PASS tests/users.test.js
PASS tests/tasks.test.js
PASS tests/tags.test.js
PASS tests/root.test.js
PASS tests/projects.test.js
PASS tests/comments.test.js
PASS tests/health.test.js

Test Suites: 8 passed, 8 total
Tests:       76 passed, 76 total
Snapshots:   0 total
Time:        1.224 s
Ran all test suites.
```

The counts grow as tests are added. What matters is that the `Test Suites` and `Tests` lines show only `passed`, with no `failed`, and that the command exits with code 0.

**The output between the `PASS` lines is noisy, and that is expected.** A passing run prints many `console.log` and `console.error` blocks: the request logger logs every request, the email stub logs each welcome email, and the error handler logs a stack trace for every error response, including the 4xx responses the tests trigger on purpose. A stack trace in the output does not mean a test failed. Read the summary lines.

A run has failed if any suite is marked `FAIL`, the summary shows a `failed` count, or a suite reports `Test suite failed to run`.

## Verifying before you commit: `/verify-app`

`/verify-app` is a Claude Code command, defined in [.claude/commands/verify-app.md](.claude/commands/verify-app.md). **Run it after any significant change, before committing.** It:

1. Runs the full suite serially (`npm test -- --runInBand`).
2. Fixes failures and re-runs until the suite is green. It fixes the implementation rather than the test, unless the test itself is wrong.
3. If anything is staged, checks that the working tree matches the staged snapshot: no unstaged changes to tracked files and no untracked files. Jest tests the working tree, but a commit takes only what is staged, so a mismatch means the tests may have passed because of changes the commit would leave out.
4. Reports one of: all tests passing, failures remaining, or tests passing but the staged snapshot differs from what was tested.

It only verifies. It never commits, stages, stashes, or discards anything.

Because the suite covers every API endpoint through supertest, a passing run confirms the whole application works. There is no separate build, lint, or server-start step.

**Without Claude Code**, do the same by hand:

```bash
npm test -- --runInBand
git status
```

Check that the tests pass and that everything you tested is staged, with nothing left unstaged or untracked that the commit depends on.

## Do not commit with failing tests

**Never commit while any test is failing.** This applies to every commit, not only the last one on a branch.

- If your change breaks a test, fix the implementation before committing.
- Change a test only when the test itself is wrong, and say why in the commit message.
- Do not skip, delete, or comment out a failing test to get to green.
- If you cannot get a failure fixed, stop and ask for help instead of committing it.

## Before you open a pull request

- [ ] `/verify-app` reports all tests passing (or `npm test -- --runInBand` passes and the staged files match what you tested).
- [ ] New or changed endpoints have tests for the happy path and the error cases.
- [ ] The change follows the layering rules in [CLAUDE.md](CLAUDE.md): no SQL or business logic in routes, no `db.prepare` in services, no second database connection, no routes defined in `src/app.js`, no catch-all modules.
- [ ] Commit messages follow the convention above.
- [ ] Pull requests target `main`.
