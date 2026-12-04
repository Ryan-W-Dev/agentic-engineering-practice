---
name: testing-standards
description: Standards for writing tests for the Taskr API (file naming, Jest + supertest against in-memory SQLite, required happy-path and error-case coverage, test descriptions). Use whenever writing or changing tests.
---

# Writing tests for the Taskr API

## 1. File naming and location

- One test file per resource, in `tests/`, named `<resource>.test.js` in **lowercase**, using the plural resource name: `tests/tasks.test.js`, `tests/projects.test.js`, `tests/comments.test.js`. Use kebab-case for multi-word resources (`tests/task-tags.test.js`).
- Jest only discovers `tests/*.test.js` (plus two legacy files listed in `package.json`). A file named any other way will silently not run. Don't copy the legacy names `userTest.js` / `test-projects.js`.

## 2. Jest + supertest against in-memory SQLite

Tests exercise the real HTTP layer with supertest and a real SQLite database held in memory. No server, no database file, no external services.

Every test file starts with this setup:

```js
process.env.NODE_ENV = 'test'; // must come before requiring the app: DB.js switches to ':memory:'

const request = require('supertest');
const app = require('../index');
const { db } = require('../DB');
const { createSchema } = require('./schema');

beforeAll(() => {
  createSchema(db);
});

beforeEach(() => {
  db.exec('DELETE FROM task_tags; DELETE FROM comments; DELETE FROM tasks; DELETE FROM projects; DELETE FROM users; DELETE FROM tags;');
  // Insert only the fixtures this file needs, with explicit ids:
  db.prepare('INSERT INTO users (id, name, email) VALUES (1, ?, ?)').run('Test User', 'test@example.com');
});
```

- Set `NODE_ENV` **before** any `require` of the app or `DB.js`, or tests will hit the real `taskr.db`.
- Call the app with `request(app)`; never call `app.listen`.
- Reset state in `beforeEach` so tests are independent and can run in any order or alone (`npx jest tests/tasks.test.js -t "..."`).
- Arrange data by inserting rows directly with `db.prepare(...)`; assert behavior through HTTP responses. Only read the DB directly in assertions when the effect isn't visible through the API.
- If a test needs a schema change, update `tests/schema.js` **and** `db/seed.js` (the schema is duplicated).
- Don't mock the database or supertest. Stub only true external side effects (e.g. `jest.spyOn` on `sendEmail`) when a test needs to assert on them.
- If the app later moves to `src/` (see the `api-conventions` skill), require it from there; the rest of the pattern is unchanged.

## 3. Coverage: happy path + at least two error cases per endpoint

Group tests with one `describe` per endpoint (`describe('POST /tasks', ...)`). For **every** endpoint include:

- **The happy path:** correct status code and response body shape/values.
- **At least two error cases**, choosing whichever apply:
  - missing or invalid required field → `400`
  - referenced entity doesn't exist (bad `project_id`, `assignee_id`, `user_id`, `tag_id`) → `400` or `404`
  - resource id not found → `404`
  - duplicate / unique conflict → `409`
  - missing or wrong `x-api-key` on protected routes → `401`
  - invalid query filter value (e.g. unknown `status`) → `400`

Assert both the status code and the error body (`expect(res.body.error).toMatch(...)`). For writes, also verify that a failed request left nothing behind (e.g. a follow-up `GET` returns no new row).

## 4. Test descriptions: plain English about behavior

Describe what the endpoint does from the client's point of view, not how it's implemented.

| Good | Bad |
|---|---|
| `creates a task and returns it with status active` | `calls db.prepare INSERT and returns lastInsertRowid` |
| `rejects a task without a title` | `isNonEmptyString returns false` |
| `returns 404 when the task does not exist` | `getTaskById returns null` |
| `marks a task completed and records when it was completed` | `sets completed_at via new Date().toISOString()` |

## 5. `npm test` must be all that's needed

- The full suite runs with `npm test` after `npm install`: no seeding, environment variables, running server, or network access.
- Don't depend on `taskr.db`, `npm run db:seed`, wall-clock timing, or test execution order.
- Before finishing, run `npm test` and make sure the whole suite passes, not just the new file.

## Checklist

- [ ] `tests/<resource>.test.js`, lowercase plural
- [ ] `NODE_ENV = 'test'` set before requiring the app; schema created in `beforeAll`; tables reset in `beforeEach`
- [ ] Every endpoint has a happy-path test and at least two error-case tests
- [ ] Descriptions state behavior in plain English
- [ ] `npm test` passes with no extra setup
