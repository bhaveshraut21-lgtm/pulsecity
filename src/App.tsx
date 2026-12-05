import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Bell,
  Brain,
  Check,
  FileText,
  LayoutDashboard,
  Map as MapIcon,
  Menu,
  Moon,
  PlusCircle,
  Search,
  ShieldCheck,
  Sun,
  User,
  X,
} from 'lucide-react';
import { PulseCityProvider, usePulseCity } from './context/PulseCityContext';
import { GoogleMapsRootProvider } from './components/GoogleMapsProvider';
import { ErrorBoundary } from './components/ErrorBoundary';
import { DashboardPage } from './pages/DashboardPage';
import { ReportIssuePage } from './pages/ReportIssuePage';
import { CityPulsePage } from './pages/CityPulsePage';
import { AIInsightsPage } from './pages/AIInsightsPage';
import { CityMapPage } from './pages/CityMapPage';
import { MyReportsPage } from './pages/MyReportsPage';
import { ProfilePage } from './pages/ProfilePage';
import { AdminPanelPage } from './pages/AdminPanelPage';
import { ReportDetailsPage } from './pages/ReportDetailsPage';
import type { CivicReport, NavSection } from './types/civic';

function PulseCityShell() {
  const {
    firebaseUser,
    userProfile,
    isAdmin,
    demoMode,
    reports,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
  } = usePulseCity();

  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [selectedReport, setSelectedReport] = useState<CivicReport | null>(null);
  const [previousSection, setPreviousSection] = useState<NavSection>('dashboard');

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const searchBoxRef = useRef<HTMLDivElement | null>(null);
  const notifBoxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
      if (notifBoxRef.current && !notifBoxRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const searchResults = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return [];
    return reports
      .filter(
        (r) =>
          r.title.toLowerCase().includes(q) ||
          r.category.toLowerCase().includes(q) ||
          r.locationName.toLowerCase().includes(q) ||
          r.neighborhood.toLowerCase().includes(q) ||
          r.reportCode.toLowerCase().includes(q),
      )
      .slice(0, 6);
  }, [globalSearch, reports]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  );

  function navigateTo(section: NavSection) {
    setActiveSection(section);
    setMobileMenuOpen(false);
  }

  function openReportDetails(report: CivicReport) {
    if (activeSection !== 'report-details') {
      setPreviousSection(activeSection);
    }
    setSelectedReport(report);
    setActiveSection('report-details');
    setSearchFocused(false);
    setGlobalSearch('');
    setMobileMenuOpen(false);
  }

  const navItems: Array<{
    id: NavSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'report', label: 'Report an Issue', icon: PlusCircle },
    { id: 'city-pulse', label: 'City Pulse', icon: Activity },
    { id: 'ai-insights', label: 'AI Insights', icon: Brain },
    { id: 'map', label: 'Map', icon: MapIcon },
    { id: 'my-reports', label: 'My Reports', icon: FileText },
    { id: 'profile', label: 'Profile', icon: User },
  ];

  if (isAdmin) {
    navItems.push({ id: 'admin', label: 'Admin Panel', icon: ShieldCheck });
  }

  return (
    <div className="min-h-screen flex bg-[#F4F7FB] dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Mobile Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/60 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Dark Navy Blue Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen w-64 shrink-0 bg-[#0B1736] text-slate-100 flex flex-col justify-between border-r border-slate-800/80 transition-transform duration-200 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div>
          {/* Brand Logo */}
          <div className="h-16 px-5 flex items-center justify-between border-b border-white/10">
            <button
              type="button"
              onClick={() => navigateTo('dashboard')}
              className="flex items-center gap-2.5 text-left"
            >
              <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center shadow-sm">
                <Activity className="w-5 h-5 text-white" />
              </div>
              <div>
                <div className="text-base font-bold tracking-tight text-white leading-tight whitespace-nowrap">
                  PulseCity AI
                </div>
                <div className="text-[11px] text-blue-200/75 leading-tight whitespace-nowrap">
                  Civic Intelligence
                </div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden p-1.5 rounded-lg text-slate-300 hover:bg-white/10"
              aria-label="Close navigation menu"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Primary Nav */}
          <nav className="p-3 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                activeSection === item.id ||
                (activeSection === 'report-details' && previousSection === item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Bottom User / Mode Summary */}
        <div className="p-4 border-t border-white/10 space-y-2.5">
          <div className="rounded-xl bg-white/5 px-3.5 py-2.5 text-xs">
            <div className="font-semibold text-white">
              {firebaseUser && !demoMode ? 'Live Cloud Database' : 'Hackathon Demo Mode'}
            </div>
            <div className="text-[11px] text-blue-200/80 mt-0.5">
              {firebaseUser
                ? `Signed in as ${userProfile?.displayName || firebaseUser.displayName || 'Citizen'}`
                : 'Exploring sample civic data'}
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigateTo('profile')}
            className="w-full py-2 px-3 rounded-xl bg-blue-600/20 hover:bg-blue-600/30 text-blue-200 text-xs font-semibold transition-colors text-center"
          >
            {firebaseUser ? 'Account & Settings' : 'Sign In with Google / Email'}
          </button>
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Utility Header */}
        <header className="sticky top-0 z-20 h-16 bg-white/95 dark:bg-slate-900/95 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 max-w-xl">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Global Search Bar */}
            <div ref={searchBoxRef} className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={globalSearch}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => {
                  setGlobalSearch(e.target.value);
                  setSearchFocused(true);
                }}
                placeholder="Search report titles, categories, locations, or IDs (e.g., PC-2026)..."
                className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />

              {searchFocused && globalSearch.trim().length > 0 && (
                <div className="absolute left-0 right-0 mt-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl overflow-hidden z-50">
                  {searchResults.length === 0 ? (
                    <div className="p-4 text-xs text-slate-500 dark:text-slate-400">
                      No matching reports for "{globalSearch}"
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {searchResults.map((res) => (
                        <button
                          key={res.id}
                          type="button"
                          onClick={() => openReportDetails(res)}
                          className="w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                        >
                          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                            <span className="font-mono text-blue-600 dark:text-blue-400">
                              {res.reportCode}
                            </span>
                            <span>
                              {res.category} · {res.status}
                            </span>
                          </div>
                          <div className="text-xs font-bold text-slate-900 dark:text-white mt-0.5 line-clamp-1">
                            {res.title}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {res.locationName} · {res.neighborhood}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right Header Controls */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Dark Mode Toggle */}
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label="Toggle dark mode"
              className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Notifications Dropdown */}
            <div ref={notifBoxRef} className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label="Open notifications"
                className="relative p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-md bg-blue-600 text-white text-[10px] font-bold flex items-center justify-center font-mono">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      Civic Notifications
                    </span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={() => markAllNotificationsRead()}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        <Check className="w-3 h-3" />
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                    {notifications.length === 0 ? (
                      <div className="p-5 text-center text-xs text-slate-500 dark:text-slate-400">
                        No notifications yet. Status updates on your reports will appear here.
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={async () => {
                            await markNotificationRead(n.id);
                            const linked = reports.find((r) => r.id === n.reportId);
                            if (linked) openReportDetails(linked);
                            setNotifOpen(false);
                          }}
                          className={`w-full text-left px-4 py-3 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/70 ${
                            n.read ? 'opacity-75' : 'bg-blue-50/40 dark:bg-blue-950/20'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                            <span className="font-mono text-blue-600 dark:text-blue-400">
                              {n.reportCode}
                            </span>
                            <span>{n.read ? 'Read' : 'Unread'}</span>
                          </div>
                          <div className="text-xs font-bold text-slate-900 dark:text-white mt-0.5">
                            {n.title}
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 line-clamp-2">
                            {n.message}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* User Profile Button */}
            <button
              type="button"
              onClick={() => navigateTo('profile')}
              className="inline-flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
            >
              {firebaseUser?.photoURL ? (
                <img
                  src={firebaseUser.photoURL}
                  alt={userProfile?.displayName || 'Profile'}
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-lg object-cover"
                />
              ) : (
                <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center">
                  <User className="w-3.5 h-3.5" />
                </div>
              )}
              <span className="hidden sm:inline text-xs font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap max-w-[120px] truncate">
                {firebaseUser
                  ? userProfile?.displayName || firebaseUser.displayName || 'Citizen'
                  : 'Demo Citizen'}
              </span>
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {activeSection === 'dashboard' && (
            <DashboardPage onNavigate={navigateTo} onOpenReport={openReportDetails} />
          )}
          {activeSection === 'report' && (
            <ReportIssuePage onNavigate={navigateTo} onOpenReport={openReportDetails} />
          )}
          {activeSection === 'city-pulse' && (
            <CityPulsePage onOpenReport={openReportDetails} />
          )}
          {activeSection === 'ai-insights' && (
            <AIInsightsPage onOpenReport={openReportDetails} />
          )}
          {activeSection === 'map' && <CityMapPage onOpenReport={openReportDetails} />}
          {activeSection === 'my-reports' && (
            <MyReportsPage onOpenReport={openReportDetails} onNavigate={navigateTo} />
          )}
          {activeSection === 'profile' && <ProfilePage />}
          {activeSection === 'admin' && <AdminPanelPage onOpenReport={openReportDetails} />}
          {activeSection === 'report-details' && selectedReport && (
            <ReportDetailsPage
              report={selectedReport}
              onBack={() => navigateTo(previousSection)}
            />
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

  useEffect(() => {
    const onQuota = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  return (
    <ErrorBoundary>
      {gmpQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      <GoogleMapsRootProvider>
        <PulseCityProvider>
          <PulseCityShell />
        </PulseCityProvider>
      </GoogleMapsRootProvider>
    </ErrorBoundary>
  );
}
