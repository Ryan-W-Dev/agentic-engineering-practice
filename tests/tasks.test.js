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
  db.prepare('INSERT INTO users (id, name, email) VALUES (1, ?, ?)').run('Test User', 'test@example.com');
  db.prepare('INSERT INTO projects (id, name) VALUES (1, ?)').run('Test Project');
});

describe('GET /tasks', () => {
  test('returns empty array when no tasks', async () => {
    const res = await request(app).get('/tasks');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  test('includes each task\'s tags sorted by name, and an empty list for untagged tasks', async () => {
    db.prepare("INSERT INTO tasks (id, title) VALUES (1, 'Tagged'), (2, 'Untagged')").run();
    db.prepare("INSERT INTO tags (id, name) VALUES (1, 'urgent'), (2, 'backend')").run();
    db.prepare('INSERT INTO task_tags (task_id, tag_id) VALUES (1, 1), (1, 2)').run();

    const res = await request(app).get('/tasks');
    expect(res.status).toBe(200);
    const byId = Object.fromEntries(res.body.map(t => [t.id, t]));
    expect(byId[1].tags).toEqual([{ id: 2, name: 'backend' }, { id: 1, name: 'urgent' }]);
    expect(byId[2].tags).toEqual([]);
  });

  test('returns every task with its tags when page_size is -1, even for a very large table', async () => {
    db.exec(`
      WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 33000)
      INSERT INTO tasks (id, title) SELECT i, 'Task ' || i FROM n;
    `);
    db.prepare("INSERT INTO tags (id, name) VALUES (1, 'urgent')").run();
    db.prepare('INSERT INTO task_tags (task_id, tag_id) VALUES (33000, 1)').run();

    const res = await request(app).get('/tasks?page_size=-1');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(33000);
    expect(res.body.find(t => t.id === 33000).tags).toEqual([{ id: 1, name: 'urgent' }]);
    expect(res.body.find(t => t.id === 1).tags).toEqual([]);
  });

  test('returns all tasks', async () => {
    db.prepare("INSERT INTO tasks (title, status) VALUES ('Task A', 'active')").run();
    db.prepare("INSERT INTO tasks (title, status) VALUES ('Task B', 'completed')").run();
    const res = await request(app).get('/tasks');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
  });

  test('filters by ?status=active', async () => {
    db.prepare("INSERT INTO tasks (title, status) VALUES ('Active Task', 'active')").run();
    db.prepare("INSERT INTO tasks (title, status) VALUES ('Done Task', 'completed')").run();
    const res = await request(app).get('/tasks?status=active');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].title).toBe('Active Task');
  });

  test('filters by ?status=completed', async () => {
    db.prepare("INSERT INTO tasks (title, status) VALUES ('Active Task', 'active')").run();
    db.prepare("INSERT INTO tasks (title, status) VALUES ('Done Task', 'completed')").run();
    const res = await request(app).get('/tasks?status=completed');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].title).toBe('Done Task');
  });

  test('returns 400 for invalid status value', async () => {
    const res = await request(app).get('/tasks?status=invalid');
    expect(res.status).toBe(400);
  });
});

describe('POST /tasks', () => {
  test('creates a task with valid data', async () => {
    const res = await request(app)
      .post('/tasks')
      .send({ title: 'New Task', description: 'Do the thing' });
    expect(res.status).toBe(201);
    expect(res.body.title).toBe('New Task');
    expect(res.body.status).toBe('active');
    expect(res.body.id).toBeDefined();
  });

  test('creates a task assigned to a project', async () => {
    const res = await request(app)
      .post('/tasks')
      .send({ title: 'Project Task', project_id: 1 });
    expect(res.status).toBe(201);
    expect(res.body.project_id).toBe(1);
  });

  test('returns 400 when title is missing', async () => {
    const res = await request(app)
      .post('/tasks')
      .send({ description: 'No title here' });
    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
  });

  test('returns 400 when title is empty string', async () => {
    const res = await request(app)
      .post('/tasks')
      .send({ title: '   ' });
    expect(res.status).toBe(400);
  });
});

describe('GET /tasks/:id', () => {
  test('returns task by id', async () => {
    const result = db.prepare("INSERT INTO tasks (title) VALUES ('Find Me')").run();
    const res = await request(app).get(`/tasks/${result.lastInsertRowid}`);
    expect(res.status).toBe(200);
    expect(res.body.title).toBe('Find Me');
    expect(res.body.tags).toBeDefined();
    expect(res.body.comments).toBeDefined();
  });

  test('returns 404 for unknown id', async () => {
    const res = await request(app).get('/tasks/99999');
    expect(res.status).toBe(404);
  });
});

describe('PUT /tasks/:id', () => {
  test('updates task status to completed', async () => {
    const result = db.prepare("INSERT INTO tasks (title, status) VALUES ('Update Me', 'active')").run();
    const taskId = result.lastInsertRowid;
    const res = await request(app)
      .put(`/tasks/${taskId}`)
      .send({ status: 'completed' });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('completed');
    expect(res.body.completed_at).not.toBeNull();
  });

  test('updates task title', async () => {
    const result = db.prepare("INSERT INTO tasks (title) VALUES ('Old Title')").run();
    const taskId = result.lastInsertRowid;
    const res = await request(app)
      .put(`/tasks/${taskId}`)
      .send({ title: 'New Title' });
    expect(res.status).toBe(200);
    expect(res.body.title).toBe('New Title');
  });

  test('returns 404 for unknown id', async () => {
    const res = await request(app).put('/tasks/99999').send({ title: 'Ghost' });
    expect(res.status).toBe(404);
  });

  test('returns 400 for invalid status', async () => {
    const result = db.prepare("INSERT INTO tasks (title) VALUES ('Status Test')").run();
    const res = await request(app)
      .put(`/tasks/${result.lastInsertRowid}`)
      .send({ status: 'bogus' });
    expect(res.status).toBe(400);
  });
});

describe('DELETE /tasks/:id', () => {
  test('deletes a task', async () => {
    const result = db.prepare("INSERT INTO tasks (title) VALUES ('Delete Me')").run();
    const taskId = result.lastInsertRowid;
    const res = await request(app).delete(`/tasks/${taskId}`);
    expect(res.status).toBe(200);
    expect(res.body.deleted).toBe(true);

    const check = await request(app).get(`/tasks/${taskId}`);
    expect(check.status).toBe(404);
  });

  test('returns 404 when task does not exist', async () => {
    const res = await request(app).delete('/tasks/99999');
    expect(res.status).toBe(404);
  });

  test('deletes a task that has tags and leaves the tags themselves', async () => {
    db.prepare("INSERT INTO tasks (id, title) VALUES (1, 'Tagged')").run();
    db.prepare("INSERT INTO tags (id, name) VALUES (1, 'urgent')").run();
    db.prepare('INSERT INTO task_tags (task_id, tag_id) VALUES (1, 1)').run();

    const res = await request(app).delete('/tasks/1');
    expect(res.status).toBe(200);
    expect(res.body.deleted).toBe(true);
    expect((await request(app).get('/tasks/1')).status).toBe(404);
    expect(db.prepare('SELECT COUNT(*) AS n FROM task_tags').get().n).toBe(0);
    expect((await request(app).get('/tags')).body.map(t => t.name)).toEqual(['urgent']);
  });

  test('deletes a task that has comments, along with its comments', async () => {
    db.prepare("INSERT INTO tasks (id, title) VALUES (1, 'Commented'), (2, 'Other')").run();
    db.prepare("INSERT INTO comments (task_id, user_id, body) VALUES (1, 1, 'goes with the task'), (2, 1, 'stays')").run();

    const res = await request(app).delete('/tasks/1');
    expect(res.status).toBe(200);
    expect(res.body.deleted).toBe(true);
    expect((await request(app).get('/tasks/1')).status).toBe(404);
    expect(db.prepare('SELECT COUNT(*) AS n FROM comments WHERE task_id = 1').get().n).toBe(0);

    const other = await request(app).get('/tasks/2');
    expect(other.body.comments.map(c => c.body)).toEqual(['stays']);
    expect((await request(app).get('/users/1')).status).toBe(200);
  });

  test('deletes a task that has both tags and comments', async () => {
    db.prepare("INSERT INTO tasks (id, title) VALUES (1, 'Tagged and commented')").run();
    db.prepare("INSERT INTO tags (id, name) VALUES (1, 'urgent')").run();
    db.prepare('INSERT INTO task_tags (task_id, tag_id) VALUES (1, 1)').run();
    db.prepare("INSERT INTO comments (task_id, user_id, body) VALUES (1, 1, 'goes with the task')").run();

    const res = await request(app).delete('/tasks/1');
    expect(res.status).toBe(200);
    expect((await request(app).get('/tasks/1')).status).toBe(404);
    expect(db.prepare('SELECT COUNT(*) AS n FROM task_tags').get().n).toBe(0);
    expect(db.prepare('SELECT COUNT(*) AS n FROM comments').get().n).toBe(0);
  });
});

describe('GET /tasks?tag=', () => {
  beforeEach(() => {
    db.prepare("INSERT INTO tasks (id, title, status) VALUES (1, 'A', 'active'), (2, 'B', 'completed'), (3, 'C', 'active')").run();
    db.prepare("INSERT INTO tags (id, name) VALUES (1, 'urgent'), (2, 'backend'), (3, 'unused')").run();
    db.prepare('INSERT INTO task_tags (task_id, tag_id) VALUES (1, 1), (1, 2), (2, 1), (3, 2)').run();
  });
  const ids = res => res.body.map(t => t.id).sort();

  test('returns only tasks carrying the tag, with all of their tags', async () => {
    const res = await request(app).get('/tasks?tag=urgent');
    expect(res.status).toBe(200);
    expect(ids(res)).toEqual([1, 2]);
    const task1 = res.body.find(t => t.id === 1);
    expect(task1.tags.map(t => t.name)).toEqual(['backend', 'urgent']);
    const task2 = res.body.find(t => t.id === 2);
    expect(task2.tags.map(t => t.name)).toEqual(['urgent']);
  });

  test('ignores case and surrounding whitespace in the tag', async () => {
    const res = await request(app).get('/tasks?tag=%20URGENT%20');
    expect(res.status).toBe(200);
    expect(ids(res)).toEqual([1, 2]);
  });

  test('combines the tag with the status filter', async () => {
    const res = await request(app).get('/tasks?tag=urgent&status=active');
    expect(res.status).toBe(200);
    expect(ids(res)).toEqual([1]);
  });

  test('pages through the filtered tasks', async () => {
    const first = await request(app).get('/tasks?tag=urgent&page_size=1&page=1');
    const second = await request(app).get('/tasks?tag=urgent&page_size=1&page=2');
    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(first.body).toHaveLength(1);
    expect(second.body).toHaveLength(1);
    expect([first.body[0].id, second.body[0].id].sort()).toEqual([1, 2]);
  });

  test('returns an empty list for a tag that does not exist', async () => {
    const res = await request(app).get('/tasks?tag=nope');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  test('returns an empty list for a tag no task carries', async () => {
    const res = await request(app).get('/tasks?tag=unused');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  test('treats a tag containing SQL as a plain name', async () => {
    const res = await request(app).get('/tasks?tag=' + encodeURIComponent("' OR 1=1 --"));
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  test('ignores a blank tag', async () => {
    for (const url of ['/tasks?tag=%20%20', '/tasks?tag=']) {
      const res = await request(app).get(url);
      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(3);
    }
  });

  test('rejects a tag given more than once', async () => {
    const res = await request(app).get('/tasks?tag=urgent&tag=backend');
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('tag must be a single tag name');
  });
});
