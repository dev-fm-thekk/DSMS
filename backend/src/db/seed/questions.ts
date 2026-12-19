import type { ENUMS } from '@dsms/shared';
import { MORE_QUESTIONS } from './questions-more';

type Category = (typeof ENUMS.question_category)[number];

export interface QuestionSeed {
  category: Category;
  text: string;
  options: [string, string, string, string];
  correct: 0 | 1 | 2 | 3;
  explanation: string;
  difficulty: 1 | 2 | 3;
}

/**
 * Platform practice-test bank (tenant_id NULL). Text-only for now; sign images are attached later via image_file_id.
 * About 100 questions in all (this file and questions-more.ts). Have them reviewed against your state's RTO syllabus before launch.
 */
const BASE_QUESTIONS: QuestionSeed[] = [
  // ── Road signs ──
  {
    category: 'road_signs',
    text: 'A red octagonal sign with the word STOP means you must:',
    options: [
      'Slow down and continue',
      'Come to a complete halt and proceed only when safe',
      'Stop only if other vehicles are present',
      'Sound the horn and continue',
    ],
    correct: 1,
    explanation:
      'At a STOP sign you must always stop completely at the line, look, and go only when the road is clear.',
    difficulty: 1,
  },
  {
    category: 'road_signs',
    text: 'A downward-pointing triangle with a red border is the sign for:',
    options: ['No entry', 'Give way', 'Dangerous bend', 'Speed limit'],
    correct: 1,
    explanation:
      'This is the GIVE WAY sign. Slow down and let traffic on the major road pass first.',
    difficulty: 1,
  },
  {
    category: 'road_signs',
    text: 'A circular sign with a red border and a horizontal white bar means:',
    options: ['One way', 'No entry', 'No parking', 'Compulsory stop'],
    correct: 1,
    explanation: 'This is the NO ENTRY sign. Vehicles may not enter from this side.',
    difficulty: 1,
  },
  {
    category: 'road_signs',
    text: 'Circular signs with a red border are:',
    options: [
      'Informatory signs',
      'Prohibitory (do not) signs',
      'Warning signs',
      'Direction signs',
    ],
    correct: 1,
    explanation: 'Red-bordered circles are prohibitory signs: they tell you what you must NOT do.',
    difficulty: 1,
  },
  {
    category: 'road_signs',
    text: 'Triangular signs with a red border are:',
    options: ['Mandatory signs', 'Warning signs', 'Parking signs', 'Informatory signs'],
    correct: 1,
    explanation: 'Triangular signs warn of hazards ahead such as a bend, school or crossing.',
    difficulty: 1,
  },
  {
    category: 'road_signs',
    text: 'A blue circular sign with a white arrow pointing straight up means:',
    options: [
      'Go straight only (compulsory)',
      'Road ends ahead',
      'One way street ahead only',
      'Overtaking allowed',
    ],
    correct: 0,
    explanation: 'Blue circular signs are mandatory: you must follow the direction shown.',
    difficulty: 2,
  },
  {
    category: 'road_signs',
    text: 'Rectangular blue or green signs giving places, facilities or directions are:',
    options: ['Prohibitory signs', 'Warning signs', 'Informatory signs', 'Compulsory signs'],
    correct: 2,
    explanation:
      'Informatory signs are rectangular and give information such as destinations, parking and hospitals.',
    difficulty: 1,
  },
  {
    category: 'road_signs',
    text: 'A sign showing a horn crossed out inside a red circle means:',
    options: ['Use horn only at night', 'Horn prohibited', 'Hospital ahead', 'Sound horn at bends'],
    correct: 1,
    explanation: 'Do not sound the horn in silent zones such as near hospitals and schools.',
    difficulty: 1,
  },
  {
    category: 'road_signs',
    text: 'A number inside a red-bordered circle (for example 50) indicates:',
    options: [
      'The distance to the next town',
      'The maximum speed limit in km/h',
      'The road number',
      'The minimum speed',
    ],
    correct: 1,
    explanation: 'It is the maximum permitted speed in km/h for that stretch of road.',
    difficulty: 1,
  },
  {
    category: 'road_signs',
    text: 'A yellow traffic light means:',
    options: [
      'Speed up and cross',
      'Stop if you can do so safely, be ready to stop',
      'Proceed with caution always',
      'Turn left only',
    ],
    correct: 1,
    explanation:
      'Amber warns that the signal is about to turn red. Stop unless it is unsafe to do so.',
    difficulty: 1,
  },
  {
    category: 'road_signs',
    text: 'A "school ahead" warning sign tells you to:',
    options: [
      'Increase speed',
      'Be prepared for children and slow down',
      'Take the next left',
      'Park here',
    ],
    correct: 1,
    explanation: 'Slow down, be alert for children crossing and do not overtake near schools.',
    difficulty: 1,
  },
  {
    category: 'road_signs',
    text: 'Zebra crossing markings on the road mean:',
    options: [
      'Pedestrians have the right of way when crossing',
      'Vehicles may park',
      'Overtaking is allowed',
      'Cyclists only',
    ],
    correct: 0,
    explanation: 'Slow down and stop for pedestrians on or waiting to use a zebra crossing.',
    difficulty: 1,
  },
  // ── Traffic rules ──
  {
    category: 'traffic_rules',
    text: 'In India vehicles are driven on the:',
    options: [
      'Right side of the road',
      'Left side of the road',
      'Centre of the road',
      'Either side',
    ],
    correct: 1,
    explanation: 'Traffic keeps left in India. Overtaking is normally on the right.',
    difficulty: 1,
  },
  {
    category: 'traffic_rules',
    text: 'You should normally overtake another vehicle on its:',
    options: ['Left side', 'Right side', 'Either side', 'Shoulder of the road'],
    correct: 1,
    explanation:
      'Overtake on the right, unless the vehicle ahead is turning right and you can pass safely on the left.',
    difficulty: 1,
  },
  {
    category: 'traffic_rules',
    text: 'The minimum age to drive a gearless motorcycle up to 50 cc is:',
    options: ['14 years', '16 years', '18 years', '21 years'],
    correct: 1,
    explanation:
      '16 years for motorcycles up to 50 cc (with the consent of a guardian); 18 for geared two-wheelers and cars.',
    difficulty: 2,
  },
  {
    category: 'traffic_rules',
    text: "A learner's licence is valid for:",
    options: ['3 months', '6 months', '12 months', '5 years'],
    correct: 1,
    explanation:
      "A learner's licence is valid for 6 months. Apply for the driving licence within that time.",
    difficulty: 1,
  },
  {
    category: 'traffic_rules',
    text: 'At a roundabout you should give way to:',
    options: [
      'Traffic entering from your left',
      'Traffic already on the roundabout',
      'The largest vehicle',
      'Nobody',
    ],
    correct: 1,
    explanation: 'Traffic already circulating on the roundabout has priority.',
    difficulty: 2,
  },
  {
    category: 'traffic_rules',
    text: 'When an ambulance sounds its siren behind you, you should:',
    options: [
      'Speed up',
      'Give way by moving to the left and stopping if needed',
      'Ignore it',
      'Stop in the middle of the road',
    ],
    correct: 1,
    explanation: 'Emergency vehicles must be given way. Pull to the left and let them pass.',
    difficulty: 1,
  },
  {
    category: 'traffic_rules',
    text: 'On a narrow hill road, which vehicle has the right of way?',
    options: [
      'The one going downhill',
      'The one going uphill',
      'The larger vehicle',
      'The faster vehicle',
    ],
    correct: 1,
    explanation: 'The vehicle going uphill has priority; the downhill driver should give way.',
    difficulty: 2,
  },
  {
    category: 'traffic_rules',
    text: 'Using a mobile phone while driving is:',
    options: [
      'Allowed on empty roads',
      'Allowed with a headset only',
      'Prohibited and dangerous',
      'Allowed at low speed',
    ],
    correct: 2,
    explanation:
      'Distracted driving causes crashes and is an offence. Stop in a safe place to use a phone.',
    difficulty: 1,
  },
  {
    category: 'traffic_rules',
    text: 'The signal for a right turn using the hand is:',
    options: [
      'Right arm extended horizontally',
      'Right arm pointing down',
      'Left arm raised',
      'Right arm raised and waving',
    ],
    correct: 0,
    explanation:
      'Extend the right arm horizontally to show a right turn when indicators are not working.',
    difficulty: 2,
  },
  {
    category: 'traffic_rules',
    text: 'Which documents must you carry while driving?',
    options: [
      'Only the driving licence',
      'Driving licence, registration certificate, insurance and PUC certificate',
      'Only insurance',
      'Passport and licence',
    ],
    correct: 1,
    explanation:
      'Carry your driving licence, vehicle RC, valid insurance and pollution-under-control certificate.',
    difficulty: 2,
  },
  {
    category: 'traffic_rules',
    text: 'Third-party insurance for a motor vehicle is:',
    options: [
      'Optional',
      'Compulsory by law',
      'Needed only for commercial vehicles',
      'Needed only on highways',
    ],
    correct: 1,
    explanation:
      'At least third-party insurance is mandatory for every motor vehicle used on a public road.',
    difficulty: 1,
  },
  {
    category: 'traffic_rules',
    text: 'Parking is NOT allowed:',
    options: [
      'Near a bend or on a bridge',
      'In a designated parking bay',
      'In front of your own house with permission',
      'In a parking lot',
    ],
    correct: 0,
    explanation:
      'Never park on bends, bridges, near crossings or anywhere that blocks the view or traffic.',
    difficulty: 1,
  },
  // ── Road safety ──
  {
    category: 'road_safety',
    text: 'Seat belts must be worn by:',
    options: ['Only the driver', 'The driver and passengers', 'Only on highways', 'Only at night'],
    correct: 1,
    explanation: 'Wear a seat belt on every journey; it greatly reduces injury in a crash.',
    difficulty: 1,
  },
  {
    category: 'road_safety',
    text: 'On a two-wheeler a helmet must be worn by:',
    options: [
      'The rider only',
      'The rider and the pillion rider',
      'Only on highways',
      'Only when the road is busy',
    ],
    correct: 1,
    explanation: 'Both rider and pillion must wear a properly fastened ISI-marked helmet.',
    difficulty: 1,
  },
  {
    category: 'road_safety',
    text: 'The legal limit of alcohol in the blood for driving is:',
    options: ['30 mg per 100 ml', '60 mg per 100 ml', '100 mg per 100 ml', 'Any amount is allowed'],
    correct: 0,
    explanation:
      'Driving with more than 30 mg of alcohol per 100 ml of blood is an offence. The safest limit is zero.',
    difficulty: 2,
  },
  {
    category: 'road_safety',
    text: 'To keep a safe distance from the vehicle ahead you should keep at least:',
    options: [
      'A one-second gap',
      'A two to three second gap, more in rain',
      'No gap',
      'A ten-second gap always',
    ],
    correct: 1,
    explanation: 'Use the two-second rule in dry weather and double it on wet roads.',
    difficulty: 2,
  },
  {
    category: 'road_safety',
    text: 'When another vehicle approaches at night you should:',
    options: [
      'Keep high beam on',
      'Dip your headlights',
      'Switch off headlights',
      'Flash high beam continuously',
    ],
    correct: 1,
    explanation: 'Dip your headlights so that you do not dazzle oncoming drivers.',
    difficulty: 1,
  },
  // ── Vehicle basics ──
  {
    category: 'vehicle_basics',
    text: 'In a manual car, the pedal on the far left is the:',
    options: ['Accelerator', 'Brake', 'Clutch', 'Handbrake'],
    correct: 2,
    explanation: 'Clutch (left), brake (middle), accelerator (right).',
    difficulty: 1,
  },
  {
    category: 'vehicle_basics',
    text: 'A dual-control training car has:',
    options: [
      'Two steering wheels',
      'An extra brake (and often clutch) for the instructor',
      'Two engines',
      'Automatic gears only',
    ],
    correct: 1,
    explanation: 'The instructor can brake from the passenger seat to keep learners safe.',
    difficulty: 1,
  },
  // ── First aid & emergency ──
  {
    category: 'first_aid_emergency',
    text: 'After a road accident with injured people your first priority is to:',
    options: [
      'Leave the scene quickly',
      'Call emergency services (112) and help the injured safely',
      'Take photographs only',
      'Move all vehicles first',
    ],
    correct: 1,
    explanation:
      'Call for help and give first aid within your ability. Good Samaritans are protected by law.',
    difficulty: 1,
  },
  {
    category: 'first_aid_emergency',
    text: 'The all-India single emergency number is:',
    options: ['100', '108', '112', '101'],
    correct: 2,
    explanation:
      '112 is the national emergency number; 108 is the ambulance number in many states.',
    difficulty: 1,
  },
];

/** Every platform question: the 33 originals and the rest. */
export const PLATFORM_QUESTIONS: QuestionSeed[] = spreadAnswers([
  ...BASE_QUESTIONS,
  ...MORE_QUESTIONS,
]);

/** Options that read best in a fixed order (numbers, "shorter / the same / longer") are never shuffled. */
function hasFixedOrder(options: string[]): boolean {
  const lower = options.map((o) => o.trim().toLowerCase());
  return (
    options.every((o) => /^\d/.test(o.trim())) ||
    (lower.includes('shorter') && lower.includes('longer'))
  );
}

/**
 * Spreads the right answer over the four places so a learner cannot guess by position: each question's correct option
 * is swapped into place A, B, C, D in turn (same result every time). The wrong options keep their wording.
 */
function spreadAnswers(list: QuestionSeed[]): QuestionSeed[] {
  return list.map((q, i) => {
    if (hasFixedOrder(q.options)) return q;
    const target = (i % 4) as 0 | 1 | 2 | 3;
    if (q.correct === target) return q;
    const options = [...q.options] as QuestionSeed['options'];
    [options[q.correct], options[target]] = [options[target], options[q.correct]];
    return { ...q, options, correct: target };
  });
}
