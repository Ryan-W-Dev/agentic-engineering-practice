# Filter Tasks by Tag Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `GET /tasks` shows each task's tags and can be filtered with `?tag=<name>`, and a tagged task can be deleted.

**Architecture:** All changes stay in the existing route → service → query layers for tasks and tags; no new routes or files in `src/`. The service validates and normalises the `tag` query value; the query layer adds an `EXISTS` condition, loads tags for a page of tasks in one statement, and deletes a task with its tag links in one transaction.

**Tech Stack:** Node.js, Express 5, `better-sqlite3`, Jest + supertest.

**Spec:** `docs/superpowers/specs/2026-12-08-task-tag-filter-design.md`

## Global Constraints

- Read `CLAUDE.md`, `.claude/skills/api-conventions/SKILL.md` and `.claude/skills/testing-standards/SKILL.md` first; they win over any other standard.
- Routes call services; services call queries; only `src/db/queries/` touches `db`. No `db.prepare` in a service.
- Bare JSON responses, snake_case, errors as `httpError(status, message)` → `{ "error": message }`.
- Every exported function in `src/` keeps the existing JSDoc style (`@description`, `@param`, `@returns`, `@throws`).
- Tests go in `tests/tasks.test.js`, through HTTP with supertest; arrange rows with `db.prepare`.
- No change to any existing response other than the added `tags` key on `GET /tasks` items. `GET /tasks/:id`, `POST /tasks`, `PUT /tasks/:id` and the tag endpoints are untouched.
- Before each commit run `npm test` (whole suite must pass) and `/verify-app` (`.claude/commands/verify-app.md`). Do not commit with a failing test.
- Commit messages end with the session's attribution lines.

## Review Focus

Each line has a test in the task named.

1. Paging over a filtered list: `?tag=urgent&page_size=1&page=2` returns the second matching task, not the second task overall (Task 2).
2. A tag value with SQL characters, `?tag=' OR 1=1 --`, returns `[]` and not every task (Task 2).
3. A tag that exists but is on no task returns `[]` (Task 2).
4. A whitespace-only value, `?tag=%20%20`, is ignored and returns all tasks (Task 2).
5. An empty page (no tasks at all) still returns `200 []` with the tag lookup in place (Task 1; the existing `returns empty array when no tasks` test pins it — it must stay green).

---

### Task 1: Tags on every task in the list

**Files:**
- Modify: `src/db/queries/tags.js`
- Modify: `src/db/queries/tasks.js` (`listTasks`)
- Modify: `src/services/tasks.js` (JSDoc of `listTasks` only)
- Test: `tests/tasks.test.js`

**Interfaces:**
- Produces: `tagsQueries.listTagsForTasks(taskIds: number[]) → Array<{ task_id: number, id: number, name: string }>`, sorted by `name ASC`; returns `[]` without running SQL when `taskIds` is empty.
- Produces: `tasksQueries.listTasks(filters)` rows now each carry `tags: Array<{ id: number, name: string }>` (no `task_id` key), `[]` when none.

- [ ] **Step 1: Write the failing tests** in `describe('GET /tasks')`

```js
test('includes each task\'s tags sorted by name, and an empty list for untagged tasks', async () => {
  db.prepare("INSERT INTO tasks (id, title) VALUES (1, 'Tagged'), (2, 'Untagged')").run();
  db.prepare("INSERT INTO tags (id, name) VALUES (1, 'urgent'), (2, 'backend')").run();
  db.prepare('INSERT INTO task_tags (task_id, tag_id) VALUES (1, 1), (1, 2)').run();

  const res = await request(app).get('/tasks');
  expect(res.status).toBe(200);
  const byId = Object.fromEntries(res.body.map(t => [t.id, t]));
  expect(byId[1].tags).toEqual([{ id: 2, name: 'backend' }, { id: 1, name: 'urgent' }]);
  expect(byId[2].tags).toEqual([]);
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `npx jest tests/tasks.test.js -t "includes each task's tags"`
Expected: FAIL (`tags` is undefined).

- [ ] **Step 3: Implement `listTagsForTasks(taskIds)` in `src/db/queries/tags.js`** and export it. One statement with `WHERE tt.task_id IN (?, …)` built from `taskIds.length` placeholders, `ORDER BY t.name ASC`.

- [ ] **Step 4: Make `listTasks` in `src/db/queries/tasks.js` attach `tags`** to each row using one `listTagsForTasks` call for the whole page (not one call per task), the way `findTaskWithRelations` attaches relations. Update the JSDoc `@returns` here and in `src/services/tasks.js`.

- [ ] **Step 5: Run the whole suite**

Run: `npm test`
Expected: PASS, including `returns empty array when no tasks`.

- [ ] **Step 6: Commit**

```bash
git add src/db/queries/tags.js src/db/queries/tasks.js src/services/tasks.js tests/tasks.test.js
git commit -m "feat(tasks): include tags on every task in the list"
```

---

### Task 2: Filter the list by tag name

**Files:**
- Modify: `src/services/tasks.js` (`listTasks`)
- Modify: `src/db/queries/tasks.js` (`listTasks`)
- Modify: `README.md`, `CLAUDE.md`
- Test: `tests/tasks.test.js`

**Interfaces:**
- Consumes: `tasksQueries.listTasks` rows with `tags` (Task 1).
- Produces: `tasksQueries.listTasks({ …, tagName?: string })` — only tasks carrying a tag with exactly that name.
- Produces: `tasksService.listTasks({ …, tag })` — throws `httpError(400, 'tag must be a single tag name')` when `tag` is present and not a string; trims and lowercases it; passes `undefined` when the result is empty.

- [ ] **Step 1: Write the failing tests** in a new `describe('GET /tasks?tag=')` with this fixture in its own `beforeEach`:

```js
beforeEach(() => {
  db.prepare("INSERT INTO tasks (id, title, status) VALUES (1, 'A', 'active'), (2, 'B', 'completed'), (3, 'C', 'active')").run();
  db.prepare("INSERT INTO tags (id, name) VALUES (1, 'urgent'), (2, 'backend'), (3, 'unused')").run();
  db.prepare('INSERT INTO task_tags (task_id, tag_id) VALUES (1, 1), (1, 2), (2, 1), (3, 2)').run();
});
const ids = res => res.body.map(t => t.id).sort();
```

| Test name | Request | Assertions |
|---|---|---|
| `returns only tasks carrying the tag, with all of their tags` | `/tasks?tag=urgent` | 200; `ids` = `[1, 2]`; task 1 `tags` names = `['backend', 'urgent']` |
| `ignores case and surrounding whitespace in the tag` | `/tasks?tag=%20URGENT%20` | 200; `ids` = `[1, 2]` |
| `combines the tag with the status filter` | `/tasks?tag=urgent&status=active` | 200; `ids` = `[1]` |
| `pages through the filtered tasks` | `/tasks?tag=urgent&page_size=1&page=1` and `&page=2` | each 200 with length 1; the two ids together sorted = `[1, 2]` |
| `returns an empty list for a tag that does not exist` | `/tasks?tag=nope` | 200; body `[]` |
| `returns an empty list for a tag no task carries` | `/tasks?tag=unused` | 200; body `[]` |
| `treats a tag containing SQL as a plain name` | `/tasks?tag=` + `encodeURIComponent("' OR 1=1 --")` | 200; body `[]` |
| `ignores a blank tag` | `/tasks?tag=%20%20` and `/tasks?tag=` | 200; length 3 each |
| `rejects a tag given more than once` | `/tasks?tag=urgent&tag=backend` | 400; `res.body.error` = `'tag must be a single tag name'` |

- [ ] **Step 2: Run to verify they fail**

Run: `npx jest tests/tasks.test.js -t "GET /tasks\\?tag="`
Expected: FAIL (filter tests return all 3 tasks; repeated tag returns 200).

- [ ] **Step 3: Add the `tagName` condition to `listTasks` in `src/db/queries/tasks.js`**, in the existing `conditions`/`params` builder:

```sql
EXISTS (SELECT 1 FROM task_tags tt JOIN tags tg ON tg.id = tt.tag_id
        WHERE tt.task_id = tasks.id AND tg.name = ?)
```

- [ ] **Step 4: Validate and normalise `tag` in `listTasks` in `src/services/tasks.js`** as the Interfaces block says, and pass `tagName`. Update JSDoc in both files (`@param`, `@throws`).

- [ ] **Step 5: Update the docs**
  - `README.md`: add a `| Task tags | `/tasks/:id/tags` |` row to the Resources table, and one line under it: tasks can be filtered with `GET /tasks?status=&project_id=&assignee_id=&tag=<name>`. Change the intro's "filter by status" to "filter by status or tag".
  - `CLAUDE.md`, `src/services/` bullet: add that `tasks.listTasks` accepts `tag` (trimmed, lowercased; a repeated value is a 400) and that list items carry `tags`.

- [ ] **Step 6: Run the whole suite**

Run: `npm test`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/services/tasks.js src/db/queries/tasks.js tests/tasks.test.js README.md CLAUDE.md
git commit -m "feat(tasks): filter the task list by tag name"
```

---

### Task 3: Deleting a tagged task

**Files:**
- Modify: `src/db/queries/tags.js`
- Modify: `src/db/queries/tasks.js`
- Modify: `src/services/tasks.js` (`deleteTask`)
- Modify: `CLAUDE.md`
- Test: `tests/tasks.test.js`

**Interfaces:**
- Produces: `tagsQueries.deleteTaskTagsForTask(taskId: number) → number` (rows deleted).
- Produces: `tasksQueries.deleteTaskWithTagLinks(id: number) → number` — 1 if the task existed, otherwise 0; runs `deleteTaskTagsForTask` then `deleteTask` inside one `db.transaction`, so an error from either rolls both back.
- `tasksService.deleteTask(id)` keeps its signature, return value and 404.

- [ ] **Step 1: Write the failing tests** in `describe('DELETE /tasks/:id')`

```js
test('deletes a task that has tags and leaves the tags themselves', async () => {
  db.prepare("INSERT INTO tasks (id, title) VALUES (1, 'Tagged')").run();
  db.prepare("INSERT INTO tags (id, name) VALUES (1, 'urgent')").run();
  db.prepare('INSERT INTO task_tags (task_id, tag_id) VALUES (1, 1)').run();

  const res = await request(app).delete('/tasks/1');
  expect(res.status).toBe(200);
  expect(res.body.deleted).toBe(true);
  expect((await request(app).get('/tasks/1')).status).toBe(404);
  expect(db.prepare('SELECT COUNT(*) AS n FROM task_tags').get().n).toBe(0);
  expect((await request(app).get('/tags')).body.map(t => t.name)).toEqual(['urgent']);
});

test('keeps a task\'s tags when deleting it fails', async () => {
  db.prepare("INSERT INTO tasks (id, title) VALUES (1, 'Tagged and commented')").run();
  db.prepare("INSERT INTO tags (id, name) VALUES (1, 'urgent')").run();
  db.prepare('INSERT INTO task_tags (task_id, tag_id) VALUES (1, 1)').run();
  db.prepare("INSERT INTO comments (task_id, user_id, body) VALUES (1, 1, 'blocks the delete')").run();

  const res = await request(app).delete('/tasks/1');
  expect(res.status).toBe(500); // known follow-up: tasks with comments cannot be deleted yet
  const task = await request(app).get('/tasks/1');
  expect(task.status).toBe(200);
  expect(task.body.tags.map(t => t.name)).toEqual(['urgent']);
});
```

The existing 404 test for an unknown id must stay green.

- [ ] **Step 2: Run to verify the first fails**

Run: `npx jest tests/tasks.test.js -t "DELETE /tasks/:id"`
Expected: `deletes a task that has tags…` FAILS with status 500. (`keeps a task's tags…` already passes; it guards Step 3.)

- [ ] **Step 3: Implement `deleteTaskTagsForTask` in `src/db/queries/tags.js` and `deleteTaskWithTagLinks` in `src/db/queries/tasks.js`**, export both, and switch `deleteTask` in `src/services/tasks.js` to call `deleteTaskWithTagLinks`.

- [ ] **Step 4: Update `CLAUDE.md`**: in the `src/services/` bullet note that `tasks.deleteTask` removes the task's tag links with it; under "Known behaviour quirks" add "`DELETE /tasks/:id` returns 500 for a task that has comments (foreign key)."

- [ ] **Step 5: Run the whole suite**

Run: `npm test`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/db/queries/tags.js src/db/queries/tasks.js src/services/tasks.js tests/tasks.test.js CLAUDE.md
git commit -m "fix(tasks): delete a task's tag links with the task"
```
