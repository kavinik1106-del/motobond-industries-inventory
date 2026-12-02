import api from './api';

const listAll = async (params = {}, config = {}) => {
  const rows = [];
  let page = 1;
  let pages = 1;
  do {
    const response = await api.get('/inventory', {
      ...config,
      params: { ...params, page, limit: 100 }
    });
    rows.push(...response.data.data);
    pages = response.data.pagination.pages;
    page += 1;
  } while (page <= pages);
  return rows;
};

export const inventoryService = {
  list: (params, config = {}) => api.get('/inventory', { ...config, params }),
  listAll,
  product: (id, params, config = {}) => api.get(`/inventory/product/${id}`, { ...config, params }),
  receive: (payload, config = {}) => api.post('/inventory/receipt', payload, config),
  cut: (payload, config = {}) => api.post('/inventory/cut', payload, config),
  damage: (payload, config = {}) => api.post('/inventory/damage', payload, config),
  adjust: (payload, config = {}) => api.post('/inventory/adjustment', payload, config)
};

export default inventoryService;
