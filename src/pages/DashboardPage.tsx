import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Brain,
  CheckCircle2,
  Clock,
  FileText,
  HelpCircle,
  MapPin,
  PlusCircle,
} from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { usePulseCity } from '../context/PulseCityContext';
import { computeCityHealthScore } from '../lib/civicAnalytics';
import { HERO_SKYLINE_IMAGE } from '../data/demoData';
import { CityGoogleMap } from '../components/CityGoogleMap';
import { ResilientCivicImage, SeverityText, StatusIndicator } from '../components/CivicBadges';
import type { CivicReport, NavSection } from '../types/civic';

interface DashboardPageProps {
  onNavigate: (section: NavSection) => void;
  onOpenReport: (report: CivicReport) => void;
}

export function DashboardPage({ onNavigate, onOpenReport }: DashboardPageProps) {
  const { reports, aiInsights, demoMode, includeDemoWithLive, firebaseUser } = usePulseCity();
  const [trendMode, setTrendMode] = useState<'weekly' | 'monthly'>('weekly');
  const [dateRangeDays, setDateRangeDays] = useState<7 | 14 | 30>(30);
  const [showHealthFormula, setShowHealthFormula] = useState(false);

  const stats = useMemo(() => {
    const total = reports.length;
    const resolved = reports.filter((r) => r.status === 'Resolved').length;
    const pending = reports.filter(
      (r) => r.status !== 'Resolved' && r.status !== 'Rejected',
    ).length;
    const health = computeCityHealthScore(reports);
    return { total, resolved, pending, health };
  }, [reports]);

  const trendData = useMemo(() => {
    const now = Date.now();
    if (trendMode === 'weekly') {
      const buckets = dateRangeDays === 7 ? 7 : dateRangeDays === 14 ? 7 : 6;
      const stepDays = dateRangeDays === 7 ? 1 : dateRangeDays === 14 ? 2 : 5;
      const result = [];
      for (let i = buckets - 1; i >= 0; i--) {
        const end = now - i * stepDays * 86400000;
        const start = end - stepDays * 86400000;
        const label = new Date(end).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
        });
        const totalCount = reports.filter((r) => {
          const t = new Date(r.createdAt).getTime();
          return t >= start && t <= end;
        }).length;
        const resolvedCount = reports.filter((r) => {
          const t = new Date(r.updatedAt).getTime();
          return r.status === 'Resolved' && t >= start && t <= end;
        }).length;
        result.push({ label, submitted: totalCount, resolved: resolvedCount });
      }
      return result;
    }

    // Monthly comparison across last 4 weeks
    const weeks = [
      { label: 'Week 1', min: 21, max: 30 },
      { label: 'Week 2', min: 14, max: 21 },
      { label: 'Week 3', min: 7, max: 14 },
      { label: 'This Week', min: 0, max: 7 },
    ];
    return weeks.map((w) => {
      const submitted = reports.filter((r) => {
        const ageDays = (now - new Date(r.createdAt).getTime()) / 86400000;
        return ageDays >= w.min && ageDays < w.max;
      }).length;
      const resolved = reports.filter((r) => {
        const ageDays = (now - new Date(r.updatedAt).getTime()) / 86400000;
        return r.status === 'Resolved' && ageDays >= w.min && ageDays < w.max;
      }).length;
      return { label: w.label, submitted, resolved };
    });
  }, [reports, trendMode, dateRangeDays]);

  const recentReports = useMemo(() => {
    return [...reports]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 6);
  }, [reports]);

  return (
    <div className="space-y-6">
      {/* Top Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#0F2454] via-[#17397E] to-[#1D4ED8] text-white shadow-sm border border-blue-900/30">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center">
            {(!firebaseUser || demoMode || includeDemoWithLive) && (
              <div className="text-xs font-medium text-blue-200 mb-2">
                {!firebaseUser || demoMode
                  ? 'Demo Mode active · Viewing sample civic intelligence records'
                  : 'Live Firestore connected · Sample civic baseline included'}
              </div>
            )}
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-balance">
              A Smarter, Better, More Connected City
            </h1>
            <p className="mt-2.5 text-sm sm:text-base text-blue-100 max-w-xl leading-relaxed">
              Report problems, track progress and help build a smarter community together.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('report')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white text-[#0F2454] hover:bg-blue-50 font-semibold text-sm shadow-sm transition-colors whitespace-nowrap shrink-0"
              >
                <PlusCircle className="w-4 h-4" />
                Report an Issue
              </button>
              <button
                type="button"
                onClick={() => onNavigate('city-pulse')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-800/60 hover:bg-blue-800 text-white font-medium text-sm border border-blue-400/30 transition-colors whitespace-nowrap shrink-0"
              >
                Explore City Pulse
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className="lg:col-span-5 relative min-h-[190px] lg:min-h-[240px]">
            <img
              src={HERO_SKYLINE_IMAGE}
              alt="Modern municipal city plaza and smart transit corridor"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover lg:absolute inset-0"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#17397E] via-[#17397E]/30 to-transparent lg:block hidden" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0F2454]/80 via-transparent to-transparent lg:hidden" />
          </div>
        </div>
      </section>

      {/* Four Dynamic Statistic Cards (Soft Blue, Green, Orange, Purple) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Total Reports */}
        <div className="rounded-2xl bg-[#EEF5FF] dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/50 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-blue-800 dark:text-blue-300">
              Total Reports
            </span>
            <div className="w-9 h-9 rounded-xl bg-blue-600/10 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 text-3xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
            {stats.total}
          </div>
          <div className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
            Across {new Set(reports.map((r) => r.neighborhood)).size} neighborhoods
          </div>
        </div>

        {/* Resolved Issues (Soft Green) */}
        <div className="rounded-2xl bg-[#ECFDF3] dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/50 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
              Resolved Issues
            </span>
            <div className="w-9 h-9 rounded-xl bg-emerald-600/10 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 text-3xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
            {stats.resolved}
          </div>
          <div className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
            {stats.health.resolutionRatePercent}% completion rate · ~{stats.health.avgResolutionHours}h avg
          </div>
        </div>

        {/* Pending Issues (Soft Orange) */}
        <div className="rounded-2xl bg-[#FFF7ED] dark:bg-orange-950/30 border border-orange-100 dark:border-orange-900/50 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-orange-800 dark:text-orange-300">
              Pending Issues
            </span>
            <div className="w-9 h-9 rounded-xl bg-orange-600/10 dark:bg-orange-500/20 text-orange-700 dark:text-orange-300 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 text-3xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
            {stats.pending}
          </div>
          <div className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
            {stats.health.criticalPendingCount} high or critical priority active
          </div>
        </div>

        {/* City Health Score (Soft Purple) */}
        <div className="rounded-2xl bg-[#F5F3FF] dark:bg-violet-950/30 border border-violet-100 dark:border-violet-900/50 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setShowHealthFormula((v) => !v)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-violet-800 dark:text-violet-300 hover:underline"
            >
              <span>City Health Score</span>
              <HelpCircle className="w-3.5 h-3.5" />
            </button>
            <div className="w-9 h-9 rounded-xl bg-violet-600/10 dark:bg-violet-500/20 text-violet-700 dark:text-violet-300 flex items-center justify-center">
              <Activity className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="text-3xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
              {stats.health.score}
            </span>
            <span className="text-sm font-medium text-slate-500 dark:text-slate-400">/ 100</span>
          </div>
          <div className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
            {showHealthFormula
              ? stats.health.explanation
              : 'Live composite of resolution, priority backlog & speed'}
          </div>
        </div>
      </section>

      {/* A. Complaint Hotspots & B. Issue Trends */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* A. Complaint Hotspots */}
        <div className="xl:col-span-6 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Complaint Hotspots
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Wanadongri, Nagpur · Severity-coded Google Maps pins · Click any marker to inspect
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('map')}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
            >
              Open Full Map
            </button>
          </div>
          <CityGoogleMap
            reports={reports}
            heightClass="h-[320px]"
            showHeatmap={true}
            showSearch={false}
            onSelectReport={onOpenReport}
          />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>Red: Critical · Orange: High · Amber: Medium · Blue: Low · Green: Resolved</span>
            <button
              type="button"
              onClick={() => onNavigate('map')}
              className="font-semibold text-blue-600 dark:text-blue-400 hover:underline"
            >
              Explore Wanadongri Map
            </button>
          </div>
        </div>

        {/* B. Issue Trends */}
        <div className="xl:col-span-6 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Issue Trends
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Submitted vs. resolved reports over selected window
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setTrendMode('weekly')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                    trendMode === 'weekly'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Daily / Weekly
                </button>
                <button
                  type="button"
                  onClick={() => setTrendMode('monthly')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                    trendMode === 'monthly'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Monthly View
                </button>
              </div>
              {trendMode === 'weekly' && (
                <select
                  aria-label="Date range filter"
                  value={dateRangeDays}
                  onChange={(e) => setDateRangeDays(Number(e.target.value) as 7 | 14 | 30)}
                  className="text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-slate-700 dark:text-slate-200"
                >
                  <option value={7}>Last 7 days</option>
                  <option value={14}>Last 14 days</option>
                  <option value={30}>Last 30 days</option>
                </select>
              )}
            </div>
          </div>

          <div className="h-[320px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trendData} margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.6} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Line
                  type="monotone"
                  dataKey="submitted"
                  name="Total Submitted"
                  stroke="#2563EB"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#2563EB' }}
                  activeDot={{ r: 6 }}
                />
                <Line
                  type="monotone"
                  dataKey="resolved"
                  name="Resolved Issues"
                  stroke="#16A34A"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#16A34A' }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* C. AI Insights Summary */}
      <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Brain className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                AI Civic Insights
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Actionable patterns synthesized from real report clusters
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('ai-insights')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
          >
            Open AI Intelligence Hub
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {aiInsights.slice(0, 4).map((insight) => (
            <div
              key={insight.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4 flex flex-col justify-between"
            >
              <div>
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {insight.isPrediction ? 'Predictive Estimate' : 'Verified Pattern'} · {insight.category}
                </div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-1">
                  {insight.title}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 line-clamp-3 leading-relaxed">
                  {insight.summary}
                </p>
              </div>
              <div className="mt-3 pt-2.5 border-t border-slate-200/80 dark:border-slate-700/60 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span>{insight.affectedNeighborhoods.slice(0, 2).join(', ') || 'Citywide'}</span>
                <span className="font-mono tabular-nums">{insight.confidence}% conf.</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* D. Recent Reports */}
      <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Recent Reports
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Latest civic problem submissions with evidence photos, severity, and resolution progress
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('my-reports')}
            className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
          >
            View All Reports
          </button>
        </div>

        {recentReports.length === 0 ? (
          <div className="py-12 text-center">
            <AlertTriangle className="w-8 h-8 text-slate-400 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              No civic reports found yet.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('report')}
              className="mt-3 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold"
            >
              Submit First Report
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {recentReports.map((report) => (
              <button
                key={report.id}
                type="button"
                onClick={() => onOpenReport(report)}
                className="text-left group rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-300 dark:hover:border-blue-700 hover:shadow-sm transition-all overflow-hidden flex flex-col"
              >
                <div className="relative h-40 w-full overflow-hidden">
                  <ResilientCivicImage
                    src={report.imageUrls[0]}
                    alt={report.title}
                    category={report.category}
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                  />
                  {report.isDemo && (
                    <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-slate-900/80 text-white text-[10px] font-medium">
                      Sample Report
                    </span>
                  )}
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono">{report.reportCode}</span>
                      <SeverityText severity={report.severity} />
                    </div>
                    <h3 className="mt-1.5 text-sm font-bold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 line-clamp-2">
                      {report.title}
                    </h3>
                    <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">
                        {report.locationName} · {report.neighborhood}
                      </span>
                    </div>
                  </div>
                  <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
                    <span className="text-slate-500 dark:text-slate-400 truncate">
                      {report.category} ·{' '}
                      {new Date(report.createdAt).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                      })}
                    </span>
                    <StatusIndicator status={report.status} />
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
