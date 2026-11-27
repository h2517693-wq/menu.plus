/// <reference types="google.maps" />
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  APILoadingStatus,
  APIProvider,
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
  useApiLoadingStatus,
  useMapsLibrary,
  type MapCameraChangedEvent,
  type MapMouseEvent,
} from '@vis.gl/react-google-maps';
import {
  Crosshair,
  ExternalLink,
  Loader2,
  MapPin,
  Maximize2,
  Minimize2,
  Navigation,
  Search,
} from 'lucide-react';
import { reverseGeocodeCoords, searchAddressText } from '../lib/api';
import type { Language } from '../types';

export interface DeliveryMapSelection {
  lat: number;
  lng: number;
  address?: string;
}

interface DeliveryMapPickerProps {
  lang: Language;
  apiKey?: string;
  lat: number | null;
  lng: number | null;
  onSelectLocation: (coords: DeliveryMapSelection) => void;
  onGpsError: (msg: string) => void;
}

const DEFAULT_CENTER = { lat: 24.7136, lng: 46.6753 };

interface SearchCandidate {
  id: string;
  label: string;
  secondary?: string;
  source: 'places' | 'server';
  lat?: number;
  lng?: number;
  placePrediction?: google.maps.places.PlacePrediction;
}

function InteractiveGoogleMapInner({
  lang,
  lat,
  lng,
  expanded,
  onToggleExpand,
  onSelectLocation,
  onGpsError,
  onFallbackTriggered,
}: {
  lang: Language;
  lat: number | null;
  lng: number | null;
  expanded: boolean;
  onToggleExpand: () => void;
  onSelectLocation: (coords: DeliveryMapSelection) => void;
  onGpsError: (msg: string) => void;
  onFallbackTriggered: () => void;
}) {
  const isAr = lang === 'ar';
  const apiStatus = useApiLoadingStatus();
  const placesLib = useMapsLibrary('places');

  const [camera, setCamera] = useState<{ center: google.maps.LatLngLiteral; zoom: number }>({
    center: lat !== null && lng !== null ? { lat, lng } : DEFAULT_CENTER,
    zoom: lat !== null && lng !== null ? 16 : 12,
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [suggestions, setSuggestions] = useState<SearchCandidate[]>([]);
  const [locatingGps, setLocatingGps] = useState(false);
  const [resolvingAddress, setResolvingAddress] = useState(false);
  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);

  useEffect(() => {
    if (apiStatus === APILoadingStatus.FAILED || apiStatus === APILoadingStatus.AUTH_FAILURE) {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      onFallbackTriggered();
    }
  }, [apiStatus, onFallbackTriggered]);

  useEffect(() => {
    if (lat !== null && lng !== null) {
      setCamera((prev) => ({
        center: { lat, lng },
        zoom: Math.max(prev.zoom, 15),
      }));
    }
  }, [lat, lng]);

  const applyCoordinates = useCallback(
    async (nextLat: number, nextLng: number, presetAddress?: string) => {
      const fixedLat = Number(nextLat.toFixed(6));
      const fixedLng = Number(nextLng.toFixed(6));
      setCamera({ center: { lat: fixedLat, lng: fixedLng }, zoom: 16 });
      onSelectLocation({ lat: fixedLat, lng: fixedLng, address: presetAddress });

      if (!presetAddress) {
        setResolvingAddress(true);
        try {
          const rev = await reverseGeocodeCoords(fixedLat, fixedLng, lang);
          if (rev.address) {
            onSelectLocation({ lat: fixedLat, lng: fixedLng, address: rev.address });
          }
        } catch {
          // Keep coordinates even if reverse lookup fails
        } finally {
          setResolvingAddress(false);
        }
      }
    },
    [lang, onSelectLocation]
  );

  const handleDetectGps = () => {
    onGpsError('');
    if (!('geolocation' in navigator)) {
      onGpsError(
        isAr
          ? 'متصفحك لا يدعم تحديد الموقع تلقائياً. يمكنك النقر مباشرة على الخريطة أو البحث بالحي.'
          : 'Geolocation is unsupported. Tap anywhere on the map or search your street.'
      );
      return;
    }
    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          await applyCoordinates(pos.coords.latitude, pos.coords.longitude);
        } finally {
          setLocatingGps(false);
        }
      },
      (geoErr) => {
        setLocatingGps(false);
        if (geoErr.code === geoErr.PERMISSION_DENIED) {
          onGpsError(
            isAr
              ? 'تم رفض إذن الموقع من المتصفح. يمكنك تحريك الدبوس يدوياً على الخريطة أو البحث باسم الشارع.'
              : 'Location permission denied. Drag the pin on the map or search your street.'
          );
        } else {
          onGpsError(
            isAr
              ? 'تعذر قفل إشارة GPS الآن؛ حرّك الدبوس مباشرة على الخريطة لتحديد موقع التوصيل بدقة.'
              : 'GPS signal unavailable; tap or drag the pin on the map.'
          );
        }
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  };

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        if (placesLib?.AutocompleteSuggestion && placesLib?.AutocompleteSessionToken) {
          if (!sessionTokenRef.current) {
            sessionTokenRef.current = new placesLib.AutocompleteSessionToken();
          }
          const res = await placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
            input: trimmed,
            sessionToken: sessionTokenRef.current,
            language: isAr ? 'ar' : 'en',
          });
          if (!cancelled && res.suggestions && res.suggestions.length > 0) {
            const mapped: SearchCandidate[] = res.suggestions
              .filter(
                (
                  s
                ): s is google.maps.places.AutocompleteSuggestion & {
                  placePrediction: google.maps.places.PlacePrediction;
                } => Boolean(s.placePrediction)
              )
              .slice(0, 5)
              .map((s, idx) => {
                const pred = s.placePrediction;
                return {
                  id: pred.placeId || `place_${idx}`,
                  label: pred.mainText?.text || pred.text?.text || trimmed,
                  secondary: pred.secondaryText?.text || '',
                  source: 'places',
                  placePrediction: pred,
                };
              });
            setSuggestions(mapped);
            setSearching(false);
            return;
          }
        }
      } catch {
        // Fallback to server geocode-text proxy if Places Autocomplete fails or quota-throttles
      }

      try {
        const srv = await searchAddressText(trimmed, lang);
        if (!cancelled) {
          setSuggestions(
            srv
              ? [
                  {
                    id: `srv_${srv.lat}_${srv.lng}`,
                    label: srv.address,
                    source: 'server',
                    lat: srv.lat,
                    lng: srv.lng,
                  },
                ]
              : []
          );
        }
      } catch {
        if (!cancelled) setSuggestions([]);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 320);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery, placesLib, isAr, lang]);

  const handlePickSuggestion = async (cand: SearchCandidate) => {
    setSuggestions([]);
    if (cand.source === 'places' && cand.placePrediction) {
      try {
        const place = cand.placePrediction.toPlace();
        await place.fetchFields({ fields: ['location', 'formattedAddress', 'displayName'] });
        sessionTokenRef.current = null;
        if (place.location) {
          const pickedLabel =
            place.formattedAddress || place.displayName || cand.label;
          setSearchQuery(pickedLabel);
          await applyCoordinates(place.location.lat(), place.location.lng(), pickedLabel);
          return;
        }
      } catch {
        // Fallback to server lookup below if place fetch fails
      }
    }

    if (typeof cand.lat === 'number' && typeof cand.lng === 'number') {
      setSearchQuery(cand.label);
      await applyCoordinates(cand.lat, cand.lng, cand.label);
    }
  };

  const handleManualSearchSubmit = async () => {
    const trimmed = searchQuery.trim();
    if (!trimmed) return;
    if (suggestions.length > 0) {
      await handlePickSuggestion(suggestions[0]);
      return;
    }
    setSearching(true);
    try {
      const srv = await searchAddressText(trimmed, lang);
      if (srv) {
        setSearchQuery(srv.address);
        await applyCoordinates(srv.lat, srv.lng, srv.address);
      }
    } catch {
      // Ignore silent failure
    } finally {
      setSearching(false);
    }
  };

  const handleMapClick = async (event: MapMouseEvent) => {
    const picked = event.detail.latLng;
    if (!picked) return;
    await applyCoordinates(picked.lat, picked.lng);
  };

  const handleMarkerDragEnd = async (event: google.maps.MapMouseEvent) => {
    if (!event.latLng) return;
    await applyCoordinates(event.latLng.lat(), event.latLng.lng());
  };

  const markerPosition = lat !== null && lng !== null ? { lat, lng } : camera.center;

  return (
    <div className="rounded-xl border border-[#D4AF6A]/45 bg-[#12100E] overflow-hidden space-y-2.5 p-3">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#D4AF6A]">
          <MapPin className="w-4 h-4 shrink-0" />
          <span>
            {isAr
              ? 'انقر على الخريطة أو اسحب الدبوس لتحديد موقع التوصيل'
              : 'Tap map or drag pin to set delivery spot'}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={locatingGps}
            onClick={handleDetectGps}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D4AF6A] text-[#090807] text-xs font-bold hover:bg-[#E2C285] disabled:opacity-60 transition-colors"
          >
            {locatingGps ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Navigation className="w-3.5 h-3.5" />
            )}
            <span>
              {locatingGps
                ? isAr
                  ? 'جاري تحديد موقعك...'
                  : 'Locating...'
                : isAr
                ? 'تحديد موقعي الحالي'
                : 'Use My GPS'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleExpand}
            aria-label={isAr ? 'تكبير أو تصغير الخريطة' : 'Toggle map size'}
            className="p-1.5 rounded-lg border border-[#2D261E] bg-[#090807] text-[#E6DCCB] hover:border-[#D4AF6A] transition-colors"
          >
            {expanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Live Address Search Box */}
      <div className="relative">
        <div className="flex items-center gap-1.5 bg-[#090807] border border-[#2D261E] rounded-lg px-2.5 py-1.5 focus-within:border-[#D4AF6A]">
          <Search className="w-3.5 h-3.5 text-[#A89D8D] shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void handleManualSearchSubmit();
              }
            }}
            placeholder={
              isAr
                ? 'ابحث عن اسم الحي أو الشارع أو معلم قريب...'
                : 'Search district, street, or nearby landmark...'
            }
            className="w-full bg-transparent text-xs text-[#F5EFE6] placeholder-[#8E8272] focus:outline-none"
          />
          {searching ? (
            <Loader2 className="w-3.5 h-3.5 text-[#D4AF6A] animate-spin shrink-0" />
          ) : (
            <button
              type="button"
              onClick={() => void handleManualSearchSubmit()}
              className="px-2 py-0.5 rounded bg-[#1F1B16] text-[11px] font-semibold text-[#D4AF6A] hover:bg-[#2A241C] shrink-0"
            >
              {isAr ? 'بحث' : 'Go'}
            </button>
          )}
        </div>

        {suggestions.length > 0 && (
          <div className="absolute inset-x-0 top-full mt-1 z-30 rounded-lg border border-[#D4AF6A]/45 bg-[#12100E] shadow-2xl overflow-hidden divide-y divide-[#29231B]">
            {suggestions.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => void handlePickSuggestion(s)}
                className="w-full text-start px-3 py-2 text-xs hover:bg-[#191612] transition-colors flex items-start gap-2"
              >
                <MapPin className="w-3.5 h-3.5 text-[#D4AF6A] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="text-[#F5EFE6] font-medium truncate">{s.label}</div>
                  {s.secondary && (
                    <div className="text-[11px] text-[#A89D8D] truncate">{s.secondary}</div>
                  )}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Interactive Google Map Canvas */}
      <div className="relative rounded-lg overflow-hidden border border-[#2D261E] bg-[#090807]">
        {apiStatus === APILoadingStatus.LOADING || apiStatus === APILoadingStatus.NOT_LOADED ? (
          <div
            style={{ height: expanded ? 320 : 220 }}
            className="w-full flex flex-col items-center justify-center gap-2 text-xs text-[#A89D8D]"
          >
            <Loader2 className="w-5 h-5 text-[#D4AF6A] animate-spin" />
            <span>{isAr ? 'جاري تحميل خريطة Google التفاعلية...' : 'Loading Google Maps...'}</span>
          </div>
        ) : (
          <GoogleMap
            mapId="DEMO_MAP_ID"
            center={camera.center}
            zoom={camera.zoom}
            onCameraChanged={(ev: MapCameraChangedEvent) =>
              setCamera({ center: ev.detail.center, zoom: ev.detail.zoom })
            }
            onClick={(ev) => void handleMapClick(ev)}
            gestureHandling="greedy"
            disableDefaultUI={false}
            streetViewControl={false}
            mapTypeControl={false}
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            style={{ width: '100%', height: expanded ? 320 : 220 }}
          >
            <AdvancedMarker
              position={markerPosition}
              draggable
              onDragEnd={(ev) => void handleMarkerDragEnd(ev)}
              title={isAr ? 'موقع التوصيل المحدد' : 'Selected delivery pin'}
            >
              <Pin background="#D4AF6A" borderColor="#090807" glyphColor="#090807" />
            </AdvancedMarker>
          </GoogleMap>
        )}

        <button
          type="button"
          onClick={() => void applyCoordinates(camera.center.lat, camera.center.lng)}
          className="absolute bottom-2.5 left-2.5 z-10 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#090807]/90 border border-[#D4AF6A]/60 text-[11px] font-semibold text-[#D4AF6A] hover:bg-[#12100E] shadow-lg"
        >
          <Crosshair className="w-3.5 h-3.5" />
          <span>{isAr ? 'تثبيت وسط الخريطة' : 'Pin Map Center'}</span>
        </button>
      </div>

      {/* Coordinates & Status Readout */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-2">
          {lat !== null && lng !== null ? (
            <span className="text-emerald-400 font-semibold font-mono-tabular" dir="ltr">
              GPS: {lat.toFixed(5)}, {lng.toFixed(5)}
            </span>
          ) : (
            <span className="text-[#A89D8D]">
              {isAr ? 'اضغط على الخريطة أو زر GPS لتثبيت الإحداثيات' : 'Tap map or GPS to pin coordinates'}
            </span>
          )}
          {resolvingAddress && (
            <span className="text-[#D4AF6A]">
              {isAr ? 'جاري قراءة اسم الشارع...' : 'Resolving street...'}
            </span>
          )}
        </div>

        <a
          href={`https://www.google.com/maps?q=${markerPosition.lat},${markerPosition.lng}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-[#D4AF6A] font-semibold hover:underline"
        >
          <span>{isAr ? 'فتح في خرائط Google' : 'Open in Google Maps'}</span>
          <ExternalLink className="w-3 h-3" />
        </a>
      </div>
    </div>
  );
}

function FallbackDeliveryMap({
  lang,
  lat,
  lng,
  expanded,
  onToggleExpand,
  onSelectLocation,
  onGpsError,
}: {
  lang: Language;
  lat: number | null;
  lng: number | null;
  expanded: boolean;
  onToggleExpand: () => void;
  onSelectLocation: (coords: DeliveryMapSelection) => void;
  onGpsError: (msg: string) => void;
}) {
  const isAr = lang === 'ar';
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);

  const centerLat = lat ?? DEFAULT_CENTER.lat;
  const centerLng = lng ?? DEFAULT_CENTER.lng;

  const pickPoint = async (nextLat: number, nextLng: number, address?: string) => {
    const fixedLat = Number(nextLat.toFixed(6));
    const fixedLng = Number(nextLng.toFixed(6));
    onSelectLocation({ lat: fixedLat, lng: fixedLng, address });
    if (!address) {
      try {
        const rev = await reverseGeocodeCoords(fixedLat, fixedLng, lang);
        if (rev.address) {
          onSelectLocation({ lat: fixedLat, lng: fixedLng, address: rev.address });
        }
      } catch {
        // Ignore fallback reverse lookup error
      }
    }
  };

  const handleDetectGps = () => {
    onGpsError('');
    if (!('geolocation' in navigator)) {
      onGpsError(
        isAr
          ? 'متصفحك لا يدعم GPS التلقائي. ابحث باسم الحي أو الشارع في الحقل أعلاه.'
          : 'Geolocation unavailable. Search your street above.'
      );
      return;
    }
    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          await pickPoint(pos.coords.latitude, pos.coords.longitude);
        } finally {
          setLocatingGps(false);
        }
      },
      () => {
        setLocatingGps(false);
        onGpsError(
          isAr
            ? 'تعذر تفعيل GPS من المتصفح، ابحث باسم الحي أو الشارع وسنحدد الخريطة تلقائياً.'
            : 'GPS permission blocked; search your district or street below.'
        );
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  };

  const handleSearch = async () => {
    const trimmed = searchQuery.trim();
    if (!trimmed) return;
    setSearching(true);
    try {
      const res = await searchAddressText(trimmed, lang);
      if (res) {
        onSelectLocation({ lat: res.lat, lng: res.lng, address: res.address });
      }
    } catch {
      // Ignore search error
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="rounded-xl border border-[#D4AF6A]/45 bg-[#12100E] overflow-hidden space-y-2.5 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#D4AF6A]">
          <MapPin className="w-4 h-4 shrink-0" />
          <span>{isAr ? 'خريطة تحديد عنوان التوصيل' : 'Delivery Map Picker'}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={locatingGps}
            onClick={handleDetectGps}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D4AF6A] text-[#090807] text-xs font-bold hover:bg-[#E2C285] disabled:opacity-60"
          >
            {locatingGps ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Navigation className="w-3.5 h-3.5" />
            )}
            <span>{isAr ? 'تحديد موقعي الحالي' : 'Use My GPS'}</span>
          </button>
          <button
            type="button"
            onClick={onToggleExpand}
            className="p-1.5 rounded-lg border border-[#2D261E] bg-[#090807] text-[#E6DCCB]"
          >
            {expanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      <div className="flex items-center gap-1.5 bg-[#090807] border border-[#2D261E] rounded-lg px-2.5 py-1.5">
        <Search className="w-3.5 h-3.5 text-[#A89D8D] shrink-0" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void handleSearch();
            }
          }}
          placeholder={isAr ? 'اكتب الحي والشارع لتحديد الموقع...' : 'Search district & street...'}
          className="w-full bg-transparent text-xs text-[#F5EFE6] placeholder-[#8E8272] focus:outline-none"
        />
        <button
          type="button"
          onClick={() => void handleSearch()}
          disabled={searching}
          className="px-2.5 py-1 rounded bg-[#D4AF6A] text-[#090807] text-[11px] font-bold shrink-0"
        >
          {searching ? '...' : isAr ? 'تحديد' : 'Find'}
        </button>
      </div>

      <iframe
        title={isAr ? 'خريطة موقع التوصيل' : 'Delivery Location Map'}
        src={`https://www.openstreetmap.org/export/embed.html?bbox=${centerLng - 0.008}%2C${centerLat - 0.005}%2C${centerLng + 0.008}%2C${centerLat + 0.005}&layer=mapnik&marker=${centerLat}%2C${centerLng}`}
        style={{ height: expanded ? 300 : 200 }}
        className="w-full rounded-lg border border-[#2D261E]"
      />

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span className="text-emerald-400 font-semibold font-mono-tabular" dir="ltr">
          {lat !== null && lng !== null
            ? `GPS: ${lat.toFixed(5)}, ${lng.toFixed(5)}`
            : isAr
            ? `المركز: ${centerLat.toFixed(4)}, ${centerLng.toFixed(4)}`
            : `Center: ${centerLat.toFixed(4)}, ${centerLng.toFixed(4)}`}
        </span>
        <a
          href={`https://www.google.com/maps?q=${centerLat},${centerLng}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-[#D4AF6A] font-semibold hover:underline"
        >
          <span>{isAr ? 'فتح في Google Maps' : 'Open in Google Maps'}</span>
          <ExternalLink className="w-3 h-3" />
        </a>
      </div>
    </div>
  );
}

export function DeliveryMapPicker({
  lang,
  apiKey,
  lat,
  lng,
  onSelectLocation,
  onGpsError,
}: DeliveryMapPickerProps) {
  const [expanded, setExpanded] = useState(false);
  const [forceFallback, setForceFallback] = useState(false);

  const effectiveKey =
    (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) ||
    apiKey ||
    '';

  const handleFallback = useCallback(() => {
    setForceFallback(true);
  }, []);

  if (!effectiveKey || forceFallback) {
    return (
      <FallbackDeliveryMap
        lang={lang}
        lat={lat}
        lng={lng}
        expanded={expanded}
        onToggleExpand={() => setExpanded((prev) => !prev)}
        onSelectLocation={onSelectLocation}
        onGpsError={onGpsError}
      />
    );
  }

  return (
    <APIProvider
      apiKey={effectiveKey}
      language={lang === 'ar' ? 'ar' : 'en'}
      region="SA"
    >
      <InteractiveGoogleMapInner
        lang={lang}
        lat={lat}
        lng={lng}
        expanded={expanded}
        onToggleExpand={() => setExpanded((prev) => !prev)}
        onSelectLocation={onSelectLocation}
        onGpsError={onGpsError}
        onFallbackTriggered={handleFallback}
      />
    </APIProvider>
  );
}
