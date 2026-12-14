import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import express from 'express';
import type { DatabaseSync } from 'node:sqlite';
import {
  calculateOccupancyStats,
  computeAvailabilityStatus,
  computeAvailableBeds,
  maskPhoneNumber,
  normalizeUzPhone,
  PRIVILEGE_CATEGORIES,
  QMU_FACULTIES,
  validateApplicationInput,
  validateRoomMutation,
} from '../src/utils/dormLogic.ts';
import type {
  AdminApplicationRecord,
  AdminKpiSummary,
  Building,
  PublicRoom,
  ResidentRecord,
  TrackedApplication,
} from '../src/types.ts';
import {
  createAdminAuthMiddleware,
  createSlidingWindowRateLimiter,
  issueAdminToken,
  verifyPasswordScrypt,
} from './auth.ts';

export interface AppConfig {
  db: DatabaseSync;
  tokenSecret: string;
  tokenTtlSeconds?: number;
  maxLoginAttempts?: number;
  loginWindowMs?: number;
  staticDistPath?: string;
}

const DORM_RULES = [
  {
    title: 'Kiriw-shıǵıw tártibi (06:00 – 22:30)',
    description:
      'Jataqxanaǵa kiriw elektron jollanba hám studentlik gúwalıq tiykarında ámelge asırıladı. Keshki saat 22:30 dan soń tınıshlıq rejimi baslanadı.',
  },
  {
    title: 'Sanitariya hám taza tutıw',
    description:
      'Hár bir bólme turǵınları óz xanası, ulıwma asxana hám juwınıw bólmeleriniń tazalıǵın saqlawǵa juwapker.',
  },
  {
    title: ' Órt hám elektr qáwipsizligi'.trim(),
    description:
      'Bólmelerde qoldan jasalǵan jyılıtıw úskenelerin hám joqarı quwatlı elektr plitaların qollanıw qatań qadaǵan etiledi.',
  },
  {
    title: 'Tólem intizamı',
    description:
      'Jataqxana ushın aylıq tólem hár aydıń 10-sánesine shekem universitet esap betine tóleniwi shárt.',
  },
];

function mapPublicRoomRow(row: Record<string, unknown>): PublicRoom {
  const capacity = Number(row.capacity);
  const occupiedBeds = Number(row.occupied_beds);
  let amenities: string[] = [];
  try {
    amenities = JSON.parse(String(row.amenities ?? '[]')) as string[];
  } catch {
    amenities = [];
  }

  return {
    id: Number(row.id),
    building_id: Number(row.building_id),
    building_code: String(row.building_code),
    building_name: String(row.building_name),
    room_number: String(row.room_number),
    floor: Number(row.floor),
    capacity,
    occupied_beds: occupiedBeds,
    available_beds: computeAvailableBeds(capacity, occupiedBeds),
    availability_status: computeAvailabilityStatus(capacity, occupiedBeds),
    gender_block: row.gender_block === 'qizlar' ? 'qizlar' : 'erler',
    monthly_fee_uzs: Number(row.monthly_fee_uzs),
    amenities,
  };
}

function generateCode(prefix: string): string {
  const rand = crypto.randomInt(1000, 9999);
  const suffix = crypto.randomBytes(1).toString('hex').toUpperCase();
  return `${prefix}-2026-${rand}${suffix}`;
}

export function createApp(config: AppConfig) {
  const {
    db,
    tokenSecret,
    tokenTtlSeconds = 28_800,
    maxLoginAttempts = 5,
    loginWindowMs = 60_000,
  } = config;

  const app = express();
  app.use(express.json({ limit: '256kb' }));

  const requireAdmin = createAdminAuthMiddleware(tokenSecret);
  const loginLimiter = createSlidingWindowRateLimiter({
    maxAttempts: maxLoginAttempts,
    windowMs: loginWindowMs,
  });

  function queryBuildings(): Building[] {
    const rows = db
      .prepare('SELECT * FROM buildings ORDER BY id ASC')
      .all() as Record<string, unknown>[];
    return rows.map((b) => ({
      id: Number(b.id),
      code: String(b.code),
      name: String(b.name),
      address: String(b.address),
      floors: Number(b.floors),
      gender_policy: String(b.gender_policy),
      monthly_fee_uzs: Number(b.monthly_fee_uzs),
      commandant_name: String(b.commandant_name),
      commandant_phone: String(b.commandant_phone),
    }));
  }

  function queryPublicRooms(): PublicRoom[] {
    const rows = db
      .prepare(`
        SELECT
          r.id,
          r.building_id,
          b.code AS building_code,
          b.name AS building_name,
          r.room_number,
          r.floor,
          r.capacity,
          r.occupied_beds,
          r.gender_block,
          r.monthly_fee_uzs,
          r.amenities
        FROM rooms r
        JOIN buildings b ON b.id = r.building_id
        ORDER BY r.building_id ASC, r.floor ASC, r.room_number ASC
      `)
      .all() as Record<string, unknown>[];
    return rows.map(mapPublicRoomRow);
  }

  // 1. Public bootstrap endpoint (strictly zero student PII)
  app.get('/api/bootstrap', (_req, res) => {
    const buildings = queryBuildings();
    const rooms = queryPublicRooms();
    const stats = calculateOccupancyStats(rooms, buildings.length);

    res.json({
      university_name: 'Berdaq atındaǵı Qaraqalpaq mámleketlik universiteti',
      system_name: 'TTJ-Nókis',
      academic_year: '2026–2027 oqıw jılı',
      stats,
      buildings,
      rooms,
      faculties: QMU_FACULTIES,
      privilege_categories: PRIVILEGE_CATEGORIES,
      dorm_rules: DORM_RULES,
    });
  });

  // 2. Public rooms catalog endpoint (strictly zero student PII)
  app.get('/api/rooms', (_req, res) => {
    const rooms = queryPublicRooms();
    res.json({ rooms });
  });

  // 3. Submit online accommodation application
  app.post('/api/applications', (req, res) => {
    const validation = validateApplicationInput(req.body ?? {});
    if (!validation.valid) {
      res.status(400).json({
        error: 'Arza maǵlıwmatları nadurıs kiritildi.',
        details: validation.errors,
      });
      return;
    }

    const fullName = String(req.body.full_name).trim();
    const hemisId = String(req.body.hemis_id).trim();
    const faculty = String(req.body.faculty).trim();
    const course = Number(req.body.course);
    const gender = req.body.gender as 'erler' | 'qizlar';
    const phone = normalizeUzPhone(String(req.body.phone));
    const privilegeCategory = String(req.body.privilege_category);
    const roomId = Number(req.body.room_id);

    const room = db
      .prepare('SELECT id, capacity, occupied_beds, gender_block, room_number FROM rooms WHERE id = ?')
      .get(roomId) as
      | {
          id: number;
          capacity: number;
          occupied_beds: number;
          gender_block: 'erler' | 'qizlar';
          room_number: string;
        }
      | undefined;

    if (!room) {
      res.status(404).json({ error: 'Saylanǵan bólme tabılmadı.' });
      return;
    }

    if (room.gender_block !== gender) {
      res.status(400).json({
        error: 'Tańlanǵan bólme jınıs bloki student maǵlıwmatına sáykes kelmeydi.',
      });
      return;
    }

    if (room.occupied_beds >= room.capacity) {
      res.status(409).json({
        error: `${room.room_number}-bólmede bos orın qalmaǵan. Basqa bólmeni saylań.`,
      });
      return;
    }

    const existingActive = db
      .prepare(
        `SELECT application_code, status FROM applications
         WHERE hemis_id = ? AND status IN ('kutilmekte', 'tastiyiqlandi')
         LIMIT 1`
      )
      .get(hemisId) as { application_code: string; status: string } | undefined;

    if (existingActive) {
      res.status(409).json({
        error: `Bul HEMIS ID boyınsha belsendi arza bar (${existingActive.application_code}).`,
      });
      return;
    }

    const existingResident = db
      .prepare('SELECT order_code FROM residents WHERE hemis_id = ? AND active = 1 LIMIT 1')
      .get(hemisId) as { order_code: string } | undefined;

    if (existingResident) {
      res.status(409).json({
        error: `Bul student álleqashan jataqxanaǵa jaylastırılǵan (${existingResident.order_code}).`,
      });
      return;
    }

    const applicationCode = generateCode('ARZ');

    db.prepare(`
      INSERT INTO applications (
        application_code, full_name, hemis_id, faculty, course, gender,
        phone, privilege_category, room_id, status
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'kutilmekte')
    `).run(
      applicationCode,
      fullName,
      hemisId,
      faculty,
      course,
      gender,
      phone,
      privilegeCategory,
      roomId
    );

    const created = db
      .prepare('SELECT application_code, status, submitted_at FROM applications WHERE application_code = ?')
      .get(applicationCode) as { application_code: string; status: string; submitted_at: string };

    res.status(201).json({
      message: 'Arzańız tabıslı qabıl etildi! Arza kodın saqlap qoyıń.',
      application_code: created.application_code,
      status: created.status,
      submitted_at: created.submitted_at,
    });
  });

  // 4. Track individual application status & electronic dormitory pass by code
  app.get('/api/applications/track/:code', (req, res) => {
    const code = String(req.params.code ?? '').trim().toUpperCase();
    if (code.length < 5) {
      res.status(400).json({ error: 'Arza yamasa jollanba kodın tolıq kiritiń.' });
      return;
    }

    const row = db
      .prepare(`
        SELECT
          a.application_code,
          a.order_code,
          a.full_name,
          a.hemis_id,
          a.faculty,
          a.course,
          a.gender,
          a.phone,
          a.privilege_category,
          a.status,
          a.rejection_reason,
          a.submitted_at,
          a.reviewed_at,
          r.room_number,
          r.floor,
          r.monthly_fee_uzs,
          b.code AS building_code,
          b.name AS building_name,
          b.address AS building_address,
          res.bed_number,
          res.check_in_date
        FROM applications a
        JOIN rooms r ON r.id = a.room_id
        JOIN buildings b ON b.id = r.building_id
        LEFT JOIN residents res ON res.application_id = a.id AND res.active = 1
        WHERE UPPER(a.application_code) = ? OR UPPER(COALESCE(a.order_code, '')) = ?
        LIMIT 1
      `)
      .get(code, code) as Record<string, unknown> | undefined;

    if (!row) {
      res.status(404).json({
        error: 'Kiritilgen kod boyınsha arza tabılmadı. Kodtı tekserip qayta kiritiń.',
      });
      return;
    }

    const tracked: TrackedApplication = {
      application_code: String(row.application_code),
      order_code: row.order_code ? String(row.order_code) : null,
      full_name: String(row.full_name),
      hemis_id: String(row.hemis_id),
      faculty: String(row.faculty),
      course: Number(row.course),
      gender: row.gender === 'qizlar' ? 'qizlar' : 'erler',
      masked_phone: maskPhoneNumber(String(row.phone)),
      privilege_category: row.privilege_category as TrackedApplication['privilege_category'],
      status: row.status as TrackedApplication['status'],
      rejection_reason: row.rejection_reason ? String(row.rejection_reason) : null,
      submitted_at: String(row.submitted_at),
      reviewed_at: row.reviewed_at ? String(row.reviewed_at) : null,
      room_number: String(row.room_number),
      floor: Number(row.floor),
      building_code: String(row.building_code),
      building_name: String(row.building_name),
      building_address: String(row.building_address),
      monthly_fee_uzs: Number(row.monthly_fee_uzs),
      bed_number: row.bed_number !== null && row.bed_number !== undefined ? Number(row.bed_number) : null,
      check_in_date: row.check_in_date ? String(row.check_in_date) : null,
    };

    res.json({ application: tracked });
  });

  // 5. Admin Login (Protected by sliding-window IP Rate-Limiter + scrypt)
  app.post('/api/admin/login', loginLimiter.middleware, (req, res) => {
    const username = String(req.body?.username ?? '').trim();
    const password = String(req.body?.password ?? '');

    if (!username || !password) {
      res.status(400).json({ error: 'Login hám paroldi kiritiń.' });
      return;
    }

    const configRows = db
      .prepare(
        "SELECT key, value FROM security_config WHERE key IN ('admin_username', 'admin_password_salt', 'admin_password_hash')"
      )
      .all() as { key: string; value: string }[];

    const cfg = Object.fromEntries(configRows.map((r) => [r.key, r.value]));
    const storedUser = cfg.admin_username ?? '';
    const storedSalt = cfg.admin_password_salt ?? '';
    const storedHash = cfg.admin_password_hash ?? '';

    const usernameMatches =
      username.length === storedUser.length &&
      crypto.timingSafeEqual(Buffer.from(username), Buffer.from(storedUser));

    const passwordMatches =
      storedSalt.length > 0 &&
      storedHash.length > 0 &&
      verifyPasswordScrypt(password, storedSalt, storedHash);

    if (!usernameMatches || !passwordMatches) {
      res.status(401).json({ error: 'Login yamasa parol nadurıs.' });
      return;
    }

    const issued = issueAdminToken(storedUser, tokenSecret, tokenTtlSeconds);
    res.json({
      token: issued.token,
      expires_at: issued.expiresAt,
      username: storedUser,
    });
  });

  // 6. Protected Admin KPI Overview
  app.get('/api/admin/overview', requireAdmin, (_req, res) => {
    const buildings = queryBuildings();
    const rooms = queryPublicRooms();
    const baseStats = calculateOccupancyStats(rooms, buildings.length);

    const appCounts = db
      .prepare(`
        SELECT
          SUM(CASE WHEN status = 'kutilmekte' THEN 1 ELSE 0 END) AS pending_cnt,
          SUM(CASE WHEN status = 'tastiyiqlandi' THEN 1 ELSE 0 END) AS approved_cnt,
          SUM(CASE WHEN status = 'biykar_etildi' THEN 1 ELSE 0 END) AS rejected_cnt
        FROM applications
      `)
      .get() as Record<string, unknown>;

    const resCountRow = db
      .prepare('SELECT COUNT(*) AS cnt FROM residents WHERE active = 1')
      .get() as { cnt: number };

    const payStats = db
      .prepare(`
        SELECT
          SUM(CASE WHEN p.status = 'tolengen' THEN 1 ELSE 0 END) AS paid_cnt,
          SUM(CASE WHEN p.status = 'qarizdar' THEN 1 ELSE 0 END) AS debtor_cnt,
          SUM(CASE WHEN p.status = 'tolengen' THEN p.amount_uzs ELSE 0 END) AS collected_uzs,
          SUM(p.amount_uzs) AS expected_uzs
        FROM payments p
        JOIN residents res ON res.id = p.resident_id AND res.active = 1
      `)
      .get() as Record<string, unknown>;

    const summary: AdminKpiSummary = {
      total_buildings: baseStats.total_buildings,
      total_rooms: baseStats.total_rooms,
      total_beds: baseStats.total_beds,
      occupied_beds: baseStats.occupied_beds,
      available_beds: baseStats.available_beds,
      occupancy_rate_percent: baseStats.occupancy_rate_percent,
      total_residents: Number(resCountRow.cnt ?? 0),
      pending_applications: Number(appCounts.pending_cnt ?? 0),
      approved_applications: Number(appCounts.approved_cnt ?? 0),
      rejected_applications: Number(appCounts.rejected_cnt ?? 0),
      paid_residents_count: Number(payStats.paid_cnt ?? 0),
      debtor_residents_count: Number(payStats.debtor_cnt ?? 0),
      monthly_collected_uzs: Number(payStats.collected_uzs ?? 0),
      monthly_expected_uzs: Number(payStats.expected_uzs ?? 0),
    };

    res.json({ kpi: summary });
  });

  // 7. Protected Admin: List all student applications (PII guarded by Bearer token)
  app.get('/api/applications', requireAdmin, (_req, res) => {
    const rows = db
      .prepare(`
        SELECT
          a.*,
          r.room_number,
          r.floor,
          r.capacity AS room_capacity,
          r.occupied_beds AS room_occupied_beds,
          b.code AS building_code
        FROM applications a
        JOIN rooms r ON r.id = a.room_id
        JOIN buildings b ON b.id = r.building_id
        ORDER BY
          CASE a.status WHEN 'kutilmekte' THEN 0 WHEN 'tastiyiqlandi' THEN 1 ELSE 2 END,
          a.id DESC
      `)
      .all() as Record<string, unknown>[];

    const applications: AdminApplicationRecord[] = rows.map((row) => ({
      id: Number(row.id),
      application_code: String(row.application_code),
      order_code: row.order_code ? String(row.order_code) : null,
      full_name: String(row.full_name),
      hemis_id: String(row.hemis_id),
      faculty: String(row.faculty),
      course: Number(row.course),
      gender: row.gender === 'qizlar' ? 'qizlar' : 'erler',
      phone: String(row.phone),
      privilege_category: row.privilege_category as AdminApplicationRecord['privilege_category'],
      room_id: Number(row.room_id),
      room_number: String(row.room_number),
      floor: Number(row.floor),
      building_code: String(row.building_code),
      room_capacity: Number(row.room_capacity),
      room_occupied_beds: Number(row.room_occupied_beds),
      status: row.status as AdminApplicationRecord['status'],
      rejection_reason: row.rejection_reason ? String(row.rejection_reason) : null,
      submitted_at: String(row.submitted_at),
      reviewed_at: row.reviewed_at ? String(row.reviewed_at) : null,
    }));

    res.json({ applications });
  });

  // 8. Protected Admin: Approve application inside ACID BEGIN IMMEDIATE TRANSACTION
  app.post('/api/applications/:id/approve', requireAdmin, (req, res) => {
    const appId = Number(req.params.id);
    if (!Number.isInteger(appId) || appId <= 0) {
      res.status(400).json({ error: 'Arza identifikatorı nadurıs.' });
      return;
    }

    db.exec('BEGIN IMMEDIATE TRANSACTION;');
    try {
      const appRow = db
        .prepare('SELECT * FROM applications WHERE id = ?')
        .get(appId) as Record<string, unknown> | undefined;

      if (!appRow) {
        db.exec('ROLLBACK;');
        res.status(404).json({ error: 'Arza tabılmadı.' });
        return;
      }

      if (appRow.status !== 'kutilmekte') {
        db.exec('ROLLBACK;');
        res.status(409).json({
          error: `Bul arza álleqashan kórip shıǵılǵan (statusı: ${String(appRow.status)}).`,
        });
        return;
      }

      const targetRoomId = req.body?.room_id ? Number(req.body.room_id) : Number(appRow.room_id);
      const roomRow = db
        .prepare('SELECT id, room_number, capacity, occupied_beds, gender_block, monthly_fee_uzs FROM rooms WHERE id = ?')
        .get(targetRoomId) as
        | {
            id: number;
            room_number: string;
            capacity: number;
            occupied_beds: number;
            gender_block: string;
            monthly_fee_uzs: number;
          }
        | undefined;

      if (!roomRow) {
        db.exec('ROLLBACK;');
        res.status(404).json({ error: 'Bólme tabılmadı.' });
        return;
      }

      if (roomRow.gender_block !== String(appRow.gender)) {
        db.exec('ROLLBACK;');
        res.status(400).json({ error: 'Bólme jınıs bloki student jınısına tuwrı kelmeydi.' });
        return;
      }

      if (roomRow.occupied_beds >= roomRow.capacity) {
        db.exec('ROLLBACK;');
        res.status(409).json({
          error: `${roomRow.room_number}-bólme tolıq bánt etilgen (${roomRow.occupied_beds}/${roomRow.capacity}). Basqa bos bólmege jaylastırıń.`,
        });
        return;
      }

      const duplicateResident = db
        .prepare('SELECT id FROM residents WHERE hemis_id = ? AND active = 1')
        .get(String(appRow.hemis_id)) as { id: number } | undefined;

      if (duplicateResident) {
        db.exec('ROLLBACK;');
        res.status(409).json({ error: 'Bul HEMIS ID iyesi álleqashan jataqxanada dizimde bar.' });
        return;
      }

      const takenBedsRows = db
        .prepare('SELECT bed_number FROM residents WHERE room_id = ? AND active = 1')
        .all(roomRow.id) as { bed_number: number }[];
      const takenBeds = new Set(takenBedsRows.map((b) => Number(b.bed_number)));

      let assignedBed = 1;
      while (takenBeds.has(assignedBed) && assignedBed <= roomRow.capacity) {
        assignedBed += 1;
      }

      if (assignedBed > roomRow.capacity) {
        db.exec('ROLLBACK;');
        res.status(409).json({ error: 'Bólmede bos jatıw ornı tabılmadı.' });
        return;
      }

      const roomUpdate = db
        .prepare(
          'UPDATE rooms SET occupied_beds = occupied_beds + 1 WHERE id = ? AND occupied_beds < capacity'
        )
        .run(roomRow.id);

      if (Number(roomUpdate.changes) !== 1) {
        db.exec('ROLLBACK;');
        res.status(409).json({ error: 'Bólme sıyımlılıǵı shegarasına jetti (409 Conflict).' });
        return;
      }

      const orderCode = generateCode('JOL');

      db.prepare(`
        UPDATE applications
        SET status = 'tastiyiqlandi',
            order_code = ?,
            room_id = ?,
            reviewed_at = datetime('now')
        WHERE id = ?
      `).run(orderCode, roomRow.id, appId);

      const residentInsert = db
        .prepare(`
          INSERT INTO residents (
            application_id, full_name, hemis_id, faculty, course, gender,
            phone, privilege_category, room_id, bed_number, order_code, check_in_date, active
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, date('now'), 1)
        `)
        .run(
          appId,
          String(appRow.full_name),
          String(appRow.hemis_id),
          String(appRow.faculty),
          Number(appRow.course),
          String(appRow.gender),
          String(appRow.phone),
          String(appRow.privilege_category),
          roomRow.id,
          assignedBed,
          orderCode
        );

      const residentId = Number(residentInsert.lastInsertRowid);
      db.prepare(`
        INSERT INTO payments (resident_id, month_label, amount_uzs, status, paid_at)
        VALUES (?, '2026-Dekabr', ?, 'qarizdar', NULL)
      `).run(residentId, roomRow.monthly_fee_uzs);

      db.exec('COMMIT;');

      res.json({
        message: 'Arza tastıyıqlandı hám student bólmege tabıslı jaylastırıldı.',
        order_code: orderCode,
        bed_number: assignedBed,
        room_id: roomRow.id,
      });
    } catch (err) {
      try {
        db.exec('ROLLBACK;');
      } catch {
        // ignore if already rolled back
      }
      res.status(500).json({
        error: 'Tranzakciyanı orınlawda server qáteligi júz berdi.',
        detail: err instanceof Error ? err.message : String(err),
      });
    }
  });

  // 9. Protected Admin: Reject application
  app.post('/api/applications/:id/reject', requireAdmin, (req, res) => {
    const appId = Number(req.params.id);
    const reason = String(
      req.body?.reason ?? 'Hújjetler tolıq emes yamasa tańlanǵan blokta bos orın joq.'
    ).trim();

    if (!Number.isInteger(appId) || appId <= 0) {
      res.status(400).json({ error: 'Arza identifikatorı nadurıs.' });
      return;
    }

    const appRow = db
      .prepare('SELECT id, status FROM applications WHERE id = ?')
      .get(appId) as { id: number; status: string } | undefined;

    if (!appRow) {
      res.status(404).json({ error: 'Arza tabılmadı.' });
      return;
    }

    if (appRow.status !== 'kutilmekte') {
      res.status(409).json({ error: 'Tek kútilmekte turǵan arzanı biykar etiw múmkin.' });
      return;
    }

    db.prepare(`
      UPDATE applications
      SET status = 'biykar_etildi',
          rejection_reason = ?,
          reviewed_at = datetime('now')
      WHERE id = ?
    `).run(reason, appId);

    res.json({ message: 'Arza biykar etildi.', status: 'biykar_etildi' });
  });

  // 10. Protected Admin: List active residents & payment status (PII guarded)
  app.get('/api/residents', requireAdmin, (_req, res) => {
    const rows = db
      .prepare(`
        SELECT
          res.*,
          r.room_number,
          r.floor,
          b.code AS building_code,
          b.name AS building_name,
          p.id AS payment_id,
          p.month_label,
          p.amount_uzs,
          p.status AS payment_status,
          p.paid_at
        FROM residents res
        JOIN rooms r ON r.id = res.room_id
        JOIN buildings b ON b.id = r.building_id
        LEFT JOIN payments p ON p.resident_id = res.id
        WHERE res.active = 1
        ORDER BY b.id ASC, r.room_number ASC, res.bed_number ASC
      `)
      .all() as Record<string, unknown>[];

    const residents: ResidentRecord[] = rows.map((row) => ({
      id: Number(row.id),
      application_id: row.application_id !== null ? Number(row.application_id) : null,
      full_name: String(row.full_name),
      hemis_id: String(row.hemis_id),
      faculty: String(row.faculty),
      course: Number(row.course),
      gender: row.gender === 'qizlar' ? 'qizlar' : 'erler',
      phone: String(row.phone),
      privilege_category: row.privilege_category as ResidentRecord['privilege_category'],
      room_id: Number(row.room_id),
      room_number: String(row.room_number),
      floor: Number(row.floor),
      building_code: String(row.building_code),
      building_name: String(row.building_name),
      bed_number: Number(row.bed_number),
      order_code: String(row.order_code),
      check_in_date: String(row.check_in_date),
      payment_id: row.payment_id !== null && row.payment_id !== undefined ? Number(row.payment_id) : null,
      month_label: row.month_label ? String(row.month_label) : null,
      amount_uzs: row.amount_uzs !== null && row.amount_uzs !== undefined ? Number(row.amount_uzs) : null,
      payment_status:
        row.payment_status === 'tolengen' || row.payment_status === 'qarizdar'
          ? row.payment_status
          : null,
      paid_at: row.paid_at ? String(row.paid_at) : null,
    }));

    res.json({ residents });
  });

  // 11. Protected Admin: Direct bed assignment inside ACID BEGIN IMMEDIATE TRANSACTION
  app.post('/api/residents', requireAdmin, (req, res) => {
    const validation = validateApplicationInput(req.body ?? {});
    if (!validation.valid) {
      res.status(400).json({
        error: 'Turǵın maǵlıwmatları nadurıs kiritildi.',
        details: validation.errors,
      });
      return;
    }

    const fullName = String(req.body.full_name).trim();
    const hemisId = String(req.body.hemis_id).trim();
    const faculty = String(req.body.faculty).trim();
    const course = Number(req.body.course);
    const gender = req.body.gender as 'erler' | 'qizlar';
    const phone = normalizeUzPhone(String(req.body.phone));
    const privilegeCategory = String(req.body.privilege_category);
    const roomId = Number(req.body.room_id);

    db.exec('BEGIN IMMEDIATE TRANSACTION;');
    try {
      const roomRow = db
        .prepare('SELECT id, room_number, capacity, occupied_beds, gender_block, monthly_fee_uzs FROM rooms WHERE id = ?')
        .get(roomId) as
        | {
            id: number;
            room_number: string;
            capacity: number;
            occupied_beds: number;
            gender_block: string;
            monthly_fee_uzs: number;
          }
        | undefined;

      if (!roomRow) {
        db.exec('ROLLBACK;');
        res.status(404).json({ error: 'Bólme tabılmadı.' });
        return;
      }

      if (roomRow.gender_block !== gender) {
        db.exec('ROLLBACK;');
        res.status(400).json({ error: 'Bólme jınıs bloki student jınısına sáykes kelmeydi.' });
        return;
      }

      if (roomRow.occupied_beds >= roomRow.capacity) {
        db.exec('ROLLBACK;');
        res.status(409).json({
          error: `${roomRow.room_number}-bólme tolıq bánt (${roomRow.occupied_beds}/${roomRow.capacity}).`,
        });
        return;
      }

      const existing = db
        .prepare('SELECT id FROM residents WHERE hemis_id = ? AND active = 1')
        .get(hemisId) as { id: number } | undefined;

      if (existing) {
        db.exec('ROLLBACK;');
        res.status(409).json({ error: 'Bul student álleqashan jataqxanaǵa jaylastırılǵan.' });
        return;
      }

      const takenRows = db
        .prepare('SELECT bed_number FROM residents WHERE room_id = ? AND active = 1')
        .all(roomId) as { bed_number: number }[];
      const takenSet = new Set(takenRows.map((b) => Number(b.bed_number)));

      let bedNumber = 1;
      while (takenSet.has(bedNumber) && bedNumber <= roomRow.capacity) {
        bedNumber += 1;
      }

      const upd = db
        .prepare('UPDATE rooms SET occupied_beds = occupied_beds + 1 WHERE id = ? AND occupied_beds < capacity')
        .run(roomId);

      if (Number(upd.changes) !== 1) {
        db.exec('ROLLBACK;');
        res.status(409).json({ error: 'Bólme sıyımlılıǵı tolǵan.' });
        return;
      }

      const orderCode = generateCode('JOL');
      const ins = db
        .prepare(`
          INSERT INTO residents (
            application_id, full_name, hemis_id, faculty, course, gender,
            phone, privilege_category, room_id, bed_number, order_code, check_in_date, active
          )
          VALUES (NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, date('now'), 1)
        `)
        .run(fullName, hemisId, faculty, course, gender, phone, privilegeCategory, roomId, bedNumber, orderCode);

      const residentId = Number(ins.lastInsertRowid);
      db.prepare(`
        INSERT INTO payments (resident_id, month_label, amount_uzs, status, paid_at)
        VALUES (?, '2026-Dekabr', ?, 'qarizdar', NULL)
      `).run(residentId, roomRow.monthly_fee_uzs);

      db.exec('COMMIT;');
      res.status(201).json({
        message: 'Student bólmege tikkeley jaylastırıldı.',
        resident_id: residentId,
        order_code: orderCode,
        bed_number: bedNumber,
      });
    } catch (err) {
      try {
        db.exec('ROLLBACK;');
      } catch {
        // ignore
      }
      res.status(500).json({
        error: 'Jaylastırıw waqtında qátelik júz berdi.',
        detail: err instanceof Error ? err.message : String(err),
      });
    }
  });

  // 12. Protected Admin: Check out / remove resident inside ACID transaction
  app.delete('/api/residents/:id', requireAdmin, (req, res) => {
    const residentId = Number(req.params.id);
    if (!Number.isInteger(residentId) || residentId <= 0) {
      res.status(400).json({ error: 'Turǵın ID nadurıs.' });
      return;
    }

    db.exec('BEGIN IMMEDIATE TRANSACTION;');
    try {
      const resident = db
        .prepare('SELECT id, room_id FROM residents WHERE id = ? AND active = 1')
        .get(residentId) as { id: number; room_id: number } | undefined;

      if (!resident) {
        db.exec('ROLLBACK;');
        res.status(404).json({ error: 'Turǵın tabılmadı.' });
        return;
      }

      db.prepare('DELETE FROM residents WHERE id = ?').run(residentId);
      db.prepare('UPDATE rooms SET occupied_beds = MAX(0, occupied_beds - 1) WHERE id = ?').run(
        resident.room_id
      );

      db.exec('COMMIT;');
      res.json({ message: 'Student jataqxana diziminen shıǵarıldı hám orın bosatıldı.' });
    } catch (err) {
      try {
        db.exec('ROLLBACK;');
      } catch {
        // ignore
      }
      res.status(500).json({
        error: 'Turǵındı shıǵarıwda qátelik júz berdi.',
        detail: err instanceof Error ? err.message : String(err),
      });
    }
  });

  // 13. Protected Admin: Toggle/update monthly payment status
  app.patch('/api/payments/:id', requireAdmin, (req, res) => {
    const paymentId = Number(req.params.id);
    const status = req.body?.status as 'tolengen' | 'qarizdar' | undefined;

    if (!Number.isInteger(paymentId) || paymentId <= 0) {
      res.status(400).json({ error: 'Tólem ID nadurıs.' });
      return;
    }
    if (status !== 'tolengen' && status !== 'qarizdar') {
      res.status(400).json({ error: "Tólem statusı 'tolengen' yamasa 'qarizdar' bolıwı shárt." });
      return;
    }

    const existing = db
      .prepare('SELECT id FROM payments WHERE id = ?')
      .get(paymentId) as { id: number } | undefined;

    if (!existing) {
      res.status(404).json({ error: 'Tólem jazıwı tabılmadı.' });
      return;
    }

    db.prepare(`
      UPDATE payments
      SET status = ?,
          paid_at = CASE WHEN ? = 'tolengen' THEN datetime('now') ELSE NULL END,
          updated_at = datetime('now')
      WHERE id = ?
    `).run(status, status, paymentId);

    res.json({ message: 'Tólem statusı jańalandı.', status });
  });

  // 14. Protected Admin: Room CRUD (Create, Update, Delete)
  app.post('/api/rooms', requireAdmin, (req, res) => {
    const validation = validateRoomMutation(req.body ?? {});
    if (!validation.valid) {
      res.status(400).json({
        error: 'Bólme parametrleri nadurıs.',
        details: validation.errors,
      });
      return;
    }

    const buildingId = Number(req.body.building_id);
    const roomNumber = String(req.body.room_number).trim().toUpperCase();
    const floor = Number(req.body.floor);
    const capacity = Number(req.body.capacity);
    const genderBlock = req.body.gender_block as 'erler' | 'qizlar';
    const monthlyFee = Math.round(Number(req.body.monthly_fee_uzs));
    const amenities = Array.isArray(req.body.amenities)
      ? req.body.amenities.map((a: unknown) => String(a).trim()).filter(Boolean)
      : ['Wi-Fi', 'Oqıw stolı', 'Jeke shkaf'];

    const building = db
      .prepare('SELECT id FROM buildings WHERE id = ?')
      .get(buildingId) as { id: number } | undefined;

    if (!building) {
      res.status(404).json({ error: 'Kórsetilgen TTJ imaratı tabılmadı.' });
      return;
    }

    const duplicate = db
      .prepare('SELECT id FROM rooms WHERE building_id = ? AND room_number = ?')
      .get(buildingId, roomNumber) as { id: number } | undefined;

    if (duplicate) {
      res.status(409).json({
        error: `Bul imaratta ${roomNumber}-bólme álleqashan jaratılǵan.`,
      });
      return;
    }

    const result = db
      .prepare(`
        INSERT INTO rooms (building_id, room_number, floor, capacity, occupied_beds, gender_block, monthly_fee_uzs, amenities)
        VALUES (?, ?, ?, ?, 0, ?, ?, ?)
      `)
      .run(buildingId, roomNumber, floor, capacity, genderBlock, monthlyFee, JSON.stringify(amenities));

    const createdRow = db
      .prepare(`
        SELECT r.*, b.code AS building_code, b.name AS building_name
        FROM rooms r
        JOIN buildings b ON b.id = r.building_id
        WHERE r.id = ?
      `)
      .get(Number(result.lastInsertRowid)) as Record<string, unknown>;

    res.status(201).json({
      message: 'Jańa bólme katalogqa qosıldı.',
      room: mapPublicRoomRow(createdRow),
    });
  });

  app.put('/api/rooms/:id', requireAdmin, (req, res) => {
    const roomId = Number(req.params.id);
    if (!Number.isInteger(roomId) || roomId <= 0) {
      res.status(400).json({ error: 'Bólme ID nadurıs.' });
      return;
    }

    const validation = validateRoomMutation(req.body ?? {});
    if (!validation.valid) {
      res.status(400).json({
        error: 'Bólme parametrleri nadurıs.',
        details: validation.errors,
      });
      return;
    }

    const existing = db
      .prepare('SELECT * FROM rooms WHERE id = ?')
      .get(roomId) as { id: number; occupied_beds: number } | undefined;

    if (!existing) {
      res.status(404).json({ error: 'Bólme tabılmadı.' });
      return;
    }

    const capacity = Number(req.body.capacity);
    if (capacity < existing.occupied_beds) {
      res.status(409).json({
        error: `Bólmede házir ${existing.occupied_beds} student jasaydı. Sıyımlılıqtı ${capacity} orınǵa kemeytiw múmkin emes.`,
      });
      return;
    }

    const buildingId = Number(req.body.building_id);
    const roomNumber = String(req.body.room_number).trim().toUpperCase();
    const floor = Number(req.body.floor);
    const genderBlock = req.body.gender_block as 'erler' | 'qizlar';
    const monthlyFee = Math.round(Number(req.body.monthly_fee_uzs));
    const amenities = Array.isArray(req.body.amenities)
      ? req.body.amenities.map((a: unknown) => String(a).trim()).filter(Boolean)
      : ['Wi-Fi', 'Oqıw stolı', 'Jeke shkaf'];

    const duplicate = db
      .prepare('SELECT id FROM rooms WHERE building_id = ? AND room_number = ? AND id != ?')
      .get(buildingId, roomNumber, roomId) as { id: number } | undefined;

    if (duplicate) {
      res.status(409).json({ error: `${roomNumber}-bólme bul imaratta álleqashan bar.` });
      return;
    }

    db.prepare(`
      UPDATE rooms
      SET building_id = ?,
          room_number = ?,
          floor = ?,
          capacity = ?,
          gender_block = ?,
          monthly_fee_uzs = ?,
          amenities = ?
      WHERE id = ?
    `).run(
      buildingId,
      roomNumber,
      floor,
      capacity,
      genderBlock,
      monthlyFee,
      JSON.stringify(amenities),
      roomId
    );

    const updatedRow = db
      .prepare(`
        SELECT r.*, b.code AS building_code, b.name AS building_name
        FROM rooms r
        JOIN buildings b ON b.id = r.building_id
        WHERE r.id = ?
      `)
      .get(roomId) as Record<string, unknown>;

    res.json({
      message: 'Bólme maǵlıwmatları jańalandı.',
      room: mapPublicRoomRow(updatedRow),
    });
  });

  app.delete('/api/rooms/:id', requireAdmin, (req, res) => {
    const roomId = Number(req.params.id);
    if (!Number.isInteger(roomId) || roomId <= 0) {
      res.status(400).json({ error: 'Bólme ID nadurıs.' });
      return;
    }

    const room = db
      .prepare('SELECT id, occupied_beds, room_number FROM rooms WHERE id = ?')
      .get(roomId) as { id: number; occupied_beds: number; room_number: string } | undefined;

    if (!room) {
      res.status(404).json({ error: 'Bólme tabılmadı.' });
      return;
    }

    if (room.occupied_beds > 0) {
      res.status(409).json({
        error: `${room.room_number}-bólmede belsendi turǵınlar bar. Aldın olardı basqa bólmege kóshiriń.`,
      });
      return;
    }

    const linkedApps = db
      .prepare('SELECT COUNT(*) AS cnt FROM applications WHERE room_id = ?')
      .get(roomId) as { cnt: number };

    if (linkedApps.cnt > 0) {
      res.status(409).json({
        error: `${room.room_number}-bólmege baylanıslı arzalar tariyxı bar bolǵanlıqtan óshiriw sheklengen.`,
      });
      return;
    }

    db.prepare('DELETE FROM rooms WHERE id = ?').run(roomId);
    res.json({ message: 'Bólme katalogtan óshirildi.' });
  });

  // Optional static serving for production build (`dist/`)
  const distDir = config.staticDistPath ?? path.resolve(process.cwd(), 'dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  return { app, resetRateLimiter: loginLimiter.reset };
}
