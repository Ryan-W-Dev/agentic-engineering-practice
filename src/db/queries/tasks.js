const { db } = require('../connection');
const { listCommentsForTask, deleteCommentsForTask } = require('./comments');
const { listTagsForTask, listTagsForTasks, deleteTaskTagsForTask } = require('./tags');

/**
 * @description Fetch a page of tasks, newest first, optionally filtered by status, project, assignee and tag name.
 * @param {object} [filters] - Filters and paging; all fields are optional.
 * @param {string} [filters.status] - Only return tasks with this status.
 * @param {number} [filters.projectId] - Only return tasks in this project.
 * @param {number} [filters.assigneeId] - Only return tasks assigned to this user.
 * @param {string} [filters.tagName] - Only return tasks carrying a tag with exactly this name.
 * @param {number} [filters.limit=20] - Maximum number of rows to return.
 * @param {number} [filters.offset=0] - Number of rows to skip.
 * @returns {Array<object>} Matching task rows, each with a `tags` array of `{ id, name }` sorted by name; empty if there are none.
 */
function listTasks({ status, projectId, assigneeId, tagName, limit = 20, offset = 0 } = {}) {
  let query = 'SELECT * FROM tasks';
  const conditions = [];
  const params = [];

  if (status) {
    conditions.push('status = ?');
    params.push(status);
  }
  if (projectId) {
    conditions.push('project_id = ?');
    params.push(projectId);
  }
  if (assigneeId) {
    conditions.push('assignee_id = ?');
    params.push(assigneeId);
  }
  if (tagName) {
    conditions.push(
      'EXISTS (SELECT 1 FROM task_tags tt JOIN tags tg ON tg.id = tt.tag_id WHERE tt.task_id = tasks.id AND tg.name = ?)'
    );
    params.push(tagName);
  }
  if (conditions.length) {
    query += ' WHERE ' + conditions.join(' AND ');
  }
  query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
  params.push(limit, offset);

  const tasks = db.prepare(query).all(params);
  const tagsByTask = new Map(tasks.map(task => [task.id, []]));
  for (const { task_id, id, name } of listTagsForTasks(tasks.map(task => task.id))) {
    tagsByTask.get(task_id).push({ id, name });
  }
  for (const task of tasks) task.tags = tagsByTask.get(task.id);
  return tasks;
}

/**
 * @description Fetch a single task by ID.
 * @param {number} id - ID of the task.
 * @returns {object|undefined} The task row, or `undefined` if no task has that ID.
 */
function findTaskById(id) {
  return db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
}

/**
 * @description Fetch a single task by ID together with its tags and comments.
 * @param {number} id - ID of the task.
 * @returns {object|null} The task row with `tags` and `comments` arrays added, or `null` if no task has that ID.
 */
function findTaskWithRelations(id) {
  const task = findTaskById(id);
  if (!task) return null;
  task.tags = listTagsForTask(id);
  task.comments = listCommentsForTask(id);
  return task;
}

/**
 * @description Insert a new task with the default status.
 * @param {object} task - The task to insert.
 * @param {string} task.title - Title of the task.
 * @param {string|null} task.description - Optional description.
 * @param {number|null} task.projectId - Optional ID of the project.
 * @param {number|null} task.assigneeId - Optional ID of the assigned user.
 * @param {string|null} task.dueDate - Optional due date.
 * @returns {number|bigint} The row ID of the new task.
 */
function insertTask({ title, description, projectId, assigneeId, dueDate }) {
  const result = db.prepare(
    'INSERT INTO tasks (title, description, project_id, assignee_id, due_date) VALUES (?, ?, ?, ?, ?)'
  ).run(title, description, projectId, assigneeId, dueDate);
  return result.lastInsertRowid;
}

/**
 * @description Overwrite every editable column of a task.
 * @param {number} id - ID of the task to update.
 * @param {object} fields - The new values; every field is written.
 * @param {string} fields.title - New title.
 * @param {string|null} fields.description - New description.
 * @param {string} fields.status - New status.
 * @param {number|null} fields.projectId - New project ID.
 * @param {number|null} fields.assigneeId - New assignee user ID.
 * @param {string|null} fields.dueDate - New due date.
 * @param {string|null} fields.completedAt - New completion timestamp.
 * @returns {void} Nothing; read the task again to see the result.
 */
function updateTask(id, { title, description, status, projectId, assigneeId, dueDate, completedAt }) {
  db.prepare(
    'UPDATE tasks SET title=?, description=?, status=?, project_id=?, assignee_id=?, due_date=?, completed_at=? WHERE id=?'
  ).run(title, description, status, projectId, assigneeId, dueDate, completedAt, id);
}

/**
 * @description Delete a task by ID.
 * @param {number} id - ID of the task to delete.
 * @returns {number} The number of rows deleted: 1 if the task existed, otherwise 0.
 */
function deleteTask(id) {
  return db.prepare('DELETE FROM tasks WHERE id = ?').run(id).changes;
}

/**
 * @description Delete a task together with its tag links and comments in one transaction; an error from any delete rolls all of them back.
 * @param {number} id - ID of the task to delete.
 * @returns {number} The number of tasks deleted: 1 if the task existed, otherwise 0.
 * @throws {Error} Rethrows the SQLite error after rolling every delete back.
 */
const deleteTaskWithRelations = db.transaction(id => {
  deleteTaskTagsForTask(id);
  deleteCommentsForTask(id);
  return deleteTask(id);
});

module.exports = { listTasks, findTaskById, findTaskWithRelations, insertTask, updateTask, deleteTask, deleteTaskWithRelations };
