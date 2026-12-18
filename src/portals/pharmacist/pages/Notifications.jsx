import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, AlertOctagon, AlertTriangle, Info } from 'lucide-react';
import { usePharmacyStore } from '../store/pharmacyStore';
import { PageHeader, Card, Button, Select, EmptyState } from '../components/PharmacyUI';
import { formatDateTime } from '../utils/date';
import { cn } from '../../../utils/cn';
import { useLiveNotifications } from '../utils/notifications';

const TYPE_META = {
  critical: { icon: AlertOctagon, tone: 'bg-rose-50 text-rose-600' },
  warning: { icon: AlertTriangle, tone: 'bg-amber-50 text-amber-600' },
  info: { icon: Info, tone: 'bg-sky-50 text-sky-600' },
};

export const Notifications = () => {
  const navigate = useNavigate();
  const notifications = useLiveNotifications();
  const markNotificationRead = usePharmacyStore((s) => s.markNotificationRead);
  const markAllNotificationsRead = usePharmacyStore((s) => s.markAllNotificationsRead);
  const [type, setType] = useState('All');

  const filtered = useMemo(() => notifications.filter((n) => type === 'All' || n.type === type), [notifications, type]);
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div>
      <PageHeader
        title="Notifications"
        subtitle={`${unreadCount} unread of ${notifications.length}`}
        actions={<Button variant="secondary" onClick={() => markAllNotificationsRead(notifications.map((n) => n.key))} disabled={unreadCount === 0}>Mark all read</Button>}
      />

      <Select value={type} onChange={setType} className="w-44 mb-5" label="Type" options={[{ value: 'All', label: 'All Types' }, { value: 'critical', label: 'Critical' }, { value: 'warning', label: 'Warning' }, { value: 'info', label: 'Info' }]} />

      {filtered.length === 0 ? (
        <EmptyState icon={Bell} title="No notifications" subtitle="You're all caught up." />
      ) : (
        <div className="space-y-2.5">
          {filtered.map((n) => {
            const meta = TYPE_META[n.type];
            return (
              <Card
                key={n.key}
                role={n.to ? 'button' : undefined}
                tabIndex={n.to ? 0 : undefined}
                onClick={() => { if (n.to) { markNotificationRead(n.key); navigate(n.to); } }}
                className={cn('p-4 flex items-start gap-3', !n.read && 'border-teal-200 bg-teal-50/30', n.to && 'cursor-pointer pp-hover-card hover:border-teal-300')}
              >
                <span className={cn('w-9 h-9 rounded-lg flex items-center justify-center shrink-0', meta.tone)}>
                  <meta.icon className="w-[18px] h-[18px]" />
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-slate-800">{n.message}</p>
                  {n.timestamp && <p className="text-[11px] text-slate-400 mt-1">{formatDateTime(n.timestamp)}</p>}
                </div>
                {!n.read && (
                  <Button size="sm" variant="ghost" onClick={(e) => { e.stopPropagation(); markNotificationRead(n.key); }} className="shrink-0">Mark read</Button>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};
