import { useState } from 'react';
import { Bell, CheckCheck, Wifi, WifiOff } from 'lucide-react';
import { useRealtime } from '../context/RealtimeContext';

const statusLabels = {
  connected: 'Connected',
  connecting: 'Connecting',
  reconnecting: 'Reconnecting',
  offline: 'Offline'
};

export default function RealtimeStatus() {
  const { status, notifications, notificationError, unreadCount, markRead, markAllRead } = useRealtime();
  const [open, setOpen] = useState(false);
  const isLive = status === 'connected';

  return (
    <div className="relative flex items-center gap-3">
      <div className={`hidden items-center gap-1.5 rounded-full px-2 py-1 text-[10px] font-bold sm:flex sm:px-2.5 sm:text-xs ${isLive ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800'}`} aria-live="polite" aria-label={`Real-time status: ${statusLabels[status]}`}>
        {isLive ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
        {statusLabels[status]}
      </div>
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        className="relative rounded-lg p-2 text-steel transition hover:bg-slate-100 hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`}
        aria-expanded={open}
      >
        <Bell className="h-5 w-5" />
        {unreadCount > 0 && <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-red-600 px-1 text-[9px] font-black text-white">{unreadCount > 9 ? '9+' : unreadCount}</span>}
      </button>
      {open && (
        <section className="absolute right-0 top-12 z-50 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-line bg-white shadow-xl" aria-label="Notifications">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <h2 className="text-sm font-bold text-ink">Notifications</h2>
            <button type="button" onClick={markAllRead} className="inline-flex items-center gap-1 text-xs font-bold text-brand hover:underline">
              <CheckCheck className="h-3.5 w-3.5" /> Mark all read
            </button>
          </div>
          <div className="max-h-80 overflow-y-auto">
            {notificationError ? <p className="px-4 py-6 text-sm text-red-700">{notificationError}</p> : notifications.length ? notifications.map((item) => (
              <button
                type="button"
                key={item.id}
                onClick={() => { if (!item.read) markRead(item.id); }}
                className={`block w-full border-b border-line px-4 py-3 text-left last:border-0 hover:bg-slate-50 ${item.read ? 'bg-white' : 'bg-amber-50/60'}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm font-bold text-ink">{item.title || 'Inventory update'}</p>
                  {!item.read && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-brand" />}
                </div>
                <p className="mt-1 text-xs leading-5 text-steel">{item.message}</p>
                <time className="mt-1 block text-[10px] text-steel" dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString()}</time>
              </button>
            )) : <p className="px-4 py-8 text-center text-sm text-steel">No notifications yet.</p>}
          </div>
        </section>
      )}
    </div>
  );
}
