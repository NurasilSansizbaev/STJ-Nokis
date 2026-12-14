import React from 'react';
import {
  Building2,
  BedDouble,
  CheckCircle2,
  Wallet,
  ArrowRight,
  ShieldAlert,
  Award,
  MapPin,
  Phone,
  Layers,
  FileSearch,
} from 'lucide-react';
import type { BootstrapPayload } from '../types.ts';
import { formatUzs } from '../utils/dormLogic.ts';

interface HomePageProps {
  data: BootstrapPayload;
  onNavigate: (hash: string) => void;
}

export const HomePage: React.FC<HomePageProps> = ({ data, onNavigate }) => {
  const { stats, buildings, privilege_categories, dorm_rules } = data;

  return (
    <div className="space-y-10">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 text-white p-8 sm:p-10 lg:p-12 shadow-xl border border-slate-800">
        <div className="relative z-10 max-w-3xl space-y-5">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-500/20 border border-blue-400/30 text-blue-200 text-xs font-semibold tracking-wide">
            <span>{data.university_name}</span>
            <span>•</span>
            <span>{data.academic_year}</span>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight">
            Studentler jataqxanasın basqarıw hám onlayn jaylastırıw veb-sisteması
          </h1>

          <p className="text-slate-300 text-base sm:text-lg leading-relaxed max-w-2xl">
            QMU studentleri ushın TTJ imaratlarındaǵı bos bólmelerdi real waqıt rejiminde kóriw,
            onlayn arza tapsırıw hám tastıyıqlanǵan elektron jataqxana jollanbasın júklep alıw
            platforması.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('#/rooms')}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm shadow-lg shadow-blue-600/25 transition-all cursor-pointer"
            >
              <span>Bos bólmelerdi kóriw</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('#/apply')}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm shadow-lg shadow-emerald-600/25 transition-all cursor-pointer"
            >
              <span>Onlayn arza tapsırıw</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('#/status')}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/10 hover:bg-white/15 text-white font-semibold text-sm border border-white/15 transition-all cursor-pointer"
            >
              <FileSearch className="w-4 h-4" />
              <span>Arza statusın tekseriw</span>
            </button>
          </div>
        </div>

        {/* Decorative subtle grid card on right for wide screens */}
        <div className="hidden xl:flex flex-col justify-between absolute right-10 top-10 bottom-10 w-80 rounded-2xl bg-white/5 backdrop-blur-md border border-white/10 p-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-300">
              Jataqxana bántlik kórsetkishi
            </p>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-4xl font-extrabold text-white">
                {stats.occupancy_rate_percent}%
              </span>
              <span className="text-sm text-slate-300">tolıqlıq dárejesi</span>
            </div>
            <div className="mt-3 w-full h-2.5 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-blue-400 to-emerald-400"
                style={{ width: `${Math.min(100, stats.occupancy_rate_percent)}%` }}
              />
            </div>
          </div>

          <div className="space-y-2.5 text-sm border-t border-white/10 pt-4">
            <div className="flex justify-between text-slate-300">
              <span>Jami jatıw orınları:</span>
              <span className="font-bold text-white">{stats.total_beds} orın</span>
            </div>
            <div className="flex justify-between text-slate-300">
              <span>Jaylasqan studentler:</span>
              <span className="font-bold text-white">{stats.occupied_beds} student</span>
            </div>
            <div className="flex justify-between text-emerald-300">
              <span>Házirgi bos orınlar:</span>
              <span className="font-bold">{stats.available_beds} orın</span>
            </div>
          </div>
        </div>
      </section>

      {/* Live Statistics Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">TTJ imaratları</span>
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Building2 className="w-5 h-5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-extrabold text-slate-900">
            {stats.total_buildings} korpus
          </p>
          <p className="mt-1 text-xs text-slate-500">1-TTJ, 2-TTJ hám 3-TTJ komfort blokları</p>
        </div>

        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">Jami bólmeler qorı</span>
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <BedDouble className="w-5 h-5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-extrabold text-slate-900">
            {stats.total_rooms} bólme
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Ulıwma sıyımlılıǵı: {stats.total_beds} jatıw ornı
          </p>
        </div>

        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">Házirgi bos orınlar</span>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-extrabold text-emerald-600">
            {stats.available_beds} orın
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Bánt orınlar: {stats.occupied_beds} ({stats.occupancy_rate_percent}%)
          </p>
        </div>

        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">Aylıq tólem muǵdarı</span>
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Wallet className="w-5 h-5" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-extrabold text-slate-900">
            {formatUzs(stats.min_monthly_fee_uzs)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Komfort bólmeler: {formatUzs(stats.max_monthly_fee_uzs)}ǵa shekem
          </p>
        </div>
      </section>

      {/* Dormitory Buildings Section */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Universitet studentler turar jayları (TTJ imaratları)
            </h2>
            <p className="text-sm text-slate-600">
              Hár bir imarat boyınsha mánzil, qabatlar sanı, jınıs blokları hám juwapker komendantlar
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('#/rooms')}
            className="text-sm font-semibold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1 cursor-pointer"
          >
            <span>Barlıq bólmelerdi filtrlew</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {buildings.map((b) => {
            const bRooms = data.rooms.filter((r) => r.building_id === b.id);
            const bCap = bRooms.reduce((s, r) => s + r.capacity, 0);
            const bAvail = bRooms.reduce((s, r) => s + r.available_beds, 0);

            return (
              <div
                key={b.id}
                className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col justify-between hover:border-blue-300 transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="px-3 py-1 rounded-lg bg-blue-600 text-white font-bold text-xs tracking-wide">
                      {b.code}
                    </span>
                    <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                      {bAvail} / {bCap} orın bos
                    </span>
                  </div>

                  <h3 className="font-bold text-slate-900 text-base leading-snug">{b.name}</h3>

                  <div className="space-y-2 text-xs text-slate-600 pt-1">
                    <div className="flex items-start gap-2">
                      <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                      <span>{b.address}</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <Layers className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                      <span>
                        {b.floors} qabat • {b.gender_policy}
                      </span>
                    </div>
                    <div className="flex items-start gap-2">
                      <Phone className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                      <span>
                        Komendant: <strong className="text-slate-800">{b.commandant_name}</strong> (
                        {b.commandant_phone})
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between">
                  <div>
                    <span className="text-[11px] text-slate-500 block">Bazalıq aylıq tólem</span>
                    <span className="text-sm font-bold text-slate-900">
                      {formatUzs(b.monthly_fee_uzs)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate(`#/rooms?building=${b.id}`)}
                    className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-blue-600 hover:text-white text-slate-800 font-semibold text-xs transition-colors cursor-pointer"
                  >
                    Bólmelerin ashıw
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Two-Column Info: Privilege Categories & Internal Rules */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-slate-900 text-lg">
                Jaylastırıwdaǵı jeńillik kategoriyaları
              </h2>
              <p className="text-xs text-slate-500">
                Ministrler Kabinetiniń tiyisli nızamshılıq tártibine muwapıq ústinlikler
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {privilege_categories.map((cat, idx) => (
              <div key={cat.code} className="py-3 flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-slate-100 text-slate-700 font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                  {idx + 1}
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-800">{cat.label}</p>
                  <p className="text-xs text-blue-600 font-medium">{cat.priority_note}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-slate-900 text-lg">
                Jataqxana ishki tártip-qaǵıydaları
              </h2>
              <p className="text-xs text-slate-500">
                TTJda jasawshı barlıq studentler ámel etiwi shárt bolǵan talaplar
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {dorm_rules.map((rule) => (
              <div
                key={rule.title}
                className="p-4 rounded-xl bg-slate-50 border border-slate-200/70 space-y-1"
              >
                <h3 className="text-sm font-bold text-slate-900">{rule.title}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{rule.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
