import React, { useCallback, useEffect, useState } from 'react';
import {
  ShieldCheck,
  LogOut,
  Users,
  Clock,
  TrendingUp,
  Wallet,
  CheckCircle2,
  XCircle,
  Plus,
  Pencil,
  Trash2,
  RefreshCw,
  Lock,
  AlertTriangle,
} from 'lucide-react';
import type {
  AdminApplicationRecord,
  AdminKpiSummary,
  Building,
  GenderBlock,
  PaymentStatus,
  PublicRoom,
  ResidentRecord,
} from '../types.ts';
import {
  formatUzs,
  getApplicationStatusLabel,
  getAvailabilityLabel,
  getGenderLabel,
  getPrivilegeLabel,
} from '../utils/dormLogic.ts';
import {
  api,
  ApiError,
  clearStoredAdminSession,
  getStoredAdminToken,
  getStoredAdminUsername,
  setStoredAdminSession,
} from '../api.ts';

interface AdminPageProps {
  buildings: Building[];
  rooms: PublicRoom[];
  onPublicDataChanged: () => Promise<void>;
}

type AdminTab = 'applications' | 'residents' | 'rooms';

export const AdminPage: React.FC<AdminPageProps> = ({
  buildings,
  rooms,
  onPublicDataChanged,
}) => {
  const [token, setToken] = useState<string | null>(() => getStoredAdminToken());
  const [adminUser, setAdminUser] = useState<string>(() => getStoredAdminUsername() ?? '');

  // Login form state (strictly no hardcoded credentials in frontend)
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  // Admin panel state
  const [activeTab, setActiveTab] = useState<AdminTab>('applications');
  const [kpi, setKpi] = useState<AdminKpiSummary | null>(null);
  const [applications, setApplications] = useState<AdminApplicationRecord[]>([]);
  const [residents, setResidents] = useState<ResidentRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [residentSearch, setResidentSearch] = useState('');
  const [loadingData, setLoadingData] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Reject modal state
  const [rejectingAppId, setRejectingAppId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState(
    'Tańlanǵan blokta bos orın qalmaǵan yamasa hújjetler tolıq emes.'
  );

  // Room CRUD form state
  const [editingRoomId, setEditingRoomId] = useState<number | null>(null);
  const [roomBuildingId, setRoomBuildingId] = useState<number>(buildings[0]?.id ?? 1);
  const [roomNumber, setRoomNumber] = useState('');
  const [roomFloor, setRoomFloor] = useState<number>(1);
  const [roomCapacity, setRoomCapacity] = useState<number>(3);
  const [roomGender, setRoomGender] = useState<GenderBlock>('qizlar');
  const [roomFee, setRoomFee] = useState<number>(260000);
  const [roomAmenities, setRoomAmenities] = useState('Wi-Fi, Oqıw stolı, Jeke shkaf');

  const loadAdminDashboard = useCallback(async () => {
    if (!getStoredAdminToken()) return;
    setLoadingData(true);
    try {
      const [ov, apps, resList] = await Promise.all([
        api.getAdminOverview(),
        api.getAdminApplications(),
        api.getResidents(),
      ]);
      setKpi(ov.kpi);
      setApplications(apps.applications);
      setResidents(resList.residents);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setToken(null);
        setLoginError('Sessiya múddeti tamamlandı. Qaytadan sistemaǵa kiriń.');
      } else {
        setFeedback({
          type: 'err',
          text: err instanceof Error ? err.message : 'Maǵlıwmatlardı júklewde qátelik.',
        });
      }
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (token) {
      void loadAdminDashboard();
    }
  }, [token, loadAdminDashboard]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoggingIn(true);
    try {
      const res = await api.adminLogin(loginUsername.trim(), loginPassword);
      setStoredAdminSession(res.token, res.username);
      setToken(res.token);
      setAdminUser(res.username);
      setLoginPassword('');
    } catch (err) {
      setLoginError(
        err instanceof ApiError ? err.message : 'Sistemaǵa kiriwde qátelik júz berdi.'
      );
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = () => {
    clearStoredAdminSession();
    setToken(null);
    setKpi(null);
    setApplications([]);
    setResidents([]);
  };

  const handleApprove = async (appId: number) => {
    setFeedback(null);
    try {
      const res = await api.approveApplication(appId);
      setFeedback({
        type: 'ok',
        text: `${res.message} Jollanba kodı: ${res.order_code} (#${res.bed_number}-orın).`,
      });
      await Promise.all([loadAdminDashboard(), onPublicDataChanged()]);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof ApiError ? err.message : 'Tastıyıqlawda qátelik júz berdi.',
      });
    }
  };

  const handleConfirmReject = async () => {
    if (!rejectingAppId) return;
    setFeedback(null);
    try {
      const res = await api.rejectApplication(rejectingAppId, rejectReason);
      setFeedback({ type: 'ok', text: res.message });
      setRejectingAppId(null);
      await loadAdminDashboard();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof ApiError ? err.message : 'Biykar etiwde qátelik.',
      });
    }
  };

  const handleTogglePayment = async (paymentId: number | null, current: PaymentStatus | null) => {
    if (!paymentId) return;
    const nextStatus: PaymentStatus = current === 'tolengen' ? 'qarizdar' : 'tolengen';
    setFeedback(null);
    try {
      await api.updatePaymentStatus(paymentId, nextStatus);
      setFeedback({
        type: 'ok',
        text: `Tólem statusı "${nextStatus === 'tolengen' ? 'Tólengen' : 'Qarızdar'}" etip jańalandı.`,
      });
      await loadAdminDashboard();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof ApiError ? err.message : 'Tólemdi jańalawda qátelik.',
      });
    }
  };

  const handleCheckoutResident = async (residentId: number, fullName: string) => {
    setFeedback(null);
    try {
      const res = await api.removeResident(residentId);
      setFeedback({ type: 'ok', text: `${fullName}: ${res.message}` });
      await Promise.all([loadAdminDashboard(), onPublicDataChanged()]);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof ApiError ? err.message : 'Shıǵarıwda qátelik.',
      });
    }
  };

  const startEditRoom = (r: PublicRoom) => {
    setEditingRoomId(r.id);
    setRoomBuildingId(r.building_id);
    setRoomNumber(r.room_number);
    setRoomFloor(r.floor);
    setRoomCapacity(r.capacity);
    setRoomGender(r.gender_block);
    setRoomFee(r.monthly_fee_uzs);
    setRoomAmenities(r.amenities.join(', '));
  };

  const resetRoomForm = () => {
    setEditingRoomId(null);
    setRoomNumber('');
    setRoomFloor(1);
    setRoomCapacity(3);
    setRoomGender('qizlar');
    setRoomFee(260000);
    setRoomAmenities('Wi-Fi, Oqıw stolı, Jeke shkaf');
  };

  const handleSaveRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const payload = {
      building_id: Number(roomBuildingId),
      room_number: roomNumber.trim(),
      floor: Number(roomFloor),
      capacity: Number(roomCapacity),
      gender_block: roomGender,
      monthly_fee_uzs: Number(roomFee),
      amenities: roomAmenities
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    };

    try {
      if (editingRoomId) {
        const res = await api.updateRoom(editingRoomId, payload);
        setFeedback({ type: 'ok', text: res.message });
      } else {
        const res = await api.createRoom(payload);
        setFeedback({ type: 'ok', text: res.message });
      }
      resetRoomForm();
      await Promise.all([loadAdminDashboard(), onPublicDataChanged()]);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof ApiError ? err.message : 'Bólmeni saqlawda qátelik.',
      });
    }
  };

  const handleDeleteRoom = async (id: number) => {
    setFeedback(null);
    try {
      const res = await api.deleteRoom(id);
      setFeedback({ type: 'ok', text: res.message });
      await Promise.all([loadAdminDashboard(), onPublicDataChanged()]);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof ApiError ? err.message : 'Bólmeni óshiriwde qátelik.',
      });
    }
  };

  // Unauthenticated View: Admin Login Card
  if (!token) {
    return (
      <div className="max-w-md mx-auto my-8 bg-white rounded-3xl border border-slate-200 p-8 shadow-sm space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-slate-900 text-white flex items-center justify-center">
            <Lock className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">Komendant (Admin) paneli</h1>
            <p className="text-xs text-slate-500">Qorǵalǵan basqarıw sistemasına avtorizaciya</p>
          </div>
        </div>

        {loginError && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-xs text-rose-800 font-medium">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{loginError}</span>
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Komendant logini
            </label>
            <input
              type="text"
              value={loginUsername}
              onChange={(e) => setLoginUsername(e.target.value)}
              placeholder="Logindi kiritiń"
              autoComplete="username"
              required
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Qupiya parol
            </label>
            <input
              type="password"
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
              placeholder="••••••••••••"
              autoComplete="current-password"
              required
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <button
            type="submit"
            disabled={loggingIn}
            className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm shadow-xs transition-colors cursor-pointer"
          >
            {loggingIn ? 'Tekserilmekte...' : 'Sistemaǵa kiriw'}
          </button>
        </form>

        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px] text-slate-500 leading-relaxed">
          <strong className="text-slate-700">Qáwipsizlik arxitekturası:</strong> Parol{' '}
          <code className="font-mono">scrypt</code> kriptografiyalıq xesh túrinde SQLite bazasında
          saqlanadı, <code className="font-mono">HMAC-SHA256</code> Bearer token hám IP boyınsha
          Rate-Limiter (<code className="font-mono">HTTP 429</code>) qollanıladı.
        </div>
      </div>
    );
  }

  const visibleApps =
    statusFilter === 'all'
      ? applications
      : applications.filter((a) => a.status === statusFilter);

  const visibleResidents = residents.filter((r) => {
    const q = residentSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      r.full_name.toLowerCase().includes(q) ||
      r.hemis_id.toLowerCase().includes(q) ||
      r.room_number.toLowerCase().includes(q) ||
      r.order_code.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Top Admin Header */}
      <div className="bg-slate-900 text-white rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-blue-600 flex items-center justify-center">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold">
              TTJ Komendant basqarıw hám analitika paneli
            </h1>
            <p className="text-xs text-slate-300">
              Belsendi sessiya: <strong className="text-white">{adminUser}</strong> • ACID SQLite
              WAL qorǵawı iske qosılǵan
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => void loadAdminDashboard()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
            <span>Jańalaw</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-bold cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Shıǵıw</span>
          </button>
        </div>
      </div>

      {/* Feedback Toast */}
      {feedback && (
        <div
          className={`p-4 rounded-2xl border text-sm font-medium flex items-center justify-between ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-bold underline ml-4 cursor-pointer"
          >
            Jabıw
          </button>
        </div>
      )}

      {/* Live KPI Cards */}
      {kpi && (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 uppercase">Bántlik dárejesi</span>
              <TrendingUp className="w-5 h-5 text-blue-600" />
            </div>
            <p className="mt-2 text-3xl font-extrabold text-slate-900">
              {kpi.occupancy_rate_percent}%
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {kpi.occupied_beds} bánt / {kpi.total_beds} ulıwma orın ({kpi.available_beds} bos)
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 uppercase">Jami turǵınlar</span>
              <Users className="w-5 h-5 text-indigo-600" />
            </div>
            <p className="mt-2 text-3xl font-extrabold text-slate-900">
              {kpi.total_residents} student
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {kpi.total_buildings} TTJ imaratı, {kpi.total_rooms} bólmede
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 uppercase">
                Kútilmektegi arzalar
              </span>
              <Clock className="w-5 h-5 text-amber-600" />
            </div>
            <p className="mt-2 text-3xl font-extrabold text-amber-600">
              {kpi.pending_applications} arza
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Tastıyıqlanǵan: {kpi.approved_applications} • Biykar etilgen:{' '}
              {kpi.rejected_applications}
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 uppercase">Aylıq tólem túsimi</span>
              <Wallet className="w-5 h-5 text-emerald-600" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-emerald-700">
              {formatUzs(kpi.monthly_collected_uzs)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Tólengen: {kpi.paid_residents_count} • Qarızdar: {kpi.debtor_residents_count} student
            </p>
          </div>
        </section>
      )}

      {/* Navigation Sub-tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('applications')}
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
            activeTab === 'applications'
              ? 'bg-blue-600 text-white'
              : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          Kelip túsken arzalar ({applications.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('residents')}
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
            activeTab === 'residents'
              ? 'bg-blue-600 text-white'
              : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          Turǵınlar hám aylıq tólemler ({residents.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('rooms')}
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
            activeTab === 'rooms'
              ? 'bg-blue-600 text-white'
              : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          Bólmeler qorın basqarıw ({rooms.length})
        </button>
      </div>

      {/* TAB 1: APPLICATIONS */}
      {activeTab === 'applications' && (
        <section className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-lg font-extrabold text-slate-900">
              Studentlerdiń onlayn arzaları dizimi
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {[
                { key: 'all', label: 'Barlıǵı' },
                { key: 'kutilmekte', label: 'Kútilmekte' },
                { key: 'tastiyiqlandi', label: 'Tastıyıqlandı' },
                { key: 'biykar_etildi', label: 'Biykar etildi' },
              ].map((st) => (
                <button
                  key={st.key}
                  type="button"
                  onClick={() => setStatusFilter(st.key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    statusFilter === st.key
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 text-xs uppercase">
                  <th className="py-3 pr-3">Kod / Sáne</th>
                  <th className="py-3 px-3">Student / HEMIS ID</th>
                  <th className="py-3 px-3">Fakultet / Kategoriya</th>
                  <th className="py-3 px-3">Bólme (Sıyımlılıq)</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 pl-3 text-right">Ámel</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleApps.map((app) => (
                  <tr key={app.id} className="hover:bg-slate-50/80">
                    <td className="py-3.5 pr-3 align-top">
                      <span className="font-mono font-bold text-slate-900 block">
                        {app.application_code}
                      </span>
                      {app.order_code && (
                        <span className="font-mono text-xs text-blue-600 font-semibold block">
                          {app.order_code}
                        </span>
                      )}
                      <span className="text-[11px] text-slate-400">{app.submitted_at}</span>
                    </td>
                    <td className="py-3.5 px-3 align-top">
                      <strong className="text-slate-900 block">{app.full_name}</strong>
                      <span className="font-mono text-xs text-slate-500 block">
                        ID: {app.hemis_id} • {app.phone}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 align-top max-w-xs">
                      <span className="text-slate-800 font-medium block">
                        {app.faculty} ({app.course}-kurs)
                      </span>
                      <span className="text-xs text-blue-700">
                        {getPrivilegeLabel(app.privilege_category)}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 align-top">
                      <strong className="text-slate-900 block">
                        {app.building_code}, {app.room_number}-bólme
                      </strong>
                      <span className="text-xs text-slate-500">
                        Bánt: {app.room_occupied_beds}/{app.room_capacity} orın
                      </span>
                    </td>
                    <td className="py-3.5 px-3 align-top">
                      <span
                        className={`inline-block px-2.5 py-1 rounded-full text-xs font-bold ${
                          app.status === 'tastiyiqlandi'
                            ? 'bg-emerald-100 text-emerald-800'
                            : app.status === 'kutilmekte'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {getApplicationStatusLabel(app.status)}
                      </span>
                    </td>
                    <td className="py-3.5 pl-3 align-top text-right">
                      {app.status === 'kutilmekte' ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleApprove(app.id)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Tastıyıqlaw</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setRejectingAppId(app.id)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold border border-rose-200 cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Biykarlaw</span>
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">Qaralǵan</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Reject Modal */}
          {rejectingAppId !== null && (
            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 space-y-3">
              <h3 className="text-sm font-bold text-rose-900">
                Arzanı biykar etiw sebebin kiritiń (ID #{rejectingAppId})
              </h3>
              <input
                type="text"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-rose-300 bg-white text-sm"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => void handleConfirmReject()}
                  className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer"
                >
                  Biykar etiwdi tastıyıqlaw
                </button>
                <button
                  type="button"
                  onClick={() => setRejectingAppId(null)}
                  className="px-4 py-2 rounded-xl bg-white text-slate-700 text-xs font-semibold border border-slate-300 cursor-pointer"
                >
                  Artqa qaytıw
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* TAB 2: RESIDENTS & PAYMENTS */}
      {activeTab === 'residents' && (
        <section className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-lg font-extrabold text-slate-900">
              Jataqxana turǵınları hám aylıq tólem monitoringi (2026-Dekabr)
            </h2>
            <input
              type="text"
              value={residentSearch}
              onChange={(e) => setResidentSearch(e.target.value)}
              placeholder="F.A.Á., HEMIS ID yamasa bólme №..."
              className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm w-full sm:w-72"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 text-xs uppercase">
                  <th className="py-3 pr-3">Jollanba</th>
                  <th className="py-3 px-3">Turǵın F.A.Á. / Telefon</th>
                  <th className="py-3 px-3">Bólme hám Orın</th>
                  <th className="py-3 px-3">Aylıq tólem</th>
                  <th className="py-3 px-3">Tólem statusı</th>
                  <th className="py-3 pl-3 text-right">Basqarıw</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleResidents.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/80">
                    <td className="py-3.5 pr-3 font-mono font-bold text-blue-700">
                      {r.order_code}
                    </td>
                    <td className="py-3.5 px-3">
                      <strong className="text-slate-900 block">{r.full_name}</strong>
                      <span className="text-xs text-slate-500 font-mono">
                        {r.hemis_id} • {r.phone}
                      </span>
                    </td>
                    <td className="py-3.5 px-3">
                      <strong className="text-slate-900">
                        {r.building_code}, {r.room_number}-bólme
                      </strong>
                      <span className="text-xs text-slate-500 block">
                        {r.floor}-qabat, #{r.bed_number}-orın
                      </span>
                    </td>
                    <td className="py-3.5 px-3 font-semibold text-slate-800">
                      {formatUzs(r.amount_uzs ?? 260000)}
                    </td>
                    <td className="py-3.5 px-3">
                      <span
                        className={`inline-block px-2.5 py-1 rounded-full text-xs font-bold ${
                          r.payment_status === 'tolengen'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {r.payment_status === 'tolengen' ? 'Tólengen' : 'Qarızdar'}
                      </span>
                    </td>
                    <td className="py-3.5 pl-3 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => void handleTogglePayment(r.payment_id, r.payment_status)}
                        className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-blue-600 hover:text-white text-slate-800 text-xs font-bold transition-colors cursor-pointer"
                      >
                        {r.payment_status === 'tolengen' ? 'Qarızdar etiw' : 'Tólendi etiw'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleCheckoutResident(r.id, r.full_name)}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold cursor-pointer"
                      >
                        Shıǵarıw
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 3: ROOMS CRUD */}
      {activeTab === 'rooms' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Form */}
          <form
            onSubmit={handleSaveRoom}
            className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4 h-fit"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <Plus className="w-4 h-4 text-blue-600" />
                <span>{editingRoomId ? 'Bólmeni ózgertiw' : 'Jańa bólme qosıw'}</span>
              </h2>
              {editingRoomId && (
                <button
                  type="button"
                  onClick={resetRoomForm}
                  className="text-xs text-slate-500 underline cursor-pointer"
                >
                  Biykarlaw
                </button>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">TTJ imaratı</label>
              <select
                value={roomBuildingId}
                onChange={(e) => setRoomBuildingId(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              >
                {buildings.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.code} — {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Bólme nomeri</label>
                <input
                  type="text"
                  value={roomNumber}
                  onChange={(e) => setRoomNumber(e.target.value)}
                  placeholder="209"
                  required
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Qabat (1–4)</label>
                <select
                  value={roomFloor}
                  onChange={(e) => setRoomFloor(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  {[1, 2, 3, 4].map((f) => (
                    <option key={f} value={f}>
                      {f}-qabat
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Sıyımlılıǵı</label>
                <select
                  value={roomCapacity}
                  onChange={(e) => setRoomCapacity(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value={2}>2-orınlı</option>
                  <option value={3}>3-orınlı</option>
                  <option value={4}>4-orınlı</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Jınıs bloki</label>
                <select
                  value={roomGender}
                  onChange={(e) => setRoomGender(e.target.value as GenderBlock)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value="qizlar">Qızlar bloki</option>
                  <option value="erler">Er balalar bloki</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Aylıq tólem (sum)
              </label>
              <input
                type="number"
                value={roomFee}
                onChange={(e) => setRoomFee(Number(e.target.value))}
                min={50000}
                step={10000}
                required
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Qolaylıqlar (úlir menen)
              </label>
              <input
                type="text"
                value={roomAmenities}
                onChange={(e) => setRoomAmenities(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm cursor-pointer"
            >
              {editingRoomId ? 'Ózgerislerdi saqlaw' : 'Bólmeni katalogqa qosıw'}
            </button>
          </form>

          {/* Rooms Table */}
          <div className="lg:col-span-2 bg-white rounded-3xl border border-slate-200 p-6 shadow-xs overflow-x-auto">
            <h2 className="text-base font-extrabold text-slate-900 mb-4">
              Bólmeler katalogı ({rooms.length} bólme)
            </h2>
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 text-xs uppercase">
                  <th className="py-2.5 pr-3">TTJ / Bólme</th>
                  <th className="py-2.5 px-3">Qabat / Blok</th>
                  <th className="py-2.5 px-3">Bántlik</th>
                  <th className="py-2.5 px-3">Tólem</th>
                  <th className="py-2.5 pl-3 text-right">Ámeller</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rooms.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="py-3 pr-3 font-bold text-slate-900">
                      {r.building_code} • {r.room_number}-bólme
                    </td>
                    <td className="py-3 px-3 text-slate-600">
                      {r.floor}-qabat • {getGenderLabel(r.gender_block)}
                    </td>
                    <td className="py-3 px-3">
                      <span className="font-semibold text-slate-900">
                        {r.occupied_beds}/{r.capacity}
                      </span>{' '}
                      <span className="text-xs text-slate-500">
                        ({getAvailabilityLabel(r.availability_status)})
                      </span>
                    </td>
                    <td className="py-3 px-3 font-medium">{formatUzs(r.monthly_fee_uzs)}</td>
                    <td className="py-3 pl-3 text-right space-x-1.5">
                      <button
                        type="button"
                        onClick={() => startEditRoom(r)}
                        className="inline-flex items-center p-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 cursor-pointer"
                        title="Ózgertiw"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteRoom(r.id)}
                        className="inline-flex items-center p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer"
                        title="Óshiriw"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
