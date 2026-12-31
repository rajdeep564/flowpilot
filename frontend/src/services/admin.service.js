import api from './api';

export const getUsers = (page) => api.get('/admin/users', { params: { page } }).then((res) => res.data);

export const setUserDisabled = (id, isDisabled) => api.patch(`/admin/users/${id}`, { isDisabled });
