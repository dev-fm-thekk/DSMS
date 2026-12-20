import { useState } from 'react';
import { SelectField, TextField } from '@/components/forms';
import { Button, Modal, StatusBadge } from '@/components/ui';
import { formatDateTime, formatTime, humanize } from '@/lib/format';
import { useSchoolAction } from '@/lib/hooks';
import { BreakdownDialog, FuelDialog } from '@/features/fleet/VehicleDialogs';
import { LessonReportDialog } from '@/features/progress/LessonReportDialog';
import { useTenant } from '@/features/tenant/TenantContext';
import { MoveLessonDialog, type MovableLesson } from './MoveLessonDialog';
import type { Lesson } from '@/features/home/InstructorHome';

const REASONS = [
  'learner_request',
  'learner_unwell',
  'instructor_unavailable',
  'vehicle_unavailable',
  'weather',
  'emergency',
  'other',
];

/** One lesson and what can be done to it, depending on where it is in its life. */
export function LessonDialog({ lesson, onClose }: { lesson: Lesson; onClose: () => void }) {
  const { timezone, can } = useTenant();
  const act = useSchoolAction({
    refresh: [['lessons'], ['trial-lessons'], ['schedule-day'], ['enrollment-usage']],
  });
  const [cancelling, setCancelling] = useState(false);
  const [moving, setMoving] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [carDialog, setCarDialog] = useState<null | 'breakdown' | 'fuel'>(null);
  const [reason, setReason] = useState('learner_request');
  const [odo, setOdo] = useState('');
  const run_ = can('lesson:run');
  const book = can('lesson:book');
  const run = (path: string, body: object = {}) =>
    act.mutate({ path: `/lessons/${lesson.id}/${path}`, body }, { onSuccess: onClose });
  const km = odo.trim() === '' ? undefined : Number(odo);

  return (
    <Modal open onClose={onClose} title="Lesson">
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="font-semibold">{lesson.learnerName}</p>
            <p className="text-sm text-slate-600">
              {humanize(lesson.lessonType)} · {formatDateTime(lesson.startsAt, timezone)} to{' '}
              {formatTime(lesson.endsAt, timezone)}
            </p>
          </div>
          <StatusBadge status={lesson.status} />
        </div>
        <p className="text-sm text-slate-600">
          {lesson.instructorName} · {lesson.vehicleName}
          {lesson.pickupRequired ? ' · pickup' : ''}
        </p>
        {(run_ || book) && lesson.status === 'scheduled' && !cancelling && (
          <>
            {run_ && (
              <TextField
                label="Odometer now (km, optional)"
                inputMode="numeric"
                value={odo}
                onChange={setOdo}
              />
            )}
            <div className="flex flex-wrap gap-2">
              {run_ && (
                <Button
                  loading={act.isPending}
                  onClick={() => run('start', { startOdometerKm: km })}
                >
                  Start lesson
                </Button>
              )}
              {book && (
                <Button variant="secondary" onClick={() => setMoving(true)}>
                  Move
                </Button>
              )}
              {book && (
                <Button variant="secondary" onClick={() => setCancelling(true)}>
                  Cancel
                </Button>
              )}
              {run_ && (
                <Button variant="secondary" loading={act.isPending} onClick={() => run('no-show')}>
                  No-show
                </Button>
              )}
            </div>
          </>
        )}
        {run_ && lesson.status === 'in_progress' && (
          <>
            <TextField
              label="Odometer at the end (km, optional)"
              inputMode="numeric"
              value={odo}
              onChange={setOdo}
            />
            <Button loading={act.isPending} onClick={() => run('complete', { endOdometerKm: km })}>
              Finish lesson
            </Button>
          </>
        )}
        {run_ && ['scheduled', 'in_progress'].includes(lesson.status) && !cancelling && (
          <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
            {can('fleet:report_breakdown') && (
              <Button variant="secondary" size="sm" onClick={() => setCarDialog('breakdown')}>
                Car problem
              </Button>
            )}
            {can('fleet:log_fuel') && (
              <Button variant="secondary" size="sm" onClick={() => setCarDialog('fuel')}>
                Log fuel
              </Button>
            )}
          </div>
        )}
        {run_ && lesson.status === 'completed' && (
          <Button onClick={() => setReporting(true)}>Write the lesson report</Button>
        )}
        {cancelling && (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              run('cancel', { reason });
            }}
          >
            <SelectField label="Why?" value={reason} onChange={setReason}>
              {REASONS.map((r) => (
                <option key={r} value={r}>
                  {humanize(r)}
                </option>
              ))}
            </SelectField>
            <p className="text-xs text-slate-500">
              Late cancellations may use up the lesson, as the school's rules say.
            </p>
            <div className="flex gap-2">
              <Button type="submit" variant="danger" loading={act.isPending}>
                Cancel lesson
              </Button>
              <Button variant="secondary" onClick={() => setCancelling(false)}>
                Keep it
              </Button>
            </div>
          </form>
        )}
      </div>
      {moving && (
        <MoveLessonDialog
          lesson={lesson as MovableLesson}
          selfService={!can('learner:write')}
          onClose={() => {
            setMoving(false);
            onClose();
          }}
        />
      )}
      {carDialog === 'breakdown' && (
        <BreakdownDialog
          vehicleId={lesson.vehicleId}
          vehicleName={lesson.vehicleName}
          lessonId={lesson.id}
          onClose={() => setCarDialog(null)}
        />
      )}
      {carDialog === 'fuel' && (
        <FuelDialog
          vehicleId={lesson.vehicleId}
          vehicleName={lesson.vehicleName}
          odometerKm={lesson.endOdometerKm ?? lesson.startOdometerKm}
          onClose={() => setCarDialog(null)}
        />
      )}
      {reporting && (
        <LessonReportDialog
          lessonId={lesson.id}
          learnerId={lesson.learnerId}
          learnerName={lesson.learnerName}
          onClose={() => {
            setReporting(false);
            onClose();
          }}
        />
      )}
    </Modal>
  );
}
