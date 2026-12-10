import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Cpu,
  Lightbulb,
  MapPin,
  Search,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import type { StatsSummary } from '../shared/types';
import type { AppRoute } from '../components/Navbar';
import { Streetlight3DViewer } from '../components/Streetlight3DViewer';

interface HomePageProps {
  stats: StatsSummary;
  statsLoading: boolean;
  onNavigate: (route: AppRoute) => void;
}

const HERO_IMG = '/src/assets/images/hero_smart_streetlight_1796746564163.jpg';
const AWARENESS_IMG = '/src/assets/images/awareness_safe_streets_1796746562660.jpg';
const TECHNICIAN_IMG = '/src/assets/images/technician_maintenance_1796746565666.jpg';

export function HomePage({ stats, statsLoading, onNavigate }: HomePageProps) {
  const [heroErr, setHeroErr] = useState(false);
  const [awarenessErr, setAwarenessErr] = useState(false);
  const [techErr, setTechErr] = useState(false);

  return (
    <div className="bg-white text-slate-900">
      {/* Hero Section */}
      <section className="relative bg-indigo-950 text-white overflow-hidden">
        {!heroErr ? (
          <img
            src={HERO_IMG}
            alt="Modern city avenue illuminated by smart LED streetlights at twilight"
            referrerPolicy="no-referrer"
            onError={() => setHeroErr(true)}
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-blue-950 via-indigo-950 to-violet-950" />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-indigo-950/95 via-blue-950/85 to-violet-950/55"
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-28 lg:py-32">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-2xl space-y-6"
          >
            <p className="text-sm font-semibold text-violet-300 tracking-wide">
              Municipal Street Lighting & Public Safety Portal
            </p>

            <h1
              className="font-bold tracking-tight text-white leading-[1.08]"
              style={{ fontSize: 'clamp(2.25rem, 4vw, 3.75rem)', textWrap: 'balance' }}
            >
              Keep every neighborhood street safely illuminated.
            </h1>

            <p className="text-base sm:text-lg text-blue-100 leading-relaxed max-w-xl">
              Smart Streetlight connects citizens directly with municipal electrical maintenance
              crews. Pinpoint faulty poles with GPS coordinates, automatic safety priority scoring,
              and live resolution tracking.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate('register-complaint')}
                className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-semibold text-white bg-violet-600 hover:bg-violet-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Lightbulb className="h-4 w-4" aria-hidden="true" />
                <span>Report a Fault</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('track-complaint')}
                className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-semibold text-white bg-blue-600/30 hover:bg-blue-600/50 border border-blue-300/40 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Search className="h-4 w-4" aria-hidden="true" />
                <span>Track Your Complaint</span>
              </button>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Live Complaint Metrics Strip */}
      <section aria-label="Live complaint statistics" className="bg-gradient-to-r from-blue-950 via-indigo-950 to-violet-950 border-t border-indigo-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
            <div className="space-y-1">
              <p className="text-xs font-medium text-blue-200">Total Complaints</p>
              <p className="text-3xl sm:text-4xl font-bold text-white tabular-nums">
                {statsLoading ? '—' : stats.total}
              </p>
              <p className="text-xs text-blue-200/70">
                {stats.resolutionRate !== undefined && stats.total > 0
                  ? `${stats.resolutionRate}% resolved overall`
                  : 'Logged across city wards'}
              </p>
            </div>

            <div className="space-y-1">
              <p className="text-xs font-medium text-violet-300 inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Pending</span>
              </p>
              <p className="text-3xl sm:text-4xl font-bold text-violet-300 tabular-nums">
                {statsLoading ? '—' : stats.pending}
              </p>
              <p className="text-xs text-blue-200/70">Awaiting inspection</p>
            </div>

            <div className="space-y-1">
              <p className="text-xs font-medium text-sky-300 inline-flex items-center gap-1.5">
                <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                <span>In Progress</span>
              </p>
              <p className="text-3xl sm:text-4xl font-bold text-sky-300 tabular-nums">
                {statsLoading ? '—' : stats.inProgress}
              </p>
              <p className="text-xs text-blue-200/70">Assigned to maintenance crews</p>
            </div>

            <div className="space-y-1">
              <p className="text-xs font-medium text-emerald-300 inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Resolved</span>
              </p>
              <p className="text-3xl sm:text-4xl font-bold text-emerald-300 tabular-nums">
                {statsLoading ? '—' : stats.resolved}
              </p>
              <p className="text-xs text-blue-200/70">
                {stats.avgResolutionHours !== null && stats.avgResolutionHours !== undefined
                  ? `Avg. ${stats.avgResolutionHours}h resolution`
                  : 'Repaired and verified lit'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive 3D Streetlight Monitor */}
      <section
        id="corridor-3d"
        className="py-16 sm:py-20 bg-white border-b border-slate-200"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-semibold text-violet-700">
              Interactive 3D Smart Grid Simulation
            </p>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
              Interactive 3D streetlight monitor
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Explore four illuminated 3D streetlights along the avenue. Drag to orbit or click any
              pole to inspect it up close.
            </p>
          </div>

          <Streetlight3DViewer />
        </div>
      </section>

      {/* How the Reporting Process & Smart Triage Work */}
      <section className="py-20 bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12 space-y-3">
            <p className="text-xs font-semibold text-violet-700">Intelligent Fault Workflow</p>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
              How smart reporting and dispatch work
            </h2>
            <p className="text-base text-slate-600 leading-relaxed">
              Every fault report combines automated safety prioritization, duplicate pole detection,
              and structured three-stage tracking so urgent hazards get fixed first.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <article className="bg-white border border-slate-200 rounded-xl p-6 sm:p-7 flex flex-col justify-between space-y-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-sm font-semibold text-blue-700 tabular-nums">
                    01. Locate & Check Pole
                  </span>
                  <MapPin className="h-5 w-5 text-violet-600" aria-hidden="true" />
                </div>
                <h3 className="text-xl font-semibold text-slate-900">
                  Duplicate check & GPS pin
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Enter the pole number to check automatically if an active repair ticket already
                  exists, capture GPS coordinates, and attach compressed photo evidence.
                </p>
              </div>
              <p className="text-xs text-slate-500 pt-3 border-t border-slate-100">
                Instant Complaint ID · Initial status PENDING
              </p>
            </article>

            <article className="bg-white border border-slate-200 rounded-xl p-6 sm:p-7 flex flex-col justify-between space-y-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-sm font-semibold text-blue-700 tabular-nums">
                    02. Smart Triage & SLA
                  </span>
                  <Cpu className="h-5 w-5 text-blue-600" aria-hidden="true" />
                </div>
                <h3 className="text-xl font-semibold text-slate-900">
                  Automated safety priority
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Electrical hazards, damaged poles, and school-zone outages are automatically
                  elevated to High Priority (12h target SLA) in the administrator dispatch queue.
                </p>
              </div>
              <p className="text-xs text-slate-500 pt-3 border-t border-slate-100">
                Status moves to IN PROGRESS · Live remarks
              </p>
            </article>

            <article className="bg-white border border-slate-200 rounded-xl p-6 sm:p-7 flex flex-col justify-between space-y-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-sm font-semibold text-blue-700 tabular-nums">
                    03. Track Resolution
                  </span>
                  <ShieldCheck className="h-5 w-5 text-emerald-600" aria-hidden="true" />
                </div>
                <h3 className="text-xl font-semibold text-slate-900">
                  Verified lighting restoration
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Look up your Complaint ID or pole number anytime from your citizen account to
                  verify completion notes, SLA progress, and timestamps.
                </p>
              </div>
              <p className="text-xs text-slate-500 pt-3 border-t border-slate-100">
                Status marked RESOLVED · Timestamped audit
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* About & Public Safety Awareness Section */}
      <section id="about-section" className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
          {/* Row 1: Safe Streets Awareness */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <div className="space-y-3">
                <p className="text-sm font-semibold text-violet-700">
                  Why Streetlight Maintenance Matters
                </p>
                <h2
                  className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900"
                  style={{ textWrap: 'balance' }}
                >
                  Well-lit streets protect pedestrians, drivers, and local neighborhoods.
                </h2>
              </div>

              <p className="text-base text-slate-600 leading-relaxed">
                A single dark intersection or flickering school-zone pole creates blind spots after
                sunset. Prompt civic reporting helps municipal teams respond before minor electrical
                faults escalate into extended corridor blackouts.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2">
                <div className="border border-slate-200 rounded-xl p-5 space-y-1.5">
                  <h3 className="text-base font-semibold text-slate-900">
                    Pedestrian & Traffic Safety
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Clear crosswalk illumination improves driver reaction times and reduces nighttime
                    roadway hazards.
                  </p>
                </div>

                <div className="border border-slate-200 rounded-xl p-5 space-y-1.5">
                  <h3 className="text-base font-semibold text-slate-900">
                    Neighborhood Security
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Consistent illumination along parks, transit stops, and residential walkways
                    deters vandalism and supports safe evening transit.
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[300px] rounded-xl overflow-hidden border border-slate-200 bg-indigo-950">
                {!awarenessErr ? (
                  <img
                    src={AWARENESS_IMG}
                    alt="Well-lit neighborhood crosswalk and pedestrian sidewalk under streetlights"
                    referrerPolicy="no-referrer"
                    onError={() => setAwarenessErr(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center text-white">
                    <Lightbulb className="h-10 w-10 text-violet-400 mb-3" />
                    <p className="font-semibold">Safe Illuminated Walkways</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Row 2: Field Maintenance & Energy Efficiency */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 order-2 lg:order-1">
              <div className="h-full min-h-[300px] rounded-xl overflow-hidden border border-slate-200 bg-indigo-950">
                {!techErr ? (
                  <img
                    src={TECHNICIAN_IMG}
                    alt="Municipal electrical technician inspecting a streetlight pole control panel at dusk"
                    referrerPolicy="no-referrer"
                    onError={() => setTechErr(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center text-white">
                    <Wrench className="h-10 w-10 text-violet-400 mb-3" />
                    <p className="font-semibold">Rapid Electrical Dispatch</p>
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-6 order-1 lg:order-2 flex flex-col justify-center space-y-6">
              <div className="space-y-3">
                <p className="text-sm font-semibold text-blue-700">
                  Energy Conservation & Accountability
                </p>
                <h2
                  className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900"
                  style={{ textWrap: 'balance' }}
                >
                  Preventing electrical waste and structural hazards across the grid.
                </h2>
              </div>

              <p className="text-base text-slate-600 leading-relaxed">
                Faulty photocells, damaged pole wiring, and flickering luminaires consume excess
                power and risk short circuits during rainstorms. Structured pole-level reporting
                helps maintenance units prioritize urgent electrical hazards first.
              </p>

              <div className="pt-2 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate('register-complaint')}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-600 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Submit a Fault Report</span>
                  <ArrowRight className="h-4 w-4 text-violet-200" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('register')}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-violet-700 border border-violet-300 hover:bg-violet-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Create Citizen Account</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
