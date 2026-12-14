export type GenderBlock = 'erler' | 'qizlar';

export type AvailabilityStatus = 'bos' | 'jartilay_bant' | 'toli';

export type RoomCapacityType = 2 | 3 | 4;

export type ApplicationStatus = 'kutilmekte' | 'tastiyiqlandi' | 'biykar_etildi';

export type PaymentStatus = 'tolengen' | 'qarizdar';

export type PrivilegeCategory =
  | 'ulıwma_tiykarda'
  | 'jetim_yamasa_ata_anasız'
  | 'mayipliǵi_bar'
  | 'temir_dápter_sociallıq'
  | 'alıstaǵı_aymaq'
  | 'jaslar_dápteri_belsendi';

export interface Building {
  id: number;
  code: string;
  name: string;
  address: string;
  floors: number;
  gender_policy: string;
  monthly_fee_uzs: number;
  commandant_name: string;
  commandant_phone: string;
}

export interface PublicRoom {
  id: number;
  building_id: number;
  building_code: string;
  building_name: string;
  room_number: string;
  floor: number;
  capacity: number;
  occupied_beds: number;
  available_beds: number;
  availability_status: AvailabilityStatus;
  gender_block: GenderBlock;
  monthly_fee_uzs: number;
  amenities: string[];
}

export interface RoomFilterCriteria {
  buildingId?: number | 'all';
  floor?: number | 'all';
  capacity?: number | 'all';
  genderBlock?: GenderBlock | 'all';
  availability?: AvailabilityStatus | 'all';
  searchQuery?: string;
}

export interface ApplicationInput {
  full_name: string;
  hemis_id: string;
  faculty: string;
  course: number;
  gender: GenderBlock;
  phone: string;
  privilege_category: PrivilegeCategory;
  room_id: number;
}

export interface TrackedApplication {
  application_code: string;
  order_code: string | null;
  full_name: string;
  hemis_id: string;
  faculty: string;
  course: number;
  gender: GenderBlock;
  masked_phone: string;
  privilege_category: PrivilegeCategory;
  status: ApplicationStatus;
  rejection_reason: string | null;
  submitted_at: string;
  reviewed_at: string | null;
  room_number: string;
  floor: number;
  building_code: string;
  building_name: string;
  building_address: string;
  monthly_fee_uzs: number;
  bed_number: number | null;
  check_in_date: string | null;
}

export interface AdminApplicationRecord {
  id: number;
  application_code: string;
  order_code: string | null;
  full_name: string;
  hemis_id: string;
  faculty: string;
  course: number;
  gender: GenderBlock;
  phone: string;
  privilege_category: PrivilegeCategory;
  room_id: number;
  room_number: string;
  floor: number;
  building_code: string;
  room_capacity: number;
  room_occupied_beds: number;
  status: ApplicationStatus;
  rejection_reason: string | null;
  submitted_at: string;
  reviewed_at: string | null;
}

export interface ResidentRecord {
  id: number;
  application_id: number | null;
  full_name: string;
  hemis_id: string;
  faculty: string;
  course: number;
  gender: GenderBlock;
  phone: string;
  privilege_category: PrivilegeCategory;
  room_id: number;
  room_number: string;
  floor: number;
  building_code: string;
  building_name: string;
  bed_number: number;
  order_code: string;
  check_in_date: string;
  payment_id: number | null;
  month_label: string | null;
  amount_uzs: number | null;
  payment_status: PaymentStatus | null;
  paid_at: string | null;
}

export interface PublicStats {
  total_buildings: number;
  total_rooms: number;
  total_beds: number;
  occupied_beds: number;
  available_beds: number;
  occupancy_rate_percent: number;
  min_monthly_fee_uzs: number;
  max_monthly_fee_uzs: number;
}

export interface BootstrapPayload {
  university_name: string;
  system_name: string;
  academic_year: string;
  stats: PublicStats;
  buildings: Building[];
  rooms: PublicRoom[];
  faculties: string[];
  privilege_categories: { code: PrivilegeCategory; label: string; priority_note: string }[];
  dorm_rules: { title: string; description: string }[];
}

export interface AdminKpiSummary {
  total_buildings: number;
  total_rooms: number;
  total_beds: number;
  occupied_beds: number;
  available_beds: number;
  occupancy_rate_percent: number;
  total_residents: number;
  pending_applications: number;
  approved_applications: number;
  rejected_applications: number;
  paid_residents_count: number;
  debtor_residents_count: number;
  monthly_collected_uzs: number;
  monthly_expected_uzs: number;
}
