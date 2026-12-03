import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { io } from 'socket.io-client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useToast } from './ToastContext';
import { notificationService } from '../services/notificationService';
import { clientInstanceId } from '../services/api';

const RealtimeContext = createContext(null);

const queryKeysByEvent = {
  inventory: [['inventory'], ['product-inventory'], ['dashboard'], ['transactions'], ['low-stock'], ['vendor-purchases']],
  product: [['products'], ['inventory'], ['product-inventory'], ['dashboard'], ['low-stock']],
  vendor: [['vendors'], ['vendor-purchases'], ['dashboard']],
  transaction: [['transactions'], ['dashboard']],
  dashboard: [['dashboard']],
  lowstock: [['low-stock'], ['dashboard']],
  enquiry: [['enquiries'], ['enquiry-stats'], ['dashboard']]
};

const eventNames = [
  'inventory:updated', 'inventory:received', 'inventory:cut', 'inventory:damaged', 'inventory:adjusted',
  'product:created', 'product:updated', 'product:statusChanged',
  'vendor:created', 'vendor:updated', 'vendor:statusChanged',
  'transaction:created', 'dashboard:updated', 'lowstock:updated',
  'enquiry:updated', 'enquiry:statusChanged'
];

const queryKeysOnReconnect = [
  ['products'],
  ['vendors'],
  ['inventory'],
  ['product-inventory'],
  ['transactions'],
  ['dashboard'],
  ['low-stock'],
  ['vendor-purchases'],
  ['enquiries'],
  ['enquiry-stats'],
  ['notifications']
];

const socketUrl = () => {
  if (import.meta.env.VITE_SOCKET_URL) return import.meta.env.VITE_SOCKET_URL;
  const apiUrl = import.meta.env.VITE_API_URL || '/api';
  if (apiUrl.startsWith('/')) {
    return import.meta.env.DEV
      ? `${window.location.protocol}//${window.location.hostname}:5000`
      : window.location.origin;
  }
  return new URL(apiUrl, window.location.origin).origin;
};

export function RealtimeProvider({ children }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [status, setStatus] = useState(navigator.onLine ? 'connecting' : 'offline');
  const notificationsQuery = useQuery({
    queryKey: ['notifications'],
    queryFn: async ({ signal }) => (await notificationService.list({ limit: 40 }, { signal })).data.data,
    staleTime: 30000
  });
  const unreadCountQuery = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: async ({ signal }) => (await notificationService.unreadCount({ signal })).data.data.count,
    staleTime: 30000
  });
  const notifications = notificationsQuery.data || [];

  useEffect(() => {
    const socket = io(socketUrl(), {
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 15000,
      randomizationFactor: 0.5,
      timeout: 10000
    });
    const pendingEvents = new Set();
    let invalidationTimer;
    let hasConnected = false;

    const scheduleInvalidation = (eventName) => {
      const family = eventName.split(':')[0];
      (queryKeysByEvent[family] || []).forEach((key) => pendingEvents.add(JSON.stringify(key)));
      window.clearTimeout(invalidationTimer);
      invalidationTimer = window.setTimeout(() => {
        pendingEvents.forEach((key) => {
          queryClient.invalidateQueries({ queryKey: JSON.parse(key) });
        });
        pendingEvents.clear();
      }, 80);
    };

    const onConnect = () => {
      setStatus('connected');
      if (hasConnected) {
        queryKeysOnReconnect.forEach((queryKey) => {
          queryClient.invalidateQueries({ queryKey });
        });
      }
      hasConnected = true;
    };
    const onDisconnect = () => setStatus(navigator.onLine ? 'reconnecting' : 'offline');
    const onConnectError = (error) => {
      setStatus(navigator.onLine ? 'reconnecting' : 'offline');
      console.warn('Real-time connection failed:', error.message);
    };
    const onNotification = (notification) => {
      if (!notification?.id || !notification.message) return;
      let inserted = false;
      queryClient.setQueryData(['notifications'], (current = []) => {
        if (current.some((item) => item.id === notification.id)) return current;
        inserted = true;
        return [notification, ...current].slice(0, 40);
      });
      if (inserted) {
        queryClient.setQueryData(['notifications', 'unread-count'], (current = 0) => current + 1);
        queryClient.invalidateQueries({ queryKey: ['notifications'] });
      }
      if (notification.sourceClientId !== clientInstanceId) {
        if (notification.type === 'warning' || notification.type === 'error') toast.error(notification.message);
        else toast.success(notification.message);
      }
    };
    const onNotificationUpdated = ({ id, read }) => {
      let wasUnread = false;
      const current = queryClient.getQueryData(['notifications']) || [];
      queryClient.setQueryData(['notifications'], (current = []) => current.map((item) =>
        item.id === id ? (wasUnread = !item.read && read, { ...item, read }) : item
      ));
      if (wasUnread) queryClient.setQueryData(['notifications', 'unread-count'], (current = 0) => Math.max(0, current - 1));
      if (!current.some((item) => item.id === id)) queryClient.invalidateQueries({ queryKey: ['notifications'] });
    };
    const onAllNotificationsRead = () => {
      queryClient.setQueryData(['notifications'], (current = []) => current.map((item) => ({ ...item, read: true })));
      queryClient.setQueryData(['notifications', 'unread-count'], 0);
    };
    const onNewEnquiry = (enquiry) => {
      scheduleInvalidation('enquiry:new');
      queryClient.invalidateQueries({ queryKey: ['notifications', 'unread-count'] });
      if (enquiry?.sourceClientId !== clientInstanceId) {
        toast.success(`New Motobond Industries enquiry received${enquiry?.enquiryNumber ? `: ${enquiry.enquiryNumber}` : '.'}`);
      }
    };
    const onOnline = () => {
      if (socket.connected) setStatus('connected');
      else {
        setStatus('reconnecting');
        socket.connect();
      }
    };
    const onOffline = () => setStatus('offline');

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onConnectError);
    eventNames.forEach((eventName) => socket.on(eventName, () => scheduleInvalidation(eventName)));
    socket.on('enquiry:new', onNewEnquiry);
    socket.on('notification:new', onNotification);
    socket.on('notification:updated', onNotificationUpdated);
    socket.on('notification:allRead', onAllNotificationsRead);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    return () => {
      window.clearTimeout(invalidationTimer);
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onConnectError);
      eventNames.forEach((eventName) => socket.off(eventName));
      socket.off('enquiry:new', onNewEnquiry);
      socket.off('notification:new', onNotification);
      socket.off('notification:updated', onNotificationUpdated);
      socket.off('notification:allRead', onAllNotificationsRead);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      socket.close();
    };
  }, [queryClient, toast]);

  const markRead = useCallback(async (id) => {
    try {
      await notificationService.markRead(id);
      let wasUnread = false;
      queryClient.setQueryData(['notifications'], (current = []) => current.map((item) =>
        item.id === id ? (wasUnread = !item.read, { ...item, read: true }) : item
      ));
      if (wasUnread) queryClient.setQueryData(['notifications', 'unread-count'], (current = 0) => Math.max(0, current - 1));
    } catch (error) {
      toast.error(error.message);
    }
  }, [queryClient, toast]);

  const markAllRead = useCallback(async () => {
    try {
      await notificationService.markAllRead();
      queryClient.setQueryData(['notifications'], (current = []) => current.map((item) => ({ ...item, read: true })));
      queryClient.setQueryData(['notifications', 'unread-count'], 0);
    } catch (error) {
      toast.error(error.message);
    }
  }, [queryClient, toast]);

  const value = useMemo(() => ({
    status,
    notifications,
    notificationError: notificationsQuery.error?.message,
    unreadCount: unreadCountQuery.data ?? notifications.filter((item) => !item.read).length,
    markRead,
    markAllRead
  }), [status, notifications, notificationsQuery.error, unreadCountQuery.data, markRead, markAllRead]);

  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>;
}

export function useRealtime() {
  const context = useContext(RealtimeContext);
  if (!context) throw new Error('useRealtime must be used within RealtimeProvider');
  return context;
}
