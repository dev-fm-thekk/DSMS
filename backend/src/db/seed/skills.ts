import type { ENUMS } from '@dsms/shared';

type Category = (typeof ENUMS.skill_category)[number];

export interface SkillSeed {
  code: string;
  name: string;
  category: Category;
  vehicleType: 'car' | 'scooter';
  core: boolean;
  description: string;
}

/** Platform skills library (tenant_id NULL): every school sees these; schools can add their own. */
export const PLATFORM_SKILLS: SkillSeed[] = [
  // ── Car ──
  {
    code: 'car.cockpit_drill',
    name: 'Cockpit drill and controls',
    category: 'vehicle_control',
    vehicleType: 'car',
    core: false,
    description: 'Seat, mirrors, seatbelt, controls and instruments.',
  },
  {
    code: 'car.clutch_control',
    name: 'Clutch control',
    category: 'vehicle_control',
    vehicleType: 'car',
    core: true,
    description: 'Finding the bite point, smooth take-off, no stalling.',
  },
  {
    code: 'car.steering',
    name: 'Steering',
    category: 'vehicle_control',
    vehicleType: 'car',
    core: true,
    description: 'Hand position and smooth steering at all speeds.',
  },
  {
    code: 'car.gear_changing',
    name: 'Gear changing',
    category: 'vehicle_control',
    vehicleType: 'car',
    core: true,
    description: 'Right gear for speed, smooth up and down shifts.',
  },
  {
    code: 'car.moving_off_stopping',
    name: 'Moving off and stopping',
    category: 'vehicle_control',
    vehicleType: 'car',
    core: true,
    description: 'Safe moving off, controlled stops, handbrake use.',
  },
  {
    code: 'car.hill_start',
    name: 'Hill start',
    category: 'manoeuvres',
    vehicleType: 'car',
    core: true,
    description: 'Moving off uphill without rolling back.',
  },
  {
    code: 'car.reverse_parking',
    name: 'Reverse parking',
    category: 'manoeuvres',
    vehicleType: 'car',
    core: true,
    description: 'Reversing into a bay with correct observation.',
  },
  {
    code: 'car.parallel_parking',
    name: 'Parallel parking',
    category: 'manoeuvres',
    vehicleType: 'car',
    core: true,
    description: 'Parking parallel to the kerb between two vehicles.',
  },
  {
    code: 'car.u_turn',
    name: 'U-turn and turning in the road',
    category: 'manoeuvres',
    vehicleType: 'car',
    core: false,
    description: 'Turning around safely in a narrow road.',
  },
  {
    code: 'car.junctions',
    name: 'Junctions and roundabouts',
    category: 'road_awareness',
    vehicleType: 'car',
    core: true,
    description: 'Approach, observation, priority and positioning.',
  },
  {
    code: 'car.lane_discipline',
    name: 'Lane discipline and overtaking',
    category: 'road_awareness',
    vehicleType: 'car',
    core: false,
    description: 'Keeping lane, safe gaps, overtaking on the right.',
  },
  {
    code: 'car.mirrors_signals',
    name: 'Mirrors and signals',
    category: 'safety',
    vehicleType: 'car',
    core: true,
    description: 'Mirror-signal-manoeuvre routine and hand signals.',
  },
  {
    code: 'car.road_signs',
    name: 'Road signs and rules in practice',
    category: 'rules_and_signals',
    vehicleType: 'car',
    core: false,
    description: 'Reacting correctly to signs, signals and markings.',
  },
  // ── Scooter ──
  {
    code: 'scooter.balance',
    name: 'Balance and posture',
    category: 'vehicle_control',
    vehicleType: 'scooter',
    core: true,
    description: 'Staying balanced at low and normal speed.',
  },
  {
    code: 'scooter.throttle_brake',
    name: 'Throttle and brake control',
    category: 'vehicle_control',
    vehicleType: 'scooter',
    core: true,
    description: 'Smooth acceleration and braking, both brakes.',
  },
  {
    code: 'scooter.starting_stopping',
    name: 'Starting and stopping',
    category: 'vehicle_control',
    vehicleType: 'scooter',
    core: true,
    description: 'Stand, start, move off, stop and park.',
  },
  {
    code: 'scooter.turning',
    name: 'Turning and cornering',
    category: 'manoeuvres',
    vehicleType: 'scooter',
    core: true,
    description: 'Left and right turns at junctions.',
  },
  {
    code: 'scooter.figure_eight',
    name: 'Figure of eight',
    category: 'manoeuvres',
    vehicleType: 'scooter',
    core: true,
    description: 'The RTO test figure-of-eight within the markings.',
  },
  {
    code: 'scooter.road_positioning',
    name: 'Road positioning',
    category: 'road_awareness',
    vehicleType: 'scooter',
    core: false,
    description: 'Lane position, gaps and awareness of larger vehicles.',
  },
  {
    code: 'scooter.signals_mirrors',
    name: 'Signals and mirrors',
    category: 'safety',
    vehicleType: 'scooter',
    core: true,
    description: 'Indicators, mirror checks and shoulder checks.',
  },
  {
    code: 'scooter.helmet_safety',
    name: 'Helmet and safety gear',
    category: 'safety',
    vehicleType: 'scooter',
    core: false,
    description: 'Correct helmet use and protective habits.',
  },
];
