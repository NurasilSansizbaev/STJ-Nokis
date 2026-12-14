import type {
  ApplicationInput,
  AvailabilityStatus,
  GenderBlock,
  PrivilegeCategory,
  PublicRoom,
  PublicStats,
  RoomFilterCriteria,
} from '../types.ts';

export const QMU_FACULTIES: string[] = [
  'Matematika fakulteti',
  'Fizika fakulteti',
  'Qaraqalpaq filologiyası hám jurnalistika fakulteti',
  'Tariyx fakulteti',
  'Yuridika fakulteti',
  'Ekonomika fakulteti',
  'Biologiya fakulteti',
  'Ximiya-texnologiya fakulteti',
  'Arxitektura hám qurılıs fakulteti',
  'Shet tilleri fakulteti',
  'Kórkem óner fakulteti',
  'Geografiya hám tábiyiy resurslar fakulteti',
];

export const PRIVILEGE_CATEGORIES: {
  code: PrivilegeCategory;
  label: string;
  priority_note: string;
}[] = [
  {
    code: 'jetim_yamasa_ata_anasız',
    label: 'Shın jetim yamasa ata-ana qaramawınan mahrum bolǵanlar',
    priority_note: '1-náwbettegi jeńillik (gezeksiz jaylastırıw)',
  },
  {
    code: 'mayipliǵi_bar',
    label: 'I hám II topar mayıplıǵı bar studentler',
    priority_note: '1-náwbettegi jeńillik (1-qabattan arnawlı orın)',
  },
  {
    code: 'temir_dápter_sociallıq',
    label: '«Sociallıq qorǵaw birden-bir reestri» hám «Temir dápter» dizimindegiler',
    priority_note: 'Áwele qaralatuǵın sociallıq jeńillik',
  },
  {
    code: 'jaslar_dápteri_belsendi',
    label: '«Jaslar dápteri» yamasa xalıqaralıq/respublikalıq olimpiada jeńimpazları',
    priority_note: 'Joqarı ústinlikke iye kategoriya',
  },
  {
    code: 'alıstaǵı_aymaq',
    label: 'Alıs rayonlardan hám basqa wálayatlardan kelgen 1-kurs studentleri',
    priority_note: 'Aymaqlıq kvota tiykarında',
  },
  {
    code: 'ulıwma_tiykarda',
    label: 'Ulıwma tiykarda (bos orınlar qalǵanda gezek boyınsha)',
    priority_note: 'Standart gezek tártibinde',
  },
];

export const VALID_PRIVILEGE_CODES = new Set<PrivilegeCategory>(
  PRIVILEGE_CATEGORIES.map((item) => item.code)
);

export function computeAvailabilityStatus(
  capacity: number,
  occupiedBeds: number
): AvailabilityStatus {
  if (occupiedBeds <= 0) {
    return 'bos';
  }
  if (occupiedBeds >= capacity) {
    return 'toli';
  }
  return 'jartilay_bant';
}

export function computeAvailableBeds(capacity: number, occupiedBeds: number): number {
  return Math.max(0, capacity - occupiedBeds);
}

export function calculateOccupancyStats(
  rooms: Pick<PublicRoom, 'building_id' | 'capacity' | 'occupied_beds' | 'monthly_fee_uzs'>[],
  totalBuildingsCount?: number
): PublicStats {
  const uniqueBuildings = new Set(rooms.map((r) => r.building_id));
  const total_buildings = totalBuildingsCount ?? uniqueBuildings.size;
  const total_rooms = rooms.length;
  const total_beds = rooms.reduce((sum, r) => sum + r.capacity, 0);
  const occupied_beds = rooms.reduce((sum, r) => sum + r.occupied_beds, 0);
  const available_beds = Math.max(0, total_beds - occupied_beds);
  const occupancy_rate_percent =
    total_beds > 0 ? Math.round((occupied_beds / total_beds) * 1000) / 10 : 0;

  const fees = rooms.map((r) => r.monthly_fee_uzs);
  const min_monthly_fee_uzs = fees.length > 0 ? Math.min(...fees) : 0;
  const max_monthly_fee_uzs = fees.length > 0 ? Math.max(...fees) : 0;

  return {
    total_buildings,
    total_rooms,
    total_beds,
    occupied_beds,
    available_beds,
    occupancy_rate_percent,
    min_monthly_fee_uzs,
    max_monthly_fee_uzs,
  };
}

export function filterRooms(rooms: PublicRoom[], criteria: RoomFilterCriteria): PublicRoom[] {
  const query = (criteria.searchQuery ?? '').trim().toLowerCase();

  return rooms.filter((room) => {
    if (criteria.buildingId && criteria.buildingId !== 'all') {
      if (room.building_id !== criteria.buildingId) return false;
    }
    if (criteria.floor && criteria.floor !== 'all') {
      if (room.floor !== criteria.floor) return false;
    }
    if (criteria.capacity && criteria.capacity !== 'all') {
      if (room.capacity !== criteria.capacity) return false;
    }
    if (criteria.genderBlock && criteria.genderBlock !== 'all') {
      if (room.gender_block !== criteria.genderBlock) return false;
    }
    if (criteria.availability && criteria.availability !== 'all') {
      if (room.availability_status !== criteria.availability) return false;
    }
    if (query.length > 0) {
      const target = `${room.room_number} ${room.building_code} ${room.building_name}`.toLowerCase();
      if (!target.includes(query)) return false;
    }
    return true;
  });
}

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

const PHONE_REGEX = /^\+998\d{9}$/;
const HEMIS_ID_REGEX = /^\d{10,14}$/;

export function normalizeUzPhone(raw: string): string {
  const digitsAndPlus = raw.replace(/[\s()-]/g, '');
  if (/^\d{9}$/.test(digitsAndPlus)) {
    return `+998${digitsAndPlus}`;
  }
  if (/^998\d{9}$/.test(digitsAndPlus)) {
    return `+${digitsAndPlus}`;
  }
  return digitsAndPlus;
}

export function maskPhoneNumber(phone: string): string {
  const normalized = normalizeUzPhone(phone);
  if (normalized.length < 8) return '***';
  const last4 = normalized.slice(-4);
  return `+998 ** ***-${last4.slice(0, 2)}-${last4.slice(2)}`;
}

export function validateApplicationInput(input: Partial<ApplicationInput>): ValidationResult {
  const errors: Record<string, string> = {};

  const fullName = (input.full_name ?? '').trim();
  const nameParts = fullName.split(/\s+/).filter(Boolean);
  if (fullName.length < 6 || nameParts.length < 2) {
    errors.full_name = 'Studenttiń tolıq atı-familiyası keminde eki sózden ibarat bolıwı shárt.';
  } else if (fullName.length > 100) {
    errors.full_name = 'Atı-familiyası 100 belgiden aspawı kerek.';
  }

  const hemisId = (input.hemis_id ?? '').trim();
  if (!HEMIS_ID_REGEX.test(hemisId)) {
    errors.hemis_id = 'HEMIS ID sanlardan ibarat (10–14 cifr) bolıwı tiyis.';
  }

  const faculty = (input.faculty ?? '').trim();
  if (!faculty || !QMU_FACULTIES.includes(faculty)) {
    errors.faculty = 'Dizimnen óz fakultetińizdi saylań.';
  }

  const course = Number(input.course);
  if (!Number.isInteger(course) || course < 1 || course > 4) {
    errors.course = 'Oqıw kursı 1 den 4 ke shekem bolıwı shárt.';
  }

  const gender = input.gender as GenderBlock | undefined;
  if (gender !== 'erler' && gender !== 'qizlar') {
    errors.gender = 'Jınıs blokın saylań (Er balalar yamasa Qızlar).';
  }

  const normalizedPhone = normalizeUzPhone(input.phone ?? '');
  if (!PHONE_REGEX.test(normalizedPhone)) {
    errors.phone = 'Telefon nomeri +998XXXXXXXXX formatında kiritiliwi kerek.';
  }

  const category = input.privilege_category as PrivilegeCategory | undefined;
  if (!category || !VALID_PRIVILEGE_CODES.has(category)) {
    errors.privilege_category = 'Jeńillik kategoriyasın durıs saylań.';
  }

  const roomId = Number(input.room_id);
  if (!Number.isInteger(roomId) || roomId <= 0) {
    errors.room_id = 'Jataqxanadan bos orınlı bólmeni saylań.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export interface RoomMutationInput {
  building_id: number;
  room_number: string;
  floor: number;
  capacity: number;
  gender_block: GenderBlock;
  monthly_fee_uzs: number;
  amenities?: string[];
}

export function validateRoomMutation(input: Partial<RoomMutationInput>): ValidationResult {
  const errors: Record<string, string> = {};

  if (!Number.isInteger(Number(input.building_id)) || Number(input.building_id) <= 0) {
    errors.building_id = 'TTJ imaratın saylań.';
  }

  const roomNumber = (input.room_number ?? '').trim();
  if (!/^[1-9]\d{2}[A-Z]?$/i.test(roomNumber)) {
    errors.room_number = 'Bólme nomeri 3 cifrlı formatta bolıwı kerek (mısalı: 204 yamasa 310A).';
  }

  const floor = Number(input.floor);
  if (!Number.isInteger(floor) || floor < 1 || floor > 4) {
    errors.floor = 'Qabat 1 den 4 ke shekem bolıwı shárt.';
  }

  const capacity = Number(input.capacity);
  if (![2, 3, 4].includes(capacity)) {
    errors.capacity = 'Bólme sıyımlılıǵı 2, 3 yamasa 4 orınlı bolıwı tiyis.';
  }

  if (input.gender_block !== 'erler' && input.gender_block !== 'qizlar') {
    errors.gender_block = 'Blok túrin saylań (erler yamasa qizlar).';
  }

  const fee = Number(input.monthly_fee_uzs);
  if (!Number.isFinite(fee) || fee < 50_000 || fee > 2_000_000) {
    errors.monthly_fee_uzs = 'Aylıq tólem muǵdarı 50 000 hám 2 000 000 sum aralıǵında bolıwı kerek.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function formatUzs(amount: number): string {
  return `${Math.round(amount).toLocaleString('ru-RU').replace(/,/g, ' ')} sum`;
}

export function getAvailabilityLabel(status: AvailabilityStatus): string {
  switch (status) {
    case 'bos':
      return 'Bos';
    case 'jartilay_bant':
      return 'Jartılay bánt';
    case 'toli':
      return 'Tolı';
  }
}

export function getGenderLabel(gender: GenderBlock): string {
  return gender === 'erler' ? 'Er balalar bloki' : 'Qızlar bloki';
}

export function getApplicationStatusLabel(
  status: 'kutilmekte' | 'tastiyiqlandi' | 'biykar_etildi'
): string {
  switch (status) {
    case 'kutilmekte':
      return 'Kútilmekte';
    case 'tastiyiqlandi':
      return 'Tastıyıqlandı';
    case 'biykar_etildi':
      return 'Biykar etildi';
  }
}

export function getPrivilegeLabel(code: PrivilegeCategory): string {
  return PRIVILEGE_CATEGORIES.find((c) => c.code === code)?.label ?? 'Ulıwma tiykarda';
}
