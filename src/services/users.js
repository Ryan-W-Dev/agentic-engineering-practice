const usersQueries = require('../db/queries/users');
const { sendEmail } = require('./email');
const { validateEmail, isNonEmptyString } = require('../utils/validation');
const { httpError } = require('../utils/http-error');

/**
 * @description List every user, newest first.
 * @returns {Array<object>} All user rows.
 */
function listUsers() {
  return usersQueries.listUsers();
}

/**
 * @description Validate and create a user, then send them a welcome email.
 * @param {object} data - The request body.
 * @param {string} data.name - Name of the user; required.
 * @param {string} data.email - Email address; required and must be valid and unused.
 * @returns {Promise<object>} Resolves with the new user row once the welcome email is sent.
 * @throws {Error} 400 if `name` or `email` is missing or the email is invalid.
 * @throws {Error} 409 if the email is already in use.
 */
async function createUser({ name, email }) {
  if (!name || !isNonEmptyString(name)) {
    throw httpError(400, 'name is required');
  }
  if (!email || !isNonEmptyString(email)) {
    throw httpError(400, 'email is required');
  }
  if (!validateEmail(email)) {
    throw httpError(400, 'Invalid email address');
  }

  let id;
  try {
    id = usersQueries.insertUser({ name, email });
  } catch (err) {
    if (err.message && err.message.includes('UNIQUE')) {
      throw httpError(409, 'email already exists');
    }
    throw err;
  }
  const user = usersQueries.findUserById(id);

  await sendEmail({
    to: user.email,
    subject: 'Welcome to Taskr!',
    body: `Hi ${user.name}, your account is ready. Start managing your tasks at taskr.io.`
  });

  return user;
}

/**
 * @description Fetch a user, failing with 404 if it does not exist.
 * @param {number} id - ID of the user.
 * @returns {object} The user row.
 * @throws {Error} 404 if the user does not exist.
 */
function getUser(id) {
  const user = usersQueries.findUserById(id);
  if (!user) throw httpError(404, 'User not found');
  return user;
}

/**
 * @description Apply a partial update to a user, keeping any field that is not provided.
 * @param {number} id - ID of the user to update.
 * @param {object} data - The request body; `name` and `email` are each optional.
 * @returns {object} The updated user row.
 * @throws {Error} 404 if the user does not exist.
 */
function updateUser(id, data) {
  const existing = usersQueries.findUserById(id);
  if (!existing) throw httpError(404, 'User not found');

  usersQueries.updateUser(id, {
    name: data.name !== undefined ? data.name : existing.name,
    email: data.email !== undefined ? data.email : existing.email
  });
  return usersQueries.findUserById(id);
}

/**
 * @description Delete a user, failing with 404 if it does not exist.
 * @param {number} id - ID of the user to delete.
 * @returns {{deleted: true}} A confirmation object.
 * @throws {Error} 404 if the user does not exist.
 */
function deleteUser(id) {
  if (usersQueries.deleteUser(id) === 0) throw httpError(404, 'User not found');
  return { deleted: true };
}

module.exports = { listUsers, createUser, getUser, updateUser, deleteUser };
