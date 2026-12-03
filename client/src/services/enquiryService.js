import api from './api';

const adminKeyStorageKey = 'motobond.enquiry-admin-key';

const withAdminKey = (config = {}) => ({
  ...config,
  headers: {
    ...config.headers,
    Authorization: `Bearer ${window.sessionStorage.getItem(adminKeyStorageKey) || ''}`
  }
});

export const enquiryService = {
  create: (payload, config = {}) => api.post('/enquiries', payload, config),
  list: (params, config = {}) => api.get('/enquiries', { ...withAdminKey(config), params }),
  getStats: (config = {}) => api.get('/enquiries/stats', withAdminKey(config)),
  get: (id, config = {}) => api.get(`/enquiries/${id}`, withAdminKey(config)),
  updateStatus: (id, status, config = {}) => api.patch(`/enquiries/${id}/status`, { status }, withAdminKey(config)),
  updateNotes: (id, adminNotes, config = {}) => api.patch(`/enquiries/${id}/notes`, { adminNotes }, withAdminKey(config)),
  updateFollowUp: (id, followUpAt, config = {}) => api.patch(`/enquiries/${id}/follow-up`, { followUpAt }, withAdminKey(config)),
  export: (params, config = {}) => api.get('/enquiries/export', {
    ...withAdminKey(config),
    params,
    responseType: 'blob'
  }),
  setAdminKey: (key) => window.sessionStorage.setItem(adminKeyStorageKey, key),
  clearAdminKey: () => window.sessionStorage.removeItem(adminKeyStorageKey),
  getAdminKey: () => window.sessionStorage.getItem(adminKeyStorageKey) || ''
};

export default enquiryService;
