import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Brain,
  Camera,
  CheckCircle2,
  CopyCheck,
  Crosshair,
  Eye,
  Loader2,
  MapPin,
  Send,
  ThumbsUp,
  Trash2,
} from 'lucide-react';
import { usePulseCity } from '../context/PulseCityContext';
import { compressImageFile, findLocalDuplicateCandidates } from '../lib/civicAnalytics';
import { CityGoogleMap, WANADONGRI_CENTER } from '../components/CityGoogleMap';
import {
  CIVIC_CATEGORIES,
  MUNICIPAL_DEPARTMENTS,
  SEVERITY_LEVELS,
} from '../types/civic';
import type {
  AIReportAnalysis,
  AIVisionResult,
  CivicCategory,
  CivicReport,
  DuplicateCandidate,
  NavSection,
  SeverityLevel,
} from '../types/civic';

interface ReportIssuePageProps {
  onNavigate: (section: NavSection) => void;
  onOpenReport: (report: CivicReport) => void;
}

const NEIGHBORHOOD_PRESETS = [
  { name: 'Wanadongri Central', lat: 21.0938, lng: 78.9722 },
  { name: 'Hingna Road Corridor', lat: 21.0965, lng: 78.9810 },
  { name: 'Police Nagar', lat: 21.0992, lng: 78.9695 },
  { name: 'Isasani Road', lat: 21.0885, lng: 78.9668 },
  { name: 'Amar Nagar', lat: 21.0912, lng: 78.9765 },
  { name: 'Lokmanya Nagar', lat: 21.1018, lng: 78.9862 },
];

export function ReportIssuePage({ onNavigate, onOpenReport }: ReportIssuePageProps) {
  const { reports, submitReport, supportReport, firebaseUser, demoMode } = usePulseCity();

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<CivicCategory>('Road Damage');
  const [severity, setSeverity] = useState<SeverityLevel>('High');
  const [description, setDescription] = useState('');
  const [locationName, setLocationName] = useState('');
  const [neighborhood, setNeighborhood] = useState('Wanadongri Central');
  const [lat, setLat] = useState<number>(WANADONGRI_CENTER.lat);
  const [lng, setLng] = useState<number>(WANADONGRI_CENTER.lng);
  const [images, setImages] = useState<string[]>([]);

  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);

  const [visionLoading, setVisionLoading] = useState(false);
  const [visionResult, setVisionResult] = useState<AIVisionResult | null>(null);
  const [visionError, setVisionError] = useState<string | null>(null);

  const [duplicateCandidates, setDuplicateCandidates] = useState<DuplicateCandidate[]>([]);
  const [checkingDuplicates, setCheckingDuplicates] = useState(false);
  const [supportedDuplicateId, setSupportedDuplicateId] = useState<string | null>(null);

  const [showPreview, setShowPreview] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedReport, setSubmittedReport] = useState<CivicReport | null>(null);
  const [submittedAnalysis, setSubmittedAnalysis] = useState<AIReportAnalysis | null>(null);

  // Live duplicate detection whenever title, description, category, or coordinates change
  useEffect(() => {
    if (title.trim().length < 4 && description.trim().length < 10) {
      setDuplicateCandidates([]);
      return;
    }
    const localMatches = findLocalDuplicateCandidates(
      { title, description, category, lat, lng },
      reports,
    );
    setDuplicateCandidates(localMatches);
  }, [title, description, category, lat, lng, reports]);

  async function runSemanticDuplicateCheck() {
    if (title.trim().length < 4) return;
    setCheckingDuplicates(true);
    try {
      const localMatches = findLocalDuplicateCandidates(
        { title, description, category, lat, lng },
        reports,
      );
      const nearbySummary = reports.slice(0, 12).map((r) => ({
        id: r.id,
        title: r.title,
        category: r.category,
        locationName: r.locationName,
        description: r.description.slice(0, 160),
      }));
      const resp = await fetch('/api/ai/check-duplicates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          description,
          category,
          candidates: nearbySummary,
        }),
      });
      if (resp.ok) {
        const data = await resp.json();
        const aiMatches: DuplicateCandidate[] = [];
        for (const m of data.matches || []) {
          const found = reports.find((r) => r.id === m.id);
          if (found) {
            aiMatches.push({
              report: found,
              distanceMeters:
                localMatches.find((l) => l.report.id === found.id)?.distanceMeters ?? 250,
              score: m.similarityScore,
              reason: m.reason,
            });
          }
        }
        const merged = [...localMatches];
        for (const am of aiMatches) {
          if (!merged.some((x) => x.report.id === am.report.id)) {
            merged.push(am);
          }
        }
        setDuplicateCandidates(merged.sort((a, b) => b.score - a.score).slice(0, 4));
      }
    } catch {
      // keep deterministic local matches
    } finally {
      setCheckingDuplicates(false);
    }
  }

  function detectGpsLocation() {
    if (!navigator.geolocation) {
      setGpsStatus('Geolocation is not supported by your browser.');
      return;
    }
    setGpsLoading(true);
    setGpsStatus(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const detectedLat = Number(pos.coords.latitude.toFixed(6));
        const detectedLng = Number(pos.coords.longitude.toFixed(6));
        setLat(detectedLat);
        setLng(detectedLng);
        if (!locationName.trim()) {
          setLocationName(`GPS Coordinate (${detectedLat.toFixed(4)}, ${detectedLng.toFixed(4)})`);
        }
        setGpsStatus(`GPS locked (±${Math.round(pos.coords.accuracy)}m accuracy)`);
        setGpsLoading(false);
      },
      (err) => {
        setGpsStatus(`Unable to read GPS (${err.message}). Click the map to set pin manually.`);
        setGpsLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setFormError(null);
    try {
      const remaining = 3 - images.length;
      const toProcess = files.slice(0, remaining);
      const compressed = await Promise.all(toProcess.map((f) => compressImageFile(f)));
      const nextImages = [...images, ...compressed].slice(0, 3);
      setImages(nextImages);
      if (compressed[0]) {
        void analyzeUploadedPhoto(compressed[0]);
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not process uploaded image.');
    }
    e.target.value = '';
  }

  async function analyzeUploadedPhoto(imageDataUrl: string) {
    setVisionLoading(true);
    setVisionError(null);
    try {
      const resp = await fetch('/api/ai/analyze-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageDataUrl }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'AI vision analysis failed.');
      }
      setVisionResult(data.vision);
    } catch (err) {
      setVisionError(err instanceof Error ? err.message : 'Image analysis unavailable.');
    } finally {
      setVisionLoading(false);
    }
  }

  function validateForm(): boolean {
    if (title.trim().length < 3) {
      setFormError('Please enter a descriptive issue title (at least 3 characters).');
      return false;
    }
    if (description.trim().length < 10) {
      setFormError('Please describe the civic problem in at least 10 characters.');
      return false;
    }
    if (locationName.trim().length < 2) {
      setFormError('Please enter a street address, intersection, or landmark.');
      return false;
    }
    setFormError(null);
    return true;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validateForm()) return;

    setSubmitting(true);
    setAiError(null);

    let aiAnalysis: AIReportAnalysis | undefined;
    try {
      const aiResp = await fetch('/api/ai/analyze-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          category,
          locationName: locationName.trim(),
          neighborhood: neighborhood.trim(),
          imageDataUrl: images[0],
        }),
      });
      const aiJson = await aiResp.json();
      if (!aiResp.ok) {
        setAiError(aiJson.error || 'AI analysis could not be completed.');
      } else {
        aiAnalysis = aiJson.analysis;
      }
    } catch (err) {
      setAiError(
        err instanceof Error
          ? err.message
          : 'AI analysis service unreachable; submitting citizen report directly.',
      );
    }

    try {
      // Never overwrite citizen-submitted category or severity; only use AI for triage score & suggested department
      const defaultDept =
        MUNICIPAL_DEPARTMENTS.find((d) =>
          (d.categories as readonly string[]).includes(category),
        )?.name || 'Public Works & Roads';

      const created = await submitReport({
        title: title.trim(),
        description: description.trim(),
        category,
        severity,
        locationName: locationName.trim(),
        neighborhood: neighborhood.trim(),
        lat,
        lng,
        imageUrls: images,
        priorityScore: aiAnalysis?.priorityScore ?? (severity === 'Critical' ? 90 : severity === 'High' ? 75 : severity === 'Medium' ? 55 : 35),
        assignedDepartment: aiAnalysis?.suggestedDepartment || defaultDept,
        aiAnalysis,
      });

      setSubmittedReport(created);
      setSubmittedAnalysis(aiAnalysis || null);
      setShowPreview(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save civic report.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSupportDuplicate(cand: DuplicateCandidate) {
    await supportReport(cand.report.id, {
      sourceTitle: title || cand.report.title,
      similarityScore: cand.score,
    });
    setSupportedDuplicateId(cand.report.id);
  }

  if (submittedReport) {
    return (
      <div className="max-w-3xl mx-auto bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-xs">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-mono text-emerald-700 dark:text-emerald-400">
              {submittedReport.reportCode} · {submittedReport.isDemo ? 'Demo Mode Record' : 'Saved to Cloud Firestore'}
            </div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white mt-1">
              Civic Report Submitted Successfully
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              Your complaint has been logged, assigned to{' '}
              <span className="font-semibold">{submittedReport.assignedDepartment}</span>, and added to My Reports and live city analytics.
            </p>
          </div>
        </div>

        {aiError && (
          <div className="mt-4 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-200">
            Note: {aiError} Your original citizen report was preserved and saved cleanly.
          </div>
        )}

        {submittedAnalysis && (
          <div className="mt-6 rounded-xl border border-blue-100 dark:border-blue-900/50 bg-blue-50/60 dark:bg-blue-950/20 p-5">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white mb-3">
              <Brain className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              Gemini AI Civic Triage Summary
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs mb-3">
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">AI Detected Category</span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {submittedAnalysis.detectedCategory}
                </span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">AI Severity & Priority</span>
                <span className="font-semibold text-slate-900 dark:text-white font-mono">
                  {submittedAnalysis.severityLevel} ({submittedAnalysis.priorityScore}/100)
                </span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">Confidence</span>
                <span className="font-semibold text-slate-900 dark:text-white font-mono">
                  {submittedAnalysis.confidenceScore}%
                </span>
              </div>
            </div>
            <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              <span className="font-semibold">Impact:</span> {submittedAnalysis.communityImpact}
            </p>
            <p className="text-xs text-slate-700 dark:text-slate-300 mt-1.5 leading-relaxed">
              <span className="font-semibold">Recommended Action:</span> {submittedAnalysis.recommendedAction}
            </p>
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onOpenReport(submittedReport)}
            className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors"
          >
            View Report Details
          </button>
          <button
            type="button"
            onClick={() => onNavigate('my-reports')}
            className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium transition-colors"
          >
            Go to My Reports
          </button>
          <button
            type="button"
            onClick={() => {
              setSubmittedReport(null);
              setSubmittedAnalysis(null);
              setTitle('');
              setDescription('');
              setLocationName('');
              setImages([]);
              setVisionResult(null);
            }}
            className="px-4 py-2.5 rounded-xl text-blue-600 dark:text-blue-400 hover:underline text-sm font-medium"
          >
            Report Another Issue
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Report an Issue</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Submit local civic problems with GPS coordinates and photos for instant AI analysis.
          </p>
        </div>
        {!firebaseUser && demoMode && (
          <div className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 px-3 py-1.5 rounded-lg">
            Submitting in Demo Mode · Sign in via Profile to persist permanently in Cloud Firestore
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Form Column */}
        <form
          onSubmit={handleSubmit}
          className="xl:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-5 shadow-xs"
        >
          {formError && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Issue Title *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={runSemanticDuplicateCheck}
              maxLength={140}
              placeholder="e.g., Deep pothole on Hingna Road near Wanadongri bus stop"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Category *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as CivicCategory)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {CIVIC_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Citizen Severity Assessment *
              </label>
              <select
                value={severity}
                onChange={(e) => setSeverity(e.target.value as SeverityLevel)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {SEVERITY_LEVELS.map((sev) => (
                  <option key={sev} value={sev}>
                    {sev}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Description *
            </label>
            <textarea
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              onBlur={runSemanticDuplicateCheck}
              maxLength={2000}
              placeholder="Describe exact dimensions, safety impact, affected lanes or sidewalks, and how long the issue has persisted..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
            />
          </div>

          {/* Location & GPS */}
          <div className="space-y-3 pt-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Location & GPS Coordinates *
              </label>
              <button
                type="button"
                onClick={detectGpsLocation}
                disabled={gpsLoading}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/50 text-xs font-semibold transition-colors"
              >
                {gpsLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Crosshair className="w-3.5 h-3.5" />
                )}
                Detect My GPS Location
              </button>
            </div>

            {gpsStatus && (
              <p className="text-xs text-slate-500 dark:text-slate-400">{gpsStatus}</p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={locationName}
                onChange={(e) => setLocationName(e.target.value)}
                maxLength={160}
                placeholder="Street intersection or landmark"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
                required
              />
              <select
                aria-label="Neighborhood"
                value={neighborhood}
                onChange={(e) => {
                  const n = e.target.value;
                  setNeighborhood(n);
                  const found = NEIGHBORHOOD_PRESETS.find((p) => p.name === n);
                  if (found) {
                    setLat(found.lat);
                    setLng(found.lng);
                  }
                }}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
              >
                {NEIGHBORHOOD_PRESETS.map((p) => (
                  <option key={p.name} value={p.name}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-slate-500 dark:text-slate-400 block mb-1">Latitude</span>
                <input
                  type="number"
                  step="0.000001"
                  value={lat}
                  onChange={(e) => setLat(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-1.5 font-mono text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block mb-1">Longitude</span>
                <input
                  type="number"
                  step="0.000001"
                  value={lng}
                  onChange={(e) => setLng(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-1.5 font-mono text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-1.5">
                Search a place in Wanadongri, click on the map, or drag the blue pin to set exact GPS coordinates:
              </p>
              <CityGoogleMap
                reports={[]}
                heightClass="h-[240px]"
                showHeatmap={false}
                showSearch={true}
                center={[lat, lng]}
                zoom={15}
                interactivePinMode={true}
                selectedPin={{ lat, lng }}
                onMapClick={(clickLat, clickLng) => {
                  setLat(clickLat);
                  setLng(clickLng);
                }}
                onPlacePicked={(place) => {
                  setLat(place.lat);
                  setLng(place.lng);
                  if (!locationName.trim()) {
                    setLocationName(place.name.slice(0, 160));
                  }
                }}
              />
            </div>
          </div>

          {/* Multi-photo upload & Gemini Vision */}
          <div className="space-y-3 pt-1">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Upload Photographs (up to 3)
              </label>
              <span className="text-[11px] text-slate-400">{images.length} / 3 attached</span>
            </div>

            {images.length < 3 && (
              <label className="flex items-center justify-center gap-2 border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-4 cursor-pointer hover:border-blue-400 dark:hover:border-blue-600 transition-colors bg-slate-50/50 dark:bg-slate-800/30">
                <Camera className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Choose JPEG, PNG, or WebP evidence photo
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>
            )}

            {images.length > 0 && (
              <div className="grid grid-cols-3 gap-3">
                {images.map((img, idx) => (
                  <div
                    key={idx}
                    className="relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 h-24 group"
                  >
                    <img
                      src={img}
                      alt={`Uploaded evidence ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label="Remove photo"
                      className="absolute top-1.5 right-1.5 p-1 rounded-md bg-slate-900/80 text-white hover:bg-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {images.length > 0 && (
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => analyzeUploadedPhoto(images[0])}
                  disabled={visionLoading}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                >
                  {visionLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Brain className="w-3.5 h-3.5" />
                  )}
                  {visionLoading ? 'Analyzing photo with Gemini Vision...' : 'Re-scan Photo with Gemini Vision'}
                </button>
              </div>
            )}
          </div>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                if (validateForm()) setShowPreview((p) => !p);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium transition-colors"
            >
              <Eye className="w-4 h-4" />
              {showPreview ? 'Hide Preview' : 'Preview Report'}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold shadow-xs transition-colors"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Running AI Analysis & Saving...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  Submit Civic Report
                </>
              )}
            </button>
          </div>
        </form>

        {/* Right Intelligence Rail: Vision Analysis + Duplicate Detection + Pre-submit Preview */}
        <div className="xl:col-span-5 space-y-5">
          {/* AI Image Vision Analysis Card */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
            <div className="flex items-center gap-2 mb-2">
              <Brain className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                AI Image Inspection (Gemini Vision)
              </h2>
            </div>
            {visionLoading ? (
              <div className="py-6 flex items-center gap-2 text-xs text-slate-500">
                <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                Inspecting uploaded photograph for visible civic hazards...
              </div>
            ) : visionError ? (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">
                {visionError}
              </div>
            ) : visionResult ? (
              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900 dark:text-white text-sm">
                    {visionResult.detectedIssue}
                  </span>
                  <span className="font-mono text-blue-600 dark:text-blue-400">
                    {visionResult.confidenceScore}% conf.
                  </span>
                </div>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                  {visionResult.explanation}
                </p>
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1 text-slate-600 dark:text-slate-300">
                  <div>
                    <span className="font-semibold">Estimated Severity:</span> {visionResult.estimatedSeverity}
                  </div>
                  <div>
                    <span className="font-semibold">Suggested Category:</span> {visionResult.suggestedCategory}
                  </div>
                  <div>
                    <span className="font-semibold">Department:</span> {visionResult.suggestedDepartment}
                  </div>
                  <div>
                    <span className="font-semibold">Next Action:</span> {visionResult.recommendedNextAction}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCategory(visionResult.suggestedCategory);
                    setSeverity(visionResult.estimatedSeverity);
                    if (!title.trim()) setTitle(visionResult.detectedIssue);
                  }}
                  className="mt-2 w-full py-2 px-3 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/40 font-semibold transition-colors"
                >
                  Apply AI Suggestions to Form
                </button>
              </div>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Upload a photograph of the civic problem and Gemini Vision will identify visible hazards, estimate severity, and suggest the responsible municipal department.
              </p>
            )}
          </div>

          {/* Duplicate Complaint Detection Card */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <CopyCheck className="w-4 h-4 text-orange-600 dark:text-orange-400" />
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Duplicate Complaint Check
                </h2>
              </div>
              {checkingDuplicates && <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />}
            </div>

            {duplicateCandidates.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No matching existing complaints detected near ({lat.toFixed(4)}, {lng.toFixed(4)}). As you type, nearby similar reports will appear here so you can endorse them instead of creating duplicates.
              </p>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-orange-700 dark:text-orange-300">
                  Possible existing reports found nearby. You can support an existing report below or still submit yours if this is a distinct issue.
                </p>
                {duplicateCandidates.map((cand) => {
                  const alreadySupported =
                    supportedDuplicateId === cand.report.id ||
                    cand.report.supporterIds.includes(firebaseUser?.uid || 'demo-citizen-1');
                  return (
                    <div
                      key={cand.report.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-3.5 space-y-2"
                    >
                      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="font-mono">
                          {cand.report.reportCode} · {cand.score}% match
                        </span>
                        <span>{cand.report.status}</span>
                      </div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white">
                        {cand.report.title}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {cand.reason} · {cand.report.supportCount} citizen supporters
                      </div>
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          disabled={alreadySupported}
                          onClick={() => handleSupportDuplicate(cand)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:bg-emerald-600 text-white text-xs font-semibold transition-colors"
                        >
                          <ThumbsUp className="w-3 h-3" />
                          {alreadySupported ? 'Supported (+1)' : 'Support Existing Report'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenReport(cand.report)}
                          className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          Inspect
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Pre-submit Report Preview */}
          {showPreview && (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-blue-200 dark:border-blue-800 p-5 shadow-xs space-y-3">
              <div className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                Pre-Submission Report Preview
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">{title}</h3>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {category} · {severity} Severity · {neighborhood}
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                {description}
              </p>
              <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <MapPin className="w-3.5 h-3.5" />
                <span>
                  {locationName} ({lat.toFixed(4)}, {lng.toFixed(4)})
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
