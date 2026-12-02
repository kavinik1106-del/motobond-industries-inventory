import api from './api';

export const notificationService = {
  list: (params, config = {}) => api.get('/notifications', { ...config, params }),
  unreadCount: (config = {}) => api.get('/notifications/unread-count', config),
  markRead: (id, config = {}) => api.patch(`/notifications/${id}/read`, {}, config),
  markAllRead: (config = {}) => api.patch('/notifications/read-all', {}, config)
};

export default notificationService;
