import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AdvancedMarker,
  APILoadingStatus,
  Circle,
  InfoWindow,
  Map as GoogleMap,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { Compass, Loader2, MapPin, Search, X } from 'lucide-react';
import { useGoogleMapsConfig } from './GoogleMapsProvider';
import type { CivicReport, SeverityLevel } from '../types/civic';

// Wanadongri, Hingna Road, Nagpur, Maharashtra, India
export const WANADONGRI_CENTER = { lat: 21.0938, lng: 78.9722 };

// Regional bias box covering Wanadongri, Hingna, and Nagpur
const WANADONGRI_BIAS_BOUNDS: google.maps.LatLngBoundsLiteral = {
  south: 21.02,
  west: 78.88,
  north: 21.18,
  east: 79.09,
};

interface CityGoogleMapProps {
  reports: CivicReport[];
  heightClass?: string;
  showHeatmap?: boolean;
  showSearch?: boolean;
  onSelectReport?: (report: CivicReport) => void;
  center?: [number, number];
  zoom?: number;
  interactivePinMode?: boolean;
  onMapClick?: (lat: number, lng: number) => void;
  onPlacePicked?: (placeInfo: { name: string; lat: number; lng: number }) => void;
  selectedPin?: { lat: number; lng: number } | null;
}

const SEVERITY_COLORS: Record<SeverityLevel, { fill: string; ring: string }> = {
  Critical: { fill: '#DC2626', ring: 'rgba(220, 38, 38, 0.28)' },
  High: { fill: '#EA580C', ring: 'rgba(234, 88, 12, 0.25)' },
  Medium: { fill: '#D97706', ring: 'rgba(217, 119, 6, 0.22)' },
  Low: { fill: '#2563EB', ring: 'rgba(37, 99, 235, 0.22)' },
};

const CATEGORY_SHORT: Record<string, string> = {
  'Road Damage': 'RD',
  'Traffic Problems': 'TR',
  'Water Leakage': 'WL',
  'Garbage and Waste': 'GW',
  'Streetlight Problems': 'SL',
  'Drainage Problems': 'DR',
  'Public Safety': 'PS',
  'Air Pollution': 'AP',
  'Water Pollution': 'WP',
  'Public Infrastructure': 'PI',
  Other: 'OT',
};

function checkQuotaError(err: unknown) {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  if (
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('OverQuotaMapError') ||
    msg.includes('QuotaExceededError') ||
    msg.includes('429')
  ) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
}

interface ReportMarkerItemProps {
  report: CivicReport;
  isOpen: boolean;
  onToggleOpen: () => void;
  onClose: () => void;
  onSelectReport?: (report: CivicReport) => void;
}

function ReportMarkerItem({
  report,
  isOpen,
  onToggleOpen,
  onClose,
  onSelectReport,
}: ReportMarkerItemProps) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const colors = SEVERITY_COLORS[report.severity] || SEVERITY_COLORS.Medium;
  const code = CATEGORY_SHORT[report.category] || 'PC';
  const isResolved = report.status === 'Resolved';
  const badgeColor = isResolved ? '#16A34A' : colors.fill;
  const ringColor = isResolved ? 'rgba(22,163,74,0.22)' : colors.ring;

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: report.lat, lng: report.lng }}
        title={`${report.reportCode}: ${report.title}`}
        onClick={onToggleOpen}
      >
        <div
          style={{
            width: 30,
            height: 30,
            borderRadius: '9999px',
            background: badgeColor,
            border: '2.5px solid #ffffff',
            boxShadow: `0 2px 8px rgba(15,23,42,0.35), 0 0 0 4px ${ringColor}`,
            color: '#ffffff',
            fontSize: 10,
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            letterSpacing: '-0.02em',
            cursor: 'pointer',
          }}
        >
          {code}
        </div>
      </AdvancedMarker>

      {isOpen && marker && (
        <InfoWindow anchor={marker} maxWidth={260} onCloseClick={onClose}>
          <div className="p-1 text-slate-900" style={{ minWidth: 200 }}>
            <div className="text-[11px] font-mono text-blue-700 font-semibold">
              {report.reportCode} · {report.severity} · {report.status}
            </div>
            <div className="text-xs font-bold text-slate-900 mt-0.5 leading-snug">
              {report.title}
            </div>
            <div className="text-[11px] text-slate-600 mt-1">
              {report.locationName} ({report.neighborhood})
            </div>
            {onSelectReport && (
              <button
                type="button"
                onClick={() => onSelectReport(report)}
                className="mt-2.5 w-full py-1.5 px-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                View Report Details
              </button>
            )}
          </div>
        </InfoWindow>
      )}
    </>
  );
}

interface InnerMapControllerProps {
  reports: CivicReport[];
  interactivePinMode: boolean;
  centerProp?: [number, number];
  zoomProp?: number;
  selectedPin?: { lat: number; lng: number } | null;
  showSearch: boolean;
  onPlacePicked?: (placeInfo: { name: string; lat: number; lng: number }) => void;
  onMapClick?: (lat: number, lng: number) => void;
}

function InnerMapController({
  reports,
  interactivePinMode,
  centerProp,
  zoomProp,
  selectedPin,
  showSearch,
  onPlacePicked,
  onMapClick,
}: InnerMapControllerProps) {
  const map = useMap();
  const placesLib = useMapsLibrary('places');

  const [queryText, setQueryText] = useState('');
  const [suggestions, setSuggestions] = useState<google.maps.places.AutocompleteSuggestion[]>([]);
  const [searching, setSearching] = useState(false);
  const [focusingWanadongri, setFocusingWanadongri] = useState(false);
  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const initialFitDoneRef = useRef(false);

  // Fit bounds on initial report load or center on Wanadongri, Nagpur
  useEffect(() => {
    if (!map || interactivePinMode) return;
    if (reports.length === 0) {
      map.setCenter(WANADONGRI_CENTER);
      map.setZoom(zoomProp || 14);
      return;
    }
    if (initialFitDoneRef.current) return;
    const valid = reports.filter((r) => Number.isFinite(r.lat) && Number.isFinite(r.lng));
    if (valid.length === 0) return;

    if (valid.length === 1) {
      map.setCenter({ lat: valid[0].lat, lng: valid[0].lng });
      map.setZoom(15);
    } else {
      const bounds = new google.maps.LatLngBounds();
      for (const r of valid) {
        bounds.extend({ lat: r.lat, lng: r.lng });
      }
      map.fitBounds(bounds, { top: 44, right: 44, bottom: 44, left: 44 });
    }
    initialFitDoneRef.current = true;
  }, [map, reports, interactivePinMode, zoomProp]);

  // Pan to updated center or pin in interactive pin mode
  useEffect(() => {
    if (!map || !interactivePinMode) return;
    const target = selectedPin
      ? { lat: selectedPin.lat, lng: selectedPin.lng }
      : centerProp
        ? { lat: centerProp[0], lng: centerProp[1] }
        : WANADONGRI_CENTER;
    if (Number.isFinite(target.lat) && Number.isFinite(target.lng)) {
      map.panTo(target);
    }
  }, [map, interactivePinMode, selectedPin, centerProp]);

  // Places Autocomplete (modern AutocompleteSuggestion + AutocompleteSessionToken)
  useEffect(() => {
    if (!showSearch || !placesLib) return;
    const trimmed = queryText.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        setSearching(true);
        if (!sessionTokenRef.current) {
          sessionTokenRef.current = new placesLib.AutocompleteSessionToken();
        }
        const res = await placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: trimmed,
          sessionToken: sessionTokenRef.current,
          includedRegionCodes: ['in'],
          locationBias: WANADONGRI_BIAS_BOUNDS,
        });
        if (!cancelled) {
          setSuggestions(res?.suggestions || []);
        }
      } catch (err) {
        checkQuotaError(err);
        if (!cancelled) setSuggestions([]);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 260);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [placesLib, queryText, showSearch]);

  const handleSelectSuggestion = useCallback(
    async (suggestion: google.maps.places.AutocompleteSuggestion) => {
      if (!placesLib || !suggestion.placePrediction) return;
      try {
        const place = suggestion.placePrediction.toPlace();
        await place.fetchFields({
          fields: ['displayName', 'formattedAddress', 'location', 'viewport'],
        });
        const loc = place.location;
        if (loc && map) {
          const latVal = Number(loc.lat().toFixed(6));
          const lngVal = Number(loc.lng().toFixed(6));
          if (place.viewport) {
            map.fitBounds(place.viewport);
          } else {
            map.panTo({ lat: latVal, lng: lngVal });
            map.setZoom(16);
          }
          const label = place.displayName || place.formattedAddress || suggestion.placePrediction.text.text;
          onPlacePicked?.({ name: label, lat: latVal, lng: lngVal });
          if (interactivePinMode) {
            onMapClick?.(latVal, lngVal);
          }
        }
        setQueryText('');
        setSuggestions([]);
        sessionTokenRef.current = null;
      } catch (err) {
        checkQuotaError(err);
      }
    },
    [placesLib, map, onPlacePicked, interactivePinMode, onMapClick],
  );

  const centerOnWanadongri = useCallback(async () => {
    if (!map) return;
    setFocusingWanadongri(true);
    try {
      if (placesLib?.Place?.searchByText) {
        const { places } = await placesLib.Place.searchByText({
          textQuery: 'Wanadongri, Nagpur, Maharashtra, India',
          fields: ['location', 'viewport'],
          region: 'IN',
        });
        const target = places?.[0];
        if (target?.viewport) {
          map.fitBounds(target.viewport);
          return;
        }
        if (target?.location) {
          map.panTo(target.location);
          map.setZoom(14);
          return;
        }
      }
    } catch (err) {
      checkQuotaError(err);
    } finally {
      setFocusingWanadongri(false);
    }
    map.panTo(WANADONGRI_CENTER);
    map.setZoom(14);
  }, [map, placesLib]);

  return (
    <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
      {showSearch ? (
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Search streets or landmarks in Wanadongri, Hingna Road, Nagpur..."
            className="w-full pl-8 pr-8 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          {(queryText || searching) && (
            <button
              type="button"
              onClick={() => {
                setQueryText('');
                setSuggestions([]);
              }}
              aria-label="Clear place search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              {searching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <X className="w-3.5 h-3.5" />}
            </button>
          )}

          {suggestions.length > 0 && (
            <ul className="absolute left-0 right-0 mt-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-lg z-30 max-h-52 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {suggestions.map((s, idx) => (
                <li key={s.placePrediction?.placeId || idx}>
                  <button
                    type="button"
                    onClick={() => void handleSelectSuggestion(s)}
                    className="w-full text-left px-3 py-2 text-xs hover:bg-blue-50 dark:hover:bg-slate-800 flex items-start gap-2 transition-colors"
                  >
                    <MapPin className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
                    <span className="text-slate-800 dark:text-slate-200">
                      {s.placePrediction?.text.text}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <div className="text-xs font-medium text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-blue-600" />
          <span>Wanadongri, Nagpur, Maharashtra, India</span>
        </div>
      )}

      <button
        type="button"
        onClick={() => void centerOnWanadongri()}
        disabled={focusingWanadongri}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors shrink-0"
      >
        {focusingWanadongri ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : (
          <Compass className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
        )}
        Center on Wanadongri
      </button>
    </div>
  );
}

export function CityGoogleMap({
  reports,
  heightClass = 'h-[360px]',
  showHeatmap = true,
  showSearch = true,
  onSelectReport,
  center,
  zoom = 14,
  interactivePinMode = false,
  onMapClick,
  onPlacePicked,
  selectedPin = null,
}: CityGoogleMapProps) {
  const { mapsApiKey, configLoading, configError } = useGoogleMapsConfig();
  const loadingStatus = useApiLoadingStatus();
  const [openReportId, setOpenReportId] = useState<string | null>(null);

  const initialCenter = useMemo(() => {
    if (selectedPin && Number.isFinite(selectedPin.lat) && Number.isFinite(selectedPin.lng)) {
      return { lat: selectedPin.lat, lng: selectedPin.lng };
    }
    if (center && Number.isFinite(center[0]) && Number.isFinite(center[1])) {
      return { lat: center[0], lng: center[1] };
    }
    return WANADONGRI_CENTER;
  }, [selectedPin, center]);

  const validReports = useMemo(
    () => reports.filter((r) => Number.isFinite(r.lat) && Number.isFinite(r.lng)),
    [reports],
  );

  if (configLoading) {
    return (
      <div
        className={`w-full ${heightClass} rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 flex flex-col items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400`}
      >
        <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
        <span>Loading Google Maps for Wanadongri, Nagpur...</span>
      </div>
    );
  }

  if (!mapsApiKey || configError) {
    return (
      <div
        className={`w-full ${heightClass} rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/30 p-6 flex flex-col items-center justify-center text-center gap-2`}
      >
        <MapPin className="w-6 h-6 text-amber-600 dark:text-amber-400" />
        <div className="text-sm font-bold text-slate-900 dark:text-white">
          Google Maps API Key Required
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-300 max-w-md">
          {configError ||
            'Configure VITE_GOOGLE_MAPS_API_KEY in AI Studio Secrets or restart the server after enabling Google Maps to render Wanadongri, Nagpur.'}
        </p>
      </div>
    );
  }

  if (
    loadingStatus === APILoadingStatus.FAILED ||
    loadingStatus === APILoadingStatus.AUTH_FAILURE
  ) {
    return (
      <div
        className={`w-full ${heightClass} rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50/70 dark:bg-rose-950/30 p-6 flex flex-col items-center justify-center text-center gap-2`}
      >
        <MapPin className="w-6 h-6 text-rose-600 dark:text-rose-400" />
        <div className="text-sm font-bold text-slate-900 dark:text-white">
          Unable to Load Google Maps
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-300 max-w-md">
          Please check your Google Maps API key, referrer restrictions, or daily quota.
        </p>
      </div>
    );
  }

  return (
    <div className="w-full">
      <InnerMapController
        reports={validReports}
        interactivePinMode={interactivePinMode}
        centerProp={center}
        zoomProp={zoom}
        selectedPin={selectedPin}
        showSearch={showSearch}
        onPlacePicked={onPlacePicked}
        onMapClick={onMapClick}
      />

      <div
        className={`w-full ${heightClass} rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900`}
      >
        <GoogleMap
          mapId="DEMO_MAP_ID"
          defaultCenter={initialCenter}
          defaultZoom={zoom}
          gestureHandling="greedy"
          mapTypeControl={true}
          streetViewControl={true}
          fullscreenControl={true}
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          style={{ width: '100%', height: '100%' }}
          onClick={(ev) => {
            const ll = ev.detail?.latLng;
            if (ll && onMapClick) {
              onMapClick(Number(ll.lat.toFixed(6)), Number(ll.lng.toFixed(6)));
            }
          }}
        >
          {/* Severity hotspot circles */}
          {showHeatmap &&
            validReports.map((r) => {
              const colors = SEVERITY_COLORS[r.severity] || SEVERITY_COLORS.Medium;
              const radiusMeters =
                r.status === 'Resolved' ? 120 : 180 + (r.priorityScore || 50) * 1.8;
              return (
                <Circle
                  key={`heat-${r.id}`}
                  center={{ lat: r.lat, lng: r.lng }}
                  radius={radiusMeters}
                  strokeOpacity={0}
                  strokeWeight={0}
                  fillColor={colors.fill}
                  fillOpacity={r.status === 'Resolved' ? 0.08 : 0.16}
                  clickable={false}
                />
              );
            })}

          {/* Report markers */}
          {validReports.map((r) => (
            <ReportMarkerItem
              key={r.id}
              report={r}
              isOpen={openReportId === r.id}
              onToggleOpen={() =>
                setOpenReportId((curr) => (curr === r.id ? null : r.id))
              }
              onClose={() => setOpenReportId(null)}
              onSelectReport={onSelectReport}
            />
          ))}

          {/* Interactive pin selection marker for Report an Issue */}
          {selectedPin &&
            Number.isFinite(selectedPin.lat) &&
            Number.isFinite(selectedPin.lng) && (
              <AdvancedMarker
                position={{ lat: selectedPin.lat, lng: selectedPin.lng }}
                draggable={interactivePinMode}
                title="Selected Incident Location in Wanadongri, Nagpur"
                onDragEnd={(e) => {
                  const pos = e.latLng;
                  if (pos && onMapClick) {
                    onMapClick(Number(pos.lat().toFixed(6)), Number(pos.lng().toFixed(6)));
                  }
                }}
              >
                <div
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: '9999px',
                    background: '#1D4ED8',
                    border: '3px solid #FFFFFF',
                    boxShadow: '0 3px 10px rgba(29,78,216,0.45)',
                    cursor: interactivePinMode ? 'grab' : 'default',
                  }}
                />
              </AdvancedMarker>
            )}
        </GoogleMap>
      </div>
    </div>
  );
}
