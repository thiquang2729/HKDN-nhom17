import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import { parseDto } from './shared/http/validate.js';
import { z } from 'zod';

const app = createApp({ webOrigin: 'http://localhost:5173', checkDatabase: async () => {} });
describe('foundation', () => {
  it('serves the full existing OpenAPI contract', async () => {
    const response = await request(app).get('/api/openapi.json');
    expect(response.status).toBe(200);
    expect(response.body.openapi).toBe('3.1.0');
    expect(response.body.servers).toEqual([{ url: '/api/v1' }]);
    expect(response.body.paths['/auth/sessions'].post.operationId).toBe('createSession');
    expect(Object.keys(response.body.paths).length).toBeGreaterThan(50);
  });
  it('serves Swagger UI and its local initialization script', async () => {
    const response = await request(app).get('/api/docs/');
    expect(response.status).toBe(200);
    expect(response.type).toBe('text/html');
    expect(response.text).toContain('HKDN — API reference');
    const init = await request(app).get('/api/docs/swagger-ui-init.js');
    expect(init.status).toBe(200);
    expect(init.text).toContain('createSession');
    expect(init.text).toContain('"persistAuthorization": false');
  });
  it('serves liveness with request ID', async () => {
    const response = await request(app).get('/health/live');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
    expect(response.headers['x-request-id']).toBeTruthy();
  });
  it('checks database readiness', async () => {
    expect((await request(app).get('/health/ready')).status).toBe(200);
    const unavailable = createApp({ webOrigin: 'http://localhost:5173', checkDatabase: async () => { throw new Error('offline'); } });
    expect((await request(unavailable).get('/health/ready')).status).toBe(503);
  });
  it('returns contract-shaped errors without internal details', async () => {
    const response = await request(app).get('/api/v1/unknown');
    expect(response.status).toBe(404);
    expect(response.type).toBe('application/problem+json');
    expect(response.body.code).toBe('NOT_FOUND');
    expect(response.body.requestId).toBeTruthy();
  });
  it('rejects malformed JSON', async () => {
    expect((await request(app).post('/api/v1/unknown').set('Content-Type', 'application/json').send('{')).status).toBe(400);
  });
  it('validates DTOs and rejects unexpected fields', () => {
    const schema = z.strictObject({ name: z.string().min(1) });
    expect(parseDto(schema, { name: 'HKDN' })).toEqual({ name: 'HKDN' });
    expect(() => parseDto(schema, { name: 'HKDN', role: 'admin' })).toThrow('Invalid request data');
  });
});
