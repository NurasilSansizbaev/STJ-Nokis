import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateOccupancyStats,
  computeAvailabilityStatus,
  computeAvailableBeds,
  filterRooms,
  maskPhoneNumber,
  normalizeUzPhone,
  validateApplicationInput,
  validateRoomMutation,
} from './dormLogic.ts';
import type { PublicRoom } from '../types.ts';

const MOCK_ROOMS: PublicRoom[] = [
  {
    id: 1,
    building_id: 1,
    building_code: '1-TTJ',
    building_name: '1-sanlı TTJ',
    room_number: '101',
    floor: 1,
    capacity: 2,
    occupied_beds: 0,
    available_beds: 2,
    availability_status: 'bos',
    gender_block: 'qizlar',
    monthly_fee_uzs: 280_000,
    amenities: ['Wi-Fi'],
  },
  {
    id: 2,
    building_id: 1,
    building_code: '1-TTJ',
    building_name: '1-sanlı TTJ',
    room_number: '305',
    floor: 3,
    capacity: 3,
    occupied_beds: 1,
    available_beds: 2,
    availability_status: 'jartilay_bant',
    gender_block: 'erler',
    monthly_fee_uzs: 260_000,
    amenities: ['Wi-Fi', 'Oqıw stolı'],
  },
  {
    id: 3,
    building_id: 2,
    building_code: '2-TTJ',
    building_name: '2-sanlı TTJ',
    room_number: '402',
    floor: 4,
    capacity: 4,
    occupied_beds: 4,
    available_beds: 0,
    availability_status: 'toli',
    gender_block: 'erler',
    monthly_fee_uzs: 220_000,
    amenities: ['Wi-Fi'],
  },
];

describe('TTJ-Nókis biznes-logika hám validaciya testleri (dormLogic)', () => {
  it('1. computeAvailabilityStatus hám computeAvailableBeds bólme bántligin durıs esaplaydı', () => {
    assert.equal(computeAvailabilityStatus(3, 0), 'bos');
    assert.equal(computeAvailabilityStatus(3, 2), 'jartilay_bant');
    assert.equal(computeAvailabilityStatus(3, 3), 'toli');
    assert.equal(computeAvailableBeds(4, 1), 3);
    assert.equal(computeAvailableBeds(2, 2), 0);
  });

  it('2. calculateOccupancyStats ulıwma sıyımlılıq, bos orınlar hám bántlik procentin anıq esaplaydı', () => {
    const stats = calculateOccupancyStats(MOCK_ROOMS, 2);
    assert.equal(stats.total_buildings, 2);
    assert.equal(stats.total_rooms, 3);
    assert.equal(stats.total_beds, 9);
    assert.equal(stats.occupied_beds, 5);
    assert.equal(stats.available_beds, 4);
    assert.equal(stats.occupancy_rate_percent, 55.6);
    assert.equal(stats.min_monthly_fee_uzs, 220_000);
    assert.equal(stats.max_monthly_fee_uzs, 280_000);
  });

  it('3. filterRooms imarat, qabat, sıyımlılıq, jınıs bloki hám status boyınsha durıs súzedi', () => {
    const byBuilding = filterRooms(MOCK_ROOMS, { buildingId: 1 });
    assert.equal(byBuilding.length, 2);

    const byGenderAndStatus = filterRooms(MOCK_ROOMS, {
      genderBlock: 'erler',
      availability: 'jartilay_bant',
    });
    assert.equal(byGenderAndStatus.length, 1);
    assert.equal(byGenderAndStatus[0].room_number, '305');

    const byFloorAndCap = filterRooms(MOCK_ROOMS, { floor: 4, capacity: 4 });
    assert.equal(byFloorAndCap.length, 1);
    assert.equal(byFloorAndCap[0].room_number, '402');
  });

  it('4. filterRooms bólme nomeri hám korpus atı boyınsha real waqıtta izleydi', () => {
    const searchByRoom = filterRooms(MOCK_ROOMS, { searchQuery: '305' });
    assert.equal(searchByRoom.length, 1);
    assert.equal(searchByRoom[0].id, 2);

    const searchByBuilding = filterRooms(MOCK_ROOMS, { searchQuery: '2-ttj' });
    assert.equal(searchByBuilding.length, 1);
    assert.equal(searchByBuilding[0].room_number, '402');
  });

  it('5. validateApplicationInput durıs toltırılǵan student arzasın qabıl etedi (pozitiv test)', () => {
    const res = validateApplicationInput({
      full_name: 'Sansızbaev Nurasıl Baxıtbaevich',
      hemis_id: '345231100777',
      faculty: 'Matematika fakulteti',
      course: 3,
      gender: 'erler',
      phone: '+998907234567',
      privilege_category: 'jaslar_dápteri_belsendi',
      room_id: 2,
    });
    assert.equal(res.valid, true);
    assert.deepEqual(res.errors, {});
  });

  it('6. validateApplicationInput nadurıs atı-familiya, HEMIS ID, kurs hám telefondı biykarlaydı (negativ test)', () => {
    const res = validateApplicationInput({
      full_name: 'Nurasıl',
      hemis_id: '12345',
      faculty: 'Belgisiz fakultet',
      course: 6,
      gender: 'erler',
      phone: '12345',
      privilege_category: 'ulıwma_tiykarda',
      room_id: 0,
    });
    assert.equal(res.valid, false);
    assert.ok(res.errors.full_name);
    assert.ok(res.errors.hemis_id);
    assert.ok(res.errors.faculty);
    assert.ok(res.errors.course);
    assert.ok(res.errors.phone);
    assert.ok(res.errors.room_id);
  });

  it('7. normalizeUzPhone hám maskPhoneNumber telefon nomerin formatlaydı hám PII jasırınlıǵın támiyinleydi', () => {
    assert.equal(normalizeUzPhone('90 723-45-67'), '+998907234567');
    assert.equal(normalizeUzPhone('998913001122'), '+998913001122');
    assert.equal(maskPhoneNumber('+998907234567'), '+998 ** ***-45-67');
  });

  it('8. validateRoomMutation bólme qosıw hám ózgertiw parametrlerin tekseredi', () => {
    const validRoom = validateRoomMutation({
      building_id: 1,
      room_number: '210',
      floor: 2,
      capacity: 3,
      gender_block: 'qizlar',
      monthly_fee_uzs: 260_000,
    });
    assert.equal(validRoom.valid, true);

    const invalidRoom = validateRoomMutation({
      building_id: 1,
      room_number: '99',
      floor: 7,
      capacity: 5,
      gender_block: 'erler',
      monthly_fee_uzs: 10_000,
    });
    assert.equal(invalidRoom.valid, false);
    assert.ok(invalidRoom.errors.room_number);
    assert.ok(invalidRoom.errors.floor);
    assert.ok(invalidRoom.errors.capacity);
    assert.ok(invalidRoom.errors.monthly_fee_uzs);
  });
});
