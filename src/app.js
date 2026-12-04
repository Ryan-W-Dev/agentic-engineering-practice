const express = require('express');
const { requestLogger } = require('./middleware/request-logger');
const { errorHandler } = require('./middleware/error-handler');
const { usersRouter } = require('./routes/users');
const { projectsRouter } = require('./routes/projects');
const { commentsRouter } = require('./routes/comments');
const { taskTagsRouter } = require('./routes/task-tags');
const { tasksRouter } = require('./routes/tasks');
const { tagsRouter } = require('./routes/tags');
const legacyRouter = require('../routes'); // TEMPORARY: removed once every resource is extracted

const app = express();

app.use(express.json());
app.use(requestLogger);

// These routes were defined here directly and never moved to routes.js
app.get('/', (req, res) => {
  res.json({ name: 'Taskr API', version: '1.0.0', docs: '/health' });
});

app.post('/webhooks/task-update', (req, res) => {
  // TODO: process webhook payload
  console.log('[WEBHOOK] Received:', req.body);
  res.json({ received: true });
});

app.use('/users', usersRouter);
app.use('/projects', projectsRouter);
app.use('/tasks/:id/comments', commentsRouter);
app.use('/tasks/:id/tags', taskTagsRouter);
app.use('/tasks', tasksRouter);
app.use('/tags', tagsRouter);
app.use(legacyRouter);
app.use(errorHandler);

module.exports = app;
