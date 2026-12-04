---
name: api-conventions
description: Conventions for adding a new API endpoint or resource to the Taskr API (route file layout, router export, service and query layers, error handling, registration). Use whenever adding or changing an Express route.
---

# Adding an API endpoint to the Taskr API

Every endpoint is three layers: **route → service → query**. Look at `src/routes/tasks.js`, `src/services/tasks.js` and `src/db/queries/tasks.js` as the reference implementation.

## 1. Route file: `src/routes/<resources>.js`

- One file per resource, named after the resource in **lowercase plural**: `src/routes/tasks.js`, `src/routes/projects.js`. Use kebab-case for multi-word resources (`src/routes/task-tags.js`).
- Each file exports a **named** Express router, `<resources>Router`:

```js
// src/routes/tasks.js
const express = require('express');
const tasksService = require('../services/tasks');

const tasksRouter = express.Router();

tasksRouter.get('/', (req, res, next) => {
  try {
    res.json(tasksService.listTasks(req.query));
  } catch (err) {
    next(err);
  }
});

tasksRouter.get('/:id', (req, res, next) => {
  try {
    res.json(tasksService.getTask(parseInt(req.params.id)));
  } catch (err) {
    next(err);
  }
});

module.exports = { tasksRouter };
```

- Paths inside the router are relative to the mount point (`'/'`, `'/:id'`), never `'/tasks/...'`.
- A resource nested under another (e.g. `/tasks/:id/comments`) uses `express.Router({ mergeParams: true })` so the parent's `:id` is visible.
- Apply route-level middleware such as `authenticate` (`src/middleware/auth.js`) as an extra argument: `router.delete('/:id', authenticate, handler)`.

## 2. Services: `src/services/<resources>.js`

- Every route handler calls a corresponding service function (`tasksRouter.get('/')` → `tasksService.listTasks`).
- The handler only reads request input (params, query, body), calls the service, and sends the response. Validation, business rules, side effects (e.g. `services/email.js`), and error translation belong in the service.
- Services never touch `db` directly; they call query functions.

## 3. Queries: `src/db/queries/<resources>.js`

- SQL only, one exported function per statement (`findTaskById`, `insertTask`, `deleteTask`, …), using `db` from `src/db/connection.js`.
- Return plain rows / ids / change counts; leave decisions (404s, defaults) to the service.
- Reuse another resource's query module rather than duplicating SQL.

## 4. Errors: throw or `next` an `httpError`

```js
const { httpError } = require('../utils/http-error');

throw httpError(404, 'Task not found');      // in a service
```

- Services throw `httpError(status, message)` for expected failures; the handler's `catch` forwards it with `next(err)`. Never send error responses with `res.status(4xx).json(...)` from a handler.
- Unexpected errors are re-thrown untouched and become 500s.
- The central error handler (`src/middleware/error-handler.js`, registered last in `src/app.js`) responds with `err.status || 500` and `{ error: message }`.
- Express 5 also forwards rejected promises from `async` handlers to `next`, but keep the explicit `try/catch` + `next(err)` so the flow is visible.

## 5. Register in `src/app.js`

Mount every router with `app.use`, using the resource path and the imported named router, **before** the error handler:

```js
const { tasksRouter } = require('./routes/tasks');

app.use('/tasks', tasksRouter);

app.use(errorHandler); // always last
```

Don't define routes inline in `src/app.js`. `src/index.js` only starts the server.

## 6. Tests

Add or extend `tests/<resources>.test.js` (see the `testing-standards` skill), covering the success path and each `httpError` branch.

## Checklist

- [ ] `src/routes/<resources>.js` exports `{ <resources>Router }`
- [ ] Each handler calls a function in `src/services/<resources>.js`; no SQL or business logic in the route file
- [ ] SQL lives in `src/db/queries/<resources>.js`; the service doesn't call `db`
- [ ] Expected failures are `httpError(status, message)` passed to `next`
- [ ] Router mounted in `src/app.js` via `app.use('/<resources>', <resources>Router)` before the error handler
- [ ] Tests added in `tests/<resources>.test.js`
