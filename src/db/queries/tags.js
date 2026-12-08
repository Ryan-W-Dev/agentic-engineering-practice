const { db } = require('../connection');

/**
 * @description Fetch every tag, sorted by name.
 * @returns {Array<object>} All tag rows; empty if there are none.
 */
function listTags() {
  return db.prepare('SELECT * FROM tags ORDER BY name ASC').all();
}

/**
 * @description Fetch a single tag by ID.
 * @param {number} id - ID of the tag.
 * @returns {object|undefined} The tag row, or `undefined` if no tag has that ID.
 */
function findTagById(id) {
  return db.prepare('SELECT * FROM tags WHERE id = ?').get(id);
}

/**
 * @description Insert a new tag; throws a SQLite UNIQUE error if the name is taken.
 * @param {string} name - Name of the tag, already normalised by the caller.
 * @returns {number|bigint} The row ID of the new tag.
 */
function insertTag(name) {
  return db.prepare('INSERT INTO tags (name) VALUES (?)').run(name).lastInsertRowid;
}

/**
 * @description Fetch every tag applied to a task.
 * @param {number} taskId - ID of the task.
 * @returns {Array<object>} Tag rows applied to the task; empty if there are none.
 */
function listTagsForTask(taskId) {
  return db.prepare(
    'SELECT t.* FROM tags t JOIN task_tags tt ON tt.tag_id = t.id WHERE tt.task_id = ?'
  ).all(taskId);
}

/**
 * @description Fetch the tags applied to several tasks in one statement, sorted by tag name; the IDs are bound as a single JSON array, so any number of tasks is safe.
 * @param {number[]} taskIds - IDs of the tasks.
 * @returns {Array<{task_id: number, id: number, name: string}>} One row per applied tag with the task it belongs to; empty if `taskIds` is empty or none are tagged.
 */
function listTagsForTasks(taskIds) {
  if (taskIds.length === 0) return [];
  return db.prepare(
    'SELECT tt.task_id, t.id, t.name FROM tags t JOIN task_tags tt ON tt.tag_id = t.id WHERE tt.task_id IN (SELECT value FROM json_each(?)) ORDER BY t.name ASC'
  ).all(JSON.stringify(taskIds));
}

/**
 * @description Apply a tag to a task; throws a SQLite UNIQUE error if it is already applied.
 * @param {number} taskId - ID of the task.
 * @param {number} tagId - ID of the tag to apply.
 * @returns {void} Nothing.
 */
function insertTaskTag(taskId, tagId) {
  db.prepare('INSERT INTO task_tags (task_id, tag_id) VALUES (?, ?)').run(taskId, tagId);
}

/**
 * @description Remove a tag from a task.
 * @param {number} taskId - ID of the task.
 * @param {number} tagId - ID of the tag to remove.
 * @returns {number} The number of rows deleted: 1 if the tag was applied, otherwise 0.
 */
function deleteTaskTag(taskId, tagId) {
  return db.prepare('DELETE FROM task_tags WHERE task_id = ? AND tag_id = ?').run(taskId, tagId).changes;
}

/**
 * @description Remove every tag link from a task; the tags themselves are kept.
 * @param {number} taskId - ID of the task.
 * @returns {number} The number of tag links deleted; 0 if the task had none.
 */
function deleteTaskTagsForTask(taskId) {
  return db.prepare('DELETE FROM task_tags WHERE task_id = ?').run(taskId).changes;
}

module.exports = { listTags, findTagById, insertTag, listTagsForTask, listTagsForTasks, insertTaskTag, deleteTaskTag, deleteTaskTagsForTask };
