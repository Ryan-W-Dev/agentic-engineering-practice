const { db } = require('../connection');

/**
 * @description Fetch every user, newest first.
 * @returns {Array<object>} All user rows; empty if there are none.
 */
function listUsers() {
  return db.prepare('SELECT * FROM users ORDER BY created_at DESC').all();
}

/**
 * @description Fetch a single user by ID.
 * @param {number} id - ID of the user.
 * @returns {object|undefined} The user row, or `undefined` if no user has that ID.
 */
function findUserById(id) {
  return db.prepare('SELECT * FROM users WHERE id = ?').get(id);
}

/**
 * @description Insert a new user; throws a SQLite UNIQUE error if the email is taken.
 * @param {object} user - The user to insert.
 * @param {string} user.name - Name of the user.
 * @param {string} user.email - Email address of the user.
 * @returns {number|bigint} The row ID of the new user.
 */
function insertUser({ name, email }) {
  const result = db.prepare('INSERT INTO users (name, email) VALUES (?, ?)').run(name, email);
  return result.lastInsertRowid;
}

/**
 * @description Overwrite a user's name and email.
 * @param {number} id - ID of the user to update.
 * @param {object} fields - The new values; every field is written.
 * @param {string} fields.name - New name.
 * @param {string} fields.email - New email address.
 * @returns {void} Nothing; read the user again to see the result.
 */
function updateUser(id, { name, email }) {
  db.prepare('UPDATE users SET name = ?, email = ? WHERE id = ?').run(name, email, id);
}

/**
 * @description Delete a user by ID.
 * @param {number} id - ID of the user to delete.
 * @returns {number} The number of rows deleted: 1 if the user existed, otherwise 0.
 */
function deleteUser(id) {
  return db.prepare('DELETE FROM users WHERE id = ?').run(id).changes;
}

module.exports = { listUsers, findUserById, insertUser, updateUser, deleteUser };
