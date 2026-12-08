const { db } = require('../connection');

/**
 * @description Fetch every comment on a task, oldest first, each joined with its author's name.
 * @param {number} taskId - ID of the task whose comments to list.
 * @returns {Array<object>} Comment rows, each with an extra `user_name` field; empty if there are none.
 */
function listCommentsForTask(taskId) {
  return db.prepare(
    'SELECT c.*, u.name as user_name FROM comments c JOIN users u ON u.id = c.user_id WHERE c.task_id = ? ORDER BY c.created_at ASC'
  ).all(taskId);
}

/**
 * @description Fetch a single comment by ID, joined with its author's name.
 * @param {number} id - ID of the comment.
 * @returns {object|undefined} The comment row with a `user_name` field, or `undefined` if no comment has that ID.
 */
function findCommentWithAuthor(id) {
  return db.prepare(
    'SELECT c.*, u.name as user_name FROM comments c JOIN users u ON u.id = c.user_id WHERE c.id = ?'
  ).get(id);
}

/**
 * @description Insert a new comment on a task.
 * @param {object} comment - The comment to insert.
 * @param {number} comment.taskId - ID of the task being commented on.
 * @param {number} comment.userId - ID of the user writing the comment.
 * @param {string} comment.body - Text of the comment.
 * @returns {number|bigint} The row ID of the new comment.
 */
function insertComment({ taskId, userId, body }) {
  const result = db.prepare(
    'INSERT INTO comments (task_id, user_id, body) VALUES (?, ?, ?)'
  ).run(taskId, userId, body);
  return result.lastInsertRowid;
}

/**
 * @description Delete every comment on a task.
 * @param {number} taskId - ID of the task whose comments to delete.
 * @returns {number} The number of comments deleted.
 */
function deleteCommentsForTask(taskId) {
  return db.prepare('DELETE FROM comments WHERE task_id = ?').run(taskId).changes;
}

module.exports = { listCommentsForTask, findCommentWithAuthor, insertComment, deleteCommentsForTask };
