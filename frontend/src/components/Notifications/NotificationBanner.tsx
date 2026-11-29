import React, { useEffect, useRef } from 'react';
import { useNotificationStore } from '../../store/notificationStore';
import { Bell, X, Info, Warning, CheckCircle, WarningCircle } from '@phosphor-icons/react';

const typeIcons: Record<string, React.ReactNode> = {
  info: <Info size={16} />,
  warning: <Warning size={16} />,
  success: <CheckCircle size={16} weight="fill" />,
  error: <WarningCircle size={16} weight="fill" />,
};

const typeColors: Record<string, string> = {
  info: 'var(--accent-blue)',
  warning: 'var(--accent-amber)',
  success: 'var(--accent-emerald)',
  error: 'var(--accent-rose)',
};

function timeAgo(ts: number): string {
  const diff = Math.floor(Date.now() / 1000) - ts;
  if (diff < 60) return 'agora';
  if (diff < 3600) return `${Math.floor(diff / 60)}min`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h`;
  return `${Math.floor(diff / 86400)}d`;
}

export default function NotificationBanner() {
  const { notifications, unreadCount, isOpen, fetchNotifications, fetchUnreadCount, markAsRead, togglePanel } = useNotificationStore();
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchNotifications();
    fetchUnreadCount();
    const interval = setInterval(() => {
      fetchUnreadCount();
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        if (isOpen) togglePanel();
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [isOpen, togglePanel]);

  return (
    <div ref={panelRef} className="relative">
      <button
        onClick={togglePanel}
        className="relative w-7 h-7 rounded-sm flex items-center justify-center text-app-ink-500 hover:text-app-ink-text hover:bg-app-hover transition-colors"
        aria-label="Notificações"
      >
        <Bell size={17} />
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-app-coral ring-2 ring-app-bg" />
        )}
      </button>

      {isOpen && (
        <div className="absolute top-full right-0 mt-2 w-[340px] max-h-[420px] overflow-y-auto bg-app-bg border border-app-line rounded-md shadow-lg z-[9990] animate-fadeIn">
          <div className="px-4 py-3 border-b border-app-line flex items-center justify-between">
            <span className="text-sm font-semibold text-app-ink-text">Notificações</span>
            <button onClick={togglePanel} className="p-1 text-app-ink-500 hover:text-app-ink-text transition-colors">
              <X size={14} />
            </button>
          </div>

          {notifications.length === 0 ? (
            <div className="px-4 py-8 text-center text-app-ink-500 text-sm">
              Nenhuma notificação
            </div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                onClick={() => !n.read && markAsRead(n.id)}
                className={`px-4 py-3 border-b border-app-line transition-colors ${
                  n.read ? 'opacity-60' : 'bg-app-hover cursor-pointer'
                }`}
              >
                <div className="flex gap-3 items-start">
                  <span style={{ color: typeColors[n.type] || typeColors.info }} className="mt-0.5 flex-shrink-0">
                    {typeIcons[n.type] || typeIcons.info}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-app-ink-text mb-0.5">
                      {n.title}
                    </div>
                    <div className="text-xs text-app-ink-400 leading-relaxed">
                      {n.message}
                    </div>
                    <div className="text-[11px] text-app-ink-500 mt-1">
                      {timeAgo(n.created_at)}
                    </div>
                  </div>
                  {!n.read && (
                    <div className="w-2 h-2 rounded-full bg-app-accent flex-shrink-0 mt-1.5" />
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
