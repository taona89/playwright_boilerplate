// utils/apiSchemas.js
import { expect } from '@playwright/test';

export function assertHasKeys(obj, keys) {
  for (const key of keys) {
    expect(obj, `response body should have key "${key}"`).toHaveProperty(key);
  }
}

export const schemas = {
  user: ['id', 'firstName', 'lastName', 'email', 'username'],
  userList: ['users', 'total', 'skip', 'limit'],
  createdUser: ['id', 'firstName', 'lastName'],
  updatedUser: ['id', 'firstName', 'lastName'],
  loginSuccess: ['accessToken', 'refreshToken', 'id', 'username', 'email'],
};
