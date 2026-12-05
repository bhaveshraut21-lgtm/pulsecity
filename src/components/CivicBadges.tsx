import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileCheck2,
  ImageOff,
  UserCheck,
  Wrench,
  XCircle,
} from 'lucide-react';
import type { ReportStatus, SeverityLevel } from '../types/civic';
import { REPORT_STATUSES } from '../types/civic';

export function SeverityText({ severity }: { severity: SeverityLevel }) {
  const styles: Record<SeverityLevel, string> = {
    Critical: 'text-rose-700 dark:text-rose-400 font-semibold',
    High: 'text-orange-700 dark:text-orange-400 font-semibold',
    Medium: 'text-amber-700 dark:text-amber-400 font-medium',
    Low: 'text-blue-700 dark:text-blue-400 font-medium',
  };
  return <span className={`text-xs ${styles[severity]}`}>{severity} Severity</span>;
}

export function StatusIndicator({ status }: { status: ReportStatus }) {
  const map: Record<
    ReportStatus,
    { color: string; icon: React.ComponentType<{ className?: string }> }
  > = {
    Submitted: { color: 'text-slate-700 dark:text-slate-300', icon: Clock },
    'Under Review': { color: 'text-indigo-700 dark:text-indigo-400', icon: FileCheck2 },
    Assigned: { color: 'text-blue-700 dark:text-blue-400', icon: UserCheck },
    'In Progress': { color: 'text-amber-700 dark:text-amber-400', icon: Wrench },
    Resolved: { color: 'text-emerald-700 dark:text-emerald-400', icon: CheckCircle2 },
    Rejected: { color: 'text-rose-700 dark:text-rose-400', icon: XCircle },
  };
  const cfg = map[status] || map.Submitted;
  const Icon = cfg.icon;
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${cfg.color}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{status}</span>
    </span>
  );
}

export function ResilientCivicImage({
  src,
  alt,
  className = 'w-full h-44 object-cover',
  category = 'Civic Report',
}: {
  src?: string;
  alt: string;
  className?: string;
  category?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`${className} bg-gradient-to-br from-slate-100 via-blue-50 to-slate-200 dark:from-slate-800 dark:via-slate-800 dark:to-slate-900 flex flex-col items-center justify-center p-4 text-center border border-slate-200 dark:border-slate-700`}
      >
        <ImageOff className="w-6 h-6 text-slate-400 dark:text-slate-500 mb-1.5" />
        <span className="text-xs font-medium text-slate-600 dark:text-slate-300">{category}</span>
        <span className="text-[11px] text-slate-400 dark:text-slate-500">No field photo attached</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

const TIMELINE_STEPS: ReportStatus[] = [
  'Submitted',
  'Under Review',
  'Assigned',
  'In Progress',
  'Resolved',
];

export function ReportProgressTimeline({ status }: { status: ReportStatus }) {
  if (status === 'Rejected') {
    return (
      <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-medium">
        <AlertCircle className="w-4 h-4 shrink-0" />
        <span>This report was closed as Rejected after municipal review.</span>
      </div>
    );
  }

  const currentIndex = Math.max(0, TIMELINE_STEPS.indexOf(status));

  return (
    <div className="w-full overflow-x-auto pb-1">
      <div className="flex items-center justify-between min-w-[460px] gap-2">
        {TIMELINE_STEPS.map((step, idx) => {
          const completed = idx <= currentIndex;
          const isCurrent = idx === currentIndex;
          return (
            <React.Fragment key={step}>
              <div className="flex flex-col items-center gap-1.5 min-w-[78px]">
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold border transition-colors ${
                    completed
                      ? isCurrent
                        ? 'bg-blue-600 border-blue-600 text-white'
                        : 'bg-emerald-600 border-emerald-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400'
                  }`}
                >
                  {completed && !isCurrent ? '✓' : idx + 1}
                </div>
                <span
                  className={`text-[11px] text-center whitespace-nowrap ${
                    completed
                      ? 'font-semibold text-slate-900 dark:text-slate-100'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {step}
                </span>
              </div>
              {idx < TIMELINE_STEPS.length - 1 && (
                <div
                  className={`flex-1 h-0.5 rounded-full -mt-5 ${
                    idx < currentIndex
                      ? 'bg-emerald-500'
                      : 'bg-slate-200 dark:bg-slate-800'
                  }`}
                />
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
}

export { REPORT_STATUSES };
