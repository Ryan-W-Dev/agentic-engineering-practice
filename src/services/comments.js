const commentsQueries = require('../db/queries/comments');
const tasksQueries = require('../db/queries/tasks');
const usersQueries = require('../db/queries/users');
const { isNonEmptyString } = require('../utils/validation');
const { httpError } = require('../utils/http-error');

function assertTaskExists(taskId) {
  if (!tasksQueries.findTaskById(taskId)) throw httpError(404, 'Task not found');
}

/**
 * @description List the comments on a task, failing with 404 if the task does not exist.
 * @param {number} taskId - ID of the task.
 * @returns {Array<object>} The task's comments, oldest first, each with a `user_name` field.
 * @throws {Error} 404 if the task does not exist.
 */
function listComments(taskId) {
  assertTaskExists(taskId);
  return commentsQueries.listCommentsForTask(taskId);
}

/**
 * @description Validate and add a comment to a task, returning the stored comment with its author name.
 * @param {number} taskId - ID of the task to comment on.
 * @param {object} data - The request body.
 * @param {number|string} data.user_id - ID of the commenting user.
 * @param {string} data.body - Text of the comment.
 * @returns {object} The new comment row with a `user_name` field.
 * @throws {Error} 404 if the task does not exist.
 * @throws {Error} 400 if `body` or `user_id` is missing, or the user does not exist.
 */
function addComment(taskId, { user_id, body }) {
  assertTaskExists(taskId);

  if (!body || !isNonEmptyString(body)) {
    throw httpError(400, 'body is required');
  }
  if (!user_id) {
    throw httpError(400, 'user_id is required');
  }
  if (!usersQueries.findUserById(parseInt(user_id))) {
    throw httpError(400, 'user not found');
  }

  const id = commentsQueries.insertComment({ taskId, userId: parseInt(user_id), body });
  return commentsQueries.findCommentWithAuthor(id);
}

module.exports = { listComments, addComment };
