import React, { useState } from 'react';
import {
  Building2,
  BedDouble,
  FilePlus2,
  FileSearch,
  ShieldCheck,
  Menu,
  X,
  GraduationCap,
} from 'lucide-react';

export type RoutePath = '/' | '/rooms' | '/apply' | '/status' | '/admin';

interface NavbarProps {
  currentRoute: RoutePath;
  availableBeds: number;
  onNavigate: (hash: string) => void;
}

const NAV_ITEMS: { route: RoutePath; hash: string; label: string; icon: React.ReactNode }[] = [
  { route: '/', hash: '#/', label: 'Bas bet', icon: <Building2 className="w-4 h-4" /> },
  { route: '/rooms', hash: '#/rooms', label: 'Bólmeler katalogı', icon: <BedDouble className="w-4 h-4" /> },
  { route: '/apply', hash: '#/apply', label: 'Onlayn arza', icon: <FilePlus2 className="w-4 h-4" /> },
  { route: '/status', hash: '#/status', label: 'Arza statusı', icon: <FileSearch className="w-4 h-4" /> },
  { route: '/admin', hash: '#/admin', label: 'Komendant paneli', icon: <ShieldCheck className="w-4 h-4" /> },
];

export const Navbar: React.FC<NavbarProps> = ({ currentRoute, availableBeds, onNavigate }) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, hash: string) => {
    e.preventDefault();
    onNavigate(hash);
    setMobileOpen(false);
  };

  return (
    <header className="no-print sticky top-0 z-40 bg-slate-900 text-white border-b border-slate-800 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <a
            href="#/"
            onClick={(e) => handleLinkClick(e, '#/')}
            className="flex items-center gap-3 group"
          >
            <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center shadow-inner group-hover:bg-blue-500 transition-colors">
              <GraduationCap className="w-6 h-6 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-lg tracking-tight text-white">TTJ-Nókis</span>
                <span className="text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  {availableBeds} bos orın
                </span>
              </div>
              <p className="text-xs text-slate-400 hidden sm:block">
                Berdaq atındaǵı QMU Studentler jataqxanasın basqarıw sisteması
              </p>
            </div>
          </a>

          <nav className="hidden lg:flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const active = currentRoute === item.route;
              return (
                <a
                  key={item.route}
                  href={item.hash}
                  onClick={(e) => handleLinkClick(e, item.hash)}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition-all ${
                    active
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </a>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="lg:hidden p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800"
            aria-label="Menyudı ashıw"
          >
            {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="lg:hidden bg-slate-900 border-t border-slate-800 px-4 pt-2 pb-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const active = currentRoute === item.route;
            return (
              <a
                key={item.route}
                href={item.hash}
                onClick={(e) => handleLinkClick(e, item.hash)}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </a>
            );
          })}
        </div>
      )}
    </header>
  );
};
