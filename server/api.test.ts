import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import type { DatabaseSync } from 'node:sqlite';
import { createDatabase } from './db.ts';
import { createApp } from './app.ts';

const TEST_ADMIN_USER = 'test_komendant';
const TEST_ADMIN_PASS = 'Strong_Qmu_2026!';
const TEST_SECRET = 'unit-test-hmac-sha256-secret-key-2026';

describe('TTJ-Nókis REST API, SQLite ACID, PII hám Qáwipsizlik integraciyalıq testleri', () => {
  let db: DatabaseSync;
  let server: Server;
  let baseUrl = '';
  let resetRateLimiter: () => void;
  let adminToken = '';

  before(async () => {
    db = createDatabase({
      dbPath: ':memory:',
      adminUsername: TEST_ADMIN_USER,
      adminPassword: TEST_ADMIN_PASS,
      seedData: true,
    });

    const created = createApp({
      db,
      tokenSecret: TEST_SECRET,
      maxLoginAttempts: 4,
      loginWindowMs: 60_000,
    });
    resetRateLimiter = created.resetRateLimiter;

    await new Promise<void>((resolve) => {
      server = created.app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        if (addr && typeof addr === 'object') {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    db.close();
  });

  it('9. GET /api/bootstrap hám GET /api/rooms studentlerdiń jeke maǵlıwmatların (PII) ashpaydı', async () => {
    const bootRes = await fetch(`${baseUrl}/api/bootstrap`);
    assert.equal(bootRes.status, 200);
    const bootBody = await bootRes.text();

    // Seeded resident names & student phones must NEVER appear in public bootstrap payload
    assert.equal(bootBody.includes('Joldasbaeva'), false);
    assert.equal(bootBody.includes('+998907214501'), false);
    assert.equal(bootBody.includes('345231100101'), false);

    const roomsRes = await fetch(`${baseUrl}/api/rooms`);
    assert.equal(roomsRes.status, 200);
    const roomsJson = (await roomsRes.json()) as { rooms: Record<string, unknown>[] };
    assert.ok(roomsJson.rooms.length >= 16);
    assert.equal('phone' in roomsJson.rooms[0], false);
    assert.equal('residents' in roomsJson.rooms[0], false);
  });

  it('10. GET /api/applications hám GET /api/residents tokensiz sorawlarda HTTP 401 qaytaradı (PII qorǵawı)', async () => {
    const appsRes = await fetch(`${baseUrl}/api/applications`);
    assert.equal(appsRes.status, 401);

    const residentsRes = await fetch(`${baseUrl}/api/residents`, {
      headers: { Authorization: 'Bearer forged.invalidtoken' },
    });
    assert.equal(residentsRes.status, 401);

    const overviewRes = await fetch(`${baseUrl}/api/admin/overview`);
    assert.equal(overviewRes.status, 401);
  });

  it('11. POST /api/admin/login scrypt parol tekseriwi arqalı jaramlı HMAC-SHA256 Bearer token qaytaradı', async () => {
    resetRateLimiter();

    const wrongRes = await fetch(`${baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: TEST_ADMIN_USER, password: 'WrongPassword!' }),
    });
    assert.equal(wrongRes.status, 401);

    const okRes = await fetch(`${baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: TEST_ADMIN_USER, password: TEST_ADMIN_PASS }),
    });
    assert.equal(okRes.status, 200);
    const body = (await okRes.json()) as { token: string; username: string };
    assert.ok(body.token.includes('.'));
    assert.equal(body.username, TEST_ADMIN_USER);
    adminToken = body.token;
  });

  it('12. POST /api/admin/login shegaradan asqan urınıslarda HTTP 429 Too Many Requests qaytaradı (Rate-Limiter)', async () => {
    resetRateLimiter();

    // maxLoginAttempts = 4 -> 4 attempts processed, 5th attempt must return 429
    for (let i = 0; i < 4; i += 1) {
      const attempt = await fetch(`${baseUrl}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: TEST_ADMIN_USER, password: 'bad' }),
      });
      assert.equal(attempt.status, 401);
    }

    const blocked = await fetch(`${baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: TEST_ADMIN_USER, password: TEST_ADMIN_PASS }),
    });
    assert.equal(blocked.status, 429);
    assert.ok(blocked.headers.get('retry-after'));

    resetRateLimiter();
  });

  it('13. POST /api/applications onlayn arzanı qabıl etedi hám GET /api/applications/track/:code arqalı baqlaydı', async () => {
    // Room 6 (1-TTJ, 310-bólme, erler, capacity 4, occupied 0)
    const createRes = await fetch(`${baseUrl}/api/applications`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        full_name: 'Sansızbaev Nurasıl Baxıtbaevich',
        hemis_id: '345231199001',
        faculty: 'Matematika fakulteti',
        course: 3,
        gender: 'erler',
        phone: '+998907119901',
        privilege_category: 'jaslar_dápteri_belsendi',
        room_id: 6,
      }),
    });
    assert.equal(createRes.status, 201);
    const created = (await createRes.json()) as { application_code: string; status: string };
    assert.match(created.application_code, /^ARZ-2026-/);
    assert.equal(created.status, 'kutilmekte');

    const trackRes = await fetch(`${baseUrl}/api/applications/track/${created.application_code}`);
    assert.equal(trackRes.status, 200);
    const tracked = (await trackRes.json()) as {
      application: { full_name: string; masked_phone: string; status: string };
    };
    assert.equal(tracked.application.full_name, 'Sansızbaev Nurasıl Baxıtbaevich');
    assert.equal(tracked.application.masked_phone, '+998 ** ***-99-01');
    assert.equal(tracked.application.status, 'kutilmekte');
  });

  it('14. POST /api/applications nadurıs jınıs bloki yamasa qaytalanǵan HEMIS ID bolǵanda qátelik qaytaradı', async () => {
    // Room 1 is qizlar block -> submitting erler must return 400
    const mismatchRes = await fetch(`${baseUrl}/api/applications`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        full_name: 'Nuratdinov Dawranbek',
        hemis_id: '345231199002',
        faculty: 'Fizika fakulteti',
        course: 2,
        gender: 'erler',
        phone: '+998907119902',
        privilege_category: 'ulıwma_tiykarda',
        room_id: 1,
      }),
    });
    assert.equal(mismatchRes.status, 400);

    // Duplicate HEMIS ID 345231199001 from test #13 must return 409
    const dupRes = await fetch(`${baseUrl}/api/applications`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        full_name: 'Sansızbaev Nurasıl Baxıtbaevich',
        hemis_id: '345231199001',
        faculty: 'Matematika fakulteti',
        course: 3,
        gender: 'erler',
        phone: '+998907119901',
        privilege_category: 'jaslar_dápteri_belsendi',
        room_id: 6,
      }),
    });
    assert.equal(dupRes.status, 409);
  });

  it('15. POST /api/applications/:id/approve ACID BEGIN IMMEDIATE tranzakciyasında bólme tolı bolǵanda HTTP 409 Conflict qaytaradı', async () => {
    // Room 15 (3-TTJ, 308-bólme, erler, capacity 2, currently occupied_beds = 1 -> only 1 bed left!)
    const app1Res = await fetch(`${baseUrl}/api/applications`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        full_name: ' Student Birinshi Talaban'.trim(),
        hemis_id: '345231199101',
        faculty: 'Matematika fakulteti',
        course: 2,
        gender: 'erler',
        phone: '+998913009101',
        privilege_category: 'alıstaǵı_aymaq',
        room_id: 15,
      }),
    });
    assert.equal(app1Res.status, 201);
    const app1Code = ((await app1Res.json()) as { application_code: string }).application_code;

    const app2Res = await fetch(`${baseUrl}/api/applications`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        full_name: 'Student Ekinshi Talaban',
        hemis_id: '345231199102',
        faculty: 'Matematika fakulteti',
        course: 2,
        gender: 'erler',
        phone: '+998913009102',
        privilege_category: 'alıstaǵı_aymaq',
        room_id: 15,
      }),
    });
    assert.equal(app2Res.status, 201);
    const app2Code = ((await app2Res.json()) as { application_code: string }).application_code;

    // Fetch application IDs as Admin
    const listRes = await fetch(`${baseUrl}/api/applications`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(listRes.status, 200);
    const allApps = ((await listRes.json()) as {
      applications: { id: number; application_code: string }[];
    }).applications;

    const id1 = allApps.find((a) => a.application_code === app1Code)!.id;
    const id2 = allApps.find((a) => a.application_code === app2Code)!.id;

    // Approving first application fills bed #2 of capacity 2 -> HTTP 200
    const approve1 = await fetch(`${baseUrl}/api/applications/${id1}/approve`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(approve1.status, 200);
    const approve1Data = (await approve1.json()) as { order_code: string; bed_number: number };
    assert.equal(approve1Data.bed_number, 2);
    assert.match(approve1Data.order_code, /^JOL-2026-/);

    // Approving second application for the now-full room MUST roll back and return HTTP 409 Conflict!
    const approve2 = await fetch(`${baseUrl}/api/applications/${id2}/approve`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(approve2.status, 409);
  });

  it('16. POST /api/residents tikkeley jaylastırıwda tolı bólmege ekinshi ret student qosıwdı HTTP 409 menen bloklaydı', async () => {
    // Room 7 (1-TTJ 402-bólme, capacity 2, occupied_beds 2 -> already full)
    const directRes = await fetch(`${baseUrl}/api/residents`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        full_name: 'Artıqsha Orın Talabanı',
        hemis_id: '345231199333',
        faculty: 'Yuridika fakulteti',
        course: 1,
        gender: 'erler',
        phone: '+998931112233',
        privilege_category: 'ulıwma_tiykarda',
        room_id: 7,
      }),
    });
    assert.equal(directRes.status, 409);
  });

  it('17. Admin CRUD (/api/rooms) jańa bólme qosıw, ózgertiw hám óshiriwdi tek avtorizaciyalanǵan tokende orınlaydı', async () => {
    const unauthCreate = await fetch(`${baseUrl}/api/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        building_id: 1,
        room_number: '215',
        floor: 2,
        capacity: 3,
        gender_block: 'qizlar',
        monthly_fee_uzs: 260_000,
      }),
    });
    assert.equal(unauthCreate.status, 401);

    const authCreate = await fetch(`${baseUrl}/api/rooms`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        building_id: 1,
        room_number: '215',
        floor: 2,
        capacity: 3,
        gender_block: 'qizlar',
        monthly_fee_uzs: 260_000,
        amenities: ['Wi-Fi', 'Kondicioner'],
      }),
    });
    assert.equal(authCreate.status, 201);
    const createdRoom = ((await authCreate.json()) as { room: { id: number; capacity: number } })
      .room;

    const authUpdate = await fetch(`${baseUrl}/api/rooms/${createdRoom.id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        building_id: 1,
        room_number: '215',
        floor: 2,
        capacity: 4,
        gender_block: 'qizlar',
        monthly_fee_uzs: 250_000,
        amenities: ['Wi-Fi'],
      }),
    });
    assert.equal(authUpdate.status, 200);

    const authDelete = await fetch(`${baseUrl}/api/rooms/${createdRoom.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(authDelete.status, 200);
  });

  it('18. PATCH /api/payments/:id hám GET /api/admin/overview aylıq tólem statusı menen KPI analitikasın jańalaydı', async () => {
    const resListReq = await fetch(`${baseUrl}/api/residents`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(resListReq.status, 200);
    const residents = ((await resListReq.json()) as {
      residents: { payment_id: number; payment_status: string }[];
    }).residents;

    const debtor = residents.find((r) => r.payment_status === 'qarizdar');
    assert.ok(debtor?.payment_id);

    const patchRes = await fetch(`${baseUrl}/api/payments/${debtor.payment_id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ status: 'tolengen' }),
    });
    assert.equal(patchRes.status, 200);

    const kpiRes = await fetch(`${baseUrl}/api/admin/overview`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(kpiRes.status, 200);
    const kpi = ((await kpiRes.json()) as {
      kpi: { total_residents: number; monthly_collected_uzs: number };
    }).kpi;
    assert.ok(kpi.total_residents >= 20);
    assert.ok(kpi.monthly_collected_uzs > 0);
  });
});
