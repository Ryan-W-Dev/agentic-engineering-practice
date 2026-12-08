const { db } = require('../connection');

/**
 * @description Fetch every project, newest first.
 * @returns {Array<object>} All project rows; empty if there are none.
 */
function listProjects() {
  return db.prepare('SELECT * FROM projects ORDER BY created_at DESC').all();
}

/**
 * @description Fetch a single project by ID.
 * @param {number} id - ID of the project.
 * @returns {object|undefined} The project row, or `undefined` if no project has that ID.
 */
function findProjectById(id) {
  return db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
}

/**
 * @description Insert a new project.
 * @param {object} project - The project to insert.
 * @param {string} project.name - Name of the project.
 * @param {string|null} project.description - Optional description.
 * @param {number|null} project.ownerId - Optional ID of the owning user.
 * @returns {number|bigint} The row ID of the new project.
 */
function insertProject({ name, description, ownerId }) {
  const result = db.prepare(
    'INSERT INTO projects (name, description, owner_id) VALUES (?, ?, ?)'
  ).run(name, description, ownerId);
  return result.lastInsertRowid;
}

/**
 * @description Overwrite a project's name, description and owner.
 * @param {number} id - ID of the project to update.
 * @param {object} fields - The new values; every field is written.
 * @param {string} fields.name - New name.
 * @param {string|null} fields.description - New description.
 * @param {number|null} fields.ownerId - New owner user ID.
 * @returns {void} Nothing; read the project again to see the result.
 */
function updateProject(id, { name, description, ownerId }) {
  db.prepare(
    'UPDATE projects SET name = ?, description = ?, owner_id = ? WHERE id = ?'
  ).run(name, description, ownerId, id);
}

/**
 * @description Delete a project by ID.
 * @param {number} id - ID of the project to delete.
 * @returns {number} The number of rows deleted: 1 if the project existed, otherwise 0.
 */
function deleteProject(id) {
  return db.prepare('DELETE FROM projects WHERE id = ?').run(id).changes;
}

/**
 * @description Count a project's tasks grouped by status.
 * @param {number} projectId - ID of the project.
 * @returns {Array<{status: string, count: number}>} One row per status that has at least one task.
 */
function countTasksByStatus(projectId) {
  return db.prepare(
    'SELECT status, COUNT(*) as count FROM tasks WHERE project_id = ? GROUP BY status'
  ).all(projectId);
}

module.exports = { listProjects, findProjectById, insertProject, updateProject, deleteProject, countTasksByStatus };
