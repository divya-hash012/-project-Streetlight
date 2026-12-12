import { onAuthStateChanged } from 'firebase/auth';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { AuthUser, StatsSummary } from './shared/types';
import { Footer } from './components/Footer';
import { MobileBottomNav } from './components/MobileBottomNav';
import { Navbar, type AppRoute } from './components/Navbar';
import { OfflineIndicator } from './components/OfflineIndicator';
import { api, isAuthOperationInProgress, resolveAuthUser } from './lib/api';
import { auth } from './lib/firebase';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { AuthPage } from './pages/AuthPage';
import { HelpPage } from './pages/HelpPage';
import { HomePage } from './pages/HomePage';
import { MobileAppPage } from './pages/MobileAppPage';
import { RegisterComplaintPage } from './pages/RegisterComplaintPage';
import { TrackComplaintPage } from './pages/TrackComplaintPage';
import { UserDashboardPage } from './pages/UserDashboardPage';

function readInitialResetCode(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const mode = params.get('mode');
  const oobCode = params.get('oobCode');
  if (mode === 'resetPassword' && oobCode) {
    return oobCode;
  }
  return null;
}

export default function App() {
  const [initialResetCode] = useState<string | null>(() => readInitialResetCode());
  const [resetOobCode, setResetOobCode] = useState<string | null>(initialResetCode);
  const [route, setRoute] = useState<AppRoute>(() => (initialResetCode ? 'login' : 'home'));
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [pendingRoute, setPendingRoute] = useState<AppRoute | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [welcomeBanner, setWelcomeBanner] = useState<string | null>(null);
  const [trackQuery, setTrackQuery] = useState('');
  const explicitAuthRef = useRef(false);

  useEffect(() => {
    if (initialResetCode && typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('mode');
      url.searchParams.delete('oobCode');
      url.searchParams.delete('apiKey');
      url.searchParams.delete('lang');
      window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    }
  }, [initialResetCode]);

  const [stats, setStats] = useState<StatsSummary>({
    total: 0,
    pending: 0,
    inProgress: 0,
    resolved: 0,
    resolutionRate: 0,
    avgResolutionHours: null,
  });
  const [statsLoading, setStatsLoading] = useState(true);

  const refreshStats = useCallback(async () => {
    try {
      const data = await api.getStats();
      setStats(data);
    } catch {
      // Non-fatal on initial load
    } finally {
      setStatsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshStats();
  }, [refreshStats]);

  // Persistent Firebase Auth readiness & session restoration across reloads
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        setAuthReady(true);
        return;
      }

      if (explicitAuthRef.current || isAuthOperationInProgress()) {
        explicitAuthRef.current = false;
        setAuthReady(true);
        return;
      }

      try {
        const resolved = await resolveAuthUser(fbUser);
        setUser(resolved);
      } catch {
        setUser(null);
      } finally {
        setAuthReady(true);
      }
    });

    return unsubscribe;
  }, []);

  const navigate = useCallback((nextRoute: AppRoute) => {
    setAuthNotice(null);
    if (nextRoute === 'about' || nextRoute === '3d-view') {
      const targetId = nextRoute === '3d-view' ? 'corridor-3d' : 'about-section';
      setRoute('home');
      window.setTimeout(() => {
        const el = document.getElementById(targetId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth' });
        }
      }, 60);
      return;
    }

    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleRequireCitizenLogin = (
    targetRoute: AppRoute,
    message: string,
    authMode: 'login' | 'register' = 'login'
  ) => {
    setPendingRoute(targetRoute);
    setAuthNotice(message);
    setRoute(authMode);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCitizenAuthSuccess = (
    authedUser: AuthUser,
    options?: { isNewRegistration?: boolean }
  ) => {
    explicitAuthRef.current = true;
    const citizenUser: AuthUser =
      authedUser.role === 'admin' ? { ...authedUser, role: 'citizen' } : authedUser;
    setUser(citizenUser);
    setAuthNotice(null);
    setWelcomeBanner(
      options?.isNewRegistration
        ? `Account created for ${citizenUser.fullName}. You are now signed in.`
        : null
    );
    const destination = pendingRoute ?? 'dashboard';
    setPendingRoute(null);
    setRoute(destination);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAdminAuthSuccess = (adminUser: AuthUser) => {
    explicitAuthRef.current = true;
    setUser(adminUser);
    setPendingRoute(null);
    setAuthNotice(null);
    setWelcomeBanner(null);
    setRoute('admin-dashboard');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // Clear local session regardless
    }
    setUser(null);
    setPendingRoute(null);
    setWelcomeBanner(null);
    setTrackQuery('');
    setRoute('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 pb-16 lg:pb-0">
      <Navbar
        currentRoute={route}
        user={user}
        onNavigate={navigate}
        onLogout={handleLogout}
      />

      <main className="flex-1">
        {route === 'home' && (
          <HomePage stats={stats} statsLoading={statsLoading} onNavigate={navigate} />
        )}

        {(route === 'login' || route === 'register') && (
          <AuthPage
            key={route}
            initialMode={resetOobCode ? 'confirm-reset' : route === 'register' ? 'register' : 'login'}
            notice={authNotice}
            resetOobCode={resetOobCode}
            onClearResetCode={() => setResetOobCode(null)}
            onSuccess={handleCitizenAuthSuccess}
            onNavigateAdmin={() => navigate('admin-login')}
          />
        )}

        {route === 'dashboard' &&
          (authReady && user ? (
            <UserDashboardPage
              user={user}
              welcomeBanner={welcomeBanner}
              onDismissBanner={() => setWelcomeBanner(null)}
              onNavigate={navigate}
              onInspectComplaint={(complaintId) => {
                setTrackQuery(complaintId);
                navigate('track-complaint');
              }}
            />
          ) : (
            <AuthPage
              initialMode="login"
              notice="Please sign in to view your citizen dashboard."
              onSuccess={handleCitizenAuthSuccess}
              onNavigateAdmin={() => navigate('admin-login')}
            />
          ))}

        {route === 'register-complaint' && (
          <RegisterComplaintPage
            user={user}
            onNavigate={navigate}
            onRequireLogin={(mode) =>
              handleRequireCitizenLogin(
                'register-complaint',
                mode === 'register'
                  ? 'Create a citizen account below to submit your streetlight complaint.'
                  : 'Sign in to submit a streetlight complaint.',
                mode ?? 'login'
              )
            }
            onComplaintCreated={refreshStats}
            onTrackCreated={(complaintId) => {
              setTrackQuery(complaintId);
              navigate('track-complaint');
            }}
          />
        )}

        {route === 'track-complaint' && (
          <TrackComplaintPage
            user={user}
            initialQuery={trackQuery}
            onNavigate={navigate}
            onRequireLogin={() =>
              handleRequireCitizenLogin(
                'track-complaint',
                'Sign in to track complaints submitted under your account.'
              )
            }
          />
        )}

        {route === 'mobile-app' && <MobileAppPage user={user} onNavigate={navigate} />}

        {route === 'help' && <HelpPage user={user} onNavigate={navigate} />}

        {route === 'admin-login' && (
          <AdminLoginPage
            onSuccess={handleAdminAuthSuccess}
            onNavigateCitizenLogin={() => navigate('login')}
          />
        )}

        {route === 'admin-dashboard' &&
          (authReady && user?.role === 'admin' ? (
            <AdminDashboardPage admin={user} onStatsUpdated={refreshStats} />
          ) : (
            <AdminLoginPage
              onSuccess={handleAdminAuthSuccess}
              onNavigateCitizenLogin={() => navigate('login')}
            />
          ))}
      </main>

      <Footer onNavigate={navigate} />
      <MobileBottomNav currentRoute={route} user={user} onNavigate={navigate} />
      <OfflineIndicator />
    </div>
  );
}
