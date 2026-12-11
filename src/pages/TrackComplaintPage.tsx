import { AlertCircle, ExternalLink, Lock, MapPin, Search, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { AuthUser, ComplaintRecord, TrackComplaintLookupStatus } from '../shared/types';
import { ComplaintProgressTracker } from '../components/ComplaintProgressTracker';
import type { AppRoute } from '../components/Navbar';
import { getStatusDescription, PriorityIndicator, StatusIndicator } from '../components/StatusBadge';
import { api } from '../lib/api';

interface TrackComplaintPageProps {
  user: AuthUser | null;
  initialQuery?: string;
  onNavigate: (route: AppRoute) => void;
  onRequireLogin: () => void;
}

export function TrackComplaintPage({
  user,
  initialQuery = '',
  onNavigate,
  onRequireLogin,
}: TrackComplaintPageProps) {
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<ComplaintRecord[]>([]);
  const [lookupStatus, setLookupStatus] = useState<TrackComplaintLookupStatus | null>(null);
  const [myComplaints, setMyComplaints] = useState<ComplaintRecord[]>([]);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user || user.role !== 'citizen') return;
    let active = true;

    api
      .getMyComplaints()
      .then((res) => {
        if (!active) return;
        setMyComplaints(res.complaints);
        if (!initialQuery && res.complaints.length > 0) {
          setResults([res.complaints[0]]);
          setLookupStatus('found');
        }
      })
      .catch(() => {
        // Handled on explicit search
      });

    return () => {
      active = false;
    };
  }, [user, initialQuery]);

  useEffect(() => {
    if (!user || user.role !== 'citizen' || !initialQuery.trim()) return;
    setQuery(initialQuery);
    setLoading(true);
    setSearched(true);
    api
      .trackMyComplaint(initialQuery.trim())
      .then((res) => {
        setResults(res.complaints);
        setLookupStatus(res.lookupStatus);
        setError(null);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Unable to track complaint.');
      })
      .finally(() => setLoading(false));
  }, [user, initialQuery]);

  if (!user || user.role !== 'citizen') {
    return (
      <div className="min-h-[calc(100vh-14rem)] bg-slate-50 py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-lg mx-auto bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-5">
          <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-blue-700 to-violet-700 text-white flex items-center justify-center mx-auto">
            <Lock className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">
            Sign in to Track Your Complaints
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            For privacy and account security, citizens can only inspect complaints associated with
            their own registered account.
          </p>
          <div className="pt-2 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={onRequireLogin}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-violet-600 hover:bg-violet-500 rounded-lg transition-colors cursor-pointer"
            >
              Citizen Login / Register
            </button>
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="px-5 py-2.5 text-sm font-semibold text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
            >
              Back to Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      setError('Please enter your Complaint ID.');
      return;
    }

    setLoading(true);
    setSearched(true);
    setError(null);
    try {
      const res = await api.trackMyComplaint(trimmed);
      setResults(res.complaints);
      setLookupStatus(res.lookupStatus);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to look up complaint.');
    } finally {
      setLoading(false);
    }
  };

  const isDeletedResult = searched && lookupStatus === 'deleted';

  return (
    <div className="min-h-[calc(100vh-14rem)] bg-slate-50 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-8">
        {/* Search Header */}
        <div className="bg-gradient-to-r from-blue-900 via-indigo-950 to-violet-950 text-white rounded-2xl p-6 sm:p-8 space-y-5">
          <div className="space-y-2">
            <p className="text-xs font-medium text-violet-300">Real-Time Status Lookup</p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Track Your Complaint
            </h1>
            <p className="text-sm text-blue-100/85 max-w-2xl">
              Enter your unique Complaint ID (e.g., CMP-2026-0001) to view live progress, target
              SLA window, and administrator remarks.
            </p>
          </div>

          <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search
                className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Enter Complaint ID (e.g., CMP-2026-0001)"
                aria-label="Complaint ID"
                className="w-full pl-10 pr-4 py-3 text-sm font-mono bg-white text-slate-900 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-400"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-3 text-sm font-semibold text-white bg-violet-600 hover:bg-violet-500 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {loading ? 'Searching...' : 'Track Status'}
            </button>
          </form>

          {myComplaints.length > 0 && (
            <div className="pt-2 flex flex-wrap items-center gap-2 text-xs">
              <span className="text-blue-200/80">Your recent submissions:</span>
              {myComplaints.slice(0, 5).map((item) => (
                <button
                  key={item.complaintId}
                  type="button"
                  onClick={() => {
                    setQuery(item.complaintId);
                    setResults([item]);
                    setLookupStatus('found');
                    setSearched(true);
                    setError(null);
                  }}
                  className="px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 text-violet-200 font-mono tabular-nums transition-colors cursor-pointer"
                >
                  {item.complaintId}
                </button>
              ))}
            </div>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl bg-red-50 border border-red-200 px-5 py-4 text-sm font-medium text-red-800"
          >
            {error}
          </div>
        )}

        {/* Status Legend (hidden when displaying a deleted complaint result) */}
        {!isDeletedResult && (
          <div className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1">
              <StatusIndicator status="PENDING" />
              <p className="text-xs text-slate-600">{getStatusDescription('PENDING')}</p>
            </div>
            <div className="space-y-1">
              <StatusIndicator status="IN PROGRESS" />
              <p className="text-xs text-slate-600">{getStatusDescription('IN PROGRESS')}</p>
            </div>
            <div className="space-y-1">
              <StatusIndicator status="RESOLVED" />
              <p className="text-xs text-slate-600">{getStatusDescription('RESOLVED')}</p>
            </div>
          </div>
        )}

        {/* Results */}
        {loading ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 space-y-4">
            <div className="h-6 w-48 bg-slate-100 rounded animate-pulse" />
            <div className="h-28 bg-slate-100 rounded-xl animate-pulse" />
          </div>
        ) : isDeletedResult ? (
          <div
            role="status"
            className="bg-white border border-red-200 rounded-2xl p-10 text-center space-y-4"
          >
            <div className="h-12 w-12 rounded-xl bg-red-50 border border-red-200 text-red-600 flex items-center justify-center mx-auto">
              <Trash2 className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="text-xl font-bold text-red-800">
              This Complaint Has Been Deleted by the Administrator.
            </h2>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              Complaint details and tracking status are no longer available for this Complaint ID.
              If the streetlight fault still exists, please submit a new complaint.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('register-complaint')}
              className="mt-2 inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-violet-600 hover:bg-violet-500 rounded-lg transition-colors cursor-pointer"
            >
              Submit New Complaint
            </button>
          </div>
        ) : results.length === 0 ? (
          <div
            role="status"
            className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3"
          >
            {searched && (
              <div className="h-11 w-11 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center mx-auto">
                <AlertCircle className="h-5 w-5" aria-hidden="true" />
              </div>
            )}
            <p className="text-lg font-semibold text-slate-900">
              {searched
                ? 'No Matching Complaint Found. Please check your Complaint ID.'
                : 'No complaints submitted yet'}
            </p>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              {searched
                ? 'Verify your Complaint ID and try again, or register a new streetlight fault report.'
                : 'Submit your first streetlight fault report to track repair progress.'}
            </p>
            <button
              type="button"
              onClick={() => onNavigate('register-complaint')}
              className="mt-2 inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-violet-600 hover:bg-violet-500 rounded-lg transition-colors cursor-pointer"
            >
              Register a Complaint
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {results.map((complaint) => {
              const mapsLink =
                complaint.latitude !== null && complaint.longitude !== null
                  ? `https://www.google.com/maps?q=${complaint.latitude},${complaint.longitude}`
                  : null;

              return (
                <article
                  key={complaint.complaintId}
                  className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-5 border-b border-slate-200">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono font-semibold text-blue-800 tabular-nums">
                          {complaint.complaintId}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          Pole {complaint.poleNumber}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{complaint.category}</span>
                        <span aria-hidden="true">·</span>
                        <PriorityIndicator priority={complaint.priority} />
                      </div>
                      <h2 className="text-xl font-bold text-slate-900">
                        {complaint.location}
                      </h2>
                    </div>

                    <div className="shrink-0">
                      <StatusIndicator status={complaint.status} />
                    </div>
                  </div>

                  {/* Visual 3-stage progress tracker */}
                  <ComplaintProgressTracker
                    status={complaint.status}
                    createdAt={complaint.createdAt}
                    updatedAt={complaint.updatedAt}
                  />

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <div className="lg:col-span-7 space-y-4">
                      <div>
                        <h3 className="text-xs font-semibold text-slate-500 mb-1">
                          Fault Description
                        </h3>
                        <p className="text-sm text-slate-800 leading-relaxed">
                          {complaint.description}
                        </p>
                      </div>

                      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-1">
                        <h3 className="text-xs font-semibold text-slate-700">
                          Administrator Remarks
                        </h3>
                        <p className="text-sm text-slate-800 leading-relaxed">
                          {complaint.adminRemarks
                            ? complaint.adminRemarks
                            : 'No administrator remarks added yet. Your report is queued for crew inspection.'}
                        </p>
                      </div>
                    </div>

                    <div className="lg:col-span-5 space-y-4">
                      <dl className="grid grid-cols-2 gap-3 text-xs border border-slate-200 rounded-xl p-4">
                        <div>
                          <dt className="text-slate-500">Registered Date</dt>
                          <dd className="mt-1 font-mono text-slate-900 tabular-nums">
                            {new Date(complaint.createdAt).toLocaleString()}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-slate-500">Last Updated</dt>
                          <dd className="mt-1 font-mono text-slate-900 tabular-nums">
                            {new Date(complaint.updatedAt).toLocaleString()}
                          </dd>
                        </div>
                        <div className="col-span-2 pt-2 border-t border-slate-100 flex items-center justify-between">
                          <dt className="text-slate-500">Target Response SLA</dt>
                          <dd className="font-mono font-semibold text-violet-700 tabular-nums">
                            Within {complaint.slaHours} hours
                          </dd>
                        </div>
                        <div className="col-span-2 pt-2 border-t border-slate-100">
                          <dt className="text-slate-500">Location & Coordinates</dt>
                          <dd className="mt-1 flex flex-wrap items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1 text-slate-800 font-mono tabular-nums">
                              <MapPin className="h-3.5 w-3.5 text-violet-600" aria-hidden="true" />
                              {complaint.latitude !== null && complaint.longitude !== null
                                ? `${complaint.latitude.toFixed(5)}, ${complaint.longitude.toFixed(5)}`
                                : 'Area description only'}
                            </span>
                            {mapsLink && (
                              <a
                                href={mapsLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:text-blue-600 underline underline-offset-2"
                              >
                                <span>Google Maps</span>
                                <ExternalLink className="h-3 w-3" aria-hidden="true" />
                              </a>
                            )}
                          </dd>
                        </div>
                      </dl>

                      {complaint.imageUrl && (
                        <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-100">
                          <img
                            src={complaint.imageUrl}
                            alt={`Submitted fault photo for pole ${complaint.poleNumber}`}
                            referrerPolicy="no-referrer"
                            className="w-full h-40 object-cover"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
