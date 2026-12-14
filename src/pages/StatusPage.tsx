import React, { useEffect, useState } from 'react';
import {
  Search,
  Printer,
  Clock,
  CheckCircle2,
  XCircle,
  QrCode,
  GraduationCap,
  ShieldCheck,
} from 'lucide-react';
import type { TrackedApplication } from '../types.ts';
import {
  formatUzs,
  getApplicationStatusLabel,
  getGenderLabel,
  getPrivilegeLabel,
} from '../utils/dormLogic.ts';
import { api, ApiError } from '../api.ts';

interface StatusPageProps {
  initialCode?: string;
}

const SAMPLE_CODES = [
  { code: 'JOL-2026-0107', label: 'JOL-2026-0107 (Tastıyıqlandı)' },
  { code: 'ARZ-2026-2041', label: 'ARZ-2026-2041 (Kútilmekte)' },
  { code: 'ARZ-2026-1990', label: 'ARZ-2026-1990 (Biykar etildi)' },
];

export const StatusPage: React.FC<StatusPageProps> = ({ initialCode = '' }) => {
  const [codeInput, setCodeInput] = useState(initialCode);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tracked, setTracked] = useState<TrackedApplication | null>(null);

  const lookupCode = async (targetCode: string) => {
    const cleaned = targetCode.trim();
    if (!cleaned) return;

    setLoading(true);
    setError(null);
    try {
      const res = await api.trackApplication(cleaned);
      setTracked(res.application);
    } catch (err) {
      setTracked(null);
      setError(
        err instanceof ApiError ? err.message : 'Arza statusın tekseriwde qátelik júz berdi.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialCode) {
      setCodeInput(initialCode);
      void lookupCode(initialCode);
    }
  }, [initialCode]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void lookupCode(codeInput);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Search Box (Hidden during print) */}
      <section className="no-print bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-5">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Arza statusın tekseriw hám elektron jollanba
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Arza kodın (<span className="font-mono font-semibold">ARZ-2026-...</span>) yamasa
            jollanba kodın (<span className="font-mono font-semibold">JOL-2026-...</span>) kiritiń
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
              placeholder="Mısalı: JOL-2026-0107 yamasa ARZ-2026-2041"
              className="w-full pl-11 pr-4 py-3 rounded-xl border border-slate-300 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm shadow-xs cursor-pointer"
          >
            {loading ? 'Tekserilmekte...' : 'Statusın tekseriw'}
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-500 font-medium"> Úlgi kodlar:</span>
          {SAMPLE_CODES.map((sample) => (
            <button
              key={sample.code}
              type="button"
              onClick={() => {
                setCodeInput(sample.code);
                void lookupCode(sample.code);
              }}
              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-700 font-mono font-semibold transition-colors cursor-pointer"
            >
              {sample.label}
            </button>
          ))}
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800 font-medium">
            {error}
          </div>
        )}
      </section>

      {/* Result Display */}
      {tracked && (
        <div className="space-y-4">
          {/* Status Banner (non-print action bar) */}
          <div className="no-print bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              {tracked.status === 'tastiyiqlandi' && (
                <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
              )}
              {tracked.status === 'kutilmekte' && (
                <div className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center">
                  <Clock className="w-6 h-6" />
                </div>
              )}
              {tracked.status === 'biykar_etildi' && (
                <div className="w-11 h-11 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center">
                  <XCircle className="w-6 h-6" />
                </div>
              )}

              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-500 font-medium">Házirgi jaǵdayı:</span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                      tracked.status === 'tastiyiqlandi'
                        ? 'bg-emerald-100 text-emerald-800'
                        : tracked.status === 'kutilmekte'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    {getApplicationStatusLabel(tracked.status)}
                  </span>
                </div>
                <p className="text-sm font-bold text-slate-900 mt-0.5">
                  {tracked.full_name} ({tracked.application_code})
                </p>
              </div>
            </div>

            {tracked.status === 'tastiyiqlandi' && (
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Jollanbanı baspadan shıǵarıw (Print / PDF)</span>
              </button>
            )}
          </div>

          {/* Pending or Rejected Card */}
          {tracked.status !== 'tastiyiqlandi' && (
            <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-4">
              <h2 className="text-lg font-extrabold text-slate-900">Arza maǵlıwmatları</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div className="p-3.5 rounded-xl bg-slate-50">
                  <span className="text-xs text-slate-500 block">Student F.A.Á.</span>
                  <strong className="text-slate-900">{tracked.full_name}</strong>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50">
                  <span className="text-xs text-slate-500 block">HEMIS ID / Telefon</span>
                  <strong className="font-mono text-slate-900">
                    {tracked.hemis_id} • {tracked.masked_phone}
                  </strong>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50">
                  <span className="text-xs text-slate-500 block">Fakultet hám kurs</span>
                  <strong className="text-slate-900">
                    {tracked.faculty}, {tracked.course}-kurs
                  </strong>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50">
                  <span className="text-xs text-slate-500 block">Tańlanǵan bólme</span>
                  <strong className="text-slate-900">
                    {tracked.building_code}, {tracked.room_number}-bólme ({tracked.floor}-qabat)
                  </strong>
                </div>
              </div>

              {tracked.status === 'kutilmekte' && (
                <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
                  <strong>Eskertiw:</strong> Arzańız házir TTJ komendantı tárepinen kórip
                  shıǵılmaqta. Tastıyıqlanǵannan soń usı bette elektron jataqxana jollanbası payda
                  boladı.
                </div>
              )}

              {tracked.status === 'biykar_etildi' && (
                <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900 leading-relaxed">
                  <strong>Biykar etiliw sebebi:</strong>{' '}
                  {tracked.rejection_reason ?? 'Sebebi kórsetilmegen.'}
                </div>
              )}
            </div>
          )}

          {/* Official Printable Electronic Dormitory Pass */}
          {tracked.status === 'tastiyiqlandi' && (
            <section
              id="printable-pass"
              className="bg-white rounded-3xl border-2 border-slate-900 p-7 sm:p-10 shadow-md space-y-6"
            >
              {/* Pass Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b-2 border-slate-900">
                <div className="flex items-center gap-3.5">
                  <div className="w-14 h-14 rounded-2xl bg-slate-900 text-white flex items-center justify-center shrink-0">
                    <GraduationCap className="w-8 h-8" />
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-widest text-slate-500">
                      Berdaq atındaǵı Qaraqalpaq mámleketlik universiteti
                    </p>
                    <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                      ELEKTRON JATAQXANA JOLLANBASÍ
                    </h2>
                    <p className="text-xs text-slate-600">
                      TTJ-Nókis avtomatlastırılǵan jaylastırıw sisteması • 2026–2027 oqıw jılı
                    </p>
                  </div>
                </div>

                <div className="text-left sm:text-right">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                    Jollanba (Order) nomeri
                  </span>
                  <span className="font-mono text-xl font-extrabold text-blue-700">
                    {tracked.order_code}
                  </span>
                  <span className="text-xs text-slate-500 block">
                    Arza kodı: {tracked.application_code}
                  </span>
                </div>
              </div>

              {/* Student & Placement Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="space-y-3">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                    1. Student haqqında maǵlıwmat
                  </h3>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between border-b border-slate-100 pb-1.5">
                      <span className="text-slate-500">F.A.Á.:</span>
                      <strong className="text-slate-900 text-right">{tracked.full_name}</strong>
                    </div>
                    <div className="flex justify-between border-b border-slate-100 pb-1.5">
                      <span className="text-slate-500">HEMIS ID:</span>
                      <strong className="font-mono text-slate-900">{tracked.hemis_id}</strong>
                    </div>
                    <div className="flex justify-between border-b border-slate-100 pb-1.5">
                      <span className="text-slate-500">Fakultet:</span>
                      <strong className="text-slate-900 text-right">{tracked.faculty}</strong>
                    </div>
                    <div className="flex justify-between border-b border-slate-100 pb-1.5">
                      <span className="text-slate-500">Oqıw kursı:</span>
                      <strong className="text-slate-900">{tracked.course}-kurs</strong>
                    </div>
                    <div className="flex justify-between border-b border-slate-100 pb-1.5">
                      <span className="text-slate-500">Telefon:</span>
                      <strong className="font-mono text-slate-900">{tracked.masked_phone}</strong>
                    </div>
                    <div className="flex justify-between pb-1">
                      <span className="text-slate-500">Kategoriya:</span>
                      <strong className="text-slate-900 text-right max-w-[220px]">
                        {getPrivilegeLabel(tracked.privilege_category)}
                      </strong>
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                    2. Ajıratılǵan jataqxana ornı
                  </h3>
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5 text-sm">
                    <div className="flex justify-between">
                      <span className="text-slate-500">TTJ imaratı:</span>
                      <strong className="text-slate-900">{tracked.building_code}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Mánzili:</span>
                      <strong className="text-slate-900 text-right">
                        {tracked.building_address}
                      </strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Qabat / Blok:</span>
                      <strong className="text-slate-900">
                        {tracked.floor}-qabat ({getGenderLabel(tracked.gender)})
                      </strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Bólme hám jatıw ornı:</span>
                      <strong className="text-blue-700 font-extrabold">
                        {tracked.room_number}-bólme, #{tracked.bed_number ?? 1}-orın
                      </strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Aylıq tólem:</span>
                      <strong className="text-slate-900">
                        {formatUzs(tracked.monthly_fee_uzs)}
                      </strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Berilgen sáne:</span>
                      <strong className="font-mono text-slate-900">
                        {tracked.check_in_date ?? tracked.reviewed_at?.slice(0, 10)}
                      </strong>
                    </div>
                  </div>
                </div>
              </div>

              {/* Verification Footer */}
              <div className="pt-5 border-t border-dashed border-slate-300 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3 text-xs text-slate-600">
                  <div className="w-12 h-12 rounded-xl border border-slate-300 flex items-center justify-center shrink-0">
                    <QrCode className="w-7 h-7 text-slate-800" />
                  </div>
                  <div>
                    <p className="font-bold text-slate-900 flex items-center gap-1">
                      <ShieldCheck className="w-4 h-4 text-emerald-600" />
                      Elektron sanlı tastıyıqlanǵan hújjet
                    </p>
                    <p>
                      Jataqxanaǵa jaylasıw waqtında usı jollanba hám pasport (studentlik gúwalıq)
                      komendantqa usınıladı.
                    </p>
                  </div>
                </div>

                <div className="text-xs text-slate-500 sm:text-right">
                  <p>TTJ komendantı imzası: ___________________</p>
                  <p className="mt-1">Móhir ornı (M.O.)</p>
                </div>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
};
