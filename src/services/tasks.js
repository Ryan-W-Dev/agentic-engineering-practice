const tasksQueries = require('../db/queries/tasks');
const projectsQueries = require('../db/queries/projects');
const usersQueries = require('../db/queries/users');
const { VALID_TASK_STATUSES, DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } = require('../config/constants');
const { isNonEmptyString } = require('../utils/validation');
const { httpError } = require('../utils/http-error');

function assertValidStatus(status) {
  if (status && !VALID_TASK_STATUSES.includes(status)) {
    throw httpError(400, `status must be one of: ${VALID_TASK_STATUSES.join(', ')}`);
  }
}

/**
 * @description List a page of tasks, validating the status and tag filters and clamping the page size to `MAX_PAGE_SIZE`.
 * @param {object} [query] - The request query string; all fields are optional.
 * @param {string} [query.status] - Only return tasks with this status.
 * @param {string} [query.project_id] - Only return tasks in this project.
 * @param {string} [query.assignee_id] - Only return tasks assigned to this user.
 * @param {string} [query.tag] - Only return tasks carrying a tag with this name; trimmed and lowercased, and ignored when blank.
 * @param {string} [query.page] - Page number, starting at 1.
 * @param {string} [query.page_size] - Tasks per page; defaults to `DEFAULT_PAGE_SIZE`.
 * @returns {Array<object>} Matching task rows, newest first, each with a `tags` array of `{ id, name }` sorted by name.
 * @throws {Error} 400 if `status` is not a valid task status.
 * @throws {Error} 400 if `tag` is not a single string, such as when it is given more than once.
 */
function listTasks({ status, project_id, assignee_id, tag, page, page_size } = {}) {
  assertValidStatus(status);
  if (tag !== undefined && typeof tag !== 'string') {
    throw httpError(400, 'tag must be a single tag name');
  }

  const limit = Math.min(MAX_PAGE_SIZE, parseInt(page_size) || DEFAULT_PAGE_SIZE);
  const offset = ((parseInt(page) || 1) - 1) * limit;

  return tasksQueries.listTasks({
    status: status || undefined,
    projectId: project_id ? parseInt(project_id) : undefined,
    assigneeId: assignee_id ? parseInt(assignee_id) : undefined,
    tagName: tag ? tag.trim().toLowerCase() || undefined : undefined,
    limit,
    offset
  });
}

/**
 * @description Validate and create a task, checking that any referenced project and assignee exist.
 * @param {object} data - The request body.
 * @param {string} data.title - Title of the task; required.
 * @param {string} [data.description] - Optional description.
 * @param {number|string} [data.project_id] - Optional ID of the project.
 * @param {number|string} [data.assignee_id] - Optional ID of the assigned user.
 * @param {string} [data.due_date] - Optional due date.
 * @returns {object} The new task row.
 * @throws {Error} 400 if `title` is missing, or the project or assignee does not exist.
 */
function createTask({ title, description, project_id, assignee_id, due_date }) {
  if (!title || !isNonEmptyString(title)) {
    throw httpError(400, 'title is required');
  }
  if (project_id && !projectsQueries.findProjectById(parseInt(project_id))) {
    throw httpError(400, 'project not found');
  }
  if (assignee_id && !usersQueries.findUserById(parseInt(assignee_id))) {
    throw httpError(400, 'assignee not found');
  }
  const id = tasksQueries.insertTask({
    title,
    description: description || null,
    projectId: project_id ? parseInt(project_id) : null,
    assigneeId: assignee_id ? parseInt(assignee_id) : null,
    dueDate: due_date || null
  });
  return tasksQueries.findTaskById(id);
}

/**
 * @description Fetch a task with its tags and comments, failing with 404 if it does not exist.
 * @param {number} id - ID of the task.
 * @returns {object} The task row with `tags` and `comments` arrays.
 * @throws {Error} 404 if the task does not exist.
 */
function getTask(id) {
  const task = tasksQueries.findTaskWithRelations(id);
  if (!task) throw httpError(404, 'Task not found');
  return task;
}

/**
 * @description Apply a partial update to a task, stamping `completed_at` when it becomes completed and clearing it when it leaves that status.
 * @param {number} id - ID of the task to update.
 * @param {object} data - The request body; every field is optional and omitted fields are kept.
 * @param {string} [data.title] - New title.
 * @param {string} [data.description] - New description.
 * @param {string} [data.status] - New status.
 * @param {number} [data.project_id] - New project ID.
 * @param {number} [data.assignee_id] - New assignee user ID.
 * @param {string} [data.due_date] - New due date.
 * @returns {object} The updated task row.
 * @throws {Error} 404 if the task does not exist.
 * @throws {Error} 400 if `status` is not a valid task status.
 */
function updateTask(id, { title, description, status, project_id, assignee_id, due_date }) {
  const existing = tasksQueries.findTaskById(id);
  if (!existing) throw httpError(404, 'Task not found');

  assertValidStatus(status);

  const updatedStatus = status !== undefined ? status : existing.status;
  // Completing a task stamps completed_at; moving it out of completed clears it.
  const completedAt = updatedStatus === 'completed' && existing.status !== 'completed'
    ? new Date().toISOString()
    : (updatedStatus !== 'completed' ? null : existing.completed_at);

  tasksQueries.updateTask(id, {
    title: title !== undefined ? title : existing.title,
    description: description !== undefined ? description : existing.description,
    status: updatedStatus,
    projectId: project_id !== undefined ? project_id : existing.project_id,
    assigneeId: assignee_id !== undefined ? assignee_id : existing.assignee_id,
    dueDate: due_date !== undefined ? due_date : existing.due_date,
    completedAt
  });
  return tasksQueries.findTaskById(id);
}

/**
 * @description Delete a task and its tag links, failing with 404 if it does not exist.
 * @param {number} id - ID of the task to delete.
 * @returns {{deleted: true}} A confirmation object.
 * @throws {Error} 404 if the task does not exist.
 */
function deleteTask(id) {
  if (tasksQueries.deleteTaskWithRelations(id) === 0) throw httpError(404, 'Task not found');
  return { deleted: true };
}

module.exports = { listTasks, createTask, getTask, updateTask, deleteTask };
