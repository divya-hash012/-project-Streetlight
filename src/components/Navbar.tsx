import { HelpCircle, Menu, X } from 'lucide-react';
import { useState } from 'react';
import type { AuthUser } from '../shared/types';
import { BrandLogo } from './BrandLogo';
import { PWAInstallButton } from './PWAInstallButton';

export type AppRoute =
  | 'home'
  | '3d-view'
  | 'about'
  | 'mobile-app'
  | 'help'
  | 'register-complaint'
  | 'track-complaint'
  | 'login'
  | 'register'
  | 'dashboard'
  | 'admin-login'
  | 'admin-dashboard';

interface NavbarProps {
  currentRoute: AppRoute;
  user: AuthUser | null;
  onNavigate: (route: AppRoute) => void;
  onLogout: () => void;
}

export function Navbar({ currentRoute, user, onNavigate, onLogout }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (route: AppRoute) => {
    setMobileOpen(false);
    onNavigate(route);
  };

  const navItems: Array<{ label: string; route: AppRoute }> =
    user?.role === 'admin'
      ? [
          { label: 'Home', route: 'home' },
          { label: '3D View', route: '3d-view' },
          { label: 'About', route: 'about' },
          { label: 'Mobile App', route: 'mobile-app' },
          { label: 'Help', route: 'help' },
          { label: 'Admin Console', route: 'admin-dashboard' },
        ]
      : [
          { label: 'Home', route: 'home' },
          { label: '3D View', route: '3d-view' },
          { label: 'About', route: 'about' },
          { label: 'Report Fault', route: 'register-complaint' },
          { label: 'Track Complaint', route: 'track-complaint' },
          { label: 'Mobile App', route: 'mobile-app' },
          { label: 'Help', route: 'help' },
          ...(user
            ? [{ label: 'Dashboard', route: 'dashboard' as AppRoute }]
            : [{ label: 'Admin Login', route: 'admin-login' as AppRoute }]),
        ];

  return (
    <header className="sticky top-0 z-40 bg-indigo-950/95 backdrop-blur-md border-b border-indigo-900">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 rounded-md shrink-0"
        >
          <BrandLogo variant="light" />
        </button>

        {/* Zone 2: Clean Single-Line Navigation Links */}
        <nav
          aria-label="Primary"
          className="hidden lg:flex items-center gap-3.5 xl:gap-5 text-[13px] xl:text-sm font-medium text-blue-100"
        >
          {navItems.map((item) => {
            const isActive = currentRoute === item.route;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => handleNav(item.route)}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                  isActive
                    ? 'text-white border-violet-400'
                    : 'border-transparent hover:text-white hover:border-blue-400'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Mobile App Install + Primary Action */}
        <div className="hidden lg:flex items-center gap-2.5 shrink-0">
          <PWAInstallButton variant="navbar" />
          {user ? (
            <button
              type="button"
              onClick={onLogout}
              className="px-4 py-2 text-xs font-semibold text-white bg-violet-600 hover:bg-violet-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Logout
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleNav('login')}
              className="px-4 py-2 text-xs font-semibold text-white bg-violet-600 hover:bg-violet-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Login / Register
            </button>
          )}
        </div>

        {/* Mobile Help & Menu Toggle */}
        <div className="lg:hidden flex items-center gap-1">
          <button
            type="button"
            onClick={() => handleNav('help')}
            className={`min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg transition-colors ${
              currentRoute === 'help'
                ? 'text-violet-300 bg-indigo-900'
                : 'text-blue-100 hover:text-white hover:bg-indigo-900'
            }`}
            aria-label="Help Center"
          >
            <HelpCircle className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-blue-100 hover:text-white hover:bg-indigo-900 transition-colors"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="lg:hidden bg-indigo-950 border-t border-indigo-900 px-4 py-4 space-y-2">
          {navItems.map((item) => {
            const isActive = currentRoute === item.route;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => handleNav(item.route)}
                className={`block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-violet-700/40 text-white'
                    : 'text-blue-100 hover:bg-indigo-900 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <div className="pt-2">
            <PWAInstallButton variant="drawer" />
          </div>
          {!user ? (
            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                type="button"
                onClick={() => handleNav('login')}
                className="px-4 py-2.5 rounded-lg text-sm font-semibold bg-blue-600 text-white hover:bg-blue-500 transition-colors"
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => handleNav('register')}
                className="px-4 py-2.5 rounded-lg text-sm font-semibold bg-violet-600 text-white hover:bg-violet-500 transition-colors"
              >
                Register
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onLogout();
              }}
              className="block w-full text-center mt-2 px-4 py-2.5 rounded-lg text-sm font-semibold bg-violet-600 text-white hover:bg-violet-500 transition-colors"
            >
              Logout ({user.fullName})
            </button>
          )}
        </div>
      )}
    </header>
  );
}
