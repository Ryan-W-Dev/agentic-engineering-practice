process.env.NODE_ENV = 'test';

const request = require('supertest');
const app = require('../src/app');

describe('POST /webhooks/task-update', () => {
  test('acknowledges a task update notification', async () => {
    const res = await request(app)
      .post('/webhooks/task-update')
      .send({ task_id: 1, status: 'completed' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ received: true });
  });

  test('acknowledges a notification with no body', async () => {
    const res = await request(app).post('/webhooks/task-update');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ received: true });
  });

  test('answers 404 for GET, which the webhook does not support', async () => {
    const res = await request(app).get('/webhooks/task-update');
    expect(res.status).toBe(404);
  });
});
