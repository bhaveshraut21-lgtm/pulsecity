import React, { useMemo, useState } from 'react';
import { Flame, Layers, MapPin } from 'lucide-react';
import { usePulseCity } from '../context/PulseCityContext';
import { CityGoogleMap } from '../components/CityGoogleMap';
import { CIVIC_CATEGORIES, REPORT_STATUSES } from '../types/civic';
import type { CivicReport } from '../types/civic';
import { SeverityText, StatusIndicator } from '../components/CivicBadges';

interface CityMapPageProps {
  onOpenReport: (report: CivicReport) => void;
}

export function CityMapPage({ onOpenReport }: CityMapPageProps) {
  const { reports } = usePulseCity();
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [selected, setSelected] = useState<CivicReport | null>(null);

  const filtered = useMemo(() => {
    return reports.filter((r) => {
      if (categoryFilter !== 'ALL' && r.category !== categoryFilter) return false;
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      return true;
    });
  }, [reports, categoryFilter, statusFilter]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Wanadongri, Nagpur Civic Map
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Live Google Maps explorer for Wanadongri, Hingna Road, Nagpur, Maharashtra, India with satellite toggle and severity hotspots.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter map by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-800 dark:text-slate-200"
          >
            <option value="ALL">All Categories</option>
            {CIVIC_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter map by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-800 dark:text-slate-200"
          >
            <option value="ALL">All Statuses</option>
            {REPORT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowHeatmap((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors ${
              showHeatmap
                ? 'bg-orange-50 dark:bg-orange-950/40 border-orange-200 dark:border-orange-800 text-orange-700 dark:text-orange-300'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
            }`}
          >
            <Flame className="w-3.5 h-3.5" />
            {showHeatmap ? 'Hotspot Heatmap: On' : 'Hotspot Heatmap: Off'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-8 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs">
          <CityGoogleMap
            reports={filtered}
            heightClass="h-[540px]"
            showHeatmap={showHeatmap}
            showSearch={true}
            onSelectReport={(rep) => {
              setSelected(rep);
              onOpenReport(rep);
            }}
          />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5" />
              Showing {filtered.length} verified GPS coordinates
            </span>
            <span>
              Marker colors: Red = Critical · Orange = High · Amber = Medium · Blue = Low · Green = Resolved
            </span>
          </div>
        </div>

        <div className="xl:col-span-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs flex flex-col max-h-[600px]">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
            Mapped Incidents ({filtered.length})
          </h2>
          <div className="space-y-2.5 overflow-y-auto pr-1 flex-1">
            {filtered.map((rep) => (
              <button
                key={rep.id}
                type="button"
                onClick={() => onOpenReport(rep)}
                className={`w-full text-left p-3 rounded-xl border transition-colors ${
                  selected?.id === rep.id
                    ? 'border-blue-500 bg-blue-50/60 dark:bg-blue-950/30'
                    : 'border-slate-200 dark:border-slate-800 hover:border-blue-300 dark:hover:border-blue-700'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="font-mono">{rep.reportCode}</span>
                  <SeverityText severity={rep.severity} />
                </div>
                <div className="text-xs font-bold text-slate-900 dark:text-white mt-1 line-clamp-1">
                  {rep.title}
                </div>
                <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  <MapPin className="w-3 h-3 shrink-0" />
                  <span className="truncate">
                    {rep.locationName} ({rep.lat.toFixed(4)}, {rep.lng.toFixed(4)})
                  </span>
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px]">
                  <span className="text-slate-500 dark:text-slate-400">{rep.category}</span>
                  <StatusIndicator status={rep.status} />
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
