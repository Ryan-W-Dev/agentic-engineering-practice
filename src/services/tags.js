const tagsQueries = require('../db/queries/tags');
const tasksQueries = require('../db/queries/tasks');
const { isNonEmptyString } = require('../utils/validation');
const { httpError } = require('../utils/http-error');

function isUniqueViolation(err) {
  return Boolean(err.message && err.message.includes('UNIQUE'));
}

/**
 * @description List every tag, sorted by name.
 * @returns {Array<object>} All tag rows.
 */
function listTags() {
  return tagsQueries.listTags();
}

/**
 * @description Validate and create a tag, storing its name lowercased and trimmed.
 * @param {object} data - The request body.
 * @param {string} data.name - Name of the tag; required.
 * @returns {object} The new tag row.
 * @throws {Error} 400 if `name` is missing or blank.
 * @throws {Error} 409 if a tag with that name already exists.
 */
function createTag({ name }) {
  if (!name || !isNonEmptyString(name)) {
    throw httpError(400, 'name is required');
  }
  try {
    const id = tagsQueries.insertTag(name.toLowerCase().trim());
    return tagsQueries.findTagById(id);
  } catch (err) {
    if (isUniqueViolation(err)) throw httpError(409, 'tag already exists');
    throw err;
  }
}

/**
 * @description Apply an existing tag to an existing task.
 * @param {number} taskId - ID of the task.
 * @param {object} data - The request body.
 * @param {number|string} data.tag_id - ID of the tag to apply.
 * @returns {{task_id: number, tag_id: number}} The task and tag IDs that were linked.
 * @throws {Error} 404 if the task or tag does not exist.
 * @throws {Error} 400 if `tag_id` is missing.
 * @throws {Error} 409 if the tag is already applied.
 */
function applyTagToTask(taskId, { tag_id }) {
  if (!tasksQueries.findTaskById(taskId)) throw httpError(404, 'Task not found');
  if (!tag_id) throw httpError(400, 'tag_id is required');

  const tagId = parseInt(tag_id);
  if (!tagsQueries.findTagById(tagId)) throw httpError(404, 'Tag not found');

  try {
    tagsQueries.insertTaskTag(taskId, tagId);
  } catch (err) {
    if (isUniqueViolation(err)) throw httpError(409, 'tag already applied to this task');
    throw err;
  }
  return { task_id: taskId, tag_id: tagId };
}

/**
 * @description Remove a tag from a task, failing with 404 if it was not applied.
 * @param {number} taskId - ID of the task.
 * @param {number} tagId - ID of the tag to remove.
 * @returns {{deleted: true}} A confirmation object.
 * @throws {Error} 404 if the tag is not applied to the task.
 */
function removeTagFromTask(taskId, tagId) {
  if (tagsQueries.deleteTaskTag(taskId, tagId) === 0) {
    throw httpError(404, 'Tag not applied to this task');
  }
  return { deleted: true };
}

module.exports = { listTags, createTag, applyTagToTask, removeTagFromTask };
