const express = require('express');
const { requestLogger } = require('./middleware/request-logger');
const { errorHandler } = require('./middleware/error-handler');
const { rootRouter } = require('./routes/root');
const { webhooksRouter } = require('./routes/webhooks');
const { healthRouter } = require('./routes/health');
const { usersRouter } = require('./routes/users');
const { projectsRouter } = require('./routes/projects');
const { commentsRouter } = require('./routes/comments');
const { taskTagsRouter } = require('./routes/task-tags');
const { tasksRouter } = require('./routes/tasks');
const { tagsRouter } = require('./routes/tags');

const app = express();

app.use(express.json());
app.use(requestLogger);

app.use('/', rootRouter);
app.use('/webhooks', webhooksRouter);
app.use('/health', healthRouter);
app.use('/users', usersRouter);
app.use('/projects', projectsRouter);
app.use('/tasks/:id/comments', commentsRouter);
app.use('/tasks/:id/tags', taskTagsRouter);
app.use('/tasks', tasksRouter);
app.use('/tags', tagsRouter);

app.use(errorHandler); // always last

module.exports = app;
