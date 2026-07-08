import { api } from './client.js';

export const register = (email, password, displayName) =>
  api('/auth/register', { method: 'POST', body: { email, password, display_name: displayName } });

export const login = (email, password) =>
  api('/auth/login', { method: 'POST', body: { email, password } });

export const refresh = () => api('/auth/refresh', { method: 'POST' });

export const logout = () => api('/auth/logout', { method: 'POST' });
