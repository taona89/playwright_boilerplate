// tests/api/crud.spec.js
import { test, expect } from '../../fixtures/apiClient.js';
import { assertHasKeys, schemas } from '../../utils/apiSchemas.js';

test.describe('Users CRUD API', () => {

  test('POST /users/add — creates a new user and returns 201', { tag: ['@smoke', '@api'] }, async ({ apiClient }) => {
    const payload = { firstName: 'Jane', lastName: 'Doe', age: 30, email: 'jane.doe@test.com' };
    const res = await apiClient.post('/users/add', payload);

    expect(res.status()).toBe(201);
    const body = await res.json();
    assertHasKeys(body, schemas.createdUser);
    expect(body.firstName).toBe(payload.firstName);
    expect(body.lastName).toBe(payload.lastName);
    expect(typeof body.id).toBe('number');
  });

  test('POST /users/add — each created user reflects submitted payload', { tag: ['@api'] }, async ({ apiClient }) => {
    const [res1, res2] = await Promise.all([
      apiClient.post('/users/add', { firstName: 'User A', age: 25 }),
      apiClient.post('/users/add', { firstName: 'User B', age: 26 }),
    ]);

    expect(res1.status()).toBe(201);
    expect(res2.status()).toBe(201);

    const [b1, b2] = await Promise.all([res1.json(), res2.json()]);
    expect(b1.firstName).toBe('User A');
    expect(b2.firstName).toBe('User B');
    expect(b1.age).toBe(25);
    expect(b2.age).toBe(26);
  });

  test('PUT /users/:id — updates a user and returns 200', { tag: ['@regression', '@api'] }, async ({ apiClient }) => {
    const payload = { firstName: 'Updated', lastName: 'Name' };
    const res = await apiClient.put('/users/1', payload);

    expect(res.status()).toBe(200);
    const body = await res.json();
    assertHasKeys(body, schemas.updatedUser);
    expect(body.firstName).toBe(payload.firstName);
    expect(body.lastName).toBe(payload.lastName);
    expect(body.id).toBe(1);
  });

  test('DELETE /users/:id — deletes a user and returns 200 with confirmation', { tag: ['@smoke', '@api'] }, async ({ apiClient }) => {
    const res = await apiClient.delete('/users/1');

    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body).toHaveProperty('id');
    expect(body).toHaveProperty('isDeleted');
    expect(body.isDeleted).toBe(true);
  });

  test('POST /users/add — partial payload is accepted', { tag: ['@api'] }, async ({ apiClient }) => {
    const res = await apiClient.post('/users/add', { firstName: 'Minimal' });

    expect(res.status()).toBe(201);
    const body = await res.json();
    expect(body.firstName).toBe('Minimal');
    expect(typeof body.id).toBe('number');
  });
});
