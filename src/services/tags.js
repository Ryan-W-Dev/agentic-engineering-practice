const tagsQueries = require('../db/queries/tags');
const tasksQueries = require('../db/queries/tasks');
const { isNonEmptyString } = require('../utils/validation');
const { httpError } = require('../utils/http-error');

function isUniqueViolation(err) {
  return Boolean(err.message && err.message.includes('UNIQUE'));
}

function listTags() {
  return tagsQueries.listTags();
}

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

function removeTagFromTask(taskId, tagId) {
  if (tagsQueries.deleteTaskTag(taskId, tagId) === 0) {
    throw httpError(404, 'Tag not applied to this task');
  }
  return { deleted: true };
}

module.exports = { listTags, createTag, applyTagToTask, removeTagFromTask };
