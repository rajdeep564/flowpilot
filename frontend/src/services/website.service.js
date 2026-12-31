import api from './api';

export const getWebsites = () => api.get('/websites').then((res) => res.data.websites);

export const getWebsite = (id) => api.get(`/websites/${id}`).then((res) => res.data.website);

export const addWebsite = (values) => api.post('/websites', values).then((res) => res.data.website);

export const startAudit = (id) => api.post(`/websites/${id}/audits`);

export const updateSchedule = (id, schedule) => api.patch(`/websites/${id}`, { schedule });

export const changeWebsiteUrl = (id, values) => api.put(`/websites/${id}/url`, values);

export const deleteWebsite = (id) => api.delete(`/websites/${id}`);
