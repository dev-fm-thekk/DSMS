import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { clsx } from 'clsx';
import { Async } from '@/components/Async';
import { Tabs } from '@/components/forms';
import { Button, Card, EmptyState, PageHeader } from '@/components/ui';
import { formatDateTime, humanize } from '@/lib/format';
import { useSchoolAction, useSchoolList } from '@/lib/hooks';
import { useSchoolQuery, useTenant } from '@/features/tenant/TenantContext';
import { destination, type AppNotification } from './notifications';
import { Preferences } from './Preferences';

/** Everything the school has sent this person. Tapping a message marks it read and opens the thing it is about. */
export function NotificationsPage() {
  const { slug, experience } = useTenant();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [tab, setTab] = useState<'all' | 'settings'>('all');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const list = useSchoolList<AppNotification>(
    ['notifications', 'list', unreadOnly],
    '/notifications',
    {
      channel: 'in_app',
      unreadOnly: unreadOnly || undefined,
      limit: 30,
    },
  );
  const read = useSchoolAction({ refresh: [['notifications']] });
  const staff = experience === 'staff';
  const unread = list.rows.filter((n) => !n.readAt);

  const open = (n: AppNotification) => {
    if (!n.readAt) read.mutate({ path: `/notifications/${n.id}/read` });
    const to = destination(n, slug, staff);
    if (to) void navigate(to);
  };
  const markAll = async () => {
    await Promise.all(unread.map((n) => read.mutateAsync({ path: `/notifications/${n.id}/read` })));
    await qc.invalidateQueries({ queryKey: [slug, 'notifications'] });
  };

  return (
    <>
      <PageHeader
        title="Messages"
        actions={
          tab === 'all' &&
          unread.length > 0 && (
            <Button variant="secondary" onClick={() => void markAll()}>
              Mark all as read
            </Button>
          )
        }
      />
      <Tabs
        tabs={[
          { id: 'all', label: 'Inbox' },
          { id: 'settings', label: 'What I get' },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === 'settings' && <PreferencesTab />}
      {tab === 'all' && (
        <>
          <label className="mb-3 flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-4"
              checked={unreadOnly}
              onChange={(e) => setUnreadOnly(e.target.checked)}
            />{' '}
            Unread only
          </label>
          <Async query={list.query}>
            {() =>
              list.rows.length === 0 ? (
                <EmptyState
                  title={unreadOnly ? 'No unread messages' : 'No messages yet'}
                  hint="Booking changes, payments, reminders and alerts show up here."
                />
              ) : (
                <>
                  <ul className="space-y-2">
                    {list.rows.map((n) => (
                      <li key={n.id}>
                        <button className="w-full text-left" onClick={() => open(n)}>
                          <Card
                            className={clsx(
                              'flex items-start gap-3 p-3',
                              !n.readAt && 'border-brand/40 bg-brand/5',
                            )}
                          >
                            <span
                              className={clsx(
                                'mt-1.5 size-2.5 shrink-0 rounded-full',
                                n.readAt ? 'bg-transparent' : 'bg-brand',
                              )}
                              aria-label={n.readAt ? 'Read' : 'Unread'}
                            />
                            <span className="min-w-0 flex-1">
                              <span className={clsx('block text-sm', !n.readAt && 'font-semibold')}>
                                {n.title}
                              </span>
                              <span className="block text-sm text-slate-600">{n.body}</span>
                              <span className="block text-xs text-slate-500">
                                {formatDateTime(n.createdAt)} · {humanize(n.type)}
                              </span>
                            </span>
                          </Card>
                        </button>
                      </li>
                    ))}
                  </ul>
                  {list.hasMore && (
                    <div className="mt-3 text-center">
                      <Button variant="secondary" loading={list.loadingMore} onClick={list.more}>
                        Load more
                      </Button>
                    </div>
                  )}
                </>
              )
            }
          </Async>
        </>
      )}
    </>
  );
}

function PreferencesTab() {
  const q = useSchoolQuery<{ preferences: { type: string; channel: string; enabled: boolean }[] }>(
    ['notification-preferences'],
    '/notification-preferences',
  );
  return <Async query={q}>{(r) => <Preferences saved={r.preferences} />}</Async>;
}
