process.env.NODE_ENV = 'test';

const request = require('supertest');
const app = require('../src/app');

describe('GET /health', () => {
  test('reports that the service is up, with the current time', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(Number.isNaN(Date.parse(res.body.timestamp))).toBe(false);
  });

  test('answers 404 for methods other than GET', async () => {
    const res = await request(app).post('/health');
    expect(res.status).toBe(404);
  });
});
