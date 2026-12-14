import React, { useCallback, useEffect, useState } from 'react';
import { Navbar, type RoutePath } from './components/Navbar.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { RoomsPage } from './pages/RoomsPage.tsx';
import { ApplyPage } from './pages/ApplyPage.tsx';
import { StatusPage } from './pages/StatusPage.tsx';
import { AdminPage } from './pages/AdminPage.tsx';
import type { BootstrapPayload } from './types.ts';
import { api } from './api.ts';

interface ParsedHash {
  route: RoutePath;
  params: URLSearchParams;
}

function parseLocationHash(rawHash: string): ParsedHash {
  const cleaned = rawHash.startsWith('#') ? rawHash.slice(1) : rawHash;
  const [pathPart, queryPart = ''] = cleaned.split('?');
  const params = new URLSearchParams(queryPart);

  switch (pathPart) {
    case '/rooms':
      return { route: '/rooms', params };
    case '/apply':
      return { route: '/apply', params };
    case '/status':
      return { route: '/status', params };
    case '/admin':
      return { route: '/admin', params };
    default:
      return { route: '/', params };
  }
}

export const App: React.FC = () => {
  const [parsedHash, setParsedHash] = useState<ParsedHash>(() =>
    parseLocationHash(window.location.hash || '#/')
  );
  const [bootstrap, setBootstrap] = useState<BootstrapPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadBootstrap = useCallback(async () => {
    try {
      const payload = await api.getBootstrap();
      setBootstrap(payload);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Server menen baylanısıwda qátelik júz berdi.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBootstrap();
  }, [loadBootstrap]);

  useEffect(() => {
    const onHashChange = () => {
      setParsedHash(parseLocationHash(window.location.hash || '#/'));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = (targetHash: string) => {
    if (window.location.hash === targetHash) {
      setParsedHash(parseLocationHash(targetHash));
    } else {
      window.location.hash = targetHash;
    }
  };

  const preselectedBuilding = parsedHash.params.get('building');
  const preselectedRoom = parsedHash.params.get('room');
  const trackedCodeParam = parsedHash.params.get('code') ?? '';

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Navbar
        currentRoute={parsedHash.route}
        availableBeds={bootstrap?.stats.available_beds ?? 0}
        onNavigate={navigate}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {loading ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-3">
            <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-sm font-semibold text-slate-600">
              TTJ-Nókis maǵlıwmatları júklenbekte...
            </p>
          </div>
        ) : error || !bootstrap ? (
          <div className="bg-rose-50 rounded-3xl border border-rose-200 p-8 text-center space-y-3">
            <p className="text-base font-bold text-rose-900">
              API serverge jalǵanıw múmkin bolmadı
            </p>
            <p className="text-sm text-rose-700">{error}</p>
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                void loadBootstrap();
              }}
              className="px-5 py-2.5 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer"
            >
              Qayta urınıp kóriw
            </button>
          </div>
        ) : (
          <>
            {parsedHash.route === '/' && (
              <HomePage data={bootstrap} onNavigate={navigate} />
            )}

            {parsedHash.route === '/rooms' && (
              <RoomsPage
                buildings={bootstrap.buildings}
                rooms={bootstrap.rooms}
                initialBuildingId={
                  preselectedBuilding ? Number(preselectedBuilding) : 'all'
                }
                onSelectRoomForApply={(roomId) => navigate(`#/apply?room=${roomId}`)}
              />
            )}

            {parsedHash.route === '/apply' && (
              <ApplyPage
                rooms={bootstrap.rooms}
                faculties={bootstrap.faculties}
                privilegeCategories={bootstrap.privilege_categories}
                preselectedRoomId={preselectedRoom ? Number(preselectedRoom) : null}
                onSuccessRefresh={loadBootstrap}
                onNavigateToStatus={(code) => navigate(`#/status?code=${code}`)}
              />
            )}

            {parsedHash.route === '/status' && (
              <StatusPage initialCode={trackedCodeParam} />
            )}

            {parsedHash.route === '/admin' && (
              <AdminPage
                buildings={bootstrap.buildings}
                rooms={bootstrap.rooms}
                onPublicDataChanged={loadBootstrap}
              />
            )}
          </>
        )}
      </main>

      <footer className="no-print bg-white border-t border-slate-200 py-6 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <p>
            © 2026 Berdaq atındaǵı Qaraqalpaq mámleketlik universiteti •{' '}
            <strong className="text-slate-700">«TTJ-Nókis»</strong> jataqxananı basqarıw veb-sisteması
          </p>
          <p>Matematika fakulteti • «Web sistemalar» páni kurs jumısı</p>
        </div>
      </footer>
    </div>
  );
};
