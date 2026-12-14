import React, { useEffect, useMemo, useState } from 'react';
import {
  FilePlus2,
  CheckCircle2,
  AlertCircle,
  Copy,
  ArrowRight,
  BedDouble,
  Info,
} from 'lucide-react';
import type {
  ApplicationInput,
  GenderBlock,
  PrivilegeCategory,
  PublicRoom,
} from '../types.ts';
import {
  formatUzs,
  getGenderLabel,
  normalizeUzPhone,
  validateApplicationInput,
} from '../utils/dormLogic.ts';
import { api, ApiError } from '../api.ts';

interface ApplyPageProps {
  rooms: PublicRoom[];
  faculties: string[];
  privilegeCategories: { code: PrivilegeCategory; label: string; priority_note: string }[];
  preselectedRoomId?: number | null;
  onSuccessRefresh: () => Promise<void>;
  onNavigateToStatus: (applicationCode: string) => void;
}

export const ApplyPage: React.FC<ApplyPageProps> = ({
  rooms,
  faculties,
  privilegeCategories,
  preselectedRoomId,
  onSuccessRefresh,
  onNavigateToStatus,
}) => {
  const preselectedRoom = useMemo(
    () => rooms.find((r) => r.id === preselectedRoomId && r.available_beds > 0) ?? null,
    [rooms, preselectedRoomId]
  );

  const [fullName, setFullName] = useState('');
  const [hemisId, setHemisId] = useState('');
  const [faculty, setFaculty] = useState(faculties[0] ?? 'Matematika fakulteti');
  const [course, setCourse] = useState<number>(1);
  const [gender, setGender] = useState<GenderBlock>(preselectedRoom?.gender_block ?? 'erler');
  const [phone, setPhone] = useState('+998');
  const [privilegeCategory, setPrivilegeCategory] =
    useState<PrivilegeCategory>('alıstaǵı_aymaq');
  const [roomId, setRoomId] = useState<number>(preselectedRoom?.id ?? 0);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedResult, setSubmittedResult] = useState<{
    application_code: string;
    submitted_at: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  // Available rooms filtered by student's chosen gender block
  const availableGenderRooms = useMemo(
    () => rooms.filter((r) => r.available_beds > 0 && r.gender_block === gender),
    [rooms, gender]
  );

  useEffect(() => {
    if (preselectedRoom) {
      setGender(preselectedRoom.gender_block);
      setRoomId(preselectedRoom.id);
    }
  }, [preselectedRoom]);

  useEffect(() => {
    if (availableGenderRooms.length > 0) {
      const stillValid = availableGenderRooms.some((r) => r.id === roomId);
      if (!stillValid) {
        setRoomId(availableGenderRooms[0].id);
      }
    } else {
      setRoomId(0);
    }
  }, [availableGenderRooms, roomId]);

  const selectedRoomObj = useMemo(
    () => availableGenderRooms.find((r) => r.id === roomId) ?? null,
    [availableGenderRooms, roomId]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);

    const payload: ApplicationInput = {
      full_name: fullName.trim(),
      hemis_id: hemisId.trim(),
      faculty,
      course: Number(course),
      gender,
      phone: normalizeUzPhone(phone),
      privilege_category: privilegeCategory,
      room_id: Number(roomId),
    };

    const validation = validateApplicationInput(payload);
    if (!validation.valid) {
      setFieldErrors(validation.errors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const res = await api.submitApplication(payload);
      setSubmittedResult({
        application_code: res.application_code,
        submitted_at: res.submitted_at,
      });
      await onSuccessRefresh();
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.message);
        if (err.details) {
          setFieldErrors(err.details);
        }
      } else {
        setServerError('Arzanı jiberiwde kútilmegen qátelik júz berdi.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyCode = async () => {
    if (!submittedResult) return;
    try {
      await navigator.clipboard.writeText(submittedResult.application_code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard error
    }
  };

  if (submittedResult) {
    return (
      <div className="max-w-2xl mx-auto bg-white rounded-3xl border border-emerald-200 p-8 shadow-sm space-y-6">
        <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
          <CheckCircle2 className="w-8 h-8" />
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl font-extrabold text-slate-900">
            Arzańız tabıslı dizimge alındı!
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Jataqxana komissiyası hám komendant arzańızdı kórip shıǵadı. Tómendegi jeke arza
            kodın saqlap qoyıń — bul kod arqalı arza statusın hám elektron jollanbanı tekseresiz.
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-slate-900 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-xs uppercase tracking-wider text-slate-400 block">
              Jeke arza kodıńız
            </span>
            <span className="font-mono text-2xl font-bold text-emerald-400 tracking-wide">
              {submittedResult.application_code}
            </span>
          </div>

          <button
            type="button"
            onClick={handleCopyCode}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition-colors cursor-pointer"
          >
            <Copy className="w-4 h-4" />
            <span>{copied ? 'Kóshirip alındı!' : 'Kodtı kóshiriw'}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => onNavigateToStatus(submittedResult.application_code)}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold cursor-pointer"
          >
            <span>Arza statusın tekseriw</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              setSubmittedResult(null);
              setFullName('');
              setHemisId('');
              setPhone('+998');
            }}
            className="px-5 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold cursor-pointer"
          >
            Jańa arza formasına qaytıw
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-8">
      {/* Application Form */}
      <div className="lg:col-span-2 bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-xs">
        <div className="flex items-center gap-3 pb-6 border-b border-slate-100">
          <div className="w-11 h-11 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <FilePlus2 className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
              Studentler jataqxanasına onlayn arza tapsırıw
            </h1>
            <p className="text-xs sm:text-sm text-slate-500">
              Barlıq maydanlardı studentlik gúwalıq hám HEMIS maǵlıwmatları tiykarında toltırıń
            </p>
          </div>
        </div>

        {serverError && (
          <div className="mt-5 p-4 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-3 text-rose-800 text-sm">
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <span>{serverError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Full Name */}
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Studenttiń tolıq atı-familiyası (F.A.Á.) *
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Mısalı: Sansızbaev Nurasıl Baxıtbaevich"
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  fieldErrors.full_name ? 'border-rose-400 bg-rose-50/30' : 'border-slate-300'
                }`}
              />
              {fieldErrors.full_name && (
                <p className="mt-1 text-xs text-rose-600 font-medium">{fieldErrors.full_name}</p>
              )}
            </div>

            {/* HEMIS ID */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Student ID / HEMIS ID (10–14 cifr) *
              </label>
              <input
                type="text"
                value={hemisId}
                onChange={(e) => setHemisId(e.target.value.replace(/\D/g, '').slice(0, 14))}
                placeholder="345231100550"
                className={`w-full px-3.5 py-2.5 rounded-xl border font-mono text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  fieldErrors.hemis_id ? 'border-rose-400 bg-rose-50/30' : 'border-slate-300'
                }`}
              />
              {fieldErrors.hemis_id && (
                <p className="mt-1 text-xs text-rose-600 font-medium">{fieldErrors.hemis_id}</p>
              )}
            </div>

            {/* Phone */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Telefon nomeri (+998XXXXXXXXX) *
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+998907234567"
                className={`w-full px-3.5 py-2.5 rounded-xl border font-mono text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  fieldErrors.phone ? 'border-rose-400 bg-rose-50/30' : 'border-slate-300'
                }`}
              />
              {fieldErrors.phone && (
                <p className="mt-1 text-xs text-rose-600 font-medium">{fieldErrors.phone}</p>
              )}
            </div>

            {/* Faculty */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Fakultet *
              </label>
              <select
                value={faculty}
                onChange={(e) => setFaculty(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {faculties.map((fac) => (
                  <option key={fac} value={fac}>
                    {fac}
                  </option>
                ))}
              </select>
              {fieldErrors.faculty && (
                <p className="mt-1 text-xs text-rose-600 font-medium">{fieldErrors.faculty}</p>
              )}
            </div>

            {/* Course */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Oqıw kursı *
              </label>
              <select
                value={course}
                onChange={(e) => setCourse(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {[1, 2, 3, 4].map((c) => (
                  <option key={c} value={c}>
                    {c}-kurs (Bakalavr)
                  </option>
                ))}
              </select>
              {fieldErrors.course && (
                <p className="mt-1 text-xs text-rose-600 font-medium">{fieldErrors.course}</p>
              )}
            </div>

            {/* Gender Block */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Jınıs bloki *
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setGender('erler')}
                  className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                    gender === 'erler'
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  Er balalar bloki
                </button>
                <button
                  type="button"
                  onClick={() => setGender('qizlar')}
                  className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                    gender === 'qizlar'
                      ? 'bg-pink-600 text-white border-pink-600'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  Qızlar bloki
                </button>
              </div>
            </div>

            {/* Privilege Category */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Jeńillik kategoriyası *
              </label>
              <select
                value={privilegeCategory}
                onChange={(e) => setPrivilegeCategory(e.target.value as PrivilegeCategory)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {privilegeCategories.map((cat) => (
                  <option key={cat.code} value={cat.code}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Available Room Selector */}
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Bos orınlı bólmeni saylań ({getGenderLabel(gender)}) *
              </label>
              <select
                value={roomId}
                onChange={(e) => setRoomId(Number(e.target.value))}
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  fieldErrors.room_id ? 'border-rose-400' : 'border-slate-300'
                }`}
              >
                {availableGenderRooms.length === 0 ? (
                  <option value={0}>Házirshe bul blokta bos orınlar joq</option>
                ) : (
                  availableGenderRooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.building_code} — {r.room_number}-bólme ({r.floor}-qabat, {r.capacity}
                      -orınlı, {r.available_beds} bos orın, {formatUzs(r.monthly_fee_uzs)})
                    </option>
                  ))
                )}
              </select>
              {fieldErrors.room_id && (
                <p className="mt-1 text-xs text-rose-600 font-medium">{fieldErrors.room_id}</p>
              )}
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={submitting || availableGenderRooms.length === 0}
              className="w-full py-3.5 px-6 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:bg-slate-300 text-white font-bold text-sm shadow-md shadow-blue-600/15 transition-all cursor-pointer"
            >
              {submitting ? 'Arza jiberilmekte...' : 'Onlayn arzanı tastıyıqlaw hám jiberiw'}
            </button>
          </div>
        </form>
      </div>

      {/* Right Summary Sidebar */}
      <aside className="space-y-5">
        {selectedRoomObj && (
          <div className="bg-slate-900 text-white rounded-3xl p-6 space-y-4 shadow-md">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-blue-300">
                Tańlanǵan bólme
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-bold border border-emerald-500/30">
                {selectedRoomObj.available_beds} bos orın
              </span>
            </div>

            <div>
              <h2 className="text-2xl font-extrabold">
                {selectedRoomObj.building_code} • {selectedRoomObj.room_number}-bólme
              </h2>
              <p className="text-xs text-slate-300 mt-1">{selectedRoomObj.building_name}</p>
            </div>

            <div className="space-y-2 text-xs border-t border-white/10 pt-3">
              <div className="flex justify-between">
                <span className="text-slate-400">Qabat hám túri:</span>
                <span className="font-semibold">
                  {selectedRoomObj.floor}-qabat, {selectedRoomObj.capacity}-orınlı
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Blok:</span>
                <span className="font-semibold">{getGenderLabel(selectedRoomObj.gender_block)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Aylıq tólem:</span>
                <span className="font-bold text-emerald-300">
                  {formatUzs(selectedRoomObj.monthly_fee_uzs)}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 pt-1">
              {selectedRoomObj.amenities.map((a) => (
                <span
                  key={a}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/10 text-[11px] text-slate-200"
                >
                  <BedDouble className="w-3 h-3 text-blue-300" />
                  {a}
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-3 text-xs text-slate-600">
          <div className="flex items-center gap-2 font-bold text-slate-900 text-sm">
            <Info className="w-4 h-4 text-blue-600" />
            <span>Arza qaralıw tártibi</span>
          </div>
          <p className="leading-relaxed">
            1. Onlayn arza jiberilgennen soń sizge <strong className="text-slate-900">ARZ-2026-XXXX</strong>{' '}
            formatındaǵı unikal baqlaw kodı beriledi.
          </p>
          <p className="leading-relaxed">
            2. TTJ komendantı arzanı tastıyıqlaǵan waqıtta SQLite ACID tranzakciyası arqalı sizge
            naqtı jatıw ornı (kravat nomeri) hám <strong className="text-slate-900">JOL-2026-XXXX</strong>{' '}
            elektron jollanbası beriledi.
          </p>
          <p className="leading-relaxed">
            3. Tastıyıqlanǵan elektron jollanbanı «Arza statusı» bóliminen A4 formatında baspadan
            shıǵarıp alıwıńız múmkin.
          </p>
        </div>
      </aside>
    </div>
  );
};
