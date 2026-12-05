import React, { createContext, useContext, useEffect, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';

interface GoogleMapsContextState {
  mapsApiKey: string;
  configLoading: boolean;
  configError: string | null;
}

const GoogleMapsConfigContext = createContext<GoogleMapsContextState>({
  mapsApiKey: '',
  configLoading: true,
  configError: null,
});

export function useGoogleMapsConfig() {
  return useContext(GoogleMapsConfigContext);
}

export function GoogleMapsRootProvider({ children }: { children: React.ReactNode }) {
  const envKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '';
  const initialKey = envKey && envKey !== 'MY_GOOGLE_MAPS_API_KEY' ? envKey : '';

  const [mapsApiKey, setMapsApiKey] = useState<string>(initialKey);
  const [configLoading, setConfigLoading] = useState<boolean>(!initialKey);
  const [configError, setConfigError] = useState<string | null>(null);

  useEffect(() => {
    if (initialKey) return;
    let active = true;
    fetch('/api/maps-config')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('Failed to load Maps configuration'))))
      .then((data: { apiKey?: string }) => {
        if (!active) return;
        if (data.apiKey) {
          setMapsApiKey(data.apiKey);
        } else {
          setConfigError('Google Maps API key is not configured yet.');
        }
      })
      .catch((err) => {
        if (!active) return;
        setConfigError(err instanceof Error ? err.message : 'Unable to load Google Maps configuration.');
      })
      .finally(() => {
        if (active) setConfigLoading(false);
      });
    return () => {
      active = false;
    };
  }, [initialKey]);

  return (
    <GoogleMapsConfigContext.Provider value={{ mapsApiKey, configLoading, configError }}>
      {mapsApiKey ? (
        <APIProvider
          apiKey={mapsApiKey}
          libraries={['places', 'marker']}
          language="en"
          region="IN"
        >
          {children}
        </APIProvider>
      ) : (
        children
      )}
    </GoogleMapsConfigContext.Provider>
  );
}
