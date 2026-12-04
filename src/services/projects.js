const projectsQueries = require('../db/queries/projects');
const { isNonEmptyString } = require('../utils/validation');
const { httpError } = require('../utils/http-error');

function listProjects() {
  return projectsQueries.listProjects();
}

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

function getProject(id) {
  const project = projectsQueries.findProjectById(id);
  if (!project) throw httpError(404, 'Project not found');
  return { ...project, stats: getProjectStats(id) };
}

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

function deleteProject(id) {
  if (projectsQueries.deleteProject(id) === 0) throw httpError(404, 'Project not found');
  return { deleted: true };
}

module.exports = { listProjects, createProject, getProject, updateProject, deleteProject };
