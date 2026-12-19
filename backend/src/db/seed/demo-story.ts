import { DEV_PASSWORD, DEV_USERS } from './dev-credentials';

/**
 * A believable month at FirstGear, made through the real API (so every rule is the real one): enquiries in every state,
 * learners at each point of the journey, part-paid and fully paid enrollments, a driving test coming up, dues, and a
 * pay-as-you-go refresher learner. Safe to run twice: it stops if the story is already there.
 * Development only: it uses the dev staff logins.
 */
export async function seedDemoStory(log: (m: string) => void): Promise<void> {
  const [{ default: request }, { createApp }] = await Promise.all([
    import('supertest'),
    import('@/app'),
  ]);
  const app = createApp();
  const API = '/api/v1';

  const login = await request(app)
    .post(`${API}/auth/login`)
    .send({ email: DEV_USERS.owner.email, password: DEV_PASSWORD });
  const sel = await request(app)
    .post(`${API}/auth/select-tenant`)
    .set('Authorization', `Bearer ${login.body.accessToken}`)
    .send({ slug: 'firstgear' });
  const token = sel.body.accessToken as string;
  const t = `${API}/t/firstgear`;
  const call = async (
    method: 'get' | 'post',
    path: string,
    body?: object,
    okStatus = [200, 201],
  ) => {
    const req =
      method === 'get' ? request(app).get(`${t}${path}`) : request(app).post(`${t}${path}`);
    const r = await req.set('Authorization', `Bearer ${token}`).send(body);
    if (!okStatus.includes(r.status))
      throw new Error(`${method.toUpperCase()} ${path} -> ${r.status} ${JSON.stringify(r.body)}`);
    return r.body;
  };

  if ((await call('get', '/learners?q=Neha%20Joshi')).data?.length) {
    log('demo story is already there');
    return;
  }

  const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
  const courses = Object.fromEntries(
    (await call('get', '/courses')).courses.map((c: { code: string; id: string }) => [
      c.code,
      c.id,
    ]),
  );
  const instructors = (await call('get', '/instructors')).data ?? [];
  const vehicles = (await call('get', '/vehicles')).data ?? [];
  const signature =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

  // enquiries in every state
  const enquiry = (fullName: string, phone: string, source: string, extra: object = {}) =>
    call('post', '/enquiries', { fullName, phone, source, dateOfBirth: '1999-06-10', ...extra });
  await enquiry('Vikram Rao', '+919900010001', 'website');
  const contacted = await enquiry('Anita Deshmukh', '+919900010002', 'referral');
  await call(
    'post',
    `/enquiries/${contacted.id}/activities`,
    {
      type: 'call',
      notes: 'Wants evening slots',
      followUpAt: new Date(Date.now() + 86_400_000).toISOString(),
    },
    [200, 201],
  );
  const lost = await enquiry('Sameer Pawar', '+919900010003', 'phone_call');
  await call('post', `/enquiries/${lost.id}/lost`, { reason: 'price' });
  const trial = await enquiry('Pooja Nair', '+919900010004', 'walk_in');
  await call('post', `/enquiries/${trial.id}/learner`, undefined, [201]);
  log('enquiries: new, contacted with a follow-up, lost, and one ready for a trial');

  // learners enrolled and activated, paying in different ways
  async function enrol(
    name: string,
    phone: string,
    code: string,
    pay: number | 'half' | 'none',
    over: object = {},
  ) {
    const learner = await call('post', '/learners', {
      fullName: name,
      phone,
      dateOfBirth: '1996-03-12',
      address: { line1: '14 Karve Road', pincode: '411004' },
    });
    const e = await call('post', '/enrollments', {
      learnerId: learner.id,
      courseId: courses[code],
      ...over,
    });
    await call('post', `/enrollments/${e.id}/agreement`, {
      signer: { relation: 'self' },
      sendSms: false,
    });
    const shown = await call('get', `/enrollments/${e.id}/agreement`);
    await call(
      'post',
      `/enrollments/${e.id}/agreement/sign-in-person`,
      {
        signerName: name,
        signatureImage: signature,
        accepted: true,
        contentHash: shown.contentHash,
      },
      [200],
    );
    const active = await call('post', `/enrollments/${e.id}/activate`, {}, [200]);
    const amount = pay === 'half' ? Math.floor(active.netPricePaise / 2) : pay === 'none' ? 0 : pay;
    if (amount > 0)
      await call('post', '/payments', {
        learnerId: learner.id,
        amountPaise: amount,
        method: 'upi',
        reference: `UPI${phone.slice(-6)}01`,
      });
    return { learner, enrollment: active };
  }

  const neha = await enrol(
    'Neha Joshi',
    '+919900010011',
    'CAR_LICENCE',
    'half',
    instructors[0] && vehicles[0]
      ? {
          primaryInstructorId: instructors[0].id,
          primaryVehicleId: vehicles.find((v: { vehicleType: string }) => v.vehicleType === 'car')
            ?.id,
        }
      : {},
  );
  const rohan = await enrol('Rohan Mehta', '+919900010012', 'TWO_WHEELER', 350_000);
  await enrol('Isha Kulkarni', '+919900010013', 'CAR_LEARNER', 'half');
  await enrol('Karan Shah', '+919900010014', 'REFRESHER', 'none');
  const draft = await call('post', '/learners', {
    fullName: 'Meera Iyer',
    phone: '+919900010015',
    dateOfBirth: '1994-09-30',
  });
  const draftEnrollment = await call('post', '/enrollments', {
    learnerId: draft.id,
    courseId: courses.CAR_LEARNER,
  });
  await call('post', `/enrollments/${draftEnrollment.id}/agreement`, {
    signer: { relation: 'self' },
    sendSms: false,
  });
  log(
    'learners: part-paid car licence, paid two-wheeler, part-paid car learner, pay-as-you-go refresher, and one waiting to sign',
  );

  // Neha: learner licence issued 40 days ago, driving test booked for next week (the balance falls due)
  const nehaJourney = await call('post', '/licensing/journeys', {
    learnerId: neha.learner.id,
    enrollmentId: neha.enrollment.id,
    licenceClass: 'lmv',
  });
  await call(
    'post',
    `/licensing/journeys/${nehaJourney.id}/learner-licence`,
    { licenceNumber: 'MH12 2026 0061234', issuedOn: day(-40), issuingRto: 'RTO Pune' },
    [201],
  );
  const car = vehicles.find((v: { vehicleType: string }) => v.vehicleType === 'car');
  await call(
    'post',
    `/licensing/journeys/${nehaJourney.id}/dl-tests`,
    { scheduledAt: `${day(6)}T05:00:00.000Z`, vehicleId: car?.id, bookTestDayLesson: false },
    [201],
  );
  // Rohan: still collecting the paperwork
  const rohanJourney = await call('post', '/licensing/journeys', {
    learnerId: rohan.learner.id,
    enrollmentId: rohan.enrollment.id,
    licenceClass: 'mcwg',
  });
  await call('post', `/licensing/journeys/${rohanJourney.id}/stage`, {
    stage: 'documents_verified',
  });
  await call('post', `/licensing/journeys/${rohanJourney.id}/stage`, {
    stage: 'll_applied',
    applicationNumber: 'MH-LL-778812',
  });
  log(
    'licensing: one learner with the driving test next week (balance now due), one applying for the learner licence',
  );

  // a licence fee with a government fee on one invoice
  await call(
    'post',
    `/licensing/journeys/${nehaJourney.id}/invoice`,
    {
      lines: [
        { kind: 'service_fee', description: 'Licence application service', amountPaise: 118_000 },
        { kind: 'government_fee', description: 'RTO driving test fee', amountPaise: 30_000 },
      ],
    },
    [201],
  );
  log('billing: GST invoices, part payments, a government fee passed on with no GST');
}
