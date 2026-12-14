import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { hashPasswordScrypt } from './auth.ts';

export interface DbInitOptions {
  dbPath: string;
  adminUsername?: string;
  adminPassword?: string;
  seedData?: boolean;
}

export function createDatabase(options: DbInitOptions): DatabaseSync {
  if (options.dbPath !== ':memory:') {
    const dir = path.dirname(options.dbPath);
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new DatabaseSync(options.dbPath);

  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA busy_timeout = 5000;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS buildings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      address TEXT NOT NULL,
      floors INTEGER NOT NULL CHECK(floors BETWEEN 1 AND 10),
      gender_policy TEXT NOT NULL,
      monthly_fee_uzs INTEGER NOT NULL CHECK(monthly_fee_uzs >= 0),
      commandant_name TEXT NOT NULL,
      commandant_phone TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS rooms (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      building_id INTEGER NOT NULL REFERENCES buildings(id) ON DELETE RESTRICT,
      room_number TEXT NOT NULL,
      floor INTEGER NOT NULL CHECK(floor BETWEEN 1 AND 10),
      capacity INTEGER NOT NULL CHECK(capacity IN (2, 3, 4)),
      occupied_beds INTEGER NOT NULL DEFAULT 0 CHECK(occupied_beds >= 0 AND occupied_beds <= capacity),
      gender_block TEXT NOT NULL CHECK(gender_block IN ('erler', 'qizlar')),
      monthly_fee_uzs INTEGER NOT NULL CHECK(monthly_fee_uzs >= 0),
      amenities TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(building_id, room_number)
    );

    CREATE TABLE IF NOT EXISTS applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      application_code TEXT NOT NULL UNIQUE,
      order_code TEXT UNIQUE,
      full_name TEXT NOT NULL,
      hemis_id TEXT NOT NULL,
      faculty TEXT NOT NULL,
      course INTEGER NOT NULL CHECK(course BETWEEN 1 AND 4),
      gender TEXT NOT NULL CHECK(gender IN ('erler', 'qizlar')),
      phone TEXT NOT NULL,
      privilege_category TEXT NOT NULL,
      room_id INTEGER NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT,
      status TEXT NOT NULL DEFAULT 'kutilmekte' CHECK(status IN ('kutilmekte', 'tastiyiqlandi', 'biykar_etildi')),
      rejection_reason TEXT,
      submitted_at TEXT NOT NULL DEFAULT (datetime('now')),
      reviewed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS residents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      application_id INTEGER UNIQUE REFERENCES applications(id) ON DELETE SET NULL,
      full_name TEXT NOT NULL,
      hemis_id TEXT NOT NULL UNIQUE,
      faculty TEXT NOT NULL,
      course INTEGER NOT NULL CHECK(course BETWEEN 1 AND 4),
      gender TEXT NOT NULL CHECK(gender IN ('erler', 'qizlar')),
      phone TEXT NOT NULL,
      privilege_category TEXT NOT NULL,
      room_id INTEGER NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT,
      bed_number INTEGER NOT NULL CHECK(bed_number >= 1),
      order_code TEXT NOT NULL UNIQUE,
      check_in_date TEXT NOT NULL DEFAULT (date('now')),
      active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0, 1))
    );

    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      resident_id INTEGER NOT NULL REFERENCES residents(id) ON DELETE CASCADE,
      month_label TEXT NOT NULL,
      amount_uzs INTEGER NOT NULL CHECK(amount_uzs >= 0),
      status TEXT NOT NULL DEFAULT 'qarizdar' CHECK(status IN ('tolengen', 'qarizdar')),
      paid_at TEXT,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(resident_id, month_label)
    );

    CREATE TABLE IF NOT EXISTS security_config (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  initializeAdminCredentials(
    db,
    options.adminUsername ?? process.env.ADMIN_USERNAME ?? 'komendant',
    options.adminPassword ?? process.env.ADMIN_INITIAL_PASSWORD ?? 'Qmu_Ttj_2026!'
  );

  if (options.seedData !== false) {
    seedInitialDormitoryData(db);
  }

  return db;
}

function initializeAdminCredentials(db: DatabaseSync, username: string, password: string): void {
  const existing = db
    .prepare("SELECT value FROM security_config WHERE key = 'admin_password_hash'")
    .get() as { value?: string } | undefined;

  if (existing?.value) {
    return;
  }

  const { salt, hash } = hashPasswordScrypt(password);
  const upsert = db.prepare(`
    INSERT INTO security_config (key, value, updated_at)
    VALUES (?, ?, datetime('now'))
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')
  `);

  upsert.run('admin_username', username);
  upsert.run('admin_password_salt', salt);
  upsert.run('admin_password_hash', hash);
}

function seedInitialDormitoryData(db: DatabaseSync): void {
  const countRow = db.prepare('SELECT COUNT(*) as cnt FROM buildings').get() as { cnt: number };
  if (countRow.cnt > 0) {
    return;
  }

  db.exec('BEGIN IMMEDIATE TRANSACTION;');
  try {
    const insertBuilding = db.prepare(`
      INSERT INTO buildings (code, name, address, floors, gender_policy, monthly_fee_uzs, commandant_name, commandant_phone)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insertBuilding.run(
      '1-TTJ',
      '1-sanlı Studentler turar jayı (Matematika hám IT bloki)',
      'Nókis qalası, Ch. Abdirov kóshesi, 1A-jay',
      4,
      '1–2-qabatlar: Qızlar bloki | 3–4-qabatlar: Er balalar bloki',
      260_000,
      'Seytnazarova Gúlnara Saparbaevna',
      '+998612234510'
    );

    insertBuilding.run(
      '2-TTJ',
      '2-sanlı Studentler turar jayı (Tábiyiy hám gumanitar pánler)',
      'Nókis qalası, Ch. Abdirov kóshesi, 1B-jay',
      4,
      '1–2-qabatlar: Qızlar bloki | 3–4-qabatlar: Er balalar bloki',
      240_000,
      'Qurbanbaev Azamat Nietullaevich',
      '+998612234512'
    );

    insertBuilding.run(
      '3-TTJ',
      '3-sanlı Jańa studentler jataqxanası (Komfort korpusı)',
      'Nókis qalası, Universitet qalashası, 3-korpus',
      4,
      '1–2-qabatlar: Qızlar bloki | 3–4-qabatlar: Er balalar bloki',
      300_000,
      'Tleumuratova Aygúl Keńesbaevna',
      '+998612234518'
    );

    const insertRoom = db.prepare(`
      INSERT INTO rooms (building_id, room_number, floor, capacity, occupied_beds, gender_block, monthly_fee_uzs, amenities)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const seedRooms: Array<
      [number, string, number, number, number, 'erler' | 'qizlar', number, string[]]
    > = [
      // 1-TTJ
      [1, '101', 1, 2, 1, 'qizlar', 280_000, ['Wi-Fi', 'Jeke shkaf', 'Oqıw stolı', 'Kondicioner']],
      [1, '102', 1, 3, 0, 'qizlar', 260_000, ['Wi-Fi', 'Jeke shkaf', 'Oqıw stolı']],
      [1, '204', 2, 4, 2, 'qizlar', 240_000, ['Wi-Fi', 'Oqıw stolı', 'Kiyim shkafı']],
      [1, '208', 2, 3, 3, 'qizlar', 260_000, ['Wi-Fi', 'Jeke shkaf', 'Oqıw stolı']],
      [1, '305', 3, 3, 1, 'erler', 260_000, ['Wi-Fi', 'Jeke shkaf', 'Oqıw stolı']],
      [1, '310', 3, 4, 0, 'erler', 240_000, ['Wi-Fi', 'Oqıw stolı', 'Kiyim shkafı']],
      [1, '402', 4, 2, 2, 'erler', 280_000, ['Wi-Fi', 'Jeke shkaf', 'Kondicioner', 'Muzlatqısh']],
      [1, '407', 4, 4, 2, 'erler', 240_000, ['Wi-Fi', 'Oqıw stolı', 'Kiyim shkafı']],

      // 2-TTJ
      [2, '105', 1, 3, 1, 'qizlar', 240_000, ['Wi-Fi', 'Oqıw stolı', 'Jeke shkaf']],
      [2, '201', 2, 4, 0, 'qizlar', 220_000, ['Wi-Fi', 'Oqıw stolı']],
      [2, '303', 3, 4, 3, 'erler', 220_000, ['Wi-Fi', 'Oqıw stolı', 'Kiyim shkafı']],
      [2, '401', 4, 3, 0, 'erler', 240_000, ['Wi-Fi', 'Jeke shkaf', 'Oqıw stolı']],

      // 3-TTJ
      [3, '103', 1, 2, 0, 'qizlar', 320_000, ['Wi-Fi 6', 'Jeke duwsh', 'Kondicioner', 'Muzlatqısh']],
      [3, '206', 2, 2, 1, 'qizlar', 320_000, ['Wi-Fi 6', 'Jeke duwsh', 'Kondicioner', 'Muzlatqısh']],
      [3, '308', 3, 2, 1, 'erler', 320_000, ['Wi-Fi 6', 'Jeke duwsh', 'Kondicioner', 'Muzlatqısh']],
      [3, '404', 4, 3, 2, 'erler', 300_000, ['Wi-Fi 6', 'Kondicioner', 'Oqıw stolı', 'Muzlatqısh']],
    ];

    for (const r of seedRooms) {
      insertRoom.run(r[0], r[1], r[2], r[3], r[4], r[5], r[6], JSON.stringify(r[7]));
    }

    const insertApp = db.prepare(`
      INSERT INTO applications (
        application_code, order_code, full_name, hemis_id, faculty, course, gender, phone,
        privilege_category, room_id, status, rejection_reason, submitted_at, reviewed_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertResident = db.prepare(`
      INSERT INTO residents (
        application_id, full_name, hemis_id, faculty, course, gender, phone,
        privilege_category, room_id, bed_number, order_code, check_in_date, active
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `);

    const insertPayment = db.prepare(`
      INSERT INTO payments (resident_id, month_label, amount_uzs, status, paid_at)
      VALUES (?, ?, ?, ?, ?)
    `);

    // Approved applications + matching residents corresponding strictly to occupied_beds counts above!
    // Let's keep occupied_beds in exact sync with seeded residents:
    // Room 1 (1-TTJ 101, cap 2, occ 1) -> 1 resident
    // Room 3 (1-TTJ 204, cap 4, occ 2) -> 2 residents
    // Room 4 (1-TTJ 208, cap 3, occ 3) -> 3 residents
    // Room 5 (1-TTJ 305, cap 3, occ 1) -> 1 resident
    // Room 7 (1-TTJ 402, cap 2, occ 2) -> 2 residents
    // Room 8 (1-TTJ 407, cap 4, occ 2) -> 2 residents
    // Room 9 (2-TTJ 105, cap 3, occ 1) -> 1 resident
    // Room 11 (2-TTJ 303, cap 4, occ 3) -> 3 residents
    // Room 14 (3-TTJ 206, cap 2, occ 1) -> 1 resident
    // Room 15 (3-TTJ 308, cap 2, occ 1) -> 1 resident
    // Room 16 (3-TTJ 404, cap 3, occ 2) -> 2 residents
    // Total residents = 1+2+3+1+2+2+1+3+1+1+2 = 19 residents!
    const approvedResidentsSeed: Array<{
      appCode: string;
      orderCode: string;
      name: string;
      hemis: string;
      faculty: string;
      course: number;
      gender: 'erler' | 'qizlar';
      phone: string;
      priv: string;
      roomId: number;
      bed: number;
      fee: number;
      paid: boolean;
    }> = [
      {
        appCode: 'ARZ-2026-1001',
        orderCode: 'JOL-2026-0101',
        name: 'Joldasbaeva Dilnoza Baxıtbaevna',
        hemis: '345231100101',
        faculty: 'Matematika fakulteti',
        course: 1,
        gender: 'qizlar',
        phone: '+998907214501',
        priv: 'alıstaǵı_aymaq',
        roomId: 1,
        bed: 1,
        fee: 280_000,
        paid: true,
      },
      {
        appCode: 'ARZ-2026-1002',
        orderCode: 'JOL-2026-0102',
        name: 'Qalimbetova Aynura Muratbaevna',
        hemis: '345231100102',
        faculty: 'Matematika fakulteti',
        course: 2,
        gender: 'qizlar',
        phone: '+998913841202',
        priv: 'temir_dápter_sociallıq',
        roomId: 3,
        bed: 1,
        fee: 240_000,
        paid: true,
      },
      {
        appCode: 'ARZ-2026-1003',
        orderCode: 'JOL-2026-0103',
        name: 'Saparbaeva Madina Quwanıshbaevna',
        hemis: '345231100103',
        faculty: 'Fizika fakulteti',
        course: 1,
        gender: 'qizlar',
        phone: '+998933617803',
        priv: 'ulıwma_tiykarda',
        roomId: 3,
        bed: 2,
        fee: 240_000,
        paid: false,
      },
      {
        appCode: 'ARZ-2026-1004',
        orderCode: 'JOL-2026-0104',
        name: 'abdikarimova Gúlshad Berdibaevna'.replace(/^a/, 'A'),
        hemis: '345231100104',
        faculty: 'Shet tilleri fakulteti',
        course: 3,
        gender: 'qizlar',
        phone: '+998977881104',
        priv: 'jaslar_dápteri_belsendi',
        roomId: 4,
        bed: 1,
        fee: 260_000,
        paid: true,
      },
      {
        appCode: 'ARZ-2026-1005',
        orderCode: 'JOL-2026-0105',
        name: 'Orazbaeva Nargiza Polatovna',
        hemis: '345231100105',
        faculty: 'Qaraqalpaq filologiyası hám jurnalistika fakulteti',
        course: 2,
        gender: 'qizlar',
        phone: '+998905923305',
        priv: 'alıstaǵı_aymaq',
        roomId: 4,
        bed: 2,
        fee: 260_000,
        paid: true,
      },
      {
        appCode: 'ARZ-2026-1006',
        orderCode: 'JOL-2026-0106',
        name: 'Bazarbaeva Shaxnoza Rashidovna',
        hemis: '345231100106',
        faculty: 'Biologiya fakulteti',
        course: 1,
        gender: 'qizlar',
        phone: '+998912704406',
        priv: 'jetim_yamasa_ata_anasız',
        roomId: 4,
        bed: 3,
        fee: 260_000,
        paid: true,
      },
      {
        appCode: 'ARZ-2026-1007',
        orderCode: 'JOL-2026-0107',
        name: 'Tursınbaev Dáwranbek Amanbaevich',
        hemis: '345231100107',
        faculty: 'Matematika fakulteti',
        course: 3,
        gender: 'erler',
        phone: '+998994518807',
        priv: 'jaslar_dápteri_belsendi',
        roomId: 5,
        bed: 1,
        fee: 260_000,
        paid: true,
      },
      {
        appCode: 'ARZ-2026-1008',
        orderCode: 'JOL-2026-0108',
        name: 'Eshmuratov Ruslanbek Dawletbaevich',
        hemis: '345231100108',
        faculty: 'Matematika fakulteti',
        course: 4,
        gender: 'erler',
        phone: '+998937129908',
        priv: 'ulıwma_tiykarda',
        roomId: 7,
        bed: 1,
        fee: 280_000,
        paid: true,
      },
      {
        appCode: 'ARZ-2026-1009',
        orderCode: 'JOL-2026-0109',
        name: 'Qudaybergenov Islam Maxsetbaevich',
        hemis: '345231100109',
        faculty: 'Yuridika fakulteti',
        course: 2,
        gender: 'erler',
        phone: '+998907341909',
        priv: 'mayipliǵi_bar',
        roomId: 7,
        bed: 2,
        fee: 280_000,
        paid: true,
      },
      {
        appCode: 'ARZ-2026-1010',
        orderCode: 'JOL-2026-0110',
        name: 'Xojamuratov Miyras Erkinbaevich',
        hemis: '345231100110',
        faculty: 'Fizika fakulteti',
        course: 1,
        gender: 'erler',
        phone: '+998913992010',
        priv: 'alıstaǵı_aymaq',
        roomId: 8,
        bed: 1,
        fee: 240_000,
        paid: false,
      },
      {
        appCode: 'ARZ-2026-1011',
        orderCode: 'JOL-2026-0111',
        name: 'Nuratdinov Aqılbek Salawatovich',
        hemis: '345231100111',
        faculty: 'Arxitektura hám qurılıs fakulteti',
        course: 2,
        gender: 'erler',
        phone: '+998941253111',
        priv: 'ulıwma_tiykarda',
        roomId: 8,
        bed: 2,
        fee: 240_000,
        paid: true,
      },
      {
        appCode: 'ARZ-2026-1012',
        orderCode: 'JOL-2026-0112',
        name: 'Bekmuratova Sarbinaz Qanatovna',
        hemis: '345231100112',
        faculty: 'Tariyx fakulteti',
        course: 1,
        gender: 'qizlar',
        phone: '+998906544212',
        priv: 'alıstaǵı_aymaq',
        roomId: 9,
        bed: 1,
        fee: 240_000,
        paid: true,
      },
      {
        appCode: 'ARZ-2026-1013',
        orderCode: 'JOL-2026-0113',
        name: 'Mambetiyarov Azizbek Nurjanovich',
        hemis: '345231100113',
        faculty: 'Ekonomika fakulteti',
        course: 2,
        gender: 'erler',
        phone: '+998973105313',
        priv: 'temir_dápter_sociallıq',
        roomId: 11,
        bed: 1,
        fee: 220_000,
        paid: true,
      },
      {
        appCode: 'ARZ-2026-1014',
        orderCode: 'JOL-2026-0114',
        name: 'Utegenov Jasurbek Bahadırovich',
        hemis: '345231100114',
        faculty: 'Geografiya hám tábiyiy resurslar fakulteti',
        course: 1,
        gender: 'erler',
        phone: '+998995026414',
        priv: 'alıstaǵı_aymaq',
        roomId: 11,
        bed: 2,
        fee: 220_000,
        paid: false,
      },
      {
        appCode: 'ARZ-2026-1015',
        orderCode: 'JOL-2026-0115',
        name: 'Jumabekov Alisher Bauırjanovich',
        hemis: '345231100115',
        faculty: 'Ximiya-texnologiya fakulteti',
        course: 3,
        gender: 'erler',
        phone: '+998934187515',
        priv: 'ulıwma_tiykarda',
        roomId: 11,
        bed: 3,
        fee: 220_000,
        paid: true,
      },
      {
        appCode: 'ARZ-2026-1016',
        orderCode: 'JOL-2026-0116',
        name: 'Reymova Zilola Aydınovna',
        hemis: '345231100116',
        faculty: 'Shet tilleri fakulteti',
        course: 2,
        gender: 'qizlar',
        phone: '+998905778616',
        priv: 'jaslar_dápteri_belsendi',
        roomId: 14,
        bed: 1,
        fee: 320_000,
        paid: true,
      },
      {
        appCode: 'ARZ-2026-1017',
        orderCode: 'JOL-2026-0117',
        name: 'Sultamuratov Berdaq Qayratovich',
        hemis: '345231100117',
        faculty: 'Matematika fakulteti',
        course: 3,
        gender: 'erler',
        phone: '+998913089717',
        priv: 'jaslar_dápteri_belsendi',
        roomId: 15,
        bed: 1,
        fee: 320_000,
        paid: true,
      },
      {
        appCode: 'ARZ-2026-1018',
        orderCode: 'JOL-2026-0118',
        name: 'Kárimbaev Nurlanbek Sarsenbaevich',
        hemis: '345231100118',
        faculty: 'Yuridika fakulteti',
        course: 4,
        gender: 'erler',
        phone: '+998998441818',
        priv: 'ulıwma_tiykarda',
        roomId: 16,
        bed: 1,
        fee: 300_000,
        paid: true,
      },
      {
        appCode: 'ARZ-2026-1019',
        orderCode: 'JOL-2026-0119',
        name: 'Dosımbetov Timur Rustemovich',
        hemis: '345231100119',
        faculty: 'Ekonomika fakulteti',
        course: 1,
        gender: 'erler',
        phone: '+998939052919',
        priv: 'alıstaǵı_aymaq',
        roomId: 16,
        bed: 2,
        fee: 300_000,
        paid: false,
      },
    ];

    for (const item of approvedResidentsSeed) {
      const appResult = insertApp.run(
        item.appCode,
        item.orderCode,
        item.name,
        item.hemis,
        item.faculty,
        item.course,
        item.gender,
        item.phone,
        item.priv,
        item.roomId,
        'tastiyiqlandi',
        null,
        '2026-09-05 10:15:00',
        '2026-09-06 14:30:00'
      );
      const appId = Number(appResult.lastInsertRowid);
      const resResult = insertResident.run(
        appId,
        item.name,
        item.hemis,
        item.faculty,
        item.course,
        item.gender,
        item.phone,
        item.priv,
        item.roomId,
        item.bed,
        item.orderCode,
        '2026-09-07'
      );
      const residentId = Number(resResult.lastInsertRowid);
      insertPayment.run(
        residentId,
        '2026-Dekabr',
        item.fee,
        item.paid ? 'tolengen' : 'qarizdar',
        item.paid ? '2026-12-03 11:20:00' : null
      );
    }

    // Seed 3 pending applications ("kutilmekte") and 1 rejected ("biykar_etildi") for rich live demo & status tracker!
    insertApp.run(
      'ARZ-2026-2041',
      null,
      'Qalbaev Nurasıl Sansızbaevich',
      '345231100241',
      'Matematika fakulteti',
      3,
      'erler',
      '+998907112041',
      'jaslar_dápteri_belsendi',
      5,
      'kutilmekte',
      null,
      '2026-12-12 09:40:00',
      null
    );

    insertApp.run(
      'ARZ-2026-2042',
      null,
      'Tilewbergenova Malika Rashitovna',
      '345231100242',
      'Qaraqalpaq filologiyası hám jurnalistika fakulteti',
      1,
      'qizlar',
      '+998913772042',
      'temir_dápter_sociallıq',
      1,
      'kutilmekte',
      null,
      '2026-12-13 15:10:00',
      null
    );

    insertApp.run(
      'ARZ-2026-2043',
      null,
      'Allambergenov Beksultan Jigerbaevich',
      '345231100243',
      'Fizika fakulteti',
      1,
      'erler',
      '+998994122043',
      'alıstaǵı_aymaq',
      6,
      'kutilmekte',
      null,
      '2026-12-14 08:55:00',
      null
    );

    insertApp.run(
      'ARZ-2026-1990',
      null,
      'Pirnazarov Shaxriyar Polatovich',
      '345231100199',
      'Kórkem óner fakulteti',
      4,
      'erler',
      '+998932211990',
      'ulıwma_tiykarda',
      7,
      'biykar_etildi',
      'Tańlanǵan 402-bólmede bos orın qalmaǵan, basqa bos bólmege qayta arza tapsırıń.',
      '2026-12-01 12:00:00',
      '2026-12-02 10:25:00'
    );

    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}
