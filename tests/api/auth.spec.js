// tests/api/auth.spec.js
import { test, expect } from '../../fixtures/apiClient.js';
import { assertHasKeys, schemas } from '../../utils/apiSchemas.js';

test.describe('Auth API', () => {

  test('POST /auth/login — returns tokens with valid credentials', { tag: ['@smoke', '@api'] }, async ({ apiClient }) => {
    const res = await apiClient.post('/auth/login', {
      username: 'emilys',
      password: 'emilyspass',
      expiresInMins: 30,
    });

    expect(res.status()).toBe(200);
    const body = await res.json();
    assertHasKeys(body, schemas.loginSuccess);
    expect(typeof body.accessToken).toBe('string');
    expect(body.accessToken.length).toBeGreaterThan(0);
    expect(typeof body.refreshToken).toBe('string');
  });

  test('POST /auth/login — response includes user identity fields', { tag: ['@regression', '@api'] }, async ({ apiClient }) => {
    const res = await apiClient.post('/auth/login', {
      username: 'emilys',
      password: 'emilyspass',
    });

    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.username).toBe('emilys');
    expect(body.email).toMatch(/@/);
    expect(typeof body.id).toBe('number');
  });

  test('POST /auth/login — returns 400 with invalid credentials', { tag: ['@regression', '@api'] }, async ({ apiClient }) => {
    const res = await apiClient.post('/auth/login', {
      username: 'invaliduser',
      password: 'wrongpassword',
    });

    expect(res.status()).toBe(400);
    const body = await res.json();
    expect(body).toHaveProperty('message');
  });

  test('POST /auth/login — returns 400 with missing password', { tag: ['@api'] }, async ({ apiClient }) => {
    const res = await apiClient.post('/auth/login', {
      username: 'emilys',
    });

    expect(res.status()).toBe(400);
    const body = await res.json();
    expect(body).toHaveProperty('message');
  });

  test('GET /auth/me — returns current user with valid token', { tag: ['@api'] }, async ({ apiClient }) => {
    const loginRes = await apiClient.post('/auth/login', {
      username: 'emilys',
      password: 'emilyspass',
    });
    const { accessToken } = await loginRes.json();

    const meRes = await apiClient.get('/auth/me', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    expect(meRes.status()).toBe(200);
    const body = await meRes.json();
    expect(body.username).toBe('emilys');
  });
});
