const usersQueries = require('../db/queries/users');
const { sendEmail } = require('./email');
const { validateEmail, isNonEmptyString } = require('../utils/validation');
const { httpError } = require('../utils/http-error');

function listUsers() {
  return usersQueries.listUsers();
}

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

function getUser(id) {
  const user = usersQueries.findUserById(id);
  if (!user) throw httpError(404, 'User not found');
  return user;
}

function updateUser(id, data) {
  const existing = usersQueries.findUserById(id);
  if (!existing) throw httpError(404, 'User not found');

  usersQueries.updateUser(id, {
    name: data.name !== undefined ? data.name : existing.name,
    email: data.email !== undefined ? data.email : existing.email
  });
  return usersQueries.findUserById(id);
}

function deleteUser(id) {
  if (usersQueries.deleteUser(id) === 0) throw httpError(404, 'User not found');
  return { deleted: true };
}

module.exports = { listUsers, createUser, getUser, updateUser, deleteUser };
