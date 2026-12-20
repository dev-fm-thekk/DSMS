import { useState } from 'react';
import { Async } from '@/components/Async';
import { Plus } from 'lucide-react';
import { Button, Card, EmptyState, PageHeader } from '@/components/ui';
import { formatDate, humanize } from '@/lib/format';
import { useSchoolQuery, useTenant } from '@/features/tenant/TenantContext';
import { JourneyDialog } from './JourneyDialog';
import { StartJourneyDialog } from './StartJourneyDialog';

interface Journey {
  id: string;
  learner: { id: string; code: string; fullName: string };
  licenceClass: string | null;
  stage: string;
  stageChangedAt: string;
  nextTestAt: string | null;
}
interface Board {
  counts: Record<string, number>;
  data: Journey[];
}

const STAGES = [
  'documents_pending',
  'documents_verified',
  'll_applied',
  'll_test_scheduled',
  'll_test_failed',
  'll_issued',
  'dl_test_booked',
  'dl_test_failed',
  'dl_test_passed',
  'dl_issued',
];

/** Where every learner is on the road to a licence, one column per step. */
export function LicensingPage() {
  const { timezone, can } = useTenant();
  const [openId, setOpenId] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const q = useSchoolQuery<Board>(['licensing-board'], '/licensing/journeys', { limit: 200 });
  return (
    <>
      <PageHeader
        title="Licences"
        subtitle="Each learner's progress from documents to driving licence"
        actions={
          can('licence:write') && (
            <Button onClick={() => setStarting(true)}>
              <Plus className="size-4" aria-hidden /> Start a licence file
            </Button>
          )
        }
      />
      <Async query={q}>
        {(b) =>
          b.data.length === 0 ? (
            <EmptyState
              title="No licence journeys yet"
              hint={
                can('licence:write')
                  ? 'Start one for a learner when they begin the licence process.'
                  : 'The office starts one when a learner begins the licence process.'
              }
            />
          ) : (
            <div className="flex gap-3 overflow-x-auto pb-2">
              {STAGES.filter((s) => b.data.some((j) => j.stage === s)).map((s) => (
                <section
                  key={s}
                  aria-label={humanize(s)}
                  className="w-64 shrink-0 rounded-xl bg-slate-100 p-2"
                >
                  <h2 className="mb-2 flex justify-between px-1 text-sm font-medium text-slate-700">
                    {humanize(s)}
                    <span className="text-slate-500">{b.counts[s] ?? 0}</span>
                  </h2>
                  <ul className="space-y-2">
                    {b.data
                      .filter((j) => j.stage === s)
                      .map((j) => (
                        <li key={j.id}>
                          <button
                            className="block w-full text-left"
                            onClick={() => setOpenId(j.id)}
                          >
                            <Card className="p-3 hover:shadow">
                              <p className="font-medium">{j.learner.fullName}</p>
                              <p className="text-xs text-slate-500">
                                {j.learner.code}
                                {j.licenceClass ? ` · ${j.licenceClass.toUpperCase()}` : ''}
                              </p>
                              {j.nextTestAt && (
                                <p className="mt-1 text-xs text-brand">
                                  Test {formatDate(j.nextTestAt, timezone)}
                                </p>
                              )}
                            </Card>
                          </button>
                        </li>
                      ))}
                  </ul>
                </section>
              ))}
            </div>
          )
        }
      </Async>
      {starting && (
        <StartJourneyDialog
          onClose={() => setStarting(false)}
          onStarted={(id) => {
            setStarting(false);
            setOpenId(id);
          }}
        />
      )}
      {openId && <JourneyDialog id={openId} onClose={() => setOpenId(null)} />}
    </>
  );
}
