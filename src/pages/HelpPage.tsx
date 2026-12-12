import {
  AlertTriangle,
  ArrowRight,
  Bell,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  MapPin,
  Search,
  ShieldAlert,
  Smartphone,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { AppRoute } from '../components/Navbar';
import type { AuthUser } from '../shared/types';

interface HelpPageProps {
  user: AuthUser | null;
  onNavigate: (route: AppRoute) => void;
}

type HelpCategory = 'all' | 'reporting' | 'tracking' | 'notifications' | 'mobile';

interface FaqItem {
  id: string;
  category: Exclude<HelpCategory, 'all'>;
  categoryLabel: string;
  question: string;
  answer: string;
  actionLabel?: string;
  actionRoute?: AppRoute;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'report-steps',
    category: 'reporting',
    categoryLabel: 'Reporting Faults',
    question: 'How do I report a faulty or non-working streetlight?',
    answer:
      'Sign in to your Citizen Account, open Register Complaint, enter the Pole Number printed on the streetlight post (or pick from the interactive corridor map), choose the fault type, capture GPS coordinates, optionally attach a photo, and submit. You will immediately receive a unique Complaint ID such as CMP-2026-104821.',
    actionLabel: 'Go to Register Complaint',
    actionRoute: 'register-complaint',
  },
  {
    id: 'sla-priority',
    category: 'reporting',
    categoryLabel: 'Reporting Faults',
    question: 'How are Priority levels and SLA repair windows assigned?',
    answer:
      'Fault priority is classified automatically by hazard severity: High Priority (12-hour SLA) applies to Electrical Wiring faults and Damaged Poles; Medium Priority (24-hour SLA) applies to Light Not Working and Flickering issues; Low Priority (48-hour SLA) applies to Timer Issues.',
  },
  {
    id: 'duplicate-pole',
    category: 'reporting',
    categoryLabel: 'Reporting Faults',
    question: 'Why does the form warn that a complaint already exists for my Pole Number?',
    answer:
      'Duplicate Pole Detection checks whether an active Pending or In Progress complaint is already logged for that Pole Number so repair crews do not receive duplicate tickets. You can use the displayed existing Complaint ID on the Track Complaint page to monitor progress.',
    actionLabel: 'Open Track Complaint',
    actionRoute: 'track-complaint',
  },
  {
    id: 'track-statuses',
    category: 'tracking',
    categoryLabel: 'Tracking & Deletion',
    question: 'What do Pending, In Progress, and Resolved mean when tracking a complaint?',
    answer:
      'Pending means your complaint is logged and awaiting crew dispatch. In Progress means the municipal electrical team is actively working on the streetlight. Resolved confirms the repair has been completed and verified.',
    actionLabel: 'Track a Complaint',
    actionRoute: 'track-complaint',
  },
  {
    id: 'deleted-message',
    category: 'tracking',
    categoryLabel: 'Tracking & Deletion',
    question:
      'Why does Track Complaint say "This Complaint Has Been Deleted by the Administrator."?',
    answer:
      'When a municipal administrator removes a complaint (for example due to invalid location details, duplicate reporting, or spam), its deletion record is stored so Track Complaint clearly displays "This Complaint Has Been Deleted by the Administrator." without exposing private details. If the streetlight issue still exists, submit a fresh complaint.',
    actionLabel: 'Submit New Complaint',
    actionRoute: 'register-complaint',
  },
  {
    id: 'not-found-message',
    category: 'tracking',
    categoryLabel: 'Tracking & Deletion',
    question:
      'Why do I see "No Matching Complaint Found. Please check your Complaint ID."?',
    answer:
      'This message appears when the entered Complaint ID does not exist in active or deleted records. Double-check the format (e.g., CMP-2026-XXXXXX) or sign into your Citizen Dashboard to copy your exact Complaint ID.',
  },
  {
    id: 'citizen-bell',
    category: 'notifications',
    categoryLabel: 'Notifications & Account',
    question: 'How do I check complaint deletion notifications and Read/Unread alerts?',
    answer:
      'Sign into your Citizen Dashboard and click the Notification Bell icon in the header. You will see any notifications specifically sent to your account—including the deleted Complaint ID, deletion status, administrator reason, and instructions to file a new complaint if needed—with Read and Unread filters.',
    actionLabel: 'Open Citizen Dashboard',
    actionRoute: 'dashboard',
  },
  {
    id: 'password-reset',
    category: 'notifications',
    categoryLabel: 'Notifications & Account',
    question: 'How do I reset my citizen password or sign in with Google?',
    answer:
      'On the Citizen Login page, click "Forgot password?" to receive a password reset link by email, or click "Continue with Google" to sign in securely with your Google account.',
    actionLabel: 'Go to Citizen Login',
    actionRoute: 'login',
  },
  {
    id: 'mobile-install',
    category: 'mobile',
    categoryLabel: 'Mobile App',
    question: 'How do I install Smart Streetlight on my Android phone or iPhone?',
    answer:
      'Open the Mobile App page from the menu. On Android (Chrome/Edge), tap "Install Mobile App Now" or choose "Install app" from the browser menu. On iPhone/iPad (Safari), tap the Share icon and select "Add to Home Screen".',
    actionLabel: 'Open Mobile App Page',
    actionRoute: 'mobile-app',
  },
];

const CATEGORIES: Array<{ id: HelpCategory; label: string }> = [
  { id: 'all', label: 'All Topics' },
  { id: 'reporting', label: 'Reporting Faults' },
  { id: 'tracking', label: 'Tracking & Deletion' },
  { id: 'notifications', label: 'Notifications & Account' },
  { id: 'mobile', label: 'Mobile App' },
];

export function HelpPage({ user, onNavigate }: HelpPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<HelpCategory>('all');
  const [openFaqId, setOpenFaqId] = useState<string>('report-steps');

  const filteredFaqs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return FAQ_ITEMS.filter((item) => {
      const matchesCategory = activeCategory === 'all' || item.category === activeCategory;
      if (!matchesCategory) return false;
      if (!q) return true;
      return (
        item.question.toLowerCase().includes(q) ||
        item.answer.toLowerCase().includes(q) ||
        item.categoryLabel.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, activeCategory]);

  return (
    <div className="bg-slate-50 min-h-[calc(100vh-4rem)]">
      {/* Header Band */}
      <section className="bg-indigo-950 text-white border-b border-indigo-900">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-violet-300">
              <HelpCircle className="h-4 w-4" aria-hidden="true" />
              <span>Citizen Support &amp; User Guide</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">
              Help Center &amp; Reporting Guide
            </h1>
            <p className="text-sm sm:text-base text-blue-100/85 max-w-2xl leading-relaxed">
              Learn how to report streetlight faults with GPS precision, interpret tracking and
              deletion statuses, check citizen notifications, and install the mobile app.
            </p>
          </div>

          {/* Search Input */}
          <div className="max-w-2xl">
            <label htmlFor="help-search" className="sr-only">
              Search help topics
            </label>
            <div className="relative">
              <Search
                className="h-4 w-4 text-blue-200 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="help-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search topics (e.g. Complaint ID, deleted, SLA, GPS, mobile app)..."
                className="w-full min-h-[48px] pl-11 pr-4 py-3 rounded-xl bg-indigo-900/80 border border-indigo-700 text-sm text-white placeholder:text-blue-200/70 focus:outline-none focus:ring-2 focus:ring-violet-400"
              />
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        {/* Electrical Emergency Safety Callout */}
        <div className="rounded-2xl bg-amber-50 border border-amber-300 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="h-10 w-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
              <ShieldAlert className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h2 className="text-sm font-bold text-amber-950">
                Public Safety Notice: Live Wires or Fallen Poles
              </h2>
              <p className="text-xs sm:text-sm text-amber-900/90 leading-relaxed">
                Keep a safe distance from sparking cables, exposed wiring, or knocked-down poles.
                Select <strong>Electrical Wiring</strong> or <strong>Damaged Pole</strong> when
                submitting so your report receives 12-hour High Priority escalation.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('register-complaint')}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-amber-900 hover:bg-amber-800 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-center"
          >
            Report Urgent Fault
          </button>
        </div>

        {/* 3-Step Quick Guide */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-2">
            <div className="h-9 w-9 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
              <MapPin className="h-4 w-4" aria-hidden="true" />
            </div>
            <h3 className="text-sm font-bold text-slate-900">1. Report with Pole ID &amp; GPS</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Log the pole number, fault type, and GPS location to generate a unique{' '}
              <span className="font-mono font-semibold text-slate-800">CMP-YYYY-XXXXXX</span> ID.
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-2">
            <div className="h-9 w-9 rounded-xl bg-violet-50 text-violet-700 flex items-center justify-center">
              <Search className="h-4 w-4" aria-hidden="true" />
            </div>
            <h3 className="text-sm font-bold text-slate-900">2. Track Live Status</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Enter your Complaint ID anytime to view Pending, In Progress, Resolved, or admin
              deletion status.
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-2">
            <div className="h-9 w-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <Bell className="h-4 w-4" aria-hidden="true" />
            </div>
            <h3 className="text-sm font-bold text-slate-900">3. Review Citizen Alerts</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Use the Notification Bell in your Citizen Dashboard to check deletion notices and
              read/unread alerts.
            </p>
          </div>
        </div>

        {/* Category Filter Tabs + FAQ Accordion */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Help topics">
            {CATEGORIES.map((category) => {
              const isSelected = activeCategory === category.id;
              return (
                <button
                  key={category.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveCategory(category.id)}
                  className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-indigo-950 text-white'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {category.label}
                </button>
              );
            })}
          </div>

          {filteredFaqs.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-3">
              <AlertTriangle className="h-6 w-6 text-slate-400 mx-auto" aria-hidden="true" />
              <p className="text-sm font-semibold text-slate-900">
                No help articles matched “{searchQuery}”.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setActiveCategory('all');
                }}
                className="px-4 py-2 rounded-lg bg-indigo-950 text-white text-xs font-semibold cursor-pointer"
              >
                Reset Search &amp; Filters
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredFaqs.map((faq) => {
                const isOpen = openFaqId === faq.id;
                return (
                  <div
                    key={faq.id}
                    className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaqId(isOpen ? '' : faq.id)}
                      aria-expanded={isOpen}
                      className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <div className="space-y-1">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-violet-700">
                          {faq.categoryLabel}
                        </span>
                        <h3 className="text-sm sm:text-base font-bold text-slate-900">
                          {faq.question}
                        </h3>
                      </div>
                      {isOpen ? (
                        <ChevronUp className="h-4 w-4 text-slate-500 shrink-0" aria-hidden="true" />
                      ) : (
                        <ChevronDown
                          className="h-4 w-4 text-slate-500 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                    </button>

                    {isOpen && (
                      <div className="px-5 pb-5 pt-1 border-t border-slate-100 space-y-3">
                        <p className="text-sm text-slate-700 leading-relaxed">{faq.answer}</p>
                        {faq.actionLabel && faq.actionRoute && (
                          <button
                            type="button"
                            onClick={() => {
                              const targetRoute = faq.actionRoute;
                              if (!targetRoute) return;
                              onNavigate(
                                targetRoute === 'dashboard' && !user ? 'login' : targetRoute
                              );
                            }}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-violet-700 cursor-pointer"
                          >
                            <span>{faq.actionLabel}</span>
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Direct Links Footer Band */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-indigo-950 text-violet-300 flex items-center justify-center shrink-0">
              <Smartphone className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Want the Smart Streetlight Mobile Experience?
              </h2>
              <p className="text-xs text-slate-600">
                Install the app on Android or iOS for instant GPS reporting and live status alerts.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('mobile-app')}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-gradient-to-r from-blue-700 to-violet-700 text-white text-xs font-semibold cursor-pointer"
            >
              Open Mobile App
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
