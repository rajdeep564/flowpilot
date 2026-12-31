import api from './api';

export const getBilling = () => api.get('/billing').then((res) => res.data.billing);

// Asks the server to check with Stripe first.
export const refreshBilling = () => api.post('/billing/refresh').then((res) => res.data.billing);

// Both return the address of a Stripe page.
export const changePlan = (plan) => api.post('/billing/plan', { plan }).then((res) => res.data.url);

export const openPortal = () => api.post('/billing/portal').then((res) => res.data.url);
