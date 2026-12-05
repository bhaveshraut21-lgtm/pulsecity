import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Brain,
  Building2,
  Compass,
  Loader2,
  MapPin,
  RefreshCw,
  ShieldAlert,
  TrendingUp,
  Users,
} from 'lucide-react';
import { usePulseCity } from '../context/PulseCityContext';
import type { AIInsightItem, CivicReport } from '../types/civic';

interface AIInsightsPageProps {
  onOpenReport: (report: CivicReport) => void;
}

const INSIGHT_META: Record<
  AIInsightItem['insightType'],
  { label: string; icon: React.ComponentType<{ className?: string }>; accent: string }
> = {
  trend: {
    label: 'Trend Detection',
    icon: TrendingUp,
    accent: 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50',
  },
  hotspot: {
    label: 'Hotspot Intelligence',
    icon: MapPin,
    accent: 'text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-950/50',
  },
  priority: {
    label: 'Priority Recommendation',
    icon: ShieldAlert,
    accent: 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50',
  },
  impact: {
    label: 'Community Impact',
    icon: Users,
    accent: 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50',
  },
  department: {
    label: 'Department Routing',
    icon: Building2,
    accent: 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/50',
  },
  prediction: {
    label: 'Predictive Estimate (Forecast)',
    icon: Compass,
    accent: 'text-violet-600 dark:text-violet-400 bg-violet-50 dark:bg-violet-950/50',
  },
};

export function AIInsightsPage({ onOpenReport }: AIInsightsPageProps) {
  const { reports, aiInsights, saveAiInsights } = usePulseCity();
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [executiveBrief, setExecutiveBrief] = useState<string | null>(null);
  const [activeTypeFilter, setActiveTypeFilter] = useState<string>('ALL');

  const filteredInsights = useMemo(() => {
    if (activeTypeFilter === 'ALL') return aiInsights;
    if (activeTypeFilter === 'FACTS') return aiInsights.filter((i) => !i.isPrediction);
    if (activeTypeFilter === 'PREDICTIONS') return aiInsights.filter((i) => i.isPrediction);
    return aiInsights.filter((i) => i.insightType === activeTypeFilter);
  }, [aiInsights, activeTypeFilter]);

  async function runGeminiSynthesis() {
    if (reports.length === 0) {
      setError('At least one civic report is needed to synthesize city insights.');
      return;
    }
    setGenerating(true);
    setError(null);
    try {
      const resp = await fetch('/api/ai/city-insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reports }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Failed to generate AI city insights.');
      }
      setExecutiveBrief(data.executiveBrief || null);
      if (Array.isArray(data.insights) && data.insights.length > 0) {
        await saveAiInsights(data.insights);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach Gemini AI insights service.');
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            AI Civic Intelligence Hub
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Explainable patterns, hotspot clustering, and clearly separated predictive risk forecasts grounded in actual reports.
          </p>
        </div>
        <button
          type="button"
          onClick={runGeminiSynthesis}
          disabled={generating}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold shadow-xs transition-colors whitespace-nowrap shrink-0"
        >
          {generating ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Synthesizing {reports.length} Reports...
            </>
          ) : (
            <>
              <RefreshCw className="w-4 h-4" />
              Run Fresh Gemini AI Synthesis
            </>
          )}
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {executiveBrief && (
        <div className="rounded-2xl bg-gradient-to-r from-[#EEF5FF] to-[#F5F3FF] dark:from-blue-950/40 dark:to-violet-950/30 border border-blue-200 dark:border-blue-900/50 p-5">
          <div className="flex items-center gap-2 text-xs font-bold text-blue-800 dark:text-blue-300 mb-1.5">
            <Brain className="w-4 h-4" />
            Executive Intelligence Brief (Synthesized from {reports.length} Reports)
          </div>
          <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
            {executiveBrief}
          </p>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 w-fit">
        {[
          { id: 'ALL', label: 'All Insights' },
          { id: 'FACTS', label: 'Verified Data Facts' },
          { id: 'PREDICTIONS', label: 'Predictive Estimates' },
          { id: 'hotspot', label: 'Hotspots' },
          { id: 'priority', label: 'Priority' },
          { id: 'department', label: 'Departments' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTypeFilter(tab.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              activeTypeFilter === tab.id
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Insight Cards Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {filteredInsights.map((insight) => {
          const meta = INSIGHT_META[insight.insightType] || INSIGHT_META.trend;
          const Icon = meta.icon;
          const linkedReports = reports.filter((r) =>
            insight.relatedReportCodes.includes(r.reportCode),
          );

          return (
            <div
              key={insight.id}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs flex flex-col justify-between space-y-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${meta.accent}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {meta.label}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {insight.isPrediction
                          ? 'Forecast Estimate (Not Confirmed Fact)'
                          : 'Verified From Reported Records'}{' '}
                        · {insight.category}
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {insight.confidence}% confidence
                  </span>
                </div>

                <h3 className="mt-3 text-base font-bold text-slate-900 dark:text-white">
                  {insight.title}
                </h3>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {insight.summary}
                </p>

                {insight.recommendation && (
                  <div className="mt-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 text-xs text-slate-700 dark:text-slate-300">
                    <span className="font-semibold text-slate-900 dark:text-white">
                      Recommended Action:{' '}
                    </span>
                    {insight.recommendation}
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="font-semibold">Neighborhoods: </span>
                  {insight.affectedNeighborhoods.join(', ') || 'Citywide'}
                </div>
                {linkedReports.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      Evidence Reports:
                    </span>
                    {linkedReports.map((rep) => (
                      <button
                        key={rep.id}
                        type="button"
                        onClick={() => onOpenReport(rep)}
                        className="text-xs font-mono text-blue-600 dark:text-blue-400 hover:underline bg-blue-50 dark:bg-blue-950/40 px-2 py-0.5 rounded-md"
                      >
                        {rep.reportCode}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
