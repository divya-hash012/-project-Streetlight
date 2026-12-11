import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  History,
  ListChecks,
  MapPin,
  Save,
  Search,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  COMPLAINT_CATEGORIES,
  COMPLAINT_PRIORITIES,
  COMPLAINT_STATUSES,
  type AuthUser,
  type ComplaintPriority,
  type ComplaintRecord,
  type ComplaintStatus,
  type DeletionHistoryRecord,
  type StatsSummary,
} from '../shared/types';
import { InteractiveMapPicker } from '../components/InteractiveMapPicker';
import { PriorityIndicator, StatusIndicator } from '../components/StatusBadge';
import { api } from '../lib/api';

interface AdminDashboardPageProps {
  admin: AuthUser;
  onStatsUpdated: () => void;
}

function isSlaOverdue(complaint: ComplaintRecord): boolean {
  if (complaint.status === 'RESOLVED') return false;
  const elapsedHours = (Date.now() - new Date(complaint.createdAt).getTime()) / (1000 * 3600);
  return elapsedHours > complaint.slaHours;
}

export function AdminDashboardPage({ admin, onStatsUpdated }: AdminDashboardPageProps) {
  const [activeTab, setActiveTab] = useState<'active' | 'history'>('active');

  const [complaints, setComplaints] = useState<ComplaintRecord[]>([]);
  const [summary, setSummary] = useState<StatsSummary>({
    total: 0,
    pending: 0,
    inProgress: 0,
    resolved: 0,
  });
  const [categoryBreakdown, setCategoryBreakdown] = useState<
    Array<{ category: string; count: number }>
  >([]);

  const [deletionHistory, setDeletionHistory] = useState<DeletionHistoryRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historySearch, setHistorySearch] = useState('');

  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionBanner, setActionBanner] = useState<string | null>(null);

  const [selected, setSelected] = useState<ComplaintRecord | null>(null);
  const [editStatus, setEditStatus] = useState<ComplaintStatus>('PENDING');
  const [editPriority, setEditPriority] = useState<ComplaintPriority>('MEDIUM');
  const [editRemarks, setEditRemarks] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<ComplaintRecord | null>(null);
  const [deleteReason, setDeleteReason] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const loadComplaints = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getAdminComplaints({
        status: statusFilter !== 'ALL' ? statusFilter : undefined,
        category: categoryFilter !== 'ALL' ? categoryFilter : undefined,
        priority: priorityFilter !== 'ALL' ? priorityFilter : undefined,
        search: search.trim() || undefined,
      });
      setComplaints(res.complaints);
      setSummary(res.summary);
      setCategoryBreakdown(res.categoryBreakdown);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load complaints.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, categoryFilter, priorityFilter, search]);

  const loadDeletionHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const res = await api.getAdminDeletionHistory(historySearch.trim() || undefined);
      setDeletionHistory(res.history);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load deletion history.');
    } finally {
      setHistoryLoading(false);
    }
  }, [historySearch]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      loadComplaints();
    }, 150);
    return () => window.clearTimeout(timer);
  }, [loadComplaints]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      loadDeletionHistory();
    }, 150);
    return () => window.clearTimeout(timer);
  }, [loadDeletionHistory]);

  const handleSelectComplaint = (item: ComplaintRecord) => {
    setSelected(item);
    setEditStatus(item.status);
    setEditPriority(item.priority);
    setEditRemarks(item.adminRemarks);
    setSaveMessage(null);

    if (item.hasPhoto && !item.imageUrl) {
      api
        .getComplaintPhoto(item.complaintId)
        .then((photoUrl) => {
          if (!photoUrl) return;
          setSelected((prev) =>
            prev && prev.complaintId === item.complaintId ? { ...prev, imageUrl: photoUrl } : prev
          );
        })
        .catch(() => {});
    }
  };

  const openDeleteDialog = (item: ComplaintRecord) => {
    setDeleteTarget(item);
    setDeleteReason('');
    setDeleteError(null);
  };

  const handleConfirmDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deleteTarget) return;

    setDeleting(true);
    setDeleteError(null);
    try {
      const deletedId = deleteTarget.complaintId;
      const citizenName = deleteTarget.userName;
      await api.deleteAdminComplaint(deletedId, deleteReason);
      if (selected?.complaintId === deletedId) {
        setSelected(null);
      }
      setDeleteTarget(null);
      setDeleteReason('');
      setActionBanner(
        `Complaint ${deletedId} deleted. A deletion notification has been sent to ${citizenName} and logged in Deletion History.`
      );
      await Promise.all([loadComplaints(), loadDeletionHistory()]);
      onStatsUpdated();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Failed to delete complaint.');
    } finally {
      setDeleting(false);
    }
  };

  const handleSaveUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;

    setSaving(true);
    setSaveMessage(null);
    try {
      const res = await api.updateAdminComplaint(selected.complaintId, {
        status: editStatus,
        priority: editPriority,
        adminRemarks: editRemarks,
      });
      setSelected(res.complaint);
      setSaveMessage('Complaint status, priority, and remarks updated.');
      await loadComplaints();
      onStatsUpdated();
    } catch (err) {
      setSaveMessage(err instanceof Error ? err.message : 'Failed to save update.');
    } finally {
      setSaving(false);
    }
  };

  const handleExportCsv = () => {
    if (complaints.length === 0) return;
    const headers = [
      'Complaint ID',
      'Pole Number',
      'Category',
      'Priority',
      'SLA Hours',
      'Status',
      'Location',
      'Latitude',
      'Longitude',
      'Citizen Name',
      'Email',
      'Mobile',
      'Admin Remarks',
      'Created At',
      'Updated At',
    ];
    const escape = (val: unknown) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const rows = complaints.map((c) =>
      [
        c.complaintId,
        c.poleNumber,
        c.category,
        c.priority,
        c.slaHours,
        c.status,
        c.location,
        c.latitude ?? '',
        c.longitude ?? '',
        c.userName,
        c.email,
        c.mobile,
        c.adminRemarks,
        c.createdAt,
        c.updatedAt,
      ]
        .map(escape)
        .join(',')
    );
    const csv = [headers.map(escape).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `smart-streetlight-complaints-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-[calc(100vh-14rem)] bg-slate-50 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Admin Header */}
        <div className="bg-gradient-to-r from-blue-900 via-indigo-950 to-violet-950 text-white rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-medium text-violet-300">Municipal Operations Console</p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Streetlight Complaint Management
            </h1>
            <p className="text-xs text-blue-100/80">
              Signed in as {admin.fullName} <span aria-hidden="true">·</span> {admin.email}
            </p>
          </div>

          <div className="grid grid-cols-4 gap-4 sm:gap-6 text-left">
            <div>
              <p className="text-[11px] text-blue-200/75">Total</p>
              <p className="text-2xl font-bold text-white tabular-nums">{summary.total}</p>
            </div>
            <div>
              <p className="text-[11px] text-violet-300">Pending</p>
              <p className="text-2xl font-bold text-violet-300 tabular-nums">{summary.pending}</p>
            </div>
            <div>
              <p className="text-[11px] text-sky-300">In Progress</p>
              <p className="text-2xl font-bold text-sky-300 tabular-nums">{summary.inProgress}</p>
            </div>
            <div>
              <p className="text-[11px] text-emerald-300">Resolved</p>
              <p className="text-2xl font-bold text-emerald-300 tabular-nums">{summary.resolved}</p>
            </div>
          </div>
        </div>

        {actionBanner && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-5 py-3.5 text-xs sm:text-sm font-medium text-emerald-900 flex items-center justify-between gap-4">
            <span>{actionBanner}</span>
            <button
              type="button"
              onClick={() => setActionBanner(null)}
              className="text-xs font-semibold text-emerald-800 hover:underline cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Section Tabs: Active Complaints vs Deletion History */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveTab('active')}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                activeTab === 'active'
                  ? 'bg-white text-blue-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ListChecks className="h-4 w-4" aria-hidden="true" />
              <span>Active Complaints ({summary.total})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                activeTab === 'history'
                  ? 'bg-white text-violet-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <History className="h-4 w-4" aria-hidden="true" />
              <span>Deletion History ({deletionHistory.length})</span>
            </button>
          </div>
        </div>

        {activeTab === 'active' ? (
          <>
            {/* Smart Insights Breakdown */}
            {categoryBreakdown.length > 0 && (
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Smart Fault Category Insights
                  </h2>
                  <span className="text-xs text-slate-500 font-mono tabular-nums">
                    {summary.resolutionRate ?? 0}% resolution rate
                    {summary.avgResolutionHours !== null && summary.avgResolutionHours !== undefined
                      ? ` · Avg ${summary.avgResolutionHours}h fix time`
                      : ''}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {categoryBreakdown.map((entry) => {
                    const pct =
                      summary.total > 0 ? Math.round((entry.count / summary.total) * 100) : 0;
                    return (
                      <div key={entry.category} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-700 font-medium truncate">
                            {entry.category}
                          </span>
                          <span className="font-mono text-slate-600 tabular-nums">
                            {entry.count} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-blue-600 to-violet-600 rounded-full"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Filter & Search Bar */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
              <div className="relative flex-1 max-w-md">
                <Search
                  className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search Complaint ID, Pole No., Location, Citizen..."
                  aria-label="Search complaints"
                  className="w-full pl-10 pr-4 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-600"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  {['ALL', ...COMPLAINT_STATUSES].map((status) => (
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

                <select
                  value={priorityFilter}
                  onChange={(e) => setPriorityFilter(e.target.value)}
                  aria-label="Filter by priority"
                  className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-600"
                >
                  <option value="ALL">All Priorities</option>
                  {COMPLAINT_PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {p} Priority
                    </option>
                  ))}
                </select>

                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  aria-label="Filter by category"
                  className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-600"
                >
                  <option value="ALL">All Categories</option>
                  {COMPLAINT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={handleExportCsv}
                  disabled={complaints.length === 0}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 disabled:opacity-50 border border-blue-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Export CSV</span>
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl bg-red-50 border border-red-200 px-5 py-4 text-sm font-medium text-red-800"
              >
                {error}
              </div>
            )}

            {/* Main Workspace Split */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              <div
                className={`${
                  selected ? 'xl:col-span-7' : 'xl:col-span-12'
                } bg-white border border-slate-200 rounded-2xl overflow-hidden`}
              >
                {loading ? (
                  <div className="p-6 space-y-3">
                    {[1, 2, 3, 4].map((n) => (
                      <div key={n} className="h-12 bg-slate-100 rounded-lg animate-pulse" />
                    ))}
                  </div>
                ) : complaints.length === 0 ? (
                  <div className="p-12 text-center space-y-2">
                    <p className="text-lg font-semibold text-slate-900">
                      No complaints recorded yet
                    </p>
                    <p className="text-sm text-slate-500">
                      Citizen fault reports will appear here automatically sorted by safety priority.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                          <th className="py-3 px-4">ID</th>
                          <th className="py-3 px-4">Pole</th>
                          <th className="py-3 px-4">Fault & Location</th>
                          <th className="py-3 px-4">Priority</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {complaints.map((item) => {
                          const isSelected = selected?.complaintId === item.complaintId;
                          const overdue = isSlaOverdue(item);
                          return (
                            <tr
                              key={item.complaintId}
                              onClick={() => handleSelectComplaint(item)}
                              className={`cursor-pointer transition-colors ${
                                isSelected ? 'bg-violet-50/70' : 'hover:bg-slate-50'
                              }`}
                            >
                              <td className="py-3 px-4 font-mono text-xs font-semibold text-blue-800 tabular-nums whitespace-nowrap">
                                {item.complaintId}
                              </td>
                              <td className="py-3 px-4 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                                {item.poleNumber}
                              </td>
                              <td className="py-3 px-4 max-w-[220px]">
                                <p className="font-medium text-slate-900 truncate">
                                  {item.category}
                                </p>
                                <p className="text-xs text-slate-500 truncate">{item.location}</p>
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap">
                                <PriorityIndicator priority={item.priority} />
                                {overdue && (
                                  <span className="block text-[11px] font-semibold text-rose-700">
                                    Past {item.slaHours}h SLA
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap">
                                <StatusIndicator status={item.status} />
                              </td>
                              <td className="py-3 px-4 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleSelectComplaint(item);
                                    }}
                                    className="px-3 py-1.5 text-xs font-semibold text-blue-800 bg-blue-50 hover:bg-violet-600 hover:text-white rounded-md transition-colors cursor-pointer"
                                  >
                                    Manage
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      openDeleteDialog(item);
                                    }}
                                    aria-label={`Delete complaint ${item.complaintId}`}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-600 hover:text-white border border-red-200 rounded-md transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                    <span>Delete</span>
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Selected Complaint Inspection & Status Editor */}
              {selected && (
                <aside className="xl:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
                  <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-slate-500 font-mono tabular-nums">
                        <span className="font-semibold text-blue-800">{selected.complaintId}</span>
                        <span aria-hidden="true">·</span>
                        <span>Pole {selected.poleNumber}</span>
                        <span aria-hidden="true">·</span>
                        <span>{selected.slaHours}h SLA</span>
                      </div>
                      <h2 className="text-lg font-bold text-slate-900 mt-1">
                        {selected.location}
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelected(null)}
                      className="p-1.5 text-slate-400 hover:text-slate-800 rounded-lg"
                      aria-label="Close inspection panel"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="space-y-3 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-500">Category</span>
                      <span className="text-xs font-semibold text-slate-900">
                        {selected.category}
                      </span>
                    </div>
                    <div>
                      <span className="text-xs font-semibold text-slate-500 block mb-1">
                        Problem Description
                      </span>
                      <p className="text-xs text-slate-700 leading-relaxed bg-slate-50 border border-slate-200 rounded-lg p-3">
                        {selected.description}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 border border-slate-200 rounded-lg p-3">
                      <div>
                        <span className="text-slate-500 block">Reported By</span>
                        <span className="font-semibold text-slate-900">{selected.userName}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Mobile</span>
                        <span className="font-mono text-slate-900 tabular-nums">
                          {selected.mobile}
                        </span>
                      </div>
                      <div className="col-span-2">
                        <span className="text-slate-500 block">Email</span>
                        <span className="text-slate-900">{selected.email}</span>
                      </div>
                    </div>
                  </div>

                  {selected.imageUrl && (
                    <div className="space-y-1.5">
                      <span className="text-xs font-semibold text-slate-500 block">
                        Submitted Evidence Photo
                      </span>
                      <img
                        src={selected.imageUrl}
                        alt={`Fault evidence for ${selected.poleNumber}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-44 object-cover rounded-xl border border-slate-200"
                      />
                    </div>
                  )}

                  {selected.latitude !== null && selected.longitude !== null && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-500 inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-violet-600" aria-hidden="true" />
                          <span>GPS Location</span>
                        </span>
                        <a
                          href={`https://www.google.com/maps?q=${selected.latitude},${selected.longitude}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:text-blue-600 underline underline-offset-2"
                        >
                          <span>Open in Google Maps</span>
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      </div>
                      <InteractiveMapPicker
                        latitude={String(selected.latitude)}
                        longitude={String(selected.longitude)}
                        onChangeCoordinates={() => {}}
                        readOnly
                      />
                    </div>
                  )}

                  {/* Update Status & Priority Form */}
                  <form
                    onSubmit={handleSaveUpdate}
                    className="pt-4 border-t border-slate-200 space-y-4"
                  >
                    <div>
                      <span className="block text-xs font-semibold text-slate-700 mb-2">
                        Update Complaint Status
                      </span>
                      <div className="grid grid-cols-3 gap-2">
                        {COMPLAINT_STATUSES.map((st) => {
                          const active = editStatus === st;
                          return (
                            <button
                              key={st}
                              type="button"
                              onClick={() => setEditStatus(st)}
                              className={`px-2.5 py-2 text-[11px] font-semibold rounded-lg border transition-colors flex items-center justify-center gap-1 cursor-pointer ${
                                active
                                  ? 'bg-gradient-to-r from-blue-700 to-violet-700 text-white border-transparent'
                                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                              }`}
                            >
                              {st === 'PENDING' ? (
                                <Clock className="h-3 w-3" aria-hidden="true" />
                              ) : st === 'IN PROGRESS' ? (
                                <Wrench className="h-3 w-3" aria-hidden="true" />
                              ) : (
                                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                              )}
                              <span>{st}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="admin-priority"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Priority Override
                      </label>
                      <select
                        id="admin-priority"
                        value={editPriority}
                        onChange={(e) => setEditPriority(e.target.value as ComplaintPriority)}
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-600"
                      >
                        <option value="HIGH">HIGH (12h target SLA)</option>
                        <option value="MEDIUM">MEDIUM (24h target SLA)</option>
                        <option value="STANDARD">STANDARD (48h target SLA)</option>
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="admin-remarks"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Administrator Remarks
                      </label>
                      <textarea
                        id="admin-remarks"
                        rows={3}
                        value={editRemarks}
                        onChange={(e) => setEditRemarks(e.target.value)}
                        placeholder="Add technician dispatch notes, parts replaced, or resolution details..."
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-600"
                      />
                    </div>

                    {saveMessage && (
                      <p className="text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                        {saveMessage}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={saving}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-blue-700 to-violet-700 hover:from-blue-600 hover:to-violet-600 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                    >
                      <Save className="h-4 w-4" aria-hidden="true" />
                      <span>{saving ? 'Saving Update...' : 'Save Status & Remarks'}</span>
                    </button>

                    <div className="pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => openDeleteDialog(selected)}
                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 border border-red-200 rounded-lg transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Delete Complaint</span>
                      </button>
                    </div>
                  </form>
                </aside>
              )}
            </div>
          </>
        ) : (
          /* Deletion Audit History Tab */
          <section className="space-y-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Complaint Deletion History
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Permanent audit log of deleted complaints and deletion notifications sent to citizens.
                </p>
              </div>
              <div className="relative w-full sm:w-80">
                <Search
                  className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  placeholder="Search ID, Pole, Citizen, Reason..."
                  aria-label="Search deletion history"
                  className="w-full pl-10 pr-4 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-600"
                />
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              {historyLoading ? (
                <div className="p-6 space-y-3">
                  {[1, 2, 3].map((n) => (
                    <div key={n} className="h-12 bg-slate-100 rounded-lg animate-pulse" />
                  ))}
                </div>
              ) : deletionHistory.length === 0 ? (
                <div className="p-12 text-center space-y-2">
                  <p className="text-lg font-semibold text-slate-900">
                    No deleted complaints recorded
                  </p>
                  <p className="text-sm text-slate-500">
                    When you delete a complaint, the record and deletion reason appear here permanently.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                        <th className="py-3 px-4">Complaint ID</th>
                        <th className="py-3 px-4">Pole</th>
                        <th className="py-3 px-4">Fault & Location</th>
                        <th className="py-3 px-4">Citizen</th>
                        <th className="py-3 px-4">Prior Status</th>
                        <th className="py-3 px-4">Deletion Reason</th>
                        <th className="py-3 px-4">Deleted On</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {deletionHistory.map((item) => (
                        <tr key={item.historyId} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3.5 px-4 font-mono text-xs font-semibold text-blue-800 tabular-nums whitespace-nowrap">
                            {item.complaintId}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                            {item.poleNumber}
                          </td>
                          <td className="py-3.5 px-4 max-w-[200px]">
                            <p className="font-medium text-slate-900 truncate">{item.category}</p>
                            <p className="text-xs text-slate-500 truncate">{item.location}</p>
                          </td>
                          <td className="py-3.5 px-4 max-w-[180px]">
                            <p className="font-medium text-slate-900 truncate">{item.userName}</p>
                            <p className="text-xs text-slate-500 truncate">{item.email}</p>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <StatusIndicator status={item.previousStatus} />
                          </td>
                          <td className="py-3.5 px-4 max-w-[240px]">
                            <p className="text-xs text-slate-700">
                              {item.deletionReason || (
                                <span className="text-slate-400 italic">No reason provided</span>
                              )}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                            {new Date(item.deletedAt).toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        )}
      </div>

      {/* Delete Confirmation Modal with Optional Reason */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 space-y-5 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="h-10 w-10 rounded-xl bg-red-50 border border-red-200 flex items-center justify-center shrink-0">
                  <AlertTriangle className="h-5 w-5 text-red-600" aria-hidden="true" />
                </div>
                <div>
                  <h2 id="delete-modal-title" className="text-lg font-bold text-slate-900">
                    Confirm Complaint Deletion
                  </h2>
                  <p className="text-xs text-slate-500 font-mono mt-0.5">
                    {deleteTarget.complaintId} · Pole {deleteTarget.poleNumber}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
                aria-label="Cancel deletion"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs text-slate-700 space-y-1">
              <p>
                Are you sure you want to delete this complaint at{' '}
                <strong className="text-slate-900">{deleteTarget.location}</strong>?
              </p>
              <p className="text-slate-600">
                After confirmation, a deletion notification will be sent exclusively to{' '}
                <strong className="text-slate-900">{deleteTarget.userName}</strong> and this action
                will be logged in Deletion History.
              </p>
            </div>

            <form onSubmit={handleConfirmDelete} className="space-y-4">
              <div>
                <label
                  htmlFor="delete-reason"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Reason for Deletion (Optional)
                </label>
                <textarea
                  id="delete-reason"
                  rows={3}
                  maxLength={500}
                  value={deleteReason}
                  onChange={(e) => setDeleteReason(e.target.value)}
                  placeholder="e.g., Duplicate report, invalid pole number, issue resolved during routine patrol..."
                  className="w-full px-3.5 py-2.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                />
              </div>

              {deleteError && (
                <div
                  role="alert"
                  className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs font-medium text-red-800"
                >
                  {deleteError}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-1">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setDeleteTarget(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={deleting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{deleting ? 'Deleting...' : 'Confirm Delete'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
