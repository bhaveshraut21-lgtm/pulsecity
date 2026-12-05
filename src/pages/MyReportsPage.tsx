import React, { useMemo, useState } from 'react';
import { MapPin, PlusCircle, Search } from 'lucide-react';
import { usePulseCity } from '../context/PulseCityContext';
import { CIVIC_CATEGORIES, REPORT_STATUSES } from '../types/civic';
import type { CivicReport, NavSection } from '../types/civic';
import {
  ReportProgressTimeline,
  ResilientCivicImage,
  SeverityText,
  StatusIndicator,
} from '../components/CivicBadges';

interface MyReportsPageProps {
  onOpenReport: (report: CivicReport) => void;
  onNavigate: (section: NavSection) => void;
}

export function MyReportsPage({ onOpenReport, onNavigate }: MyReportsPageProps) {
  const { reports, reportUpdates, firebaseUser, demoMode } = usePulseCity();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [scope, setScope] = useState<'MINE' | 'COMMUNITY'>('MINE');

  const myUid = firebaseUser?.uid || 'demo-citizen-1';

  const visibleReports = useMemo(() => {
    return reports.filter((r) => {
      if (scope === 'MINE' && r.userId !== myUid && !r.supporterIds.includes(myUid)) {
        return false;
      }
      if (categoryFilter !== 'ALL' && r.category !== categoryFilter) return false;
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const match =
          r.title.toLowerCase().includes(q) ||
          r.reportCode.toLowerCase().includes(q) ||
          r.locationName.toLowerCase().includes(q) ||
          r.category.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [reports, scope, myUid, categoryFilter, statusFilter, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">My Reports</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Track real-time resolution progress, municipal updates, and supported community issues.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('report')}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-xs transition-colors"
        >
          <PlusCircle className="w-4 h-4" />
          New Report
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <div className="flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800 w-fit">
          <button
            type="button"
            onClick={() => setScope('MINE')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
              scope === 'MINE'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            My Submissions & Followed
          </button>
          <button
            type="button"
            onClick={() => setScope('COMMUNITY')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
              scope === 'COMMUNITY'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            All City Reports ({reports.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, ID, location..."
              className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
            />
          </div>

          <select
            aria-label="Filter my reports by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-800 dark:text-slate-200"
          >
            <option value="ALL">All Categories</option>
            {CIVIC_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter my reports by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-800 dark:text-slate-200"
          >
            <option value="ALL">All Statuses</option>
            {REPORT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Reports List with Visual Progress Timeline */}
      {visibleReports.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-10 text-center">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            No matching reports found.
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {!firebaseUser && !demoMode
              ? 'Sign in or enable Demo Mode to view sample civic reports.'
              : 'Submit a new civic problem or switch to All City Reports to browse neighborhood issues.'}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('report')}
            className="mt-4 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold"
          >
            Report an Issue
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {visibleReports.map((rep) => {
            const latestAdminNote = [...reportUpdates]
              .filter((u) => u.reportId === rep.id && u.authorRole === 'admin')
              .pop();

            return (
              <div
                key={rep.id}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4"
              >
                <div className="flex flex-col md:flex-row gap-4 justify-between">
                  <div className="flex flex-col sm:flex-row gap-4">
                    <div className="w-full sm:w-36 h-28 rounded-xl overflow-hidden shrink-0">
                      <ResilientCivicImage
                        src={rep.imageUrls[0]}
                        alt={rep.title}
                        category={rep.category}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-mono text-blue-600 dark:text-blue-400">
                          {rep.reportCode}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{rep.category}</span>
                        <span aria-hidden="true">·</span>
                        <SeverityText severity={rep.severity} />
                        {rep.isDemo && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Sample Record</span>
                          </>
                        )}
                      </div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-white mt-1">
                        {rep.title}
                      </h3>
                      <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mt-1">
                        <MapPin className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {rep.locationName} · {rep.neighborhood}
                        </span>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
                        <StatusIndicator status={rep.status} />
                        <span aria-hidden="true">·</span>
                        <span>Dept: {rep.assignedDepartment}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{rep.supportCount} supporters</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex md:flex-col items-start md:items-end justify-between gap-2 shrink-0">
                    <span className="text-xs text-slate-400 font-mono">
                      {new Date(rep.createdAt).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenReport(rep)}
                      className="px-4 py-2 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/50 text-xs font-semibold transition-colors whitespace-nowrap"
                    >
                      Open Details
                    </button>
                  </div>
                </div>

                {/* Progress Timeline */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                  <ReportProgressTimeline status={rep.status} />
                </div>

                {latestAdminNote && (
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-700 dark:text-slate-300">
                    <span className="font-semibold text-slate-900 dark:text-white">
                      Latest Municipal Update ({latestAdminNote.authorName}):{' '}
                    </span>
                    {latestAdminNote.comment}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
