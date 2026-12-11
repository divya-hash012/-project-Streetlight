import {
  ArrowRight,
  Bell,
  Check,
  CheckCheck,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  PlusCircle,
  Search,
  Trash2,
  Wrench,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AuthUser,
  ComplaintRecord,
  NotificationRecord,
  StatsSummary,
} from '../shared/types';
import type { AppRoute } from '../components/Navbar';
import { PriorityIndicator, StatusIndicator } from '../components/StatusBadge';
import { api, getAuthErrorCode } from '../lib/api';
import { FIREBASE_AUTH_PROVIDERS_URL } from '../lib/firebase';

interface UserDashboardPageProps {
  user: AuthUser;
  welcomeBanner?: string | null;
  onDismissBanner?: () => void;
  onNavigate: (route: AppRoute) => void;
  onInspectComplaint: (complaintId: string) => void;
}

export function UserDashboardPage({
  user,
  welcomeBanner,
  onDismissBanner,
  onNavigate,
  onInspectComplaint,
}: UserDashboardPageProps) {
  const [complaints, setComplaints] = useState<ComplaintRecord[]>([]);
  const [summary, setSummary] = useState<StatsSummary>({
    total: 0,
    pending: 0,
    inProgress: 0,
    resolved: 0,
  });
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifLoading, setNotifLoading] = useState(true);
  const [notifError, setNotifError] = useState<string | null>(null);
  const [notifFilter, setNotifFilter] = useState<'ALL' | 'UNREAD' | 'READ'>('ALL');
  const [showNotifications, setShowNotifications] = useState(false);
  const [markingId, setMarkingId] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);
  const notificationsRef = useRef<HTMLElement | null>(null);

  const [showSecurityPanel, setShowSecurityPanel] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showPwdFields, setShowPwdFields] = useState(false);
  const [needsCurrentPassword, setNeedsCurrentPassword] = useState(() => api.hasPasswordProvider());
  const [pwdSaving, setPwdSaving] = useState(false);
  const [pwdError, setPwdError] = useState<string | null>(null);
  const [pwdErrorCode, setPwdErrorCode] = useState<string | null>(null);
  const [pwdSuccess, setPwdSuccess] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getMyComplaints(statusFilter !== 'ALL' ? { status: statusFilter } : undefined)
      .then((res) => {
        if (!active) return;
        setComplaints(res.complaints);
        setSummary(res.summary);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load complaints.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [statusFilter]);

  const loadNotifications = useCallback(async (autoExpandUnread = false) => {
    setNotifLoading(true);
    setNotifError(null);
    try {
      const res = await api.getMyNotifications();
      setNotifications(res.notifications);
      setUnreadCount(res.unreadCount);
      if (autoExpandUnread && res.unreadCount > 0) {
        setShowNotifications(true);
      }
    } catch (err) {
      setNotifError(err instanceof Error ? err.message : 'Unable to load notifications.');
    } finally {
      setNotifLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadNotifications(true);
  }, [loadNotifications]);

  const handleBellClick = () => {
    setShowNotifications((prev) => {
      const next = !prev;
      if (next) {
        window.setTimeout(() => {
          notificationsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }, 40);
      }
      return next;
    });
  };

  const handleMarkAsRead = async (notificationId: string) => {
    setMarkingId(notificationId);
    setNotifError(null);
    try {
      await api.markNotificationRead(notificationId);
      setNotifications((prev) =>
        prev.map((n) => (n.notificationId === notificationId ? { ...n, isRead: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch (err) {
      setNotifError(err instanceof Error ? err.message : 'Unable to mark notification as read.');
    } finally {
      setMarkingId(null);
    }
  };

  const handleMarkAllRead = async () => {
    const unreadIds = notifications.filter((n) => !n.isRead).map((n) => n.notificationId);
    if (unreadIds.length === 0) return;

    setMarkingAll(true);
    setNotifError(null);
    try {
      await api.markAllNotificationsRead(unreadIds);
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (err) {
      setNotifError(err instanceof Error ? err.message : 'Unable to mark all notifications as read.');
    } finally {
      setMarkingAll(false);
    }
  };

  const filteredNotifications = notifications.filter((n) => {
    if (notifFilter === 'UNREAD') return !n.isRead;
    if (notifFilter === 'READ') return n.isRead;
    return true;
  });

  return (
    <div className="min-h-[calc(100vh-14rem)] bg-slate-50 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-8">
        {welcomeBanner && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl px-5 py-3.5 flex items-center justify-between gap-4 text-sm font-medium">
            <span>{welcomeBanner}</span>
            {onDismissBanner && (
              <button
                type="button"
                onClick={onDismissBanner}
                className="text-xs font-semibold text-emerald-800 hover:underline cursor-pointer"
              >
                Dismiss
              </button>
            )}
          </div>
        )}

        {/* Personalized Header with Notification Bell */}
        <div className="bg-gradient-to-r from-blue-900 via-indigo-950 to-violet-950 text-white rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-2">
            <p className="text-xs font-medium text-violet-300">Citizen Dashboard</p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Welcome, {user.fullName}
            </h1>
            <p className="text-sm text-blue-100/80">
              {user.email}
              {user.mobile ? (
                <>
                  {' '}
                  <span aria-hidden="true">·</span> {user.mobile}
                </>
              ) : null}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleBellClick}
              aria-label={`Notifications (${unreadCount} unread)`}
              className={`relative inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                showNotifications
                  ? 'bg-white text-indigo-950 border-white'
                  : 'text-white bg-white/10 hover:bg-white/20 border-white/25'
              }`}
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              <span>Notifications</span>
              {unreadCount > 0 && (
                <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 text-[11px] font-bold bg-violet-500 text-white rounded-md tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => onNavigate('register-complaint')}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-violet-600 hover:bg-violet-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <PlusCircle className="h-4 w-4" aria-hidden="true" />
              <span>Register New Complaint</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('track-complaint')}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-600/30 hover:bg-blue-600/50 border border-blue-300/35 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              <span>Track Complaints</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowSecurityPanel((prev) => !prev);
                setPwdError(null);
                setPwdErrorCode(null);
                setPwdSuccess(null);
                setNeedsCurrentPassword(api.hasPasswordProvider());
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-blue-100 hover:text-white bg-white/10 hover:bg-white/15 border border-white/20 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              <span>{api.hasPasswordProvider() ? 'Change Password' : 'Set Password'}</span>
            </button>
          </div>
        </div>

        {/* Citizen Deletion Notifications Panel */}
        {showNotifications && (
          <section
            ref={notificationsRef}
            aria-label="Citizen notifications"
            className="bg-white border border-slate-200 rounded-2xl overflow-hidden"
          >
            <div className="px-6 py-5 border-b border-slate-200 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="h-9 w-9 rounded-lg bg-violet-50 border border-violet-200 flex items-center justify-center shrink-0">
                  <Bell className="h-4 w-4 text-violet-700" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Notifications ({notifications.length})
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Alerts regarding complaints submitted under your account.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  {(['ALL', 'UNREAD', 'READ'] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setNotifFilter(tab)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        notifFilter === tab
                          ? 'bg-white text-blue-800 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {tab === 'ALL'
                        ? `All (${notifications.length})`
                        : tab === 'UNREAD'
                          ? `Unread (${unreadCount})`
                          : `Read (${notifications.length - unreadCount})`}
                    </button>
                  ))}
                </div>

                {unreadCount > 0 && (
                  <button
                    type="button"
                    disabled={markingAll}
                    onClick={handleMarkAllRead}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-violet-800 bg-violet-50 hover:bg-violet-100 border border-violet-200 rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{markingAll ? 'Updating...' : 'Mark All Read'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setShowNotifications(false)}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Hide
                </button>
              </div>
            </div>

            {notifError && (
              <div
                role="alert"
                className="px-6 py-3 text-xs font-medium text-red-800 bg-red-50 border-b border-red-200"
              >
                {notifError}
              </div>
            )}

            {notifLoading ? (
              <div className="p-6 space-y-3">
                {[1, 2].map((n) => (
                  <div key={n} className="h-16 bg-slate-100 rounded-lg animate-pulse" />
                ))}
              </div>
            ) : filteredNotifications.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <p className="text-base font-semibold text-slate-900">No notifications to show</p>
                <p className="text-xs text-slate-500">
                  {notifFilter === 'ALL'
                    ? 'You will be notified here if an administrator deletes any of your submitted complaints.'
                    : `No ${notifFilter.toLowerCase()} notifications right now.`}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredNotifications.map((item) => (
                  <article
                    key={item.notificationId}
                    className={`p-5 sm:p-6 transition-colors ${
                      item.isRead ? 'bg-white' : 'bg-violet-50/50'
                    }`}
                  >
                    <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                      <div className="space-y-2.5 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span
                            className={`px-2 py-0.5 font-semibold rounded border ${
                              item.isRead
                                ? 'bg-slate-100 text-slate-600 border-slate-200'
                                : 'bg-violet-600 text-white border-violet-600'
                            }`}
                          >
                            {item.isRead ? 'READ' : 'UNREAD'}
                          </span>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 font-semibold bg-red-50 text-red-700 border border-red-200 rounded">
                            <Trash2 className="h-3 w-3" aria-hidden="true" />
                            <span>Status: {item.deletionStatus}</span>
                          </span>
                          <span className="font-mono font-semibold text-blue-800">
                            {item.complaintId}
                          </span>
                          <span className="text-slate-400" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-mono text-slate-600">
                            Pole {item.poleNumber}
                          </span>
                          <span className="text-slate-400" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-mono text-slate-500">
                            {new Date(item.createdAt).toLocaleString()}
                          </span>
                        </div>

                        <p className="text-sm font-medium text-slate-900">{item.message}</p>

                        {item.deletionReason && (
                          <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                            <strong className="text-slate-900">Reason for deletion:</strong>{' '}
                            {item.deletionReason}
                          </p>
                        )}

                        <p className="text-xs text-blue-900 bg-blue-50 border border-blue-200 rounded-lg px-3 py-2">
                          {item.resubmitInstructions}
                        </p>
                      </div>

                      <div className="flex flex-wrap lg:flex-col items-center lg:items-end gap-2 shrink-0">
                        {!item.isRead && (
                          <button
                            type="button"
                            disabled={markingId === item.notificationId}
                            onClick={() => handleMarkAsRead(item.notificationId)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>
                              {markingId === item.notificationId ? 'Saving...' : 'Mark as Read'}
                            </span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onNavigate('register-complaint')}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-violet-600 hover:bg-violet-500 rounded-lg transition-colors cursor-pointer"
                        >
                          <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Submit New Complaint</span>
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {showSecurityPanel && (
          <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Account Password Settings ({user.email})
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {needsCurrentPassword
                    ? 'Enter a new password and confirm password to update your login credentials.'
                    : 'Add a password to your account so you can sign in with either Google or email & password.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSecurityPanel(false)}
                className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                Close
              </button>
            </div>

            {pwdSuccess && (
              <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs font-medium text-emerald-900">
                {pwdSuccess}
              </div>
            )}

            {pwdError && (
              <div
                role="alert"
                className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-xs font-medium text-red-900 space-y-2"
              >
                <p>{pwdError}</p>
                {pwdErrorCode === 'auth/operation-not-allowed' && (
                  <a
                    href={FIREBASE_AUTH_PROVIDERS_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-blue-700 text-white hover:bg-blue-600 rounded-md transition-colors"
                  >
                    <span>Enable Email/Password in Firebase Console</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                )}
              </div>
            )}

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setPwdError(null);
                setPwdErrorCode(null);
                setPwdSuccess(null);

                if (newPassword.length < 6) {
                  setPwdError('New password must be at least 6 characters long.');
                  return;
                }
                if (newPassword !== confirmNewPassword) {
                  setPwdError('New Password and Confirm Password do not match.');
                  return;
                }

                setPwdSaving(true);
                try {
                  const res = await api.setOrChangePassword({
                    currentPassword: currentPassword || undefined,
                    newPassword,
                    confirmPassword: confirmNewPassword,
                  });
                  setPwdSuccess(res.message);
                  setCurrentPassword('');
                  setNewPassword('');
                  setConfirmNewPassword('');
                  setNeedsCurrentPassword(api.hasPasswordProvider());
                } catch (err) {
                  const code = getAuthErrorCode(err);
                  setPwdErrorCode(code);
                  if (code === 'auth/requires-recent-login') {
                    setNeedsCurrentPassword(true);
                  }
                  setPwdError(err instanceof Error ? err.message : 'Unable to update password.');
                } finally {
                  setPwdSaving(false);
                }
              }}
              className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end"
              noValidate
            >
              {needsCurrentPassword && (
                <div>
                  <label
                    htmlFor="dash-current-pwd"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Current Password
                  </label>
                  <input
                    id="dash-current-pwd"
                    type={showPwdFields ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Current password"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-600"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="dash-new-pwd"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  New Password
                </label>
                <div className="relative">
                  <input
                    id="dash-new-pwd"
                    type={showPwdFields ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full px-3.5 py-2.5 pr-10 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwdFields((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-800"
                    aria-label={showPwdFields ? 'Hide passwords' : 'Show passwords'}
                  >
                    {showPwdFields ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="dash-confirm-pwd"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Confirm Password
                </label>
                <input
                  id="dash-confirm-pwd"
                  type={showPwdFields ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-600"
                />
              </div>

              <div className={needsCurrentPassword ? 'md:col-span-3' : ''}>
                <button
                  type="submit"
                  disabled={pwdSaving}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-blue-700 to-violet-700 hover:from-blue-600 hover:to-violet-600 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                >
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  <span>{pwdSaving ? 'Saving...' : 'Save Password'}</span>
                </button>
              </div>
            </form>
          </section>
        )}

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">Total Submitted</p>
            <p className="mt-2 text-3xl font-bold text-slate-900 tabular-nums">
              {summary.total}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-violet-700 inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Pending</span>
            </p>
            <p className="mt-2 text-3xl font-bold text-violet-700 tabular-nums">
              {summary.pending}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-blue-700 inline-flex items-center gap-1.5">
              <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
              <span>In Progress</span>
            </p>
            <p className="mt-2 text-3xl font-bold text-blue-700 tabular-nums">
              {summary.inProgress}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-emerald-700 inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Resolved</span>
            </p>
            <p className="mt-2 text-3xl font-bold text-emerald-700 tabular-nums">
              {summary.resolved}
            </p>
          </div>
        </div>

        {/* Recent Complaints Table */}
        <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Your Complaints</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Showing only streetlight complaints registered under your account.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {['ALL', 'PENDING', 'IN PROGRESS', 'RESOLVED'].map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    statusFilter === status
                      ? 'bg-white text-blue-800 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {status === 'ALL' ? 'All' : status}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="p-6 text-sm text-red-700 bg-red-50 border-b border-red-200">
              {error}
            </div>
          )}

          {loading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3].map((row) => (
                <div key={row} className="h-12 bg-slate-100 rounded-lg animate-pulse" />
              ))}
            </div>
          ) : complaints.length === 0 ? (
            <div className="p-12 text-center space-y-4">
              <p className="text-lg font-semibold text-slate-900">No complaints found</p>
              <p className="text-sm text-slate-500 max-w-md mx-auto">
                {statusFilter === 'ALL'
                  ? 'You have not reported any streetlight faults yet. Register your first complaint to start tracking repairs.'
                  : `You currently have no complaints marked as ${statusFilter}.`}
              </p>
              <button
                type="button"
                onClick={() => onNavigate('register-complaint')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-violet-600 hover:bg-violet-500 rounded-lg transition-colors cursor-pointer"
              >
                <PlusCircle className="h-4 w-4" aria-hidden="true" />
                <span>Report a Fault</span>
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-6">Complaint ID</th>
                    <th className="py-3 px-4">Pole No.</th>
                    <th className="py-3 px-4">Category & Location</th>
                    <th className="py-3 px-4">Priority</th>
                    <th className="py-3 px-4">Submitted</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-6 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {complaints.map((item) => (
                    <tr key={item.complaintId} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-6 font-mono text-xs font-semibold text-blue-800 tabular-nums whitespace-nowrap">
                        {item.complaintId}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                        {item.poleNumber}
                      </td>
                      <td className="py-3.5 px-4 max-w-xs">
                        <p className="font-medium text-slate-900 truncate">{item.category}</p>
                        <p className="text-xs text-slate-500 truncate">{item.location}</p>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <PriorityIndicator priority={item.priority} />
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {new Date(item.createdAt).toLocaleDateString()}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <StatusIndicator status={item.status} />
                      </td>
                      <td className="py-3.5 px-6 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onInspectComplaint(item.complaintId)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-violet-700 hover:text-violet-600 cursor-pointer"
                        >
                          <span>Track</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
