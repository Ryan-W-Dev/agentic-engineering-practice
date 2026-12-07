const projectsQueries = require('../db/queries/projects');
const { isNonEmptyString } = require('../utils/validation');
const { httpError } = require('../utils/http-error');

/**
 * @description List every project, newest first.
 * @returns {Array<object>} All project rows.
 */
function listProjects() {
  return projectsQueries.listProjects();
}

/**
 * @description Validate and create a project, returning the stored row.
 * @param {object} data - The request body.
 * @param {string} data.name - Name of the project; required.
 * @param {string} [data.description] - Optional description.
 * @param {number} [data.owner_id] - Optional ID of the owning user (not checked for existence).
 * @returns {object} The new project row.
 * @throws {Error} 400 if `name` is missing or blank.
 */
function createProject({ name, description, owner_id }) {
  if (!name || !isNonEmptyString(name)) {
    throw httpError(400, 'name is required');
  }
  const id = projectsQueries.insertProject({
    name,
    description: description || null,
    ownerId: owner_id || null
  });
  return projectsQueries.findProjectById(id);
}

function getProjectStats(projectId) {
  const stats = { total: 0, active: 0, completed: 0, archived: 0 };
  for (const row of projectsQueries.countTasksByStatus(projectId)) {
    stats[row.status] = row.count;
    stats.total += row.count;
  }
  return stats;
}

/**
 * @description Fetch a project with task counts per status, failing with 404 if it does not exist.
 * @param {number} id - ID of the project.
 * @returns {object} The project row plus a `stats` object with `total`, `active`, `completed` and `archived` counts.
 * @throws {Error} 404 if the project does not exist.
 */
function getProject(id) {
  const project = projectsQueries.findProjectById(id);
  if (!project) throw httpError(404, 'Project not found');
  return { ...project, stats: getProjectStats(id) };
}

/**
 * @description Apply a partial update to a project, keeping any field that is not provided.
 * @param {number} id - ID of the project to update.
 * @param {object} data - The request body; `name`, `description` and `owner_id` are each optional.
 * @returns {object} The updated project row.
 * @throws {Error} 404 if the project does not exist.
 */
function updateProject(id, data) {
  const existing = projectsQueries.findProjectById(id);
  if (!existing) throw httpError(404, 'Project not found');

  projectsQueries.updateProject(id, {
    name: data.name !== undefined ? data.name : existing.name,
    description: data.description !== undefined ? data.description : existing.description,
    ownerId: data.owner_id !== undefined ? data.owner_id : existing.owner_id
  });
  return projectsQueries.findProjectById(id);
}

/**
 * @description Delete a project, failing with 404 if it does not exist.
 * @param {number} id - ID of the project to delete.
 * @returns {{deleted: true}} A confirmation object.
 * @throws {Error} 404 if the project does not exist.
 */
function deleteProject(id) {
  if (projectsQueries.deleteProject(id) === 0) throw httpError(404, 'Project not found');
  return { deleted: true };
}

module.exports = { listProjects, createProject, getProject, updateProject, deleteProject };
