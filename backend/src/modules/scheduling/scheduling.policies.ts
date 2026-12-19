import { isLateCancellation, wallClock, type EnumValue, type LessonStatus } from '@dsms/shared';

/** "Tue 22 Dec, 7:00 am": a lesson time as the learner reads it, in the school's own timezone. */
export function lessonWhen(instant: Date, timeZone: string): string {
  const part = (o: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat('en-IN', { timeZone, ...o }).format(instant);
  const day = part({ weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '');
  const time = part({ hour: 'numeric', minute: '2-digit', hour12: true }).replace(
    /\s?([ap])m/i,
    (_, x: string) => ` ${x.toLowerCase()}m`,
  );
  return `${day}, ${time}`;
}

export type CancellationActor = EnumValue<'cancellation_actor'>;

const ALLOWED_TRANSITIONS: Record<LessonStatus, readonly LessonStatus[]> = {
  scheduled: ['in_progress', 'cancelled', 'late_cancelled', 'no_show'],
  in_progress: ['completed'],
  completed: [],
  cancelled: [],
  late_cancelled: [],
  no_show: [],
};

export function canTransitionLesson(from: LessonStatus, to: LessonStatus): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

/**
 * Cancellation outcome rule (PLAN.md §7.4):
 *  - School-side cancels (staff, instructor, system) NEVER consume a credit.
 *  - Learner/guardian cancels strictly less than `cutoffHours` before start become `late_cancelled` (consume credit).
 */
export function computeCancellationOutcome(args: {
  actor: CancellationActor;
  startsAt: Date;
  cancelledAt: Date;
  cutoffHours: number;
}): { status: 'cancelled' | 'late_cancelled'; consumesCredit: boolean } {
  const isSelfService = args.actor === 'learner' || args.actor === 'guardian';
  if (!isSelfService) {
    return { status: 'cancelled', consumesCredit: false };
  }
  const late = isLateCancellation(args.startsAt, args.cancelledAt, args.cutoffHours);
  return { status: late ? 'late_cancelled' : 'cancelled', consumesCredit: late };
}

/** A new lesson cannot begin in the past (a few minutes of slack for a slow clock or a booking made as it starts). */
export const PAST_GRACE_MINUTES = 5;
export function isInThePast(startsAt: Date, now: Date): boolean {
  return startsAt.getTime() < now.getTime() - PAST_GRACE_MINUTES * 60_000;
}

/** A lesson can be started a little early (the instructor is at the car) but not days ahead: payroll pays for what is taught. */
export const EARLY_START_MINUTES = 30;
export function canStartLessonNow(args: { startsAt: Date; now: Date }): boolean {
  return args.now.getTime() >= args.startsAt.getTime() - EARLY_START_MINUTES * 60_000;
}

/** "The learner did not turn up" only makes sense once the lesson time has come. */
export function canMarkNoShowNow(args: { startsAt: Date; now: Date }): boolean {
  return args.now.getTime() >= args.startsAt.getTime();
}

/** Self-service moves are only allowed strictly before the cutoff window. */
export function canLearnerMove(args: { startsAt: Date; now: Date; cutoffHours: number }): boolean {
  return !isLateCancellation(args.startsAt, args.now, args.cutoffHours);
}

/** Subtract pick-up travel buffer from the start time when home pick-up is requested. */
export function computePaddedStart(
  startsAt: Date,
  pickupRequired: boolean,
  pickupBufferMinutes: number,
): Date {
  if (!pickupRequired || pickupBufferMinutes <= 0) return startsAt;
  return new Date(startsAt.getTime() - pickupBufferMinutes * 60_000);
}

export interface ShiftWindow {
  startTime: string; // 'HH:MM'
  endTime: string; // 'HH:MM'
}

/** True if [slotStart, slotEnd) fits completely inside at least one shift window in the school's timezone. */
export function isWithinShiftWindow(
  slotStart: Date,
  slotEnd: Date,
  timeZone: string,
  shifts: readonly ShiftWindow[],
): boolean {
  if (shifts.length === 0) return false;
  const startClock = wallClock(slotStart, timeZone);
  const endClock = wallClock(slotEnd, timeZone);
  return shifts.some((s) => startClock >= s.startTime && endClock <= s.endTime);
}

export interface CandidatePair {
  instructorId: string;
  instructorName: string;
  instructorGender: string;
  vehicleId: string;
  vehicleName: string;
  transmission: string | null;
}

/**
 * Continuity ranking (PLAN.md §7.2 step 7):
 *  1. enrollment's primary instructor
 *  2. enrollment's primary vehicle
 *  3. least-loaded instructor that day
 *  4. stable alphabetical tie-breaker
 */
export function rankCandidatePairs(
  pairs: CandidatePair[],
  opts: {
    primaryInstructorId?: string | null;
    primaryVehicleId?: string | null;
    instructorLoad: Map<string, number>;
  },
): CandidatePair[] {
  return [...pairs].sort((a, b) => {
    const aPrimInst =
      opts.primaryInstructorId && a.instructorId === opts.primaryInstructorId ? 0 : 1;
    const bPrimInst =
      opts.primaryInstructorId && b.instructorId === opts.primaryInstructorId ? 0 : 1;
    if (aPrimInst !== bPrimInst) return aPrimInst - bPrimInst;

    const aPrimVeh = opts.primaryVehicleId && a.vehicleId === opts.primaryVehicleId ? 0 : 1;
    const bPrimVeh = opts.primaryVehicleId && b.vehicleId === opts.primaryVehicleId ? 0 : 1;
    if (aPrimVeh !== bPrimVeh) return aPrimVeh - bPrimVeh;

    const aLoad = opts.instructorLoad.get(a.instructorId) ?? 0;
    const bLoad = opts.instructorLoad.get(b.instructorId) ?? 0;
    if (aLoad !== bLoad) return aLoad - bLoad;

    const nameCmp = a.instructorName.localeCompare(b.instructorName);
    if (nameCmp !== 0) return nameCmp;
    return a.vehicleName.localeCompare(b.vehicleName);
  });
}

/** Determine default booking duration in minutes from lesson type / course. */
export function defaultDurationMinutes(lessonType: string, vehicleType?: string): number {
  if (lessonType === 'refresher') return 60;
  if (lessonType === 'test_day') return 120;
  if (vehicleType === 'scooter') return 30;
  return 45;
}
