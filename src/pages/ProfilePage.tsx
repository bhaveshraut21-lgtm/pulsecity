import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  LogIn,
  LogOut,
  Mail,
  ShieldCheck,
  User,
  UserPlus,
} from 'lucide-react';
import { usePulseCity } from '../context/PulseCityContext';

export function ProfilePage() {
  const {
    firebaseUser,
    userProfile,
    isAdmin,
    demoMode,
    setDemoMode,
    includeDemoWithLive,
    setIncludeDemoWithLive,
    reports,
    liveReports,
    authError,
    clearAuthError,
    signInWithGoogle,
    signInWithEmail,
    registerWithEmail,
    logout,
    updateMyProfile,
  } = usePulseCity();

  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [nameInput, setNameInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  const [editName, setEditName] = useState(userProfile?.displayName || '');
  const [editNeighborhood, setEditNeighborhood] = useState(userProfile?.neighborhood || 'Wanadongri');
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const myUid = firebaseUser?.uid || 'demo-citizen-1';
  const myReports = reports.filter((r) => r.userId === myUid);
  const myResolved = myReports.filter((r) => r.status === 'Resolved');

  async function handleGoogleAuth() {
    clearAuthError();
    setAuthBusy(true);
    try {
      await signInWithGoogle();
    } catch {
      // handled in context
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    clearAuthError();
    setAuthBusy(true);
    try {
      if (authTab === 'login') {
        await signInWithEmail(emailInput.trim(), passwordInput);
      } else {
        await registerWithEmail(nameInput.trim() || 'Citizen', emailInput.trim(), passwordInput);
      }
    } catch {
      // handled in context
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    setSaveMessage(null);
    try {
      await updateMyProfile({
        displayName: editName || userProfile?.displayName || 'Citizen',
        neighborhood: editNeighborhood || 'Wanadongri',
      });
      setSaveMessage('Profile updated in Cloud Firestore.');
    } catch (err) {
      setSaveMessage(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSavingProfile(false);
    }
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          Profile & Authentication
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Manage your PulseCity AI account, view civic impact statistics, and switch between Live Cloud Firestore and Demo Mode.
        </p>
      </div>

      {/* Data Mode Control */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <Database className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              {firebaseUser && !demoMode
                ? 'Live Cloud Firestore Active'
                : 'Hackathon Demo Mode Active'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {firebaseUser && !demoMode
                ? `Connected to Firestore (${liveReports.length} live submitted reports).`
                : 'Viewing clearly labeled sample civic data. Sign in below to persist live reports in Cloud Firestore.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {firebaseUser && (
            <>
              <button
                type="button"
                onClick={() => setIncludeDemoWithLive(!includeDemoWithLive)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                  includeDemoWithLive
                    ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {includeDemoWithLive ? 'Sample Baseline: Shown' : 'Live Records Only'}
              </button>
              <button
                type="button"
                onClick={() => setDemoMode(!demoMode)}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                {demoMode ? 'Switch to Live DB' : 'Preview Demo Mode'}
              </button>
            </>
          )}
        </div>
      </div>

      {!firebaseUser ? (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          {/* Google Sign In + Email Auth */}
          <div className="md:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Sign In to PulseCity AI
              </h2>
              <div className="flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setAuthTab('login')}
                  className={`px-3 py-1 rounded-md text-xs font-medium ${
                    authTab === 'login'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => setAuthTab('register')}
                  className={`px-3 py-1 rounded-md text-xs font-medium ${
                    authTab === 'register'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500'
                  }`}
                >
                  Register
                </button>
              </div>
            </div>

            {authError && (
              <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{authError}</span>
              </div>
            )}

            <button
              type="button"
              disabled={authBusy}
              onClick={handleGoogleAuth}
              className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <LogIn className="w-4 h-4" />
              Continue with Google Account
            </button>

            <div className="relative flex py-1 items-center">
              <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
              <span className="shrink mx-3 text-[11px] text-slate-400">or email & password</span>
              <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
            </div>

            <form onSubmit={handleEmailSubmit} className="space-y-3">
              {authTab === 'register' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    placeholder="Maya Lin"
                    required
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-white"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="citizen@city.gov"
                  required
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Password
                </label>
                <input
                  type="password"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="••••••••"
                  minLength={6}
                  required
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-white"
                />
              </div>
              <button
                type="submit"
                disabled={authBusy}
                className="w-full py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                {authTab === 'login' ? (
                  <>
                    <Mail className="w-4 h-4" />
                    Sign In with Email
                  </>
                ) : (
                  <>
                    <UserPlus className="w-4 h-4" />
                    Create Citizen Account
                  </>
                )}
              </button>
            </form>
          </div>

          <div className="md:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Authenticated Benefits
            </h3>
            <ul className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300">
              <li>• Persistent Cloud Firestore civic report submissions and real-time updates</li>
              <li>• Citizen notifications when municipal teams review or resolve issues</li>
              <li>• Endorse and follow nearby duplicate reports with one click</li>
              <li>• Role-based Admin Panel access for verified municipal administrators</li>
            </ul>
          </div>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-4">
              {firebaseUser.photoURL ? (
                <img
                  src={firebaseUser.photoURL}
                  alt={userProfile?.displayName || 'User avatar'}
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 rounded-2xl object-cover border border-slate-200 dark:border-slate-700"
                />
              ) : (
                <div className="w-16 h-16 rounded-2xl bg-blue-600 text-white flex items-center justify-center">
                  <User className="w-7 h-7" />
                </div>
              )}
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    {userProfile?.displayName || firebaseUser.displayName || 'Citizen'}
                  </h2>
                  {isAdmin && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 dark:text-blue-400">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Administrator
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">{firebaseUser.email}</p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Member since{' '}
                  {new Date(
                    userProfile?.createdAt || firebaseUser.metadata.creationTime || Date.now(),
                  ).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-rose-50 dark:hover:bg-rose-950/30 hover:text-rose-700 dark:hover:text-rose-300 text-xs font-semibold transition-colors"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>

          {/* User Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/40">
              <span className="text-xs text-blue-800 dark:text-blue-300 font-semibold">
                Submitted Reports
              </span>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                {myReports.length}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/40">
              <span className="text-xs text-emerald-800 dark:text-emerald-300 font-semibold">
                Resolved Reports
              </span>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                {myResolved.length}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-violet-50/70 dark:bg-violet-950/30 border border-violet-100 dark:border-violet-900/40">
              <span className="text-xs text-violet-800 dark:text-violet-300 font-semibold">
                Account Role
              </span>
              <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
                {isAdmin ? 'Admin' : 'Citizen'}
              </div>
            </div>
          </div>

          {/* Profile Settings Form */}
          <form onSubmit={handleSaveProfile} className="space-y-4 pt-2">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Update Profile Details
            </h3>
            {saveMessage && (
              <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 text-xs">
                <CheckCircle2 className="w-4 h-4" />
                {saveMessage}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Display Name
                </label>
                <input
                  type="text"
                  value={editName || userProfile?.displayName || ''}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Primary Neighborhood
                </label>
                <input
                  type="text"
                  value={editNeighborhood}
                  onChange={(e) => setEditNeighborhood(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-white"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={savingProfile}
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors"
            >
              {savingProfile ? 'Saving...' : 'Save Profile Changes'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
