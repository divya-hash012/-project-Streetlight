import {
  ArrowRight,
  Bell,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  Download,
  HelpCircle,
  MapPin,
  Search,
  Share2,
  ShieldCheck,
  Smartphone,
  Wifi,
  WifiOff,
} from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import type { AppRoute } from '../components/Navbar';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { AuthUser } from '../shared/types';

interface MobileAppPageProps {
  user: AuthUser | null;
  onNavigate: (route: AppRoute) => void;
}

type InstallTab = 'android' | 'ios';
type PreviewTab = 'report' | 'track' | 'alerts';

export function MobileAppPage({ user, onNavigate }: MobileAppPageProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const isOnline = useOnlineStatus();

  const [installTab, setInstallTab] = useState<InstallTab>(() => (isIOS ? 'ios' : 'android'));
  const [previewTab, setPreviewTab] = useState<PreviewTab>('report');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [installFeedback, setInstallFeedback] = useState<string | null>(null);

  const appUrl =
    typeof window !== 'undefined' ? window.location.origin : 'https://smart-streetlight.app';

  const hasGeolocation = typeof navigator !== 'undefined' && 'geolocation' in navigator;
  const hasServiceWorker = typeof navigator !== 'undefined' && 'serviceWorker' in navigator;
  const canWebShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  useEffect(() => {
    if (isIOS) {
      setInstallTab('ios');
    }
  }, [isIOS]);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(appUrl, {
      width: 220,
      margin: 1,
      color: {
        dark: '#1e1b4b',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [appUrl]);

  const handleInstallClick = async () => {
    setInstallFeedback(null);
    if (isInstallable) {
      const accepted = await install();
      if (accepted) {
        setInstallFeedback('Smart Streetlight was added to your home screen.');
      } else {
        setInstallFeedback('Installation was dismissed. You can install anytime from this page.');
      }
      return;
    }
    setInstallFeedback(
      installTab === 'ios'
        ? 'Follow the Safari Share -> Add to Home Screen steps below on your iPhone or iPad.'
        : 'Open your browser menu (⋮) and choose "Install app" or "Add to Home screen".'
    );
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(appUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  const handleShare = async () => {
    if (!canWebShare) {
      await handleCopyLink();
      return;
    }
    try {
      await navigator.share({
        title: 'Smart Streetlight Mobile App',
        text: 'Report faulty streetlights with GPS & photo or track repairs live.',
        url: appUrl,
      });
    } catch {
      // User cancelled native share sheet
    }
  };

  return (
    <div className="bg-slate-50 min-h-[calc(100vh-4rem)]">
      {/* Dark Civic Hero Band */}
      <section className="bg-indigo-950 text-white border-b border-indigo-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-5">
              <div className="text-xs font-semibold uppercase tracking-wider text-violet-300">
                Progressive Web Application · Android · iOS · Mobile Web
              </div>
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight leading-tight">
                Smart Streetlight Mobile App
              </h1>
              <p className="text-sm sm:text-base text-blue-100/85 leading-relaxed max-w-2xl">
                Install Smart Streetlight directly onto your smartphone home screen for field-ready
                fault reporting with live GPS coordinates, instant camera photo capture, real-time
                complaint tracking, and citizen deletion notifications.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                {isInstalled ? (
                  <div className="inline-flex items-center gap-2 px-5 py-3 min-h-[48px] rounded-xl bg-emerald-600/20 border border-emerald-400/40 text-emerald-200 text-sm font-semibold">
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Installed in Standalone App Mode</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handleInstallClick}
                    className="inline-flex items-center gap-2 px-5 py-3 min-h-[48px] rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 text-white text-sm font-semibold shadow-lg transition-colors cursor-pointer"
                  >
                    <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{isInstallable ? 'Install Mobile App Now' : 'How to Install App'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onNavigate('register-complaint')}
                  className="inline-flex items-center gap-2 px-5 py-3 min-h-[48px] rounded-xl bg-indigo-900 hover:bg-indigo-800 border border-indigo-700 text-blue-100 text-sm font-semibold transition-colors cursor-pointer"
                >
                  <Camera className="h-4 w-4 shrink-0 text-violet-300" aria-hidden="true" />
                  <span>Open Mobile Reporter</span>
                </button>
              </div>

              {installFeedback && (
                <p className="text-xs sm:text-sm text-violet-200 bg-indigo-900/70 border border-indigo-700 rounded-xl px-4 py-3 max-w-xl">
                  {installFeedback}
                </p>
              )}

              <div className="pt-2 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-blue-200/80">
                <span>Zero App Store Wait</span>
                <span aria-hidden="true">·</span>
                <span>Camera &amp; GPS Integration</span>
                <span aria-hidden="true">·</span>
                <span>Cached Offline Shell</span>
              </div>
            </div>

            {/* Interactive Phone Preview Mockup */}
            <div className="lg:col-span-5 flex justify-center lg:justify-end">
              <div className="w-full max-w-[320px] rounded-[2rem] bg-slate-900 p-3 border border-indigo-800 shadow-2xl">
                <div className="rounded-[1.5rem] bg-white text-slate-900 overflow-hidden border border-slate-200">
                  {/* Simulated Mobile Header */}
                  <div className="bg-indigo-950 text-white px-4 py-3 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Smartphone className="h-4 w-4 text-violet-300" aria-hidden="true" />
                      <span className="text-xs font-semibold tracking-tight">
                        Streetlight Mobile
                      </span>
                    </div>
                    <span className="text-[11px] text-blue-200 font-medium tabular-nums">
                      {isOnline ? 'Online' : 'Offline'}
                    </span>
                  </div>

                  {/* Interactive Screen Switcher */}
                  <div className="p-4 space-y-3 min-h-[250px] flex flex-col justify-between">
                    {previewTab === 'report' && (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <h2 className="text-sm font-bold text-slate-900">Quick Field Report</h2>
                          <span className="text-[11px] font-semibold text-blue-700">GPS Ready</span>
                        </div>
                        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="text-slate-500">Pole ID</span>
                            <span className="font-mono font-semibold text-slate-900">
                              SL-HASSAN-042
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-slate-500">Coordinates</span>
                            <span className="font-mono text-slate-700 tabular-nums">
                              13.0068, 76.0996
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-slate-500">Fault Type</span>
                            <span className="font-semibold text-amber-700">Flickering Light</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onNavigate('register-complaint')}
                          className="w-full min-h-[44px] rounded-xl bg-gradient-to-r from-blue-700 to-violet-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Launch Real Reporter</span>
                        </button>
                      </div>
                    )}

                    {previewTab === 'track' && (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <h2 className="text-sm font-bold text-slate-900">Live Status Lookup</h2>
                          <span className="text-[11px] font-semibold text-violet-700">Real-Time</span>
                        </div>
                        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2 text-xs">
                          <div className="font-mono font-bold text-slate-900">CMP-2026-104821</div>
                          <div className="text-slate-600">Status: In Progress · SLA 24h</div>
                          <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                            <div className="h-full w-2/3 bg-blue-600" />
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onNavigate('track-complaint')}
                          className="w-full min-h-[44px] rounded-xl bg-indigo-950 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Search className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Open Tracker</span>
                        </button>
                      </div>
                    )}

                    {previewTab === 'alerts' && (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <h2 className="text-sm font-bold text-slate-900">Citizen Alerts</h2>
                          <span className="text-[11px] font-semibold text-emerald-700">Synced</span>
                        </div>
                        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1.5 text-xs">
                          <div className="font-semibold text-slate-900">
                            Notification Bell Inbox
                          </div>
                          <p className="text-slate-600 leading-relaxed">
                            View read and unread updates whenever an administrator removes or
                            updates one of your submitted complaints.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onNavigate(user ? 'dashboard' : 'login')}
                          className="w-full min-h-[44px] rounded-xl bg-violet-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{user ? 'Open My Dashboard' : 'Sign In for Alerts'}</span>
                        </button>
                      </div>
                    )}

                    {/* Preview Tab Bar */}
                    <div className="grid grid-cols-3 gap-1.5 pt-3 border-t border-slate-200">
                      {(
                        [
                          { id: 'report', label: 'Report' },
                          { id: 'track', label: 'Track' },
                          { id: 'alerts', label: 'Alerts' },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setPreviewTab(tab.id)}
                          className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                            previewTab === tab.id
                              ? 'bg-indigo-950 text-white'
                              : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Mobile App Hub Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Installation Guide Card */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Install on Your Smartphone</h2>
                <p className="text-sm text-slate-600 mt-1">
                  Works natively on Android and iPhone without an app store download.
                </p>
              </div>
              <div className="inline-flex rounded-xl bg-slate-100 p-1 self-start">
                <button
                  type="button"
                  onClick={() => setInstallTab('android')}
                  className={`px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    installTab === 'android'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Android / Chrome
                </button>
                <button
                  type="button"
                  onClick={() => setInstallTab('ios')}
                  className={`px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    installTab === 'ios'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  iPhone / Safari
                </button>
              </div>
            </div>

            {installTab === 'android' ? (
              <ol className="space-y-3 text-sm text-slate-700">
                <li className="flex gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="h-6 w-6 rounded-md bg-indigo-950 text-white text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                    1
                  </span>
                  <div>
                    <p className="font-semibold text-slate-900">Open in Google Chrome or Edge</p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Scan the QR code on the right or open this web address on your Android phone.
                    </p>
                  </div>
                </li>
                <li className="flex gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="h-6 w-6 rounded-md bg-indigo-950 text-white text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                    2
                  </span>
                  <div>
                    <p className="font-semibold text-slate-900">
                      Tap “Install Mobile App Now” or Browser Menu (⋮)
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Select <strong>Install app</strong> or <strong>Add to Home screen</strong>{' '}
                      when prompted by Chrome.
                    </p>
                  </div>
                </li>
                <li className="flex gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="h-6 w-6 rounded-md bg-indigo-950 text-white text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                    3
                  </span>
                  <div>
                    <p className="font-semibold text-slate-900">Launch Full-Screen from Home Screen</p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Use the bottom thumb bar for 1-tap access to Report, Track, 3D View, and
                      Citizen Alerts.
                    </p>
                  </div>
                </li>
              </ol>
            ) : (
              <ol className="space-y-3 text-sm text-slate-700">
                <li className="flex gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="h-6 w-6 rounded-md bg-indigo-950 text-white text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                    1
                  </span>
                  <div>
                    <p className="font-semibold text-slate-900">Open in Apple Safari</p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      iOS requires Safari to add Progressive Web Apps directly to your iPhone Home
                      Screen.
                    </p>
                  </div>
                </li>
                <li className="flex gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="h-6 w-6 rounded-md bg-indigo-950 text-white text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                    2
                  </span>
                  <div>
                    <p className="font-semibold text-slate-900">Tap the Share Icon</p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Tap the square-with-arrow Share button at the bottom of Safari, then scroll
                      down.
                    </p>
                  </div>
                </li>
                <li className="flex gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="h-6 w-6 rounded-md bg-indigo-950 text-white text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                    3
                  </span>
                  <div>
                    <p className="font-semibold text-slate-900">Tap “Add to Home Screen”</p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Confirm the name <strong>Streetlight</strong> and tap <strong>Add</strong> to
                      install the icon cleanly.
                    </p>
                  </div>
                </li>
              </ol>
            )}
          </div>

          {/* QR Code & Share Mobile Link Card */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <h2 className="text-xl font-bold text-slate-900">Open on Your Phone</h2>
              <p className="text-sm text-slate-600">
                Scan with your phone camera or copy the direct link to open the mobile app
                immediately.
              </p>

              <div className="flex justify-center py-3">
                {qrDataUrl ? (
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                    <img
                      src={qrDataUrl}
                      alt="QR code to open Smart Streetlight Mobile App"
                      className="w-44 h-44 rounded-lg"
                    />
                  </div>
                ) : (
                  <div className="w-44 h-44 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center text-xs text-slate-500">
                    Generating QR code...
                  </div>
                )}
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-xs font-mono text-slate-700 break-all">
                {appUrl}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleCopyLink}
                className="min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold transition-colors cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                    <span>Link Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 text-slate-600" aria-hidden="true" />
                    <span>Copy Link</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleShare}
                className="min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-950 hover:bg-indigo-900 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <Share2 className="h-4 w-4 text-violet-300" aria-hidden="true" />
                <span>Share App</span>
              </button>
            </div>
          </div>
        </div>

        {/* Device & Offline Diagnostics */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Mobile Device Readiness</h2>
              <p className="text-sm text-slate-600">
                Real-time browser capability status on your current device.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('help')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-violet-700 cursor-pointer self-start sm:self-auto"
            >
              <HelpCircle className="h-4 w-4" aria-hidden="true" />
              <span>Need help installing? View Help Guide</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                {isOnline ? (
                  <Wifi className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                ) : (
                  <WifiOff className="h-4 w-4 text-amber-600" aria-hidden="true" />
                )}
                <span>Network Status</span>
              </div>
              <p className="text-sm font-bold text-slate-900">
                {isOnline ? 'Online · Live Sync' : 'Offline · Cached App'}
              </p>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                <ShieldCheck className="h-4 w-4 text-blue-700" aria-hidden="true" />
                <span>Offline Cache</span>
              </div>
              <p className="text-sm font-bold text-slate-900">
                {hasServiceWorker ? 'Service Worker Supported' : 'Standard Browser Mode'}
              </p>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                <MapPin className="h-4 w-4 text-violet-700" aria-hidden="true" />
                <span>GPS Location</span>
              </div>
              <p className="text-sm font-bold text-slate-900">
                {hasGeolocation ? 'Geolocation Available' : 'Manual Pin Available'}
              </p>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                <Smartphone className="h-4 w-4 text-indigo-700" aria-hidden="true" />
                <span>Install State</span>
              </div>
              <p className="text-sm font-bold text-slate-900">
                {isInstalled
                  ? 'Running Standalone'
                  : isInstallable
                    ? 'Ready for 1-Tap Install'
                    : 'Manual Browser Install'}
              </p>
            </div>
          </div>
        </div>

        {/* Mobile Touch Quick Launcher */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-5">
          <h2 className="text-lg font-bold text-slate-900">Quick Field Actions</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <button
              type="button"
              onClick={() => onNavigate('register-complaint')}
              className="min-h-[56px] p-4 rounded-xl border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-300 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer"
            >
              <div>
                <p className="text-sm font-bold text-slate-900">Report Streetlight Fault</p>
                <p className="text-xs text-slate-600 mt-0.5">GPS pin &amp; camera upload</p>
              </div>
              <ArrowRight className="h-4 w-4 text-blue-700 shrink-0" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('track-complaint')}
              className="min-h-[56px] p-4 rounded-xl border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-300 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer"
            >
              <div>
                <p className="text-sm font-bold text-slate-900">Track Complaint ID</p>
                <p className="text-xs text-slate-600 mt-0.5">Check status or deletion state</p>
              </div>
              <ArrowRight className="h-4 w-4 text-blue-700 shrink-0" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate(user ? 'dashboard' : 'login')}
              className="min-h-[56px] p-4 rounded-xl border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-300 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer"
            >
              <div>
                <p className="text-sm font-bold text-slate-900">Citizen Alerts</p>
                <p className="text-xs text-slate-600 mt-0.5">Notification bell &amp; history</p>
              </div>
              <ArrowRight className="h-4 w-4 text-blue-700 shrink-0" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('help')}
              className="min-h-[56px] p-4 rounded-xl border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-300 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer"
            >
              <div>
                <p className="text-sm font-bold text-slate-900">Help &amp; FAQ Guide</p>
                <p className="text-xs text-slate-600 mt-0.5">Step-by-step support</p>
              </div>
              <ArrowRight className="h-4 w-4 text-blue-700 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
