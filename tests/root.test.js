process.env.NODE_ENV = 'test';

const request = require('supertest');
const app = require('../src/app');

describe('GET /', () => {
  test('describes the API and points to the health check', async () => {
    const res = await request(app).get('/');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ name: 'Taskr API', version: '1.0.0', docs: '/health' });
  });

  test('answers 404 for an unknown path', async () => {
    const res = await request(app).get('/does-not-exist');
    expect(res.status).toBe(404);
  });
});
