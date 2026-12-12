import { Home, PlusCircle, Search, Shield, Smartphone, User } from 'lucide-react';
import type { AuthUser } from '../shared/types';
import type { AppRoute } from './Navbar';

interface MobileBottomNavProps {
  currentRoute: AppRoute;
  user: AuthUser | null;
  onNavigate: (route: AppRoute) => void;
}

export function MobileBottomNav({ currentRoute, user, onNavigate }: MobileBottomNavProps) {
  const accountRoute: AppRoute =
    user?.role === 'admin'
      ? 'admin-dashboard'
      : user
        ? 'dashboard'
        : 'login';

  const items: Array<{
    label: string;
    route: AppRoute;
    icon: typeof Home;
    activeMatch: AppRoute[];
  }> = [
    { label: 'Home', route: 'home', icon: Home, activeMatch: ['home', 'about', '3d-view'] },
    {
      label: 'Report',
      route: 'register-complaint',
      icon: PlusCircle,
      activeMatch: ['register-complaint'],
    },
    {
      label: 'Track',
      route: 'track-complaint',
      icon: Search,
      activeMatch: ['track-complaint'],
    },
    {
      label: 'App',
      route: 'mobile-app',
      icon: Smartphone,
      activeMatch: ['mobile-app'],
    },
    {
      label: user?.role === 'admin' ? 'Admin' : user ? 'Account' : 'Sign In',
      route: accountRoute,
      icon: user?.role === 'admin' ? Shield : User,
      activeMatch: ['login', 'register', 'dashboard', 'admin-login', 'admin-dashboard'],
    },
  ];

  return (
    <nav
      aria-label="Mobile app navigation"
      className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-indigo-950/95 backdrop-blur-md border-t border-indigo-900 pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-5 h-16">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = item.activeMatch.includes(currentRoute);
          return (
            <button
              key={item.route}
              type="button"
              onClick={() => onNavigate(item.route)}
              className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors cursor-pointer ${
                isActive ? 'text-violet-300' : 'text-blue-200/80 hover:text-white'
              }`}
            >
              <Icon
                className={`h-5 w-5 ${isActive ? 'text-violet-300' : 'text-blue-200/80'}`}
                aria-hidden="true"
              />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
