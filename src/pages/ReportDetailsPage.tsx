import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Brain,
  Building2,
  Calendar,
  MapPin,
  MessageSquare,
  ThumbsUp,
  User,
} from 'lucide-react';
import { usePulseCity } from '../context/PulseCityContext';
import { CityGoogleMap } from '../components/CityGoogleMap';
import {
  ReportProgressTimeline,
  ResilientCivicImage,
  SeverityText,
  StatusIndicator,
} from '../components/CivicBadges';
import type { CivicReport } from '../types/civic';

interface ReportDetailsPageProps {
  report: CivicReport;
  onBack: () => void;
}

export function ReportDetailsPage({ report: initialReport, onBack }: ReportDetailsPageProps) {
  const { reports, reportUpdates, supportReport, firebaseUser } = usePulseCity();
  const [supporting, setSupporting] = useState(false);

  // Keep synced with live updates
  const report = useMemo(
    () => reports.find((r) => r.id === initialReport.id) || initialReport,
    [reports, initialReport],
  );

  const updates = useMemo(
    () =>
      reportUpdates
        .filter((u) => u.reportId === report.id)
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()),
    [reportUpdates, report.id],
  );

  const uid = firebaseUser?.uid || 'demo-citizen-1';
  const hasSupported = report.supporterIds.includes(uid);

  async function handleSupport() {
    if (hasSupported) return;
    setSupporting(true);
    try {
      await supportReport(report.id);
    } finally {
      setSupporting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-400"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>

        <button
          type="button"
          disabled={hasSupported || supporting || report.status === 'Resolved' || report.status === 'Rejected'}
          onClick={handleSupport}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-500 text-white text-xs font-semibold transition-colors"
        >
          <ThumbsUp className="w-3.5 h-3.5" />
          {hasSupported
            ? `Following / Supported (${report.supportCount})`
            : `Support & Follow Report (${report.supportCount})`}
        </button>
      </div>

      {/* Main Header Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm font-bold text-blue-600 dark:text-blue-400">
              {report.reportCode}
            </span>
            <span aria-hidden="true">·</span>
            <span>{report.category}</span>
            <span aria-hidden="true">·</span>
            <SeverityText severity={report.severity} />
            {report.isDemo && (
              <>
                <span aria-hidden="true">·</span>
                <span>Sample Demo Record</span>
              </>
            )}
          </div>
          <StatusIndicator status={report.status} />
        </div>

        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{report.title}</h1>
          <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {report.description}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
          <div className="flex items-start gap-2">
            <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
            <div>
              <span className="text-slate-400 block">Location</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {report.locationName} ({report.neighborhood})
              </span>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <Building2 className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
            <div>
              <span className="text-slate-400 block">Assigned Department</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {report.assignedDepartment}
              </span>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <Calendar className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
            <div>
              <span className="text-slate-400 block">Submitted</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200 font-mono">
                {new Date(report.createdAt).toLocaleString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <User className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
            <div>
              <span className="text-slate-400 block">Reporter & Priority</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {report.reporterName} ·{' '}
                <span className="font-mono">{report.priorityScore}/100</span>
              </span>
            </div>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
          <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-3">
            Resolution Progress
          </div>
          <ReportProgressTimeline status={report.status} />
        </div>
      </div>

      {/* Photos & Map */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Submitted Evidence Photographs
          </h2>
          {report.imageUrls.length === 0 ? (
            <ResilientCivicImage
              alt={report.title}
              category={report.category}
              className="w-full h-64 rounded-xl"
            />
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {report.imageUrls.map((url, idx) => (
                <ResilientCivicImage
                  key={idx}
                  src={url}
                  alt={`${report.title} evidence ${idx + 1}`}
                  category={report.category}
                  className="w-full h-64 object-cover rounded-xl"
                />
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Exact Incident Coordinates
            </h2>
            <span className="text-xs font-mono text-slate-500">
              {report.lat.toFixed(5)}, {report.lng.toFixed(5)}
            </span>
          </div>
          <CityGoogleMap
            reports={[report]}
            heightClass="h-64"
            showHeatmap={false}
            showSearch={false}
            center={[report.lat, report.lng]}
            zoom={15}
          />
        </div>
      </div>

      {/* Gemini AI Analysis Card */}
      {report.aiAnalysis && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-blue-200 dark:border-blue-900/60 p-6 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Brain className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                AI Civic Analysis Engine Assessment
              </h2>
            </div>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
              {report.aiAnalysis.verifiedByAdmin
                ? 'Verified by Administrator'
                : 'AI Triage Pending Admin Verification'}{' '}
              · {report.aiAnalysis.confidenceScore}% confidence
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50">
              <span className="text-slate-500 dark:text-slate-400 block">Detected Classification</span>
              <span className="text-sm font-bold text-slate-900 dark:text-white mt-0.5 block">
                {report.aiAnalysis.detectedCategory}
              </span>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50">
              <span className="text-slate-500 dark:text-slate-400 block">AI Priority Score</span>
              <span className="text-sm font-bold font-mono text-slate-900 dark:text-white mt-0.5 block">
                {report.aiAnalysis.priorityScore} / 100 ({report.aiAnalysis.severityLevel})
              </span>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50">
              <span className="text-slate-500 dark:text-slate-400 block">Suggested Department</span>
              <span className="text-sm font-bold text-slate-900 dark:text-white mt-0.5 block">
                {report.aiAnalysis.suggestedDepartment}
              </span>
            </div>
          </div>

          <div className="space-y-2 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
            <p>
              <span className="font-semibold text-slate-900 dark:text-white">Executive Summary: </span>
              {report.aiAnalysis.summary}
            </p>
            <p>
              <span className="font-semibold text-slate-900 dark:text-white">Community Impact: </span>
              {report.aiAnalysis.communityImpact}
            </p>
            <p>
              <span className="font-semibold text-slate-900 dark:text-white">Recommended Action: </span>
              {report.aiAnalysis.recommendedAction}
            </p>
            {report.aiAnalysis.imageObservation && (
              <p>
                <span className="font-semibold text-slate-900 dark:text-white">Visual Observation: </span>
                {report.aiAnalysis.imageObservation}
              </p>
            )}
            {report.aiAnalysis.keywords?.length > 0 && (
              <p className="text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Keywords: </span>
                {report.aiAnalysis.keywords.join(' · ')}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Status History & Administrator Comments */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Status History & Administrator Updates
          </h2>
        </div>

        {updates.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Initial submission logged. Municipal updates will appear here as staff review and assign this report.
          </p>
        ) : (
          <div className="space-y-3">
            {updates.map((upd) => (
              <div
                key={upd.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="font-semibold text-slate-900 dark:text-white">
                    {upd.authorName} ·{' '}
                    <span className="text-blue-600 dark:text-blue-400">
                      {upd.authorRole === 'admin' ? 'Municipal Administrator' : 'Citizen'}
                    </span>
                  </div>
                  <span className="font-mono text-slate-400">
                    {new Date(upd.createdAt).toLocaleString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <div className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300">
                  {upd.previousStatus ? `${upd.previousStatus} → ` : ''}
                  {upd.newStatus}
                  {upd.department ? ` · ${upd.department}` : ''}
                </div>
                <p className="mt-1.5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {upd.comment}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
