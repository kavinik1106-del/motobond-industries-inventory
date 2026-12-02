import api from './api';

export const productService = {
  list: (params, config = {}) => api.get('/products', { ...config, params }),
  listAll: async (params = {}, config = {}) => {
    const first = await api.get('/products', {
      ...config,
      params: { ...params, page: 1, limit: 100 }
    });
    const pages = first.data.pagination?.pages || 1;
    const remaining = await Promise.all(
      Array.from({ length: pages - 1 }, (_, index) => api.get('/products', {
        ...config,
        params: { ...params, page: index + 2, limit: 100 }
      }))
    );
    return [first, ...remaining].flatMap((response) => response.data.data);
  },
  categories: (config = {}) => api.get('/products/categories', config),
  get: (id, config = {}) => api.get(`/products/${id}`, config),
  create: (payload, config = {}) => api.post('/products', payload, config),
  update: (id, payload, config = {}) => api.put(`/products/${id}`, payload, config),
  setStatus: (id, isActive, config = {}) => api.patch(`/products/${id}/status`, { isActive }, config)
};

export default productService;
