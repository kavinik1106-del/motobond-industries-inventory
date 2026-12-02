import api from './api';

export const enquiryService = {
  create: (payload, config = {}) => api.post('/enquiries', payload, config),
  list: (params, config = {}) => api.get('/enquiries', { ...config, params }),
  getStats: (config = {}) => api.get('/enquiries/stats', config),
  get: (id, config = {}) => api.get(`/enquiries/${id}`, config),
  updateStatus: (id, status, config = {}) => api.patch(`/enquiries/${id}/status`, { status }, config),
  updateNotes: (id, adminNotes, config = {}) => api.patch(`/enquiries/${id}/notes`, { adminNotes }, config),
  updateFollowUp: (id, followUpAt, config = {}) => api.patch(`/enquiries/${id}/follow-up`, { followUpAt }, config),
  export: (params, config = {}) => api.get('/enquiries/export', {
    ...config,
    params,
    responseType: 'blob'
  })
};

export default enquiryService;
