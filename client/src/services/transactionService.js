import api from './api';

const listAll = async (params = {}, config = {}) => {
  const rows = [];
  let page = 1;
  let pages = 1;
  do {
    const response = await api.get('/transactions', {
      ...config,
      params: { ...params, page, limit: 100 }
    });
    rows.push(...response.data.data);
    pages = response.data.pagination.pages;
    page += 1;
  } while (page <= pages);
  return rows;
};

export const transactionService = {
  list: (params, config = {}) => api.get('/transactions', { ...config, params }),
  listAll,
  get: (id, config = {}) => api.get(`/transactions/${id}`, config)
};

export default transactionService;
