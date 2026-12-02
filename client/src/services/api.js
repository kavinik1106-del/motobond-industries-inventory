import axios from 'axios';

export const clientInstanceId = (() => {
  const key = 'motobond.client-id';
  let id = window.sessionStorage.getItem(key);
  if (!id) {
    id = crypto.randomUUID();
    window.sessionStorage.setItem(key, id);
  }
  return id;
})();

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json'
  }
});

api.interceptors.request.use(
  (config) => {
    config.headers['X-Request-ID'] = crypto.randomUUID();
    config.headers['X-Client-ID'] = clientInstanceId;
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (axios.isCancel(error) || error.code === 'ERR_CANCELED') {
      return Promise.reject(error);
    }
    const message =
      error.response?.data?.message ||
      error.response?.data?.errors?.[0]?.message ||
      error.message ||
      'Unable to complete the request';
    const normalizedError = new Error(message);
    normalizedError.status = error.response?.status;
    normalizedError.code = error.code;
    normalizedError.details = error.response?.data?.errors || [];
    return Promise.reject(normalizedError);
  }
);

export default api;
