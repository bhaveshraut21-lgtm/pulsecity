import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, AlertTriangle, CheckCircle2, Clock, Filter, RotateCcw } from 'lucide-react';
import { usePulseCity } from '../context/PulseCityContext';
import { computeCityHealthScore } from '../lib/civicAnalytics';
import { CIVIC_CATEGORIES, REPORT_STATUSES, SEVERITY_LEVELS } from '../types/civic';
import type { CivicReport } from '../types/civic';
import { SeverityText, StatusIndicator } from '../components/CivicBadges';

interface CityPulsePageProps {
  onOpenReport: (report: CivicReport) => void;
}

const BAR_COLORS = ['#2563EB', '#16A34A', '#EA580C', '#7C3AED', '#0891B2', '#D97706'];

export function CityPulsePage({ onOpenReport }: CityPulsePageProps) {
  const { reports } = usePulseCity();

  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [severityFilter, setSeverityFilter] = useState<string>('ALL');
  const [neighborhoodFilter, setNeighborhoodFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [dateWindow, setDateWindow] = useState<'ALL' | '7' | '30'>('ALL');
  const [activityGranularity, setActivityGranularity] = useState<'weekly' | 'monthly'>('weekly');

  const neighborhoods = useMemo(
    () => Array.from(new Set(reports.map((r) => r.neighborhood))).sort(),
    [reports],
  );

  const filtered = useMemo(() => {
    const now = Date.now();
    return reports.filter((r) => {
      if (categoryFilter !== 'ALL' && r.category !== categoryFilter) return false;
      if (severityFilter !== 'ALL' && r.severity !== severityFilter) return false;
      if (neighborhoodFilter !== 'ALL' && r.neighborhood !== neighborhoodFilter) return false;
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      if (dateWindow !== 'ALL') {
        const ageDays = (now - new Date(r.createdAt).getTime()) / 86400000;
        if (ageDays > Number(dateWindow)) return false;
      }
      return true;
    });
  }, [reports, categoryFilter, severityFilter, neighborhoodFilter, statusFilter, dateWindow]);

  const metrics = useMemo(() => {
    const total = filtered.length;
    const resolved = filtered.filter((r) => r.status === 'Resolved').length;
    const pending = filtered.filter(
      (r) => r.status !== 'Resolved' && r.status !== 'Rejected',
    ).length;
    const highPriority = filtered.filter(
      (r) =>
        (r.severity === 'High' || r.severity === 'Critical' || r.priorityScore >= 75) &&
        r.status !== 'Resolved',
    ).length;
    const health = computeCityHealthScore(filtered);
    return { total, resolved, pending, highPriority, health };
  }, [filtered]);

  const neighborhoodData = useMemo(() => {
    const counts: Record<string, { name: string; total: number; resolved: number; active: number }> =
      {};
    for (const r of filtered) {
      if (!counts[r.neighborhood]) {
        counts[r.neighborhood] = { name: r.neighborhood, total: 0, resolved: 0, active: 0 };
      }
      counts[r.neighborhood].total += 1;
      if (r.status === 'Resolved') counts[r.neighborhood].resolved += 1;
      else if (r.status !== 'Rejected') counts[r.neighborhood].active += 1;
    }
    return Object.values(counts).sort((a, b) => b.total - a.total).slice(0, 7);
  }, [filtered]);

  const categoryData = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const r of filtered) {
      counts[r.category] = (counts[r.category] || 0) + 1;
    }
    return Object.entries(counts)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 7);
  }, [filtered]);

  const activitySeries = useMemo(() => {
    const now = Date.now();
    if (activityGranularity === 'weekly') {
      const days = ['6d ago', '5d ago', '4d ago', '3d ago', '2d ago', 'Yesterday', 'Today'];
      return days.map((label, idx) => {
        const dayOffset = 6 - idx;
        const start = now - (dayOffset + 1) * 86400000;
        const end = now - dayOffset * 86400000;
        return {
          label,
          reported: filtered.filter((r) => {
            const t = new Date(r.createdAt).getTime();
            return t >= start && t < end;
          }).length,
          resolved: filtered.filter((r) => {
            const t = new Date(r.updatedAt).getTime();
            return r.status === 'Resolved' && t >= start && t < end;
          }).length,
        };
      });
    }

    const weeks = [
      { label: 'Week 1 (22-30d)', min: 21, max: 30 },
      { label: 'Week 2 (15-21d)', min: 14, max: 21 },
      { label: 'Week 3 (8-14d)', min: 7, max: 14 },
      { label: 'Current Week', min: 0, max: 7 },
    ];
    return weeks.map((w) => ({
      label: w.label,
      reported: filtered.filter((r) => {
        const d = (now - new Date(r.createdAt).getTime()) / 86400000;
        return d >= w.min && d < w.max;
      }).length,
      resolved: filtered.filter((r) => {
        const d = (now - new Date(r.updatedAt).getTime()) / 86400000;
        return r.status === 'Resolved' && d >= w.min && d < w.max;
      }).length,
    }));
  }, [filtered, activityGranularity]);

  function resetFilters() {
    setCategoryFilter('ALL');
    setSeverityFilter('ALL');
    setNeighborhoodFilter('ALL');
    setStatusFilter('ALL');
    setDateWindow('ALL');
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">City Pulse</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Real-time municipal operational intelligence, neighborhood workload, and resolution performance.
          </p>
        </div>
        <button
          type="button"
          onClick={resetFilters}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset Filters
        </button>
      </div>

      {/* Multi-Filter Control Strip */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 mb-3">
          <Filter className="w-3.5 h-3.5 text-blue-600" />
          Filter City Pulse Metrics
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <select
            aria-label="Filter by date"
            value={dateWindow}
            onChange={(e) => setDateWindow(e.target.value as 'ALL' | '7' | '30')}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-800 dark:text-slate-200"
          >
            <option value="ALL">All Dates</option>
            <option value="7">Last 7 Days</option>
            <option value="30">Last 30 Days</option>
          </select>

          <select
            aria-label="Filter by category"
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
            aria-label="Filter by severity"
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-800 dark:text-slate-200"
          >
            <option value="ALL">All Severities</option>
            {SEVERITY_LEVELS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by neighborhood"
            value={neighborhoodFilter}
            onChange={(e) => setNeighborhoodFilter(e.target.value)}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-800 dark:text-slate-200"
          >
            <option value="ALL">All Neighborhoods</option>
            {neighborhoods.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by status"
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
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <div className="rounded-2xl bg-[#EEF5FF] dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/50 p-4">
          <span className="text-xs font-semibold text-blue-800 dark:text-blue-300">
            Filtered Complaints
          </span>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {metrics.total}
          </div>
        </div>
        <div className="rounded-2xl bg-[#ECFDF3] dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/50 p-4">
          <span className="text-xs font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" /> Resolved
          </span>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {metrics.resolved}
          </div>
        </div>
        <div className="rounded-2xl bg-[#FFF7ED] dark:bg-orange-950/30 border border-orange-100 dark:border-orange-900/50 p-4">
          <span className="text-xs font-semibold text-orange-800 dark:text-orange-300 flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" /> Pending
          </span>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {metrics.pending}
          </div>
        </div>
        <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-100 dark:border-rose-900/50 p-4">
          <span className="text-xs font-semibold text-rose-800 dark:text-rose-300 flex items-center gap-1">
            <AlertTriangle className="w-3.5 h-3.5" /> High Priority
          </span>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {metrics.highPriority}
          </div>
        </div>
        <div className="rounded-2xl bg-[#F5F3FF] dark:bg-violet-950/30 border border-violet-100 dark:border-violet-900/50 p-4">
          <span className="text-xs font-semibold text-violet-800 dark:text-violet-300 flex items-center gap-1">
            <Activity className="w-3.5 h-3.5" /> Resolution Performance
          </span>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {metrics.health.resolutionRatePercent}%
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Most Affected Neighborhoods */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Most Affected Neighborhoods
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Active vs. resolved complaint distribution across neighborhoods
          </p>
          <div className="h-[290px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={neighborhoodData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.6} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="active" name="Active Issues" fill="#EA580C" radius={[6, 6, 0, 0]} />
                <Bar dataKey="resolved" name="Resolved Issues" fill="#16A34A" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Most Frequently Reported Categories */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Most Frequently Reported Categories
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Volume of civic problems by municipal service category
          </p>
          <div className="h-[290px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={categoryData}
                layout="vertical"
                margin={{ top: 4, right: 20, left: 28, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.6} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis
                  dataKey="name"
                  type="category"
                  width={130}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                />
                <Tooltip />
                <Bar dataKey="count" name="Reports" radius={[0, 6, 6, 0]}>
                  {categoryData.map((_, idx) => (
                    <Cell key={idx} fill={BAR_COLORS[idx % BAR_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Weekly vs Monthly Activity */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              City Activity & Resolution Throughput
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Toggle between 7-day daily pulse and 4-week monthly throughput
            </p>
          </div>
          <div className="flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setActivityGranularity('weekly')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium ${
                activityGranularity === 'weekly'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Weekly Activity
            </button>
            <button
              type="button"
              onClick={() => setActivityGranularity('monthly')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium ${
                activityGranularity === 'monthly'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Monthly Activity
            </button>
          </div>
        </div>
        <div className="h-[260px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={activitySeries} margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.6} />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Line
                type="monotone"
                dataKey="reported"
                name="Reported Issues"
                stroke="#2563EB"
                strokeWidth={2.5}
              />
              <Line
                type="monotone"
                dataKey="resolved"
                name="Resolved Issues"
                stroke="#16A34A"
                strokeWidth={2.5}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Filtered High-Priority Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs overflow-x-auto">
        <h2 className="text-base font-bold text-slate-900 dark:text-white mb-3">
          Matching Civic Reports ({filtered.length})
        </h2>
        <table className="w-full text-left border-collapse min-w-[680px]">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              <th className="py-2.5 pr-3">ID</th>
              <th className="py-2.5 pr-3">Title & Location</th>
              <th className="py-2.5 pr-3">Category</th>
              <th className="py-2.5 pr-3">Severity</th>
              <th className="py-2.5 pr-3 text-right">Priority</th>
              <th className="py-2.5 pl-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
            {filtered.map((rep) => (
              <tr
                key={rep.id}
                onClick={() => onOpenReport(rep)}
                className="hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition-colors"
              >
                <td className="py-3 pr-3 font-mono text-blue-600 dark:text-blue-400 whitespace-nowrap">
                  {rep.reportCode}
                </td>
                <td className="py-3 pr-3">
                  <div className="font-semibold text-slate-900 dark:text-white">{rep.title}</div>
                  <div className="text-slate-500 dark:text-slate-400">
                    {rep.locationName} · {rep.neighborhood}
                  </div>
                </td>
                <td className="py-3 pr-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                  {rep.category}
                </td>
                <td className="py-3 pr-3 whitespace-nowrap">
                  <SeverityText severity={rep.severity} />
                </td>
                <td className="py-3 pr-3 text-right font-mono tabular-nums text-slate-900 dark:text-white">
                  {rep.priorityScore}/100
                </td>
                <td className="py-3 pl-3 whitespace-nowrap">
                  <StatusIndicator status={rep.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
