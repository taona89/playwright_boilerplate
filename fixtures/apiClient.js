// fixtures/apiClient.js
import { test as base, expect } from '@playwright/test';

class ApiClient {
  constructor(request, baseURL) {
    this._request = request;
    this._baseURL  = baseURL;
    this._headers  = {
      'Content-Type': 'application/json',
      ...(process.env.API_TOKEN ? { Authorization: `Bearer ${process.env.API_TOKEN}` } : {}),
    };
  }

  async get(path, options = {}) {
    const res = await this._request.get(`${this._baseURL}${path}`, {
      headers: { ...this._headers, ...options.headers },
    });
    return res;
  }

  async post(path, body, options = {}) {
    const res = await this._request.post(`${this._baseURL}${path}`, {
      headers: { ...this._headers, ...options.headers },
      data: body,
    });
    return res;
  }

  async put(path, body, options = {}) {
    const res = await this._request.put(`${this._baseURL}${path}`, {
      headers: { ...this._headers, ...options.headers },
      data: body,
    });
    return res;
  }

  async delete(path, options = {}) {
    const res = await this._request.delete(`${this._baseURL}${path}`, {
      headers: { ...this._headers, ...options.headers },
    });
    return res;
  }
}

export const test = base.extend({
  apiClient: async ({ playwright }, use) => {
    const baseURL = process.env.API_BASE_URL || 'https://dummyjson.com';
    const request = await playwright.request.newContext({ baseURL });
    await use(new ApiClient(request, ''));
    await request.dispose();
  },
});

export { expect };
