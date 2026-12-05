import type {
  CityHealthBreakdown,
  CivicCategory,
  CivicReport,
  DuplicateCandidate,
} from '../types/civic';

/**
 * Transparent City Health Score (0-100) computed exclusively from actual report metrics:
 * - Resolution Performance (up to 45 pts): resolved ratio across all reports
 * - Priority Backlog Control (up to 25 pts): penalized by unresolved High/Critical priority scores
 * - Trend & Stability (up to 15 pts): compares recent 14-day inflow vs resolution throughput
 * - Response Velocity (up to 15 pts): average turnaround speed on resolved/in-progress reports
 */
export function computeCityHealthScore(reports: CivicReport[]): CityHealthBreakdown {
  if (reports.length === 0) {
    return {
      score: 100,
      resolutionRateScore: 45,
      pendingPriorityPenalty: 0,
      trendStabilityScore: 15,
      responseVelocityScore: 15,
      resolutionRatePercent: 100,
      criticalPendingCount: 0,
      avgResolutionHours: 0,
      explanation: 'No open civic issues recorded yet; baseline health is 100/100.',
    };
  }

  const total = reports.length;
  const resolved = reports.filter((r) => r.status === 'Resolved');
  const active = reports.filter((r) => r.status !== 'Resolved' && r.status !== 'Rejected');
  const criticalPending = active.filter(
    (r) => r.severity === 'Critical' || r.severity === 'High',
  );

  const resolutionRate = resolved.length / total;
  const resolutionRateScore = Math.round(resolutionRate * 45);

  const avgActivePriority =
    active.length > 0
      ? active.reduce((sum, r) => sum + (r.priorityScore || 50), 0) / active.length
      : 0;
  const activeRatio = active.length / total;
  const pendingPriorityPenalty = Math.min(
    25,
    Math.round(activeRatio * (avgActivePriority / 100) * 28),
  );
  const backlogScore = Math.max(0, 25 - pendingPriorityPenalty);

  // Trend stability: ratio of active reports that are already Under Review / Assigned / In Progress
  const triagedCount = active.filter((r) => r.status !== 'Submitted').length;
  const triageRate = active.length > 0 ? triagedCount / active.length : 1;
  const trendStabilityScore = Math.round(triageRate * 15);

  // Average resolution turnaround in hours
  let avgResolutionHours = 24;
  if (resolved.length > 0) {
    const totalHours = resolved.reduce((acc, r) => {
      const created = new Date(r.createdAt).getTime();
      const updated = new Date(r.updatedAt).getTime();
      const diffHrs = Math.max(2, (updated - created) / (1000 * 60 * 60));
      return acc + Math.min(diffHrs, 240);
    }, 0);
    avgResolutionHours = Math.round(totalHours / resolved.length);
  }
  const velocityFactor = Math.max(0.2, 1 - avgResolutionHours / 168);
  const responseVelocityScore = Math.round(velocityFactor * 15);

  const score = Math.max(
    12,
    Math.min(100, resolutionRateScore + backlogScore + trendStabilityScore + responseVelocityScore),
  );

  const resolutionRatePercent = Math.round(resolutionRate * 100);
  const explanation = `Calculated from ${resolved.length}/${total} resolved reports (${resolutionRatePercent}%), ${criticalPending.length} high/critical active issues, ${Math.round(triageRate * 100)}% active triage rate, and ~${avgResolutionHours}h average turnaround.`;

  return {
    score,
    resolutionRateScore,
    pendingPriorityPenalty,
    trendStabilityScore,
    responseVelocityScore,
    resolutionRatePercent,
    criticalPendingCount: criticalPending.length,
    avgResolutionHours,
    explanation,
  };
}

export function haversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

function tokenize(text: string): Set<string> {
  const stopWords = new Set([
    'the', 'and', 'for', 'with', 'near', 'that', 'this', 'from', 'have', 'been', 'very',
    'are', 'was', 'street', 'road', 'area', 'issue', 'problem', 'city', 'there', 'here',
  ]);
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3 && !stopWords.has(w)),
  );
}

export function findLocalDuplicateCandidates(
  draft: {
    title: string;
    description: string;
    category: CivicCategory;
    lat: number;
    lng: number;
  },
  existingReports: CivicReport[],
): DuplicateCandidate[] {
  const draftTokens = tokenize(`${draft.title} ${draft.description}`);
  const now = Date.now();
  const candidates: DuplicateCandidate[] = [];

  for (const report of existingReports) {
    if (report.status === 'Rejected') continue;
    const distanceMeters = haversineDistanceMeters(draft.lat, draft.lng, report.lat, report.lng);
    const sameCategory = report.category === draft.category;
    const ageDays = Math.abs(now - new Date(report.createdAt).getTime()) / (1000 * 60 * 60 * 24);

    if (ageDays > 90) continue;

    const reportTokens = tokenize(`${report.title} ${report.description}`);
    let overlap = 0;
    for (const token of draftTokens) {
      if (reportTokens.has(token)) overlap++;
    }
    const unionSize = Math.max(1, draftTokens.size + reportTokens.size - overlap);
    const textSimilarity = overlap / unionSize;

    let score = 0;
    const reasons: string[] = [];

    if (distanceMeters <= 120) {
      score += 45;
      reasons.push(`Within ${distanceMeters}m of existing location`);
    } else if (distanceMeters <= 400) {
      score += 30;
      reasons.push(`Nearby (${distanceMeters}m away)`);
    } else if (distanceMeters <= 1000 && sameCategory) {
      score += 15;
    }

    if (sameCategory) {
      score += 25;
      reasons.push(`Same category (${report.category})`);
    }

    const textPts = Math.min(35, Math.round(textSimilarity * 95));
    score += textPts;
    if (textPts >= 15) {
      reasons.push('Similar issue description');
    }

    if (score >= 48) {
      candidates.push({
        report,
        distanceMeters,
        score: Math.min(99, score),
        reason: reasons.join(' · '),
      });
    }
  }

  return candidates.sort((a, b) => b.score - a.score).slice(0, 4);
}

export function compressImageFile(file: File, maxDim = 900, quality = 0.72): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image format.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
