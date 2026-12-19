/**
 * Local DEVELOPMENT logins created by `pnpm db:seed`. Never used when NODE_ENV=production
 * (production seeding only creates plans, the shared library and a platform admin from environment variables).
 *
 * Staff sign in with email + password. Everyone else signs in with their phone number and the OTP
 * (set OTP_DEV_FIXED_CODE=123456 in backend/.env so the code is predictable locally).
 */
export const DEV_PASSWORD = 'DevPass#2026';

export const DEV_USERS = {
  platformAdmin: {
    fullName: 'Platform Admin',
    email: 'admin@platform.test',
    phone: '+919900000000',
  },

  // FirstGear Driving School
  owner: { fullName: 'Meera Kulkarni', email: 'owner@firstgear.test', phone: '+919900000001' },
  manager: { fullName: 'Rohan Deshmukh', email: 'manager@firstgear.test', phone: '+919900000002' },
  // Also a manager at Roadstar: one person, two schools.
  staff: { fullName: 'Priya Joshi', email: 'staff@firstgear.test', phone: '+919900000003' },
  learner: { fullName: 'Aarav Patil', email: null, phone: '+919900000201' },
  guardian: { fullName: 'Sunil Patil', email: null, phone: '+919900000301' },

  // Roadstar Motor Training (second school, starter plan)
  roadstarOwner: {
    fullName: 'Vikram Shinde',
    email: 'owner@roadstar.test',
    phone: '+919900000401',
  },
} as const;

export const FIRSTGEAR_INSTRUCTORS = [
  { name: 'Anil Gaikwad', gender: 'male', phone: '+919900000101', rate: 30000, types: ['car'] },
  {
    name: 'Sunita More',
    gender: 'female',
    phone: '+919900000102',
    rate: 32000,
    types: ['car', 'simulator'],
  },
  { name: 'Ramesh Pawar', gender: 'male', phone: '+919900000103', rate: 30000, types: ['car'] },
  {
    name: 'Kavita Jadhav',
    gender: 'female',
    phone: '+919900000104',
    rate: 32000,
    types: ['car', 'scooter'],
  },
  {
    name: 'Prakash Shinde',
    gender: 'male',
    phone: '+919900000105',
    rate: 28000,
    types: ['scooter'],
  },
  { name: 'Deepak Bhosale', gender: 'male', phone: '+919900000106', rate: 30000, types: ['car'] },
  {
    name: 'Neha Kale',
    gender: 'female',
    phone: '+919900000107',
    rate: 32000,
    types: ['car', 'scooter'],
  },
  {
    name: 'Sanjay Kamble',
    gender: 'male',
    phone: '+919900000108',
    rate: 30000,
    types: ['car', 'simulator'],
  },
  { name: 'Vijay Chavan', gender: 'male', phone: '+919900000109', rate: 28000, types: ['scooter'] },
  { name: 'Manoj Salunkhe', gender: 'male', phone: '+919900000110', rate: 30000, types: ['car'] },
] as const;
