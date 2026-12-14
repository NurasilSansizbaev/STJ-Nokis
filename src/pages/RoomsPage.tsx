import React, { useMemo, useState } from 'react';
import {
  Search,
  Filter,
  RotateCcw,
  BedDouble,
  Users,
  Sparkles,
  ArrowRight,
  Layers,
} from 'lucide-react';
import type { AvailabilityStatus, Building, GenderBlock, PublicRoom } from '../types.ts';
import {
  filterRooms,
  formatUzs,
  getAvailabilityLabel,
  getGenderLabel,
} from '../utils/dormLogic.ts';

interface RoomsPageProps {
  buildings: Building[];
  rooms: PublicRoom[];
  initialBuildingId?: number | 'all';
  onSelectRoomForApply: (roomId: number) => void;
}

export const RoomsPage: React.FC<RoomsPageProps> = ({
  buildings,
  rooms,
  initialBuildingId = 'all',
  onSelectRoomForApply,
}) => {
  const [buildingId, setBuildingId] = useState<number | 'all'>(initialBuildingId);
  const [floor, setFloor] = useState<number | 'all'>('all');
  const [capacity, setCapacity] = useState<number | 'all'>('all');
  const [genderBlock, setGenderBlock] = useState<GenderBlock | 'all'>('all');
  const [availability, setAvailability] = useState<AvailabilityStatus | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredRooms = useMemo(
    () =>
      filterRooms(rooms, {
        buildingId,
        floor,
        capacity,
        genderBlock,
        availability,
        searchQuery,
      }),
    [rooms, buildingId, floor, capacity, genderBlock, availability, searchQuery]
  );

  const resetFilters = () => {
    setBuildingId('all');
    setFloor('all');
    setCapacity('all');
    setGenderBlock('all');
    setAvailability('all');
    setSearchQuery('');
  };

  const getStatusBadgeClasses = (status: AvailabilityStatus) => {
    switch (status) {
      case 'bos':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'jartilay_bant':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'toli':
        return 'bg-rose-50 text-rose-700 border-rose-200';
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            Interaktiv bólmeler hám orınlar katalogı
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            TTJ imaratı, qabatı, bólme túri, jınıs bloki hám bos orınlar statusı boyınsha real waqıtta izlew
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-medium">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
            <span className="w-2 h-2 rounded-full bg-emerald-500" /> Bos
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
            <span className="w-2 h-2 rounded-full bg-amber-500" /> Jartılay bánt
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
            <span className="w-2 h-2 rounded-full bg-rose-500" /> Tolı
          </span>
        </div>
      </div>

      {/* Filter Bar */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
            <Filter className="w-4 h-4 text-blue-600" />
            <span>Súzgish hám bólme nomeri boyınsha izlew</span>
          </div>
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-blue-600 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Súzgishlerdi tazalaw</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          {/* Search input */}
          <div className="relative lg:col-span-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Bólme № (mıs: 204)"
              className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          {/* Building filter */}
          <select
            value={buildingId}
            onChange={(e) =>
              setBuildingId(e.target.value === 'all' ? 'all' : Number(e.target.value))
            }
            className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">Barlıq TTJ imaratları</option>
            {buildings.map((b) => (
              <option key={b.id} value={b.id}>
                {b.code} ({b.floors} qabat)
              </option>
            ))}
          </select>

          {/* Floor filter */}
          <select
            value={floor}
            onChange={(e) => setFloor(e.target.value === 'all' ? 'all' : Number(e.target.value))}
            className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">Barlıq qabatlar (1–4)</option>
            {[1, 2, 3, 4].map((f) => (
              <option key={f} value={f}>
                {f}-qabat
              </option>
            ))}
          </select>

          {/* Room capacity filter */}
          <select
            value={capacity}
            onChange={(e) =>
              setCapacity(e.target.value === 'all' ? 'all' : Number(e.target.value))
            }
            className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">Barlıq bólme túrleri</option>
            <option value="2">2-orınlı bólme</option>
            <option value="3">3-orınlı bólme</option>
            <option value="4">4-orınlı bólme</option>
          </select>

          {/* Gender block filter */}
          <select
            value={genderBlock}
            onChange={(e) => setGenderBlock(e.target.value as GenderBlock | 'all')}
            className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">Barlıq jınıs blokları</option>
            <option value="qizlar">Qızlar bloki</option>
            <option value="erler">Er balalar bloki</option>
          </select>

          {/* Availability filter */}
          <select
            value={availability}
            onChange={(e) => setAvailability(e.target.value as AvailabilityStatus | 'all')}
            className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">Barlıq statuslar</option>
            <option value="bos">Bos</option>
            <option value="jartilay_bant">Jartılay bánt</option>
            <option value="toli">Tolı</option>
          </select>
        </div>

        <div className="pt-1 flex items-center justify-between text-xs text-slate-500">
          <span>
            Tabılǵan bólmeler: <strong className="text-slate-900">{filteredRooms.length}</strong> /{' '}
            {rooms.length}
          </span>
          <span>
            Súzgish boyınsha bos orınlar:{' '}
            <strong className="text-emerald-700">
              {filteredRooms.reduce((acc, r) => acc + r.available_beds, 0)} orın
            </strong>
          </span>
        </div>
      </section>

      {/* Room Cards Grid */}
      {filteredRooms.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
          <p className="text-base font-bold text-slate-800">
            Tańlanǵan súzgish parametrleri boyınsha bólme tabılmadı
          </p>
          <p className="text-sm text-slate-500">
            Qabat yamasa status súzgishlerin ózgertip qayta tekserip kóriń.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500 cursor-pointer"
          >
            Barlıq bólmelerdi kórsetiw
          </button>
        </div>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredRooms.map((room) => {
            const isFull = room.available_beds <= 0;
            const slots = Array.from({ length: room.capacity }, (_, idx) => ({
              bedIndex: idx + 1,
              occupied: idx < room.occupied_beds,
            }));

            return (
              <article
                key={room.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow"
              >
                <div className="space-y-4">
                  {/* Top Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-md bg-slate-900 text-white text-xs font-bold">
                          {room.building_code}
                        </span>
                        <h2 className="text-lg font-extrabold text-slate-900">
                          {room.room_number}-bólme
                        </h2>
                      </div>
                      <div className="mt-1 flex items-center gap-3 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Layers className="w-3.5 h-3.5" />
                          {room.floor}-qabat
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Users className="w-3.5 h-3.5" />
                          {room.capacity}-orınlı
                        </span>
                      </div>
                    </div>

                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-bold border ${getStatusBadgeClasses(
                        room.availability_status
                      )}`}
                    >
                      {getAvailabilityLabel(room.availability_status)}
                    </span>
                  </div>

                  {/* Gender Block Badge */}
                  <div className="flex items-center justify-between text-xs bg-slate-50 rounded-xl px-3 py-2 border border-slate-100">
                    <span className="text-slate-500">Blok tártibi:</span>
                    <span
                      className={`font-bold ${
                        room.gender_block === 'qizlar' ? 'text-pink-700' : 'text-blue-700'
                      }`}
                    >
                      {getGenderLabel(room.gender_block)}
                    </span>
                  </div>

                  {/* Visual Bed Slots */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-500 font-medium">Jatıw orınları jaǵdayı:</span>
                      <span className="font-bold text-slate-800">
                        {room.occupied_beds} bánt / {room.available_beds} bos
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      {slots.map((slot) => (
                        <div
                          key={slot.bedIndex}
                          className={`flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg border text-xs font-semibold ${
                            slot.occupied
                              ? 'bg-slate-100 text-slate-500 border-slate-200'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          }`}
                          title={slot.occupied ? 'Bánt orın' : 'Bos orın'}
                        >
                          <BedDouble className="w-3.5 h-3.5" />
                          <span>#{slot.bedIndex}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Amenities */}
                  <div className="flex flex-wrap gap-1.5">
                    {room.amenities.map((am) => (
                      <span
                        key={am}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50/70 text-blue-800 text-[11px] font-medium border border-blue-100"
                      >
                        <Sparkles className="w-3 h-3 text-blue-500" />
                        {am}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Footer & Action */}
                <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                  <div>
                    <span className="text-[11px] text-slate-500 block">Aylıq tólem</span>
                    <span className="text-base font-extrabold text-slate-900">
                      {formatUzs(room.monthly_fee_uzs)}
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={isFull}
                    onClick={() => onSelectRoomForApply(room.id)}
                    className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
                      isFull
                        ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                        : 'bg-blue-600 hover:bg-blue-500 text-white shadow-xs cursor-pointer'
                    }`}
                  >
                    <span>{isFull ? 'Bos orın joq' : 'Arza tapsırıw'}</span>
                    {!isFull && <ArrowRight className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
};
