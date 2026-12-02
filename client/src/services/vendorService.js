import api from './api';

export const vendorService = {
  list: (params, config = {}) => api.get('/vendors', { ...config, params }),
  get: (id, config = {}) => api.get(`/vendors/${id}`, config),
  create: (payload, config = {}) => api.post('/vendors', payload, config),
  update: (id, payload, config = {}) => api.put(`/vendors/${id}`, payload, config),
  setStatus: (id, isActive, config = {}) => api.patch(`/vendors/${id}/status`, { isActive }, config),
  purchases: (id, params, config = {}) => api.get(`/vendors/${id}/purchases`, { ...config, params })
};

export default vendorService;
