import api from './api';

export const signup = (values) => api.post('/auth/signup', values).then((res) => res.data);

export const login = (values) => api.post('/auth/login', values).then((res) => res.data);

export const logout = () => api.post('/auth/logout');

export const forgotPassword = (values) =>
  api.post('/auth/forgot-password', values).then((res) => res.data);

export const resetPassword = (values) =>
  api.post('/auth/reset-password', values).then((res) => res.data);
