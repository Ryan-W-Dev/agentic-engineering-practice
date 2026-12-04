---
name: api-conventions
description: Conventions for adding a new API endpoint or resource to the Taskr API (route file layout, router export, service layer, error handling, registration). Use whenever adding or changing an Express route.
---

# Adding an API endpoint to the Taskr API

These conventions describe the **post-refactor** structure under `src/`. Do not add new routes to the legacy root-level `routes.js` or `index.js` (see CLAUDE.md). If `src/index.js` doesn't exist yet, ask the user before scaffolding the `src/` structure.

## 1. Route file: `src/routes/<resources>.js`

- One file per resource, named after the resource in **lowercase plural**: `src/routes/tasks.js`, `src/routes/projects.js`, `src/routes/comments.js`. Use kebab-case for multi-word resources (`src/routes/task-tags.js`).
- Each file exports a **named** Express router, `<resources>Router`:

```js
// src/routes/tasks.js
const express = require('express');
const tasksService = require('../services/tasks');

const tasksRouter = express.Router();

tasksRouter.get('/', async (req, res, next) => {
  try {
    const tasks = await tasksService.listTasks(req.query);
    res.json(tasks);
  } catch (err) {
    next(err);
  }
});

tasksRouter.get('/:id', async (req, res, next) => {
  try {
    const task = await tasksService.getTask(Number(req.params.id));
    if (!task) {
      return next(httpError(404, 'Task not found'));
    }
    res.json(task);
  } catch (err) {
    next(err);
  }
});

module.exports = { tasksRouter };
```

Paths inside the router are relative to the mount point (`'/'`, `'/:id'`), never `'/tasks/...'`.

## 2. No business logic in handlers: call `src/services/`

- Every route handler calls a corresponding function in `src/services/<resources>.js` (e.g. `tasksRouter.get('/')` → `tasksService.listTasks`).
- The handler only reads request input, calls the service, and sends the response (status code + JSON). Validation, SQL, side effects (e.g. emails), and other business rules belong in the service, never in the route file.
- Route files must not import `db` or run queries directly.

## 3. Errors go to `next` with a status and message

- Don't send error responses from the handler (`res.status(400).json(...)`). Pass an error carrying `status` and `message` to `next`:

```js
function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

return next(httpError(400, 'title is required'));
```

- Services signal expected failures the same way (throw an error with `status` and `message`); the handler's `catch` forwards it with `next(err)`.
- Use an `Error` instance with a `status` property rather than a bare object literal, so the stack trace survives for logging. Put `httpError` in one shared module and import it; don't redefine it per file.
- The central error handler (registered last in `src/index.js`) turns these into `{ error: message }` responses with `err.status` (default 500).
- Express 5 also forwards rejected promises from `async` handlers to `next` automatically, but keep the explicit `try/catch` + `next(err)` so the flow is visible.

## 4. Register in `src/index.js`

Mount every router with `app.use`, using the resource path and the imported named router. Register routers **before** the error handler:

```js
const { tasksRouter } = require('./routes/tasks');
const { projectsRouter } = require('./routes/projects');

app.use('/tasks', tasksRouter);
app.use('/projects', projectsRouter);

app.use(errorHandler); // always last
```

Don't define routes inline in `src/index.js`.

## 5. Tests

Add or extend `tests/<resources>.test.js` (see CLAUDE.md for the test setup pattern), covering the success path and each `next(httpError(...))` branch.

## Checklist

- [ ] `src/routes/<resources>.js` exports `{ <resources>Router }`
- [ ] Each handler calls a function in `src/services/<resources>.js`; no SQL or business logic in the route file
- [ ] Errors are passed to `next` with `status` and `message`
- [ ] Router mounted in `src/index.js` via `app.use('/<resources>', <resources>Router)` before the error handler
- [ ] Tests added in `tests/<resources>.test.js`
