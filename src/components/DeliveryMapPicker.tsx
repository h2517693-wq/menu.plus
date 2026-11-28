/// <reference types="google.maps" />
import { useCallback, useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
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
import { ipLocateFallback, reverseGeocodeCoords, searchAddressText } from '../lib/api';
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

const DEFAULT_CENTER = { lat: 25.2048, lng: 55.2708 };

interface SearchCandidate {
  id: string;
  label: string;
  secondary?: string;
  source: 'places' | 'server';
  lat?: number;
  lng?: number;
  placePrediction?: google.maps.places.PlacePrediction;
}

function createGoldPinIcon(): L.DivIcon {
  return L.divIcon({
    className: 'menuplus-leaflet-pin',
    html: `<div style="position:relative;width:30px;height:38px;display:flex;flex-direction:column;align-items:center;">
      <div style="width:26px;height:26px;border-radius:9999px;background:#D4AF6A;border:3px solid #090807;box-shadow:0 4px 14px rgba(0,0,0,0.6);display:flex;align-items:center;justify-content:center;color:#090807;font-weight:900;font-size:13px;">★</div>
      <div style="width:3px;height:10px;background:#D4AF6A;border-radius:9999px;margin-top:-2px;box-shadow:0 2px 6px rgba(0,0,0,0.6);"></div>
    </div>`,
    iconSize: [30, 38],
    iconAnchor: [15, 36],
  });
}

function getBrowserCoordinates(timeoutMs = 7000): Promise<{ lat: number; lng: number }> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      reject(new Error('UNSUPPORTED'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      (err) => reject(err),
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 30000 }
    );
  });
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
      return;
    }
    getBrowserCoordinates(4500)
      .then((coords) => {
        setCamera({ center: coords, zoom: 14 });
      })
      .catch(() => undefined);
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

  const handleDetectGps = async () => {
    onGpsError('');
    setLocatingGps(true);
    try {
      const gpsCoords = await getBrowserCoordinates(7000);
      await applyCoordinates(gpsCoords.lat, gpsCoords.lng);
    } catch {
      try {
        const ipCoords = await ipLocateFallback(lang);
        await applyCoordinates(ipCoords.lat, ipCoords.lng, ipCoords.address);
        onGpsError(
          isAr
            ? 'تم تحديد موقعك التقريبي تلقائياً؛ يمكنك سحب الدبوس الذهبي فوق المبنى بدقة.'
            : 'Approximate location detected; drag the gold pin to fine-tune your building.'
        );
      } catch {
        onGpsError(
          isAr
            ? 'انقر مباشرة على الخريطة أو ابحث باسم الحي والشارع لتحديد موقعك.'
            : 'Tap anywhere on the map or search your street.'
        );
      }
    } finally {
      setLocatingGps(false);
    }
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
            onClick={() => void handleDetectGps()}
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

      <div className="relative rounded-lg overflow-hidden border border-[#2D261E] bg-[#090807]">
        {apiStatus === APILoadingStatus.LOADING || apiStatus === APILoadingStatus.NOT_LOADED ? (
          <div
            style={{ height: expanded ? 320 : 230 }}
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
            style={{ width: '100%', height: expanded ? 320 : 230 }}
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

function LeafletDeliveryMap({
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
  const [resolvingAddress, setResolvingAddress] = useState(false);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);

  const centerLat = lat ?? DEFAULT_CENTER.lat;
  const centerLng = lng ?? DEFAULT_CENTER.lng;

  const pickPoint = useCallback(
    async (nextLat: number, nextLng: number, presetAddress?: string) => {
      const fixedLat = Number(nextLat.toFixed(6));
      const fixedLng = Number(nextLng.toFixed(6));
      if (markerRef.current) {
        markerRef.current.setLatLng([fixedLat, fixedLng]);
      }
      if (mapInstanceRef.current) {
        mapInstanceRef.current.setView([fixedLat, fixedLng], Math.max(mapInstanceRef.current.getZoom(), 15), {
          animate: true,
        });
      }
      onSelectLocation({ lat: fixedLat, lng: fixedLng, address: presetAddress });
      if (!presetAddress) {
        setResolvingAddress(true);
        try {
          const rev = await reverseGeocodeCoords(fixedLat, fixedLng, lang);
          if (rev.address) {
            onSelectLocation({ lat: fixedLat, lng: fixedLng, address: rev.address });
          }
        } catch {
          // Keep coords even if reverse lookup fails
        } finally {
          setResolvingAddress(false);
        }
      }
    },
    [lang, onSelectLocation]
  );

  // Initialize interactive Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [centerLat, centerLng],
      zoom: lat !== null && lng !== null ? 15 : 13,
      zoomControl: true,
      attributionControl: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
    }).addTo(map);

    const marker = L.marker([centerLat, centerLng], {
      draggable: true,
      icon: createGoldPinIcon(),
    }).addTo(map);

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      void pickPoint(pos.lat, pos.lng);
    });

    map.on('click', (ev: L.LeafletMouseEvent) => {
      void pickPoint(ev.latlng.lat, ev.latlng.lng);
    });

    mapInstanceRef.current = map;
    markerRef.current = marker;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      markerRef.current = null;
    };
  }, []);

  // Sync external lat/lng updates
  useEffect(() => {
    if (lat === null || lng === null) return;
    if (markerRef.current) {
      markerRef.current.setLatLng([lat, lng]);
    }
    if (mapInstanceRef.current) {
      mapInstanceRef.current.setView([lat, lng], Math.max(mapInstanceRef.current.getZoom(), 15), {
        animate: true,
      });
    }
  }, [lat, lng]);

  // Reflow Leaflet size when container height toggles
  useEffect(() => {
    const timer = window.setTimeout(() => {
      mapInstanceRef.current?.invalidateSize();
    }, 120);
    return () => window.clearTimeout(timer);
  }, [expanded]);

  const handleDetectGps = async () => {
    onGpsError('');
    setLocatingGps(true);
    try {
      const gpsCoords = await getBrowserCoordinates(7000);
      await pickPoint(gpsCoords.lat, gpsCoords.lng);
    } catch {
      try {
        const ipCoords = await ipLocateFallback(lang);
        await pickPoint(ipCoords.lat, ipCoords.lng, ipCoords.address);
        onGpsError(
          isAr
            ? 'تم تحديد منطقتك تلقائياً؛ انقر أو اسحب الدبوس الذهبي فوق موقعك بدقة.'
            : 'Approximate area detected; click or drag the gold pin to adjust accurately.'
        );
      } catch {
        onGpsError(
          isAr
            ? 'انقر مباشرة على الخريطة أو ابحث باسم الحي والشارع لتحديد موقعك.'
            : 'Click anywhere on the map or search your street.'
        );
      }
    } finally {
      setLocatingGps(false);
    }
  };

  const handleSearch = async () => {
    const trimmed = searchQuery.trim();
    if (!trimmed) return;
    onGpsError('');
    setSearching(true);
    try {
      const res = await searchAddressText(trimmed, lang);
      if (res) {
        await pickPoint(res.lat, res.lng, res.address);
      } else {
        onGpsError(
          isAr
            ? 'لم نجد هذه التسمية؛ جرّب كتابة اسم المدينة والحي أو انقر مباشرة على الخريطة.'
            : 'Address not found; try adding city name or tap the map.'
        );
      }
    } catch (err) {
      onGpsError(
        err instanceof Error
          ? err.message
          : isAr
          ? 'لم نجد العنوان، انقر على الخريطة لتثبيت موقعك.'
          : 'Could not find address; tap directly on the map.'
      );
    } finally {
      setSearching(false);
    }
  };

  const handlePinMapCenter = () => {
    const map = mapInstanceRef.current;
    if (!map) return;
    const c = map.getCenter();
    void pickPoint(c.lat, c.lng);
  };

  return (
    <div className="rounded-xl border border-[#D4AF6A]/45 bg-[#12100E] overflow-hidden space-y-2.5 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#D4AF6A]">
          <MapPin className="w-4 h-4 shrink-0" />
          <span>
            {isAr
              ? 'انقر على الخريطة أو اسحب الدبوس لتحديد موقع التوصيل بدقة'
              : 'Tap map or drag gold pin to set delivery spot'}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={locatingGps}
            onClick={() => void handleDetectGps()}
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
            className="p-1.5 rounded-lg border border-[#2D261E] bg-[#090807] text-[#E6DCCB] hover:border-[#D4AF6A]"
          >
            {expanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      <div className="flex items-center gap-1.5 bg-[#090807] border border-[#2D261E] rounded-lg px-2.5 py-1.5 focus-within:border-[#D4AF6A]">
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
          placeholder={isAr ? 'اكتب الحي والشارع والمدينة لتحديد الموقع...' : 'Search city, district & street...'}
          className="w-full bg-transparent text-xs text-[#F5EFE6] placeholder-[#8E8272] focus:outline-none"
        />
        <button
          type="button"
          onClick={() => void handleSearch()}
          disabled={searching}
          className="px-2.5 py-1 rounded bg-[#D4AF6A] text-[#090807] text-[11px] font-bold shrink-0 hover:bg-[#E2C285] disabled:opacity-50"
        >
          {searching ? '...' : isAr ? 'بحث' : 'Find'}
        </button>
      </div>

      <div className="relative rounded-lg overflow-hidden border border-[#2D261E] bg-[#090807]">
        <div
          ref={mapContainerRef}
          style={{ height: expanded ? 320 : 230, width: '100%' }}
          className="z-0"
        />
        <button
          type="button"
          onClick={handlePinMapCenter}
          className="absolute bottom-2.5 left-2.5 z-[400] inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#090807]/90 border border-[#D4AF6A]/65 text-[11px] font-semibold text-[#D4AF6A] hover:bg-[#12100E] shadow-lg"
        >
          <Crosshair className="w-3.5 h-3.5" />
          <span>{isAr ? 'تثبيت وسط الخريطة' : 'Pin Map Center'}</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-2">
          <span className="text-emerald-400 font-semibold font-mono-tabular" dir="ltr">
            {lat !== null && lng !== null
              ? `GPS: ${lat.toFixed(5)}, ${lng.toFixed(5)}`
              : isAr
              ? `المركز: ${centerLat.toFixed(4)}, ${centerLng.toFixed(4)}`
              : `Center: ${centerLat.toFixed(4)}, ${centerLng.toFixed(4)}`}
          </span>
          {resolvingAddress && (
            <span className="text-[#D4AF6A]">
              {isAr ? 'جاري قراءة العنوان...' : 'Resolving street...'}
            </span>
          )}
        </div>
        <a
          href={`https://www.google.com/maps?q=${centerLat},${centerLng}`}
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

  useEffect(() => {
    const onQuotaExceeded = () => setForceFallback(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  // Respect explicit empty string from server (mapsDetached=true) instead of forcing build-time env var
  const effectiveKey =
    apiKey !== undefined
      ? apiKey
      : ((import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '');

  const handleFallback = useCallback(() => {
    setForceFallback(true);
  }, []);

  if (!effectiveKey || forceFallback) {
    return (
      <LeafletDeliveryMap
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
