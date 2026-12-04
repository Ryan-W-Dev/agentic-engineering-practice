process.env.NODE_ENV = 'test';

const request = require('supertest');
const app = require('../src/app');
const { db } = require('../src/db/connection');
const { createSchema } = require('../src/db/schema');

beforeAll(() => {
  createSchema(db);
});

beforeEach(() => {
  db.exec('DELETE FROM task_tags; DELETE FROM comments; DELETE FROM tasks; DELETE FROM projects; DELETE FROM users; DELETE FROM tags;');
  db.prepare('INSERT INTO users (id, name, email) VALUES (1, ?, ?)').run('Commenter', 'commenter@test.com');
  db.prepare("INSERT INTO tasks (id, title) VALUES (1, 'Discuss me')").run();
});

describe('GET /tasks/:id/comments', () => {
  test('lists comments on a task oldest first, with the author name', async () => {
    db.prepare("INSERT INTO comments (task_id, user_id, body, created_at) VALUES (1, 1, 'second', '2024-01-02 00:00:00')").run();
    db.prepare("INSERT INTO comments (task_id, user_id, body, created_at) VALUES (1, 1, 'first', '2024-01-01 00:00:00')").run();

    const res = await request(app).get('/tasks/1/comments');
    expect(res.status).toBe(200);
    expect(res.body.map(c => c.body)).toEqual(['first', 'second']);
    expect(res.body[0].user_name).toBe('Commenter');
  });

  test('returns an empty list when the task has no comments', async () => {
    const res = await request(app).get('/tasks/1/comments');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  test('returns 404 when the task does not exist', async () => {
    const res = await request(app).get('/tasks/99999/comments');
    expect(res.status).toBe(404);
    expect(res.body.error).toBe('Task not found');
  });
});

describe('POST /tasks/:id/comments', () => {
  test('adds a comment to a task and returns it with the author name', async () => {
    const res = await request(app)
      .post('/tasks/1/comments')
      .send({ user_id: 1, body: 'Looks good' });
    expect(res.status).toBe(201);
    expect(res.body.body).toBe('Looks good');
    expect(res.body.task_id).toBe(1);
    expect(res.body.user_id).toBe(1);
    expect(res.body.user_name).toBe('Commenter');
  });

  test('returns 404 when the task does not exist', async () => {
    const res = await request(app)
      .post('/tasks/99999/comments')
      .send({ user_id: 1, body: 'Hello?' });
    expect(res.status).toBe(404);
    expect(res.body.error).toBe('Task not found');
  });

  test('rejects a comment without a body', async () => {
    const res = await request(app)
      .post('/tasks/1/comments')
      .send({ user_id: 1, body: '   ' });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('body is required');
  });

  test('rejects a comment without an author', async () => {
    const res = await request(app)
      .post('/tasks/1/comments')
      .send({ body: 'Anonymous' });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('user_id is required');
  });

  test('rejects a comment from a user who does not exist', async () => {
    const res = await request(app)
      .post('/tasks/1/comments')
      .send({ user_id: 99999, body: 'Ghost comment' });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('user not found');

    const check = await request(app).get('/tasks/1/comments');
    expect(check.body).toEqual([]);
  });
});
