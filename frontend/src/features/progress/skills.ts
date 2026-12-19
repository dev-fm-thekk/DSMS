export interface SkillRow {
  skill_id: string;
  code: string;
  name: string;
  category: string;
  vehicle_type: string;
  is_core_for_test: boolean;
  level: string;
  assessed_at: string | null;
  assessed_by_name: string | null;
}
export interface LearnerProgress {
  learnerId: string;
  skills: SkillRow[];
}
export const LEVELS = [
  'not_started',
  'introduced',
  'needs_practice',
  'competent',
  'test_ready',
] as const;
export const LEVEL_LABEL: Record<string, string> = {
  not_started: 'Not started',
  introduced: 'Introduced',
  needs_practice: 'Needs practice',
  competent: 'Competent',
  test_ready: 'Test ready',
};
export const LEVEL_TONE: Record<string, string> = {
  not_started: 'bg-slate-100 text-slate-600',
  introduced: 'bg-sky-100 text-sky-800',
  needs_practice: 'bg-amber-100 text-amber-800',
  competent: 'bg-emerald-100 text-emerald-800',
  test_ready: 'bg-emerald-600 text-white',
};
