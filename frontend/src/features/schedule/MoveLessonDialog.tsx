import { useState } from 'react';
import { businessDate } from '@dsms/shared';
import { Async } from '@/components/Async';
import { TextField } from '@/components/forms';
import { Button, Modal } from '@/components/ui';
import { formatDateTime, formatTime, humanize } from '@/lib/format';
import { useSchoolAction } from '@/lib/hooks';
import { useSchoolQuery, useTenant } from '@/features/tenant/TenantContext';
import type { Lesson } from '@/features/home/InstructorHome';

/** What the API sends for a lesson beyond the few fields the day view shows. */
export type MovableLesson = Lesson & { enrollmentId?: string | null; instructorId?: string };

interface Slot {
  start: string;
  end: string;
  suggestedInstructor: { id: string; name: string };
  suggestedVehicle: { id: string; displayName: string };
}

/** Move a lesson to another day or time, with the same instructor and car unless another is chosen. */
export function MoveLessonDialog({
  lesson,
  selfService,
  onClose,
}: {
  lesson: MovableLesson;
  selfService: boolean;
  onClose: () => void;
}) {
  const { timezone } = useTenant();
  const today = businessDate(new Date(), timezone);
  const lessonDay = businessDate(new Date(lesson.startsAt), timezone);
  const [day, setDay] = useState(lessonDay < today ? today : lessonDay);
  const past = !!day && day < today;
  const [keep, setKeep] = useState(!!lesson.instructorId);
  const [slot, setSlot] = useState<Slot | null>(null);
  const minutes = Math.round((Date.parse(lesson.endsAt) - Date.parse(lesson.startsAt)) / 60_000);
  const trial = lesson.lessonType === 'trial' || !lesson.enrollmentId;
  const avail = useSchoolQuery<{ slots: Slot[] }>(
    ['availability', 'move', lesson.id, day, keep],
    '/scheduling/availability',
    {
      date: day,
      lessonType: lesson.lessonType,
      ...(trial ? { learnerId: lesson.learnerId } : { enrollmentId: lesson.enrollmentId! }),
      durationMinutes: minutes,
      pickup: lesson.pickupRequired || undefined,
      selfService: selfService || undefined,
      ...(keep ? { instructorId: lesson.instructorId, vehicleId: lesson.vehicleId } : {}),
    },
    { enabled: !past },
  );
  const move = useSchoolAction({
    success: 'Lesson moved',
    refresh: [['lessons'], ['schedule-day'], ['enrollment-usage']],
  });
  return (
    <Modal open onClose={onClose} title="Move this lesson" wide>
      <div className="space-y-3">
        <p className="text-sm text-slate-600">
          {lesson.learnerName} · {humanize(lesson.lessonType)} ·{' '}
          {formatDateTime(lesson.startsAt, timezone)}
        </p>
        <div className="flex flex-wrap items-end gap-4">
          <TextField
            label="New day"
            type="date"
            min={today}
            value={day}
            onChange={(v) => {
              setDay(v);
              setSlot(null);
            }}
          />
          {!selfService && lesson.instructorId && (
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={keep}
                onChange={(e) => {
                  setKeep(e.target.checked);
                  setSlot(null);
                }}
              />
              Same instructor and car ({lesson.instructorName}, {lesson.vehicleName})
            </label>
          )}
        </div>
        {past && (
          <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
            That day has already passed. Pick today or a later day.
          </p>
        )}
        {!past && (
          <div>
            <p className="mb-1 text-sm font-medium">Free times</p>
            <Async query={avail}>
              {(a) =>
                a.slots.length === 0 ? (
                  <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
                    Nothing free on this day. Try another day.
                  </p>
                ) : (
                  <ul className="grid max-h-56 grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-4">
                    {a.slots.map((s) => (
                      <li key={s.start}>
                        <button
                          type="button"
                          aria-pressed={slot?.start === s.start}
                          onClick={() => setSlot(s)}
                          className={`min-h-11 w-full rounded-lg border px-2 text-sm ${slot?.start === s.start ? 'border-brand bg-brand/10 font-medium' : 'border-slate-300 hover:bg-slate-50'}`}
                        >
                          {formatTime(s.start, timezone)}
                        </button>
                      </li>
                    ))}
                  </ul>
                )
              }
            </Async>
          </div>
        )}
        {slot && (
          <p className="rounded-lg bg-slate-50 p-3 text-sm">
            <strong>
              {formatTime(slot.start, timezone)} to {formatTime(slot.end, timezone)}
            </strong>{' '}
            with {keep ? lesson.instructorName : slot.suggestedInstructor.name} in{' '}
            {keep ? lesson.vehicleName : slot.suggestedVehicle.displayName}.
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Keep as it is
          </Button>
          <Button
            disabled={!slot}
            loading={move.isPending}
            onClick={() =>
              slot &&
              move.mutate(
                {
                  path: `/lessons/${lesson.id}/move`,
                  body: {
                    startsAt: slot.start,
                    endsAt: slot.end,
                    instructorId: keep ? lesson.instructorId : slot.suggestedInstructor.id,
                    vehicleId: keep ? lesson.vehicleId : slot.suggestedVehicle.id,
                    // the office may move a lesson that is close; the server ignores this for everyone else
                    overrideCutoff: !selfService,
                  },
                },
                { onSuccess: onClose },
              )
            }
          >
            Move lesson
          </Button>
        </div>
      </div>
    </Modal>
  );
}
