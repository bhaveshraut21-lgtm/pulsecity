import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  CopyCheck,
  Search,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { usePulseCity } from '../context/PulseCityContext';
import {
  MUNICIPAL_DEPARTMENTS,
  REPORT_STATUSES,
  SEVERITY_LEVELS,
} from '../types/civic';
import type { CivicReport, ReportStatus, SeverityLevel } from '../types/civic';
import { ResilientCivicImage, SeverityText, StatusIndicator } from '../components/CivicBadges';

interface AdminPanelPageProps {
  onOpenReport: (report: CivicReport) => void;
}

export function AdminPanelPage({ onOpenReport }: AdminPanelPageProps) {
  const {
    isAdmin,
    reports,
    allUsers,
    adminUpdateReport,
    adminToggleUserRole,
  } = usePulseCity();

  const [activeTab, setActiveTab] = useState<'triage' | 'duplicates' | 'users'>('triage');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedReport, setSelectedReport] = useState<CivicReport | null>(null);

  const [editStatus, setEditStatus] = useState<ReportStatus>('Assigned');
  const [editSeverity, setEditSeverity] = useState<SeverityLevel>('High');
  const [editDepartment, setEditDepartment] = useState<string>(MUNICIPAL_DEPARTMENTS[0].name);
  const [adminComment, setAdminComment] = useState('');
  const [verifyAi, setVerifyAi] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const filteredReports = useMemo(() => {
    return reports.filter((r) => {
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          r.title.toLowerCase().includes(q) ||
          r.reportCode.toLowerCase().includes(q) ||
          r.neighborhood.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [reports, statusFilter, search]);

  const highSupportReports = useMemo(
    () => reports.filter((r) => r.supportCount > 1).sort((a, b) => b.supportCount - a.supportCount),
    [reports],
  );

  if (!isAdmin) {
    return (
      <div className="max-w-xl mx-auto bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center">
        <ShieldAlert className="w-10 h-10 text-rose-600 mx-auto mb-3" />
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          Administrator Access Required
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          This workspace is restricted to verified municipal administrators. Sign in with an administrator account via Profile.
        </p>
      </div>
    );
  }

  function openTriageDrawer(rep: CivicReport) {
    setSelectedReport(rep);
    setEditStatus(rep.status);
    setEditSeverity(rep.severity);
    setEditDepartment(rep.assignedDepartment || MUNICIPAL_DEPARTMENTS[0].name);
    setVerifyAi(rep.aiAnalysis?.verifiedByAdmin ?? true);
    setAdminComment('');
    setFeedback(null);
  }

  async function handleSaveTriage(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedReport) return;
    setSaving(true);
    setFeedback(null);
    try {
      await adminUpdateReport({
        report: selectedReport,
        newStatus: editStatus,
        severity: editSeverity,
        assignedDepartment: editDepartment,
        comment:
          adminComment.trim() ||
          `Status updated to ${editStatus} and routed to ${editDepartment}.`,
        verifyAi,
      });
      setFeedback(`Updated ${selectedReport.reportCode} to ${editStatus}. Citizen notified.`);
      setSelectedReport((prev) =>
        prev
          ? {
              ...prev,
              status: editStatus,
              severity: editSeverity,
              assignedDepartment: editDepartment,
            }
          : null,
      );
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400">
            <ShieldCheck className="w-4 h-4" />
            Municipal Operations & Role-Based Control
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
            Administrator Command Panel
          </h1>
        </div>

        <div className="flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setActiveTab('triage')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
              activeTab === 'triage'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Report Triage ({reports.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('duplicates')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
              activeTab === 'duplicates'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Consolidated Duplicates ({highSupportReports.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('users')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
              activeTab === 'users'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Users & Roles ({allUsers.length})
          </button>
        </div>
      </div>

      {activeTab === 'triage' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Reports Table */}
          <div className="xl:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search report ID, title, neighborhood..."
                  className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                />
              </div>
              <select
                aria-label="Filter admin queue by status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-800 dark:text-slate-200"
              >
                <option value="ALL">All Statuses</option>
                {REPORT_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2.5 max-h-[600px] overflow-y-auto pr-1">
              {filteredReports.map((rep) => (
                <div
                  key={rep.id}
                  onClick={() => openTriageDrawer(rep)}
                  className={`p-3.5 rounded-xl border cursor-pointer transition-colors ${
                    selectedReport?.id === rep.id
                      ? 'border-blue-500 bg-blue-50/60 dark:bg-blue-950/30'
                      : 'border-slate-200 dark:border-slate-800 hover:border-blue-300 dark:hover:border-blue-700'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="font-mono font-semibold text-blue-600 dark:text-blue-400">
                      {rep.reportCode} · Priority {rep.priorityScore}/100
                    </span>
                    <StatusIndicator status={rep.status} />
                  </div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white mt-1">
                    {rep.title}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>{rep.category}</span>
                    <span>·</span>
                    <SeverityText severity={rep.severity} />
                    <span>·</span>
                    <span>{rep.assignedDepartment}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Triage Action Workbench */}
          <div className="xl:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
            {!selectedReport ? (
              <div className="py-16 text-center text-xs text-slate-500 dark:text-slate-400">
                Select any civic report from the queue on the left to review uploaded photographs, verify AI triage, assign a department, or update resolution status.
              </div>
            ) : (
              <form onSubmit={handleSaveTriage} className="space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-mono text-blue-600 dark:text-blue-400">
                      {selectedReport.reportCode}
                    </div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      {selectedReport.title}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenReport(selectedReport)}
                    className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline shrink-0"
                  >
                    Full View
                  </button>
                </div>

                {selectedReport.imageUrls[0] && (
                  <ResilientCivicImage
                    src={selectedReport.imageUrls[0]}
                    alt={selectedReport.title}
                    category={selectedReport.category}
                    className="w-full h-40 object-cover rounded-xl"
                  />
                )}

                {selectedReport.aiAnalysis && (
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs space-y-1.5">
                    <div className="font-bold text-slate-900 dark:text-white">
                      AI Classification: {selectedReport.aiAnalysis.detectedCategory} (
                      {selectedReport.aiAnalysis.confidenceScore}% conf.)
                    </div>
                    <p className="text-slate-600 dark:text-slate-300">
                      {selectedReport.aiAnalysis.recommendedAction}
                    </p>
                    <label className="inline-flex items-center gap-2 pt-1 font-medium text-slate-700 dark:text-slate-200">
                      <input
                        type="checkbox"
                        checked={verifyAi}
                        onChange={(e) => setVerifyAi(e.target.checked)}
                        className="rounded border-slate-300"
                      />
                      Verify AI classification as accurate
                    </label>
                  </div>
                )}

                {feedback && (
                  <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 text-xs">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{feedback}</span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Resolution Status
                    </label>
                    <select
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value as ReportStatus)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
                    >
                      {REPORT_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Severity
                    </label>
                    <select
                      value={editSeverity}
                      onChange={(e) => setEditSeverity(e.target.value as SeverityLevel)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
                    >
                      {SEVERITY_LEVELS.map((sev) => (
                        <option key={sev} value={sev}>
                          {sev}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Assign Municipal Department
                  </label>
                  <select
                    value={editDepartment}
                    onChange={(e) => setEditDepartment(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
                  >
                    {MUNICIPAL_DEPARTMENTS.map((d) => (
                      <option key={d.id} value={d.name}>
                        {d.name} (SLA: {d.slaHours}h)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Administrative Comment (visible to citizen)
                  </label>
                  <textarea
                    rows={3}
                    value={adminComment}
                    onChange={(e) => setAdminComment(e.target.value)}
                    placeholder="Add inspection notes, dispatch crew reference, or resolution confirmation..."
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors"
                  >
                    {saving ? 'Updating...' : 'Save & Notify Citizen'}
                  </button>
                  {editStatus !== 'Resolved' && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={async () => {
                        setEditStatus('Resolved');
                        await adminUpdateReport({
                          report: selectedReport,
                          newStatus: 'Resolved',
                          severity: editSeverity,
                          assignedDepartment: editDepartment,
                          comment: adminComment.trim() || 'Issue verified resolved by municipal field crew.',
                          verifyAi,
                        });
                        setFeedback(`${selectedReport.reportCode} marked Resolved.`);
                      }}
                      className="py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors"
                    >
                      Mark Resolved
                    </button>
                  )}
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {activeTab === 'duplicates' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <CopyCheck className="w-4 h-4 text-orange-600" />
            Consolidated Community Endorsements & Duplicate Prevention
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Reports with multiple citizen supporters consolidated via duplicate detection.
          </p>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {highSupportReports.map((rep) => (
              <div
                key={rep.id}
                className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div>
                  <span className="font-mono text-blue-600 dark:text-blue-400 mr-2">
                    {rep.reportCode}
                  </span>
                  <span className="font-bold text-slate-900 dark:text-white">{rep.title}</span>
                  <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                    {rep.locationName} · {rep.neighborhood}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono font-semibold text-orange-600 dark:text-orange-400">
                    {rep.supportCount} supporters
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenReport(rep)}
                    className="text-blue-600 dark:text-blue-400 font-semibold hover:underline"
                  >
                    Inspect
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'users' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <Users className="w-4 h-4 text-blue-600" />
            Registered Users & Role Management
          </div>
          {allUsers.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No live Firestore user profiles loaded yet. Users appear here automatically once they sign in.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {allUsers.map((u) => (
                <div
                  key={u.uid}
                  className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-slate-900 dark:text-white">
                      {u.displayName} · <span className="font-normal text-slate-500">{u.email}</span>
                    </div>
                    <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                      Role: <span className="font-semibold">{u.role}</span> · Reports: {u.reportsCount}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      adminToggleUserRole(u, u.role === 'admin' ? 'citizen' : 'admin')
                    }
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 font-semibold"
                  >
                    {u.role === 'admin' ? 'Demote to Citizen' : 'Promote to Admin'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
