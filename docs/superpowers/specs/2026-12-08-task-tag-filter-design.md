# Filter tasks by tag — design

Date: 2026-12-08. Size: a small change.

## Intent

People using the Taskr API should be able to label tasks with tags and pull back only the tasks carrying a given tag. Tags can already be created (`POST /tags`), applied (`POST /tasks/:id/tags`) and removed (`DELETE /tasks/:id/tags/:tagId`), and `GET /tasks/:id` shows them. What is missing is the filter, tags in the task list, and the ability to delete a tagged task.

## Goals

1. **Filter:** `GET /tasks?tag=<name>` returns only tasks carrying that tag.
2. **Tags in the list:** every task returned by `GET /tasks` has a `tags` array.
3. **Delete works:** `DELETE /tasks/:id` succeeds for a task that has tags.

## Non-goals

- Changing the existing tag endpoints (create, apply, remove).
- Filtering by several tags at once.
- Adding `tags` to the `POST /tasks` and `PUT /tasks/:id` responses.
- Fixing deletion of a task that has comments (same 500, separate follow-up).
- Moving Taskr onto the `my-standards:api-endpoints` response envelope, naming or file layout.

## Anti-goals

- Any change to the response of an existing request that does not use `tag`, other than the added `tags` key on list items.
- A failed task delete that strips the task's tags.

## Constraints

- Taskr's conventions win: route → service → query, `httpError`, bare JSON, snake_case, tests in `tests/` (`CLAUDE.md`, `.claude/skills/api-conventions`, `.claude/skills/testing-standards`).
- From the `my-standards:api-endpoints` standard, where Taskr has no pattern: the same keys on every list item, one test per error an endpoint can return, and the README updated in the same commit.

## Approaches

| | Approach | Trade-off |
|---|---|---|
| **A (picked)** | `?tag=urgent`, by name, one tag | Readable, no id lookup; names are already unique and lowercase. One tag only. |
| B | `?tag_id=3`, by id | Matches `project_id` and `assignee_id`, but the client must look the id up first. |
| C | `?tag=urgent,backend`, several tags | More useful, but needs an any-or-all rule and more tests. Can be added on top of A later. |

Ryan picked A.

## Behaviour

### Filter (`GET /tasks?tag=<name>`)

- The value is trimmed and lowercased before matching, the same way `POST /tags` stores names, so `?tag=Urgent` matches `urgent`.
- It combines with `status`, `project_id` and `assignee_id` (all must match), and paging applies to the filtered result.
- A tag that does not exist, or that no task carries, returns `200 []`. This matches `?project_id=9999` today. (Claude's call.)
- An empty or blank `tag` is ignored, as an empty `status` is today. (Claude's call.)
- `tag` given more than once (`?tag=a&tag=b`) returns `400` with `{ "error": "tag must be a single tag name" }`. (Claude's call; a repeated `status` already returns 400.)

### Tags in the list

- Each task in `GET /tasks` has `tags`: an array of `{ id, name }`, sorted by name, `[]` when the task has none. (Sorting is Claude's call.)
- A task matched by the filter shows all of its tags, not only the one filtered on.
- `GET /tasks/:id` is unchanged.

### Delete

- `DELETE /tasks/:id` removes the task's tag links and the task together. Response and 404 behaviour are unchanged.
- The two deletes are atomic: if deleting the task fails (for example, it has comments), its tag links are still there afterwards.
- The tags themselves are never deleted.

## Tests

In `tests/tasks.test.js`, through HTTP:

- Filter: matching tasks only; case and whitespace ignored; combined with `status`; unknown tag returns `[]`; repeated `tag` returns 400.
- List: tagged task shows its tags sorted by name; untagged task shows `[]`.
- Delete: a tagged task is deleted and its links are gone; a tagged task with a comment keeps its tags when the delete fails.

## Docs

- `README.md`: add `/tasks/:id/tags` to the resource table and mention the `tag` filter.
- `CLAUDE.md`: note the `tag` filter and the delete behaviour where the task service is described.

## Left to the builder

- The SQL shape for the filter and for loading tags for a page of tasks (one query for the page is preferred over one per task).
- Where the atomic delete lives, within the rule that only `src/db/queries/` touches `db`.
- Names of new query and service functions.
