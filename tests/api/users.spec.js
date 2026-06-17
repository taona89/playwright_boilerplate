// tests/api/users.spec.js
import { test, expect } from '../../fixtures/apiClient.js';
import { assertHasKeys, schemas } from '../../utils/apiSchemas.js';

test.describe('Users API', () => {

  test('GET /users — returns paginated user list', { tag: ['@smoke', '@api'] }, async ({ apiClient }) => {
    const res = await apiClient.get('/users?limit=5');

    expect(res.status()).toBe(200);
    const body = await res.json();
    assertHasKeys(body, schemas.userList);
    expect(body.users).toBeInstanceOf(Array);
    expect(body.users.length).toBeGreaterThan(0);
    expect(typeof body.total).toBe('number');
  });

  test('GET /users — skip param returns different users', { tag: ['@api'] }, async ({ apiClient }) => {
    const [res1, res2] = await Promise.all([
      apiClient.get('/users?limit=5&skip=0'),
      apiClient.get('/users?limit=5&skip=5'),
    ]);

    expect(res1.status()).toBe(200);
    expect(res2.status()).toBe(200);

    const [body1, body2] = await Promise.all([res1.json(), res2.json()]);
    const ids1 = body1.users.map(u => u.id);
    const ids2 = body2.users.map(u => u.id);
    expect(ids1).not.toEqual(ids2);
  });

  test('GET /users/:id — returns a single user', { tag: ['@smoke', '@api'] }, async ({ apiClient }) => {
    const res = await apiClient.get('/users/1');

    expect(res.status()).toBe(200);
    const body = await res.json();
    assertHasKeys(body, schemas.user);
    expect(body.id).toBe(1);
    expect(body.email).toMatch(/@/);
  });

  test('GET /users/:id — returns 404 for unknown user', { tag: ['@api'] }, async ({ apiClient }) => {
    const res = await apiClient.get('/users/0');

    expect(res.status()).toBe(404);
    const body = await res.json();
    expect(body).toHaveProperty('message');
  });

  test('GET /users — each user has required fields', { tag: ['@regression', '@api'] }, async ({ apiClient }) => {
    const res = await apiClient.get('/users?limit=10');
    const body = await res.json();

    for (const user of body.users) {
      assertHasKeys(user, schemas.user);
      expect(user.email).toMatch(/@/);
      expect(typeof user.id).toBe('number');
    }
  });
});
