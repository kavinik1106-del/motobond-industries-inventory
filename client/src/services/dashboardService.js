import api from './api';

export const dashboardService = {
  summary: (config = {}) => api.get('/dashboard/summary', config),
  lowStock: (params, config = {}) => api.get('/dashboard/low-stock', { ...config, params }),
  categories: (config = {}) => api.get('/dashboard/stock-by-category', config),
  vendors: (config = {}) => api.get('/dashboard/vendor-summary', config),
  movements: (params, config = {}) => api.get('/dashboard/movements', { ...config, params })
};

export default dashboardService;
