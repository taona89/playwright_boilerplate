// utils/testData.js
// ---------------------------------------------------------------------------
// Centralised test data — keep credentials and constants out of test files.
// In a real project you'd pull these from environment variables or a vault.
// ---------------------------------------------------------------------------

export const users = {
  valid: {
    username: process.env.TEST_USERNAME || 'tomsmith',
    password: process.env.TEST_PASSWORD || 'SuperSecretPassword!',
  },
  invalid: {
    username: 'wronguser',
    password: 'wrongpassword',
  },
  empty: {
    username: '',
    password: '',
  },
};

export const urls = {
  login:  '/login',
  secure: '/secure',
  logout: '/logout',
};

export const messages = {
  loginSuccess: 'You logged into a secure area!',
  loginFailure: 'Your username is invalid!',
  logoutSuccess: 'You logged out of the secure area!',
};
