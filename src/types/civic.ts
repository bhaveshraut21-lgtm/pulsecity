export const CIVIC_CATEGORIES = [
  'Road Damage',
  'Traffic Problems',
  'Water Leakage',
  'Garbage and Waste',
  'Streetlight Problems',
  'Drainage Problems',
  'Public Safety',
  'Air Pollution',
  'Water Pollution',
  'Public Infrastructure',
  'Other',
] as const;

export type CivicCategory = (typeof CIVIC_CATEGORIES)[number];

export const SEVERITY_LEVELS = ['Low', 'Medium', 'High', 'Critical'] as const;
export type SeverityLevel = (typeof SEVERITY_LEVELS)[number];

export const REPORT_STATUSES = [
  'Submitted',
  'Under Review',
  'Assigned',
  'In Progress',
  'Resolved',
  'Rejected',
] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export const MUNICIPAL_DEPARTMENTS = [
  {
    id: 'dept-roads',
    name: 'Public Works & Roads',
    leadTitle: 'Director of Street Infrastructure',
    slaHours: 48,
    categories: ['Road Damage', 'Public Infrastructure'],
  },
  {
    id: 'dept-water',
    name: 'Water & Sanitation',
    leadTitle: 'Chief Water & Waste Engineer',
    slaHours: 24,
    categories: ['Water Leakage', 'Garbage and Waste', 'Water Pollution'],
  },
  {
    id: 'dept-traffic',
    name: 'Traffic & Mobility',
    leadTitle: 'Urban Mobility Commissioner',
    slaHours: 18,
    categories: ['Traffic Problems'],
  },
  {
    id: 'dept-lighting',
    name: 'Electrical & Streetlights',
    leadTitle: 'Grid & Public Lighting Lead',
    slaHours: 36,
    categories: ['Streetlight Problems'],
  },
  {
    id: 'dept-drainage',
    name: 'Stormwater & Drainage',
    leadTitle: 'Hydrology & Flood Control Lead',
    slaHours: 24,
    categories: ['Drainage Problems'],
  },
  {
    id: 'dept-safety',
    name: 'Public Safety & Parks',
    leadTitle: 'Community Safety Coordinator',
    slaHours: 12,
    categories: ['Public Safety', 'Other'],
  },
  {
    id: 'dept-env',
    name: 'Environmental Protection',
    leadTitle: 'Air & Water Quality Director',
    slaHours: 36,
    categories: ['Air Pollution', 'Water Pollution'],
  },
] as const;

export type MunicipalDepartmentOption = (typeof MUNICIPAL_DEPARTMENTS)[number];

export interface AIReportAnalysis {
  detectedCategory: CivicCategory;
  summary: string;
  severityLevel: SeverityLevel;
  priorityScore: number;
  communityImpact: string;
  recommendedAction: string;
  suggestedDepartment: string;
  keywords: string[];
  confidenceScore: number;
  imageObservation: string;
  verifiedByAdmin?: boolean;
}

export interface AIVisionResult {
  detectedIssue: string;
  explanation: string;
  estimatedSeverity: SeverityLevel;
  suggestedCategory: CivicCategory;
  suggestedDepartment: string;
  recommendedNextAction: string;
  confidenceScore: number;
}

export interface CivicReport {
  id: string;
  reportCode: string;
  userId: string;
  reporterName: string;
  title: string;
  description: string;
  category: CivicCategory;
  severity: SeverityLevel;
  status: ReportStatus;
  locationName: string;
  neighborhood: string;
  lat: number;
  lng: number;
  imageUrls: string[];
  priorityScore: number;
  assignedDepartment: string;
  supportCount: number;
  supporterIds: string[];
  aiAnalysis?: AIReportAnalysis;
  visibility: 'public';
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ReportUpdate {
  id: string;
  reportId: string;
  authorId: string;
  authorName: string;
  authorRole: 'citizen' | 'admin';
  previousStatus?: string;
  newStatus: ReportStatus;
  comment: string;
  department?: string;
  createdAt: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  role: 'citizen' | 'admin';
  neighborhood?: string;
  reportsCount: number;
  resolvedCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  reportId: string;
  reportCode: string;
  title: string;
  message: string;
  type: 'submitted' | 'reviewed' | 'assigned' | 'in_progress' | 'resolved' | 'rejected' | 'support';
  read: boolean;
  createdAt: string;
}

export interface AIInsightItem {
  id: string;
  insightType: 'trend' | 'hotspot' | 'priority' | 'impact' | 'department' | 'prediction';
  title: string;
  category: CivicCategory;
  summary: string;
  recommendation: string;
  affectedNeighborhoods: string[];
  relatedReportCodes: string[];
  confidence: number;
  isPrediction: boolean;
  createdAt?: string;
}

export interface DuplicateCandidate {
  report: CivicReport;
  distanceMeters: number;
  score: number;
  reason: string;
}

export interface CityHealthBreakdown {
  score: number;
  resolutionRateScore: number;
  pendingPriorityPenalty: number;
  trendStabilityScore: number;
  responseVelocityScore: number;
  resolutionRatePercent: number;
  criticalPendingCount: number;
  avgResolutionHours: number;
  explanation: string;
}

export type NavSection =
  | 'dashboard'
  | 'report'
  | 'city-pulse'
  | 'ai-insights'
  | 'map'
  | 'my-reports'
  | 'profile'
  | 'admin'
  | 'report-details';
