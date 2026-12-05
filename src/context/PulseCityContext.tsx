import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  User,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, BOOTSTRAP_ADMIN_EMAIL, db, googleProvider } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/firestoreErrors';
import {
  DEMO_INSIGHTS,
  DEMO_NOTIFICATIONS,
  DEMO_REPORT_UPDATES,
  DEMO_REPORTS,
} from '../data/demoData';
import {
  CIVIC_CATEGORIES,
  type AIInsightItem,
  type AIReportAnalysis,
  type AppNotification,
  type CivicCategory,
  type CivicReport,
  type MunicipalDepartmentOption,
  type ReportStatus,
  type ReportUpdate,
  type SeverityLevel,
  type UserProfile,
} from '../types/civic';
import { MUNICIPAL_DEPARTMENTS } from '../types/civic';

interface PulseCityContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  userProfile: UserProfile | null;
  isAdmin: boolean;
  demoMode: boolean;
  setDemoMode: (enabled: boolean) => void;
  includeDemoWithLive: boolean;
  setIncludeDemoWithLive: (enabled: boolean) => void;
  reports: CivicReport[];
  liveReports: CivicReport[];
  reportUpdates: ReportUpdate[];
  notifications: AppNotification[];
  aiInsights: AIInsightItem[];
  allUsers: UserProfile[];
  departments: readonly MunicipalDepartmentOption[];
  loadingData: boolean;
  authError: string | null;
  clearAuthError: () => void;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  submitReport: (input: {
    title: string;
    description: string;
    category: CivicCategory;
    severity: SeverityLevel;
    locationName: string;
    neighborhood: string;
    lat: number;
    lng: number;
    imageUrls: string[];
    priorityScore: number;
    assignedDepartment: string;
    aiAnalysis?: AIReportAnalysis;
  }) => Promise<CivicReport>;
  supportReport: (
    reportId: string,
    duplicateContext?: { sourceTitle: string; similarityScore: number },
  ) => Promise<void>;
  adminUpdateReport: (input: {
    report: CivicReport;
    newStatus: ReportStatus;
    severity: SeverityLevel;
    assignedDepartment: string;
    comment: string;
    verifyAi?: boolean;
  }) => Promise<void>;
  markNotificationRead: (notificationId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  updateMyProfile: (input: { displayName: string; neighborhood: string; photoURL?: string }) => Promise<void>;
  adminToggleUserRole: (targetUser: UserProfile, nextRole: 'citizen' | 'admin') => Promise<void>;
  saveAiInsights: (items: Omit<AIInsightItem, 'id' | 'createdAt'>[]) => Promise<void>;
}

const PulseCityContext = createContext<PulseCityContextValue | null>(null);

function tsToIso(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${rand}`;
}

export function PulseCityProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [isAdminDoc, setIsAdminDoc] = useState(false);

  const [demoMode, setDemoMode] = useState(true);
  const [includeDemoWithLive, setIncludeDemoWithLive] = useState(true);

  const [liveReports, setLiveReports] = useState<CivicReport[]>([]);
  const [liveUpdates, setLiveUpdates] = useState<ReportUpdate[]>([]);
  const [liveNotifications, setLiveNotifications] = useState<AppNotification[]>([]);
  const [liveInsights, setLiveInsights] = useState<AIInsightItem[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);

  const [demoLocalReports, setDemoLocalReports] = useState<CivicReport[]>(DEMO_REPORTS);
  const [demoLocalUpdates, setDemoLocalUpdates] = useState<ReportUpdate[]>(DEMO_REPORT_UPDATES);
  const [demoLocalNotifications, setDemoLocalNotifications] = useState<AppNotification[]>(DEMO_NOTIFICATIONS);
  const [demoLocalInsights, setDemoLocalInsights] = useState<AIInsightItem[]>(DEMO_INSIGHTS);

  const [loadingData, setLoadingData] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const isAdmin = useMemo(() => {
    if (!firebaseUser) return false;
    if (
      firebaseUser.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase() &&
      firebaseUser.emailVerified
    ) {
      return true;
    }
    return isAdminDoc || userProfile?.role === 'admin';
  }, [firebaseUser, isAdminDoc, userProfile]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        setDemoMode(false);
        // Ensure user profile exists in Firestore
        const userRef = doc(db, 'users', user.uid);
        try {
          const snap = await getDoc(userRef);
          if (!snap.exists()) {
            const isBootAdmin =
              user.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase() &&
              user.emailVerified;
            const profilePayload = {
              uid: user.uid,
              displayName: (user.displayName || user.email?.split('@')[0] || 'Citizen').slice(0, 100),
              email: (user.email || 'citizen@pulsecity.local').slice(0, 160),
              photoURL: (user.photoURL || '').slice(0, 500),
              role: isBootAdmin ? 'admin' : 'citizen',
              neighborhood: 'Wanadongri',
              reportsCount: 0,
              resolvedCount: 0,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            };
            await setDoc(userRef, profilePayload);
          }
        } catch (err) {
          console.warn('User profile sync note:', err);
        }
      } else {
        setUserProfile(null);
        setIsAdminDoc(false);
        setLiveReports([]);
        setLiveUpdates([]);
        setLiveNotifications([]);
        setLiveInsights([]);
        setAllUsers([]);
        setDemoMode(true);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Attach Firestore listeners only when authenticated
  useEffect(() => {
    if (!authReady || !firebaseUser) return;

    setLoadingData(true);

    const unsubUser = onSnapshot(
      doc(db, 'users', firebaseUser.uid),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          setUserProfile({
            uid: String(d.uid),
            displayName: String(d.displayName || 'Citizen'),
            email: String(d.email || ''),
            photoURL: d.photoURL ? String(d.photoURL) : undefined,
            role: d.role === 'admin' ? 'admin' : 'citizen',
            neighborhood: d.neighborhood ? String(d.neighborhood) : 'Wanadongri',
            reportsCount: Number(d.reportsCount || 0),
            resolvedCount: Number(d.resolvedCount || 0),
            createdAt: tsToIso(d.createdAt),
            updatedAt: tsToIso(d.updatedAt),
          });
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `users/${firebaseUser.uid}`),
    );

    const unsubAdmin = onSnapshot(
      doc(db, 'admins', firebaseUser.uid),
      (snap) => setIsAdminDoc(snap.exists()),
      () => setIsAdminDoc(false),
    );

    const unsubReports = onSnapshot(
      query(collection(db, 'reports'), where('visibility', '==', 'public')),
      (snapshot) => {
        const rows: CivicReport[] = snapshot.docs
          .map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              reportCode: String(d.reportCode || docSnap.id),
              userId: String(d.userId),
              reporterName: String(d.reporterName || 'Citizen'),
              title: String(d.title),
              description: String(d.description),
              category: d.category as CivicCategory,
              severity: d.severity as SeverityLevel,
              status: d.status as ReportStatus,
              locationName: String(d.locationName),
              neighborhood: String(d.neighborhood),
              lat: Number(d.lat),
              lng: Number(d.lng),
              imageUrls: Array.isArray(d.imageUrls) ? d.imageUrls : [],
              priorityScore: Number(d.priorityScore ?? 50),
              assignedDepartment: String(d.assignedDepartment || 'Public Works & Roads'),
              supportCount: Number(d.supportCount ?? 1),
              supporterIds: Array.isArray(d.supporterIds) ? d.supporterIds : [],
              aiAnalysis: d.aiAnalysis,
              visibility: 'public' as const,
              isDemo: Boolean(d.isDemo),
              createdAt: tsToIso(d.createdAt),
              updatedAt: tsToIso(d.updatedAt),
            };
          })
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setLiveReports(rows);
        setLoadingData(false);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'reports'),
    );

    const unsubNotifs = onSnapshot(
      query(collection(db, 'notifications'), where('userId', '==', firebaseUser.uid)),
      (snapshot) => {
        const rows: AppNotification[] = snapshot.docs
          .map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              userId: String(d.userId),
              reportId: String(d.reportId),
              reportCode: String(d.reportCode),
              title: String(d.title),
              message: String(d.message),
              type: d.type,
              read: Boolean(d.read),
              createdAt: tsToIso(d.createdAt),
            };
          })
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setLiveNotifications(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'notifications'),
    );

    return () => {
      unsubUser();
      unsubAdmin();
      unsubReports();
      unsubNotifs();
    };
  }, [authReady, firebaseUser]);

  // Public timeline updates & AI insights listeners (admin reads full collection; citizens query public visibility)
  useEffect(() => {
    if (!authReady || !firebaseUser) return;

    const updatesQuery = isAdmin
      ? collection(db, 'report_updates')
      : query(collection(db, 'report_updates'), where('visibility', '==', 'public'));

    const unsubUpdates = onSnapshot(
      updatesQuery,
      (snapshot) => {
        const rows: ReportUpdate[] = snapshot.docs
          .map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              reportId: String(d.reportId),
              authorId: String(d.authorId),
              authorName: String(d.authorName || 'Citizen'),
              authorRole: d.authorRole === 'admin' ? ('admin' as const) : ('citizen' as const),
              previousStatus: d.previousStatus ? String(d.previousStatus) : undefined,
              newStatus: d.newStatus as ReportStatus,
              comment: String(d.comment),
              department: d.department ? String(d.department) : undefined,
              createdAt: tsToIso(d.createdAt),
            };
          })
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
        setLiveUpdates(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'report_updates'),
    );

    const insightsQuery = isAdmin
      ? collection(db, 'ai_insights')
      : query(collection(db, 'ai_insights'), where('visibility', '==', 'public'));

    const unsubInsights = onSnapshot(
      insightsQuery,
      (snapshot) => {
        const rows: AIInsightItem[] = snapshot.docs
          .map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              insightType: d.insightType,
              title: String(d.title),
              category: (d.category || 'Other') as CivicCategory,
              summary: String(d.summary),
              recommendation: String(d.recommendation || ''),
              affectedNeighborhoods: Array.isArray(d.affectedNeighborhoods)
                ? d.affectedNeighborhoods
                : [],
              relatedReportCodes: Array.isArray(d.relatedReportIds) ? d.relatedReportIds : [],
              confidence: Number(d.confidence ?? 80),
              isPrediction: Boolean(d.isPrediction),
              createdAt: tsToIso(d.createdAt),
            };
          })
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setLiveInsights(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'ai_insights'),
    );

    return () => {
      unsubUpdates();
      unsubInsights();
    };
  }, [authReady, firebaseUser, isAdmin]);

  // Admin user directory listener
  useEffect(() => {
    if (!authReady || !firebaseUser || !isAdmin) {
      setAllUsers([]);
      return;
    }
    const unsubUsers = onSnapshot(
      collection(db, 'users'),
      (snapshot) => {
        const rows: UserProfile[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            uid: String(d.uid),
            displayName: String(d.displayName || 'Citizen'),
            email: String(d.email || ''),
            photoURL: d.photoURL ? String(d.photoURL) : undefined,
            role: d.role === 'admin' ? 'admin' : 'citizen',
            neighborhood: d.neighborhood ? String(d.neighborhood) : 'Wanadongri',
            reportsCount: Number(d.reportsCount || 0),
            resolvedCount: Number(d.resolvedCount || 0),
            createdAt: tsToIso(d.createdAt),
            updatedAt: tsToIso(d.updatedAt),
          };
        });
        setAllUsers(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'users'),
    );
    return () => unsubUsers();
  }, [authReady, firebaseUser, isAdmin]);

  const reports = useMemo(() => {
    if (!firebaseUser || demoMode) return demoLocalReports;
    if (includeDemoWithLive) {
      return [...liveReports, ...demoLocalReports];
    }
    return liveReports;
  }, [firebaseUser, demoMode, includeDemoWithLive, liveReports, demoLocalReports]);

  const reportUpdates = useMemo(() => {
    if (!firebaseUser || demoMode) return demoLocalUpdates;
    if (includeDemoWithLive) {
      return [...liveUpdates, ...demoLocalUpdates];
    }
    return liveUpdates;
  }, [firebaseUser, demoMode, includeDemoWithLive, liveUpdates, demoLocalUpdates]);

  const notifications = useMemo(() => {
    if (!firebaseUser || demoMode) return demoLocalNotifications;
    return liveNotifications;
  }, [firebaseUser, demoMode, liveNotifications, demoLocalNotifications]);

  const aiInsights = useMemo(() => {
    if (!firebaseUser || demoMode) return demoLocalInsights;
    if (liveInsights.length > 0) return liveInsights;
    return includeDemoWithLive ? demoLocalInsights : [];
  }, [firebaseUser, demoMode, liveInsights, includeDemoWithLive, demoLocalInsights]);

  async function signInWithGoogle() {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      setDemoMode(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
      setAuthError(msg);
      throw err;
    }
  }

  async function signInWithEmail(email: string, password: string) {
    setAuthError(null);
    try {
      await signInWithEmailAndPassword(auth, email, password);
      setDemoMode(false);
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'Email sign-in failed.';
      const friendly = raw.includes('operation-not-allowed')
        ? 'Email/Password sign-in is not yet enabled in Firebase Console (Authentication > Sign-in method). Please use Google Sign-In or enable Email/Password in Firebase Console.'
        : raw;
      setAuthError(friendly);
      throw new Error(friendly);
    }
  }

  async function registerWithEmail(name: string, email: string, password: string) {
    setAuthError(null);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(cred.user, { displayName: name });
      await sendEmailVerification(cred.user).catch(() => {});
      setDemoMode(false);
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'Registration failed.';
      const friendly = raw.includes('operation-not-allowed')
        ? 'Email/Password registration is not yet enabled in Firebase Console (Authentication > Sign-in method). Please use Google Sign-In or enable Email/Password in Firebase Console.'
        : raw;
      setAuthError(friendly);
      throw new Error(friendly);
    }
  }

  async function logout() {
    await signOut(auth);
  }

  async function submitReport(input: {
    title: string;
    description: string;
    category: CivicCategory;
    severity: SeverityLevel;
    locationName: string;
    neighborhood: string;
    lat: number;
    lng: number;
    imageUrls: string[];
    priorityScore: number;
    assignedDepartment: string;
    aiAnalysis?: AIReportAnalysis;
  }): Promise<CivicReport> {
    const reportId = makeDocId('rep');
    const reportCode = `PC-2026-${Math.floor(2000 + Math.random() * 7999)}`;
    const nowIso = new Date().toISOString();

    if (!firebaseUser || demoMode) {
      const demoReport: CivicReport = {
        id: reportId,
        reportCode,
        userId: firebaseUser?.uid || 'demo-citizen-1',
        reporterName: userProfile?.displayName || 'Demo Citizen',
        title: input.title,
        description: input.description,
        category: input.category,
        severity: input.severity,
        status: 'Submitted',
        locationName: input.locationName,
        neighborhood: input.neighborhood,
        lat: input.lat,
        lng: input.lng,
        imageUrls: input.imageUrls,
        priorityScore: input.priorityScore,
        assignedDepartment: input.assignedDepartment,
        supportCount: 1,
        supporterIds: [firebaseUser?.uid || 'demo-citizen-1'],
        aiAnalysis: input.aiAnalysis,
        visibility: 'public',
        isDemo: true,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      setDemoLocalReports((prev) => [demoReport, ...prev]);
      setDemoLocalUpdates((prev) => [
        ...prev,
        {
          id: makeDocId('upd'),
          reportId,
          authorId: demoReport.userId,
          authorName: demoReport.reporterName,
          authorRole: 'citizen',
          newStatus: 'Submitted',
          comment: 'Report submitted in Demo Mode.',
          createdAt: nowIso,
        },
      ]);
      setDemoLocalNotifications((prev) => [
        {
          id: makeDocId('notif'),
          userId: demoReport.userId,
          reportId,
          reportCode,
          title: 'Report Submitted (Demo)',
          message: `Your sample civic report "${input.title}" (${reportCode}) was logged in Demo Mode.`,
          type: 'submitted',
          read: false,
          createdAt: nowIso,
        },
        ...prev,
      ]);
      return demoReport;
    }

    const reportRef = doc(db, 'reports', reportId);
    const updateRef = doc(db, 'report_updates', makeDocId('upd'));
    const notifRef = doc(db, 'notifications', makeDocId('notif'));

    const sanitizedAi: AIReportAnalysis | undefined = input.aiAnalysis
      ? {
          detectedCategory: CIVIC_CATEGORIES.includes(input.aiAnalysis.detectedCategory)
            ? input.aiAnalysis.detectedCategory
            : input.category,
          summary: input.aiAnalysis.summary.slice(0, 580),
          severityLevel: input.aiAnalysis.severityLevel,
          priorityScore: Math.max(0, Math.min(100, Math.round(input.aiAnalysis.priorityScore))),
          communityImpact: input.aiAnalysis.communityImpact.slice(0, 480),
          recommendedAction: input.aiAnalysis.recommendedAction.slice(0, 480),
          keywords: input.aiAnalysis.keywords.slice(0, 8),
          confidenceScore: Math.max(0, Math.min(100, Math.round(input.aiAnalysis.confidenceScore))),
          imageObservation: input.aiAnalysis.imageObservation.slice(0, 580),
          suggestedDepartment: input.aiAnalysis.suggestedDepartment.slice(0, 80),
          verifiedByAdmin: false,
        }
      : undefined;

    const payload: Record<string, unknown> = {
      reportCode,
      userId: firebaseUser.uid,
      reporterName: (userProfile?.displayName || firebaseUser.displayName || 'Citizen').slice(0, 100),
      title: input.title.trim().slice(0, 140),
      description: input.description.trim().slice(0, 2000),
      category: input.category,
      severity: input.severity,
      status: 'Submitted',
      locationName: input.locationName.trim().slice(0, 160),
      neighborhood: (input.neighborhood.trim() || 'Wanadongri').slice(0, 80),
      lat: Number(input.lat),
      lng: Number(input.lng),
      imageUrls: input.imageUrls
        .filter((u) => typeof u === 'string' && u.length <= 250000)
        .slice(0, 3),
      priorityScore: Math.max(0, Math.min(100, Math.round(input.priorityScore))),
      assignedDepartment: input.assignedDepartment.slice(0, 80),
      supportCount: 1,
      supporterIds: [firebaseUser.uid],
      visibility: 'public',
      isDemo: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (sanitizedAi) {
      payload.aiAnalysis = sanitizedAi;
    }

    try {
      const batch = writeBatch(db);
      batch.set(reportRef, payload);
      batch.set(updateRef, {
        reportId,
        authorId: firebaseUser.uid,
        authorName: (userProfile?.displayName || firebaseUser.displayName || 'Citizen').slice(0, 100),
        authorRole: 'citizen',
        newStatus: 'Submitted',
        comment: 'Citizen submitted report with location and civic details.',
        visibility: 'public',
        createdAt: serverTimestamp(),
      });
      batch.set(notifRef, {
        userId: firebaseUser.uid,
        reportId,
        reportCode,
        title: 'Report Submitted',
        message: `Report ${reportCode} ("${input.title.slice(0, 60)}") received and queued for municipal review.`,
        type: 'submitted',
        read: false,
        createdAt: serverTimestamp(),
      });
      await batch.commit();

      if (userProfile) {
        await updateDoc(doc(db, 'users', firebaseUser.uid), {
          reportsCount: (userProfile.reportsCount || 0) + 1,
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `reports/${reportId}`);
    }

    return {
      id: reportId,
      reportCode,
      userId: firebaseUser.uid,
      reporterName: userProfile?.displayName || firebaseUser.displayName || 'Citizen',
      title: input.title,
      description: input.description,
      category: input.category,
      severity: input.severity,
      status: 'Submitted',
      locationName: input.locationName,
      neighborhood: input.neighborhood,
      lat: input.lat,
      lng: input.lng,
      imageUrls: input.imageUrls,
      priorityScore: input.priorityScore,
      assignedDepartment: input.assignedDepartment,
      supportCount: 1,
      supporterIds: [firebaseUser.uid],
      aiAnalysis: sanitizedAi,
      visibility: 'public',
      isDemo: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  }

  async function supportReport(
    reportId: string,
    duplicateContext?: { sourceTitle: string; similarityScore: number },
  ) {
    const target = reports.find((r) => r.id === reportId);
    if (!target) return;

    const uid = firebaseUser?.uid || 'demo-citizen-1';
    if (target.supporterIds.includes(uid)) return;

    if (target.isDemo || !firebaseUser || demoMode) {
      setDemoLocalReports((prev) =>
        prev.map((r) =>
          r.id === reportId
            ? {
                ...r,
                supportCount: r.supportCount + 1,
                supporterIds: [...r.supporterIds, uid],
              }
            : r,
        ),
      );
      return;
    }

    try {
      await updateDoc(doc(db, 'reports', reportId), {
        supportCount: target.supportCount + 1,
        supporterIds: [...target.supporterIds, uid],
        updatedAt: serverTimestamp(),
      });

      if (duplicateContext) {
        const matchId = makeDocId('dup');
        await setDoc(doc(db, 'duplicate_matches', matchId), {
          sourceTitle: duplicateContext.sourceTitle.slice(0, 140),
          matchedReportId: reportId,
          similarityScore: Math.round(duplicateContext.similarityScore),
          userId: uid,
          createdAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `reports/${reportId}`);
    }
  }

  async function adminUpdateReport(input: {
    report: CivicReport;
    newStatus: ReportStatus;
    severity: SeverityLevel;
    assignedDepartment: string;
    comment: string;
    verifyAi?: boolean;
  }) {
    const nowIso = new Date().toISOString();
    const { report, newStatus, severity, assignedDepartment, comment, verifyAi } = input;

    const updatedAi = report.aiAnalysis
      ? { ...report.aiAnalysis, verifiedByAdmin: verifyAi ?? report.aiAnalysis.verifiedByAdmin ?? true }
      : undefined;

    if (report.isDemo || !firebaseUser || demoMode) {
      setDemoLocalReports((prev) =>
        prev.map((r) =>
          r.id === report.id
            ? {
                ...r,
                status: newStatus,
                severity,
                assignedDepartment,
                aiAnalysis: updatedAi,
                updatedAt: nowIso,
              }
            : r,
        ),
      );
      setDemoLocalUpdates((prev) => [
        ...prev,
        {
          id: makeDocId('upd'),
          reportId: report.id,
          authorId: firebaseUser?.uid || 'demo-admin',
          authorName: userProfile?.displayName || 'City Administrator',
          authorRole: 'admin',
          previousStatus: report.status,
          newStatus,
          department: assignedDepartment,
          comment,
          createdAt: nowIso,
        },
      ]);
      return;
    }

    if (!isAdmin) {
      throw new Error('Administrator privileges are required to update report status.');
    }

    try {
      const batch = writeBatch(db);
      const reportRef = doc(db, 'reports', report.id);
      const updatePayload: Record<string, unknown> = {
        status: newStatus,
        severity,
        assignedDepartment: assignedDepartment.slice(0, 80),
        updatedAt: serverTimestamp(),
      };
      if (updatedAi) {
        updatePayload.aiAnalysis = updatedAi;
      }
      batch.update(reportRef, updatePayload);

      const updRef = doc(db, 'report_updates', makeDocId('upd'));
      batch.set(updRef, {
        reportId: report.id,
        authorId: firebaseUser.uid,
        authorName: (userProfile?.displayName || firebaseUser.displayName || 'Administrator').slice(0, 100),
        authorRole: 'admin',
        previousStatus: report.status,
        newStatus,
        department: assignedDepartment.slice(0, 80),
        comment: (comment.trim() || `Status updated to ${newStatus}`).slice(0, 800),
        visibility: 'public',
        createdAt: serverTimestamp(),
      });

      const notifTypeMap: Record<ReportStatus, AppNotification['type']> = {
        Submitted: 'submitted',
        'Under Review': 'reviewed',
        Assigned: 'assigned',
        'In Progress': 'in_progress',
        Resolved: 'resolved',
        Rejected: 'rejected',
      };

      const notifRef = doc(db, 'notifications', makeDocId('notif'));
      batch.set(notifRef, {
        userId: report.userId,
        reportId: report.id,
        reportCode: report.reportCode,
        title: `Status Updated: ${newStatus}`,
        message: `${report.reportCode} is now ${newStatus} (${assignedDepartment}). ${comment.slice(0, 180)}`,
        type: notifTypeMap[newStatus],
        read: false,
        createdAt: serverTimestamp(),
      });

      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `reports/${report.id}`);
    }
  }

  async function markNotificationRead(notificationId: string) {
    if (!firebaseUser || demoMode || notificationId.startsWith('demo-')) {
      setDemoLocalNotifications((prev) =>
        prev.map((n) => (n.id === notificationId ? { ...n, read: true } : n)),
      );
      return;
    }
    try {
      await updateDoc(doc(db, 'notifications', notificationId), { read: true });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `notifications/${notificationId}`);
    }
  }

  async function markAllNotificationsRead() {
    if (!firebaseUser || demoMode) {
      setDemoLocalNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      return;
    }
    const unread = liveNotifications.filter((n) => !n.read);
    if (unread.length === 0) return;
    try {
      const batch = writeBatch(db);
      for (const n of unread) {
        batch.update(doc(db, 'notifications', n.id), { read: true });
      }
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'notifications');
    }
  }

  async function updateMyProfile(input: {
    displayName: string;
    neighborhood: string;
    photoURL?: string;
  }) {
    if (!firebaseUser) return;
    try {
      await updateProfile(firebaseUser, {
        displayName: input.displayName.trim(),
        photoURL: input.photoURL || firebaseUser.photoURL || undefined,
      });
      await updateDoc(doc(db, 'users', firebaseUser.uid), {
        displayName: input.displayName.trim().slice(0, 100),
        neighborhood: input.neighborhood.trim().slice(0, 80),
        photoURL: (input.photoURL ?? userProfile?.photoURL ?? '').slice(0, 500),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
    }
  }

  async function adminToggleUserRole(targetUser: UserProfile, nextRole: 'citizen' | 'admin') {
    if (!firebaseUser || !isAdmin) return;
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'users', targetUser.uid), {
        role: nextRole,
        updatedAt: serverTimestamp(),
      });
      if (nextRole === 'admin') {
        batch.set(doc(db, 'admins', targetUser.uid), {
          uid: targetUser.uid,
          email: targetUser.email,
          grantedBy: firebaseUser.uid,
          createdAt: serverTimestamp(),
        });
      } else {
        batch.delete(doc(db, 'admins', targetUser.uid));
      }
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${targetUser.uid}`);
    }
  }

  async function saveAiInsights(items: Omit<AIInsightItem, 'id' | 'createdAt'>[]) {
    const nowIso = new Date().toISOString();
    if (!firebaseUser || demoMode) {
      setDemoLocalInsights(
        items.map((item) => ({
          ...item,
          id: makeDocId('ins'),
          createdAt: nowIso,
        })),
      );
      return;
    }
    try {
      const batch = writeBatch(db);
      for (const item of items) {
        const insId = makeDocId('ins');
        const safeTitle = (item.title || 'Civic AI Insight').trim();
        const safeSummary = (item.summary || 'AI civic pattern identified from recent reports.').trim();
        batch.set(doc(db, 'ai_insights', insId), {
          title: (safeTitle.length >= 3 ? safeTitle : `${safeTitle} Insight`).slice(0, 160),
          insightType: item.insightType,
          category: String(item.category || 'Other').slice(0, 64),
          summary: (safeSummary.length >= 10 ? safeSummary : `${safeSummary} (AI civic analysis)`).slice(0, 1000),
          recommendation: String(item.recommendation || '').slice(0, 600),
          affectedNeighborhoods: (item.affectedNeighborhoods || []).map(String).slice(0, 15),
          relatedReportIds: (item.relatedReportCodes || []).map(String).slice(0, 25),
          confidence: Math.max(0, Math.min(100, Math.round(item.confidence))),
          isPrediction: Boolean(item.isPrediction),
          visibility: 'public',
          createdBy: firebaseUser.uid,
          createdAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'ai_insights');
    }
  }

  return (
    <PulseCityContext.Provider
      value={{
        authReady,
        firebaseUser,
        userProfile,
        isAdmin,
        demoMode,
        setDemoMode,
        includeDemoWithLive,
        setIncludeDemoWithLive,
        reports,
        liveReports,
        reportUpdates,
        notifications,
        aiInsights,
        allUsers,
        departments: MUNICIPAL_DEPARTMENTS,
        loadingData,
        authError,
        clearAuthError: () => setAuthError(null),
        signInWithGoogle,
        signInWithEmail,
        registerWithEmail,
        logout,
        submitReport,
        supportReport,
        adminUpdateReport,
        markNotificationRead,
        markAllNotificationsRead,
        updateMyProfile,
        adminToggleUserRole,
        saveAiInsights,
      }}
    >
      {children}
    </PulseCityContext.Provider>
  );
}

export function usePulseCity() {
  const ctx = useContext(PulseCityContext);
  if (!ctx) throw new Error('usePulseCity must be used inside PulseCityProvider');
  return ctx;
}
