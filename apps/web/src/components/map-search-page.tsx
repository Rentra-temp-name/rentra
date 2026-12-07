"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MainCard, type MainCardListing } from "@/components/main-card";

const placeholderListings: MainCardListing[] = [
  { id: "map-preview-1", title: "Semi-Furnished Apartment", location_label: "Budhanilkantha, Kathmandu", bedrooms: 1, bathrooms_total: 1, size_value: 5000, rent_amount: "70000", created_at: "2026-11-18T06:00:00.000Z", photos: [{ original_url: "/rentra-cards/d17d3.png", thumb_url: "/rentra-cards/d17d3.png" }], point: { latitude: 27.735, longitude: 85.33 }, is_preview: true },
  { id: "map-preview-2", title: "Sunny Apartment with Balcony", location_label: "Lazimpat, Kathmandu", bedrooms: 2, bathrooms_total: 1, size_value: 980, rent_amount: "55000", created_at: "2026-11-19T06:00:00.000Z", photos: [{ original_url: "/rentra-cards/d17d3.png", thumb_url: "/rentra-cards/d17d3.png" }], point: { latitude: 27.721, longitude: 85.315 }, is_preview: true },
  { id: "map-preview-3", title: "Modern Family Home", location_label: "Maharajgunj, Kathmandu", bedrooms: 3, bathrooms_total: 2, size_value: 1450, rent_amount: "95000", created_at: "2026-11-17T06:00:00.000Z", photos: [{ original_url: "/rentra-cards/d17d3.png", thumb_url: "/rentra-cards/d17d3.png" }], point: { latitude: 27.748, longitude: 85.337 }, is_preview: true },
  { id: "map-preview-4", title: "Quiet City Studio", location_label: "Boudha, Kathmandu", bedrooms: 1, bathrooms_total: 1, size_value: 620, rent_amount: "38000", created_at: "2026-11-15T06:00:00.000Z", photos: [{ original_url: "/rentra-cards/d17d3.png", thumb_url: "/rentra-cards/d17d3.png" }], point: { latitude: 27.721, longitude: 85.361 }, is_preview: true },
  { id: "map-preview-5", title: "Spacious Apartment", location_label: "Sanepa, Lalitpur", bedrooms: 2, bathrooms_total: 2, size_value: 1120, rent_amount: "68000", created_at: "2026-11-14T06:00:00.000Z", photos: [{ original_url: "/rentra-cards/d17d3.png", thumb_url: "/rentra-cards/d17d3.png" }], point: { latitude: 27.681, longitude: 85.313 }, is_preview: true },
];

const markerPositions = [
  { x: 551, y: 392 },
  { x: 646, y: 364 },
  { x: 504, y: 275 },
  { x: 529, y: 333 },
  { x: 633, y: 255 },
];

type GooglePoint = { lat: number; lng: number };
type GoogleMapInstance = object;
type GoogleAdvancedMarker = HTMLElement & {
  map: GoogleMapInstance | null;
};
type GoogleMarkerEntry = { marker: GoogleAdvancedMarker; image: HTMLImageElement };
type GoogleMapLibrary = { Map: new (element: HTMLElement, options: Record<string, unknown>) => GoogleMapInstance };
type GoogleMarkerLibrary = {
  AdvancedMarkerElement: new (options: {
    map: GoogleMapInstance;
    position: GooglePoint;
    title: string;
    anchorLeft: string;
    anchorTop: string;
    gmpClickable: boolean;
  }) => GoogleAdvancedMarker;
};
type GoogleMapsNamespace = {
  maps: {
    Map?: GoogleMapLibrary["Map"];
    marker?: { AdvancedMarkerElement?: GoogleMarkerLibrary["AdvancedMarkerElement"] };
  };
};
type GoogleWindow = Window & {
  google?: GoogleMapsNamespace;
  gm_authFailure?: () => void;
  rentraGoogleMapsReady?: () => void;
};

function GoogleMapCanvas({
  apiKey,
  listings,
  selectedId,
  hoveredId,
  onSelect,
  onHover,
}: {
  apiKey: string;
  listings: MainCardListing[];
  selectedId: string | null;
  hoveredId: string | null;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
}) {
  const canvasRef = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<GoogleMapInstance | null>(null);
  const markerConstructor = useRef<GoogleMarkerLibrary["AdvancedMarkerElement"] | null>(null);
  const markers = useRef(new Map<string, GoogleMarkerEntry>());
  const [scriptReady, setScriptReady] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);

  useEffect(() => {
    if (!scriptReady || !canvasRef.current) return;
    const google = (window as GoogleWindow).google;
    if (!google?.maps?.Map || !google.maps.marker?.AdvancedMarkerElement) {
      const message = "Google's Maps and Advanced Marker libraries were not available after the API-ready callback.";
      console.error(`[Rentra map] ${message}`);
      setMapError(message);
      return;
    }
    const mapsApi = google.maps;
    let cancelled = false;

    async function initialize() {
      try {
        if (cancelled || !canvasRef.current || !mapsApi.Map || !mapsApi.marker?.AdvancedMarkerElement) return;
        markerConstructor.current = mapsApi.marker.AdvancedMarkerElement;
        mapInstance.current = new mapsApi.Map(canvasRef.current, {
          center: { lat: 27.7172, lng: 85.324 },
          zoom: 11,
          mapId: "DEMO_MAP_ID",
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: false,
          zoomControl: true,
          clickableIcons: false,
        });
        setMapReady(true);
      } catch (error) {
        if (!cancelled) {
          const message = error instanceof Error ? error.message : String(error);
          console.error("[Rentra map] Google Maps initialization failed:", error);
          setMapError(message);
        }
      }
    }

    void initialize();
    return () => { cancelled = true; };
  }, [scriptReady]);

  useEffect(() => {
    if (!mapReady || !mapInstance.current || !markerConstructor.current) return;
    const activeMap = mapInstance.current;
    const AdvancedMarkerElement = markerConstructor.current;
    const visibleIds = new Set(listings.map((listing) => listing.id));

    for (const [id, entry] of markers.current) {
      if (!visibleIds.has(id)) {
        entry.marker.map = null;
        markers.current.delete(id);
      }
    }

    for (const listing of listings) {
      const point = listing.point;
      if (!point) continue;
      const size = selectedId === listing.id ? 59 : hoveredId === listing.id ? 55 : 51;
      const existingEntry = markers.current.get(listing.id);
      if (existingEntry) {
        existingEntry.image.style.width = `${size}px`;
        existingEntry.image.style.height = `${size}px`;
        continue;
      }

      const image = document.createElement("img");
      image.src = "/maps/house-pin.svg";
      image.alt = "";
      image.draggable = false;
      image.style.width = `${size}px`;
      image.style.height = `${size}px`;
      image.style.display = "block";
      image.style.cursor = "pointer";
      image.style.transition = "width 160ms ease, height 160ms ease";

      const marker = new AdvancedMarkerElement({
        map: activeMap,
        position: { lat: point.latitude, lng: point.longitude },
        title: listing.title,
        anchorLeft: "-50%",
        anchorTop: "-50%",
        gmpClickable: true,
      });
      marker.append(image);
      marker.addEventListener("gmp-click", () => onSelect(listing.id));
      image.addEventListener("pointerenter", () => onHover(listing.id));
      image.addEventListener("pointerleave", () => onHover(null));
      markers.current.set(listing.id, { marker, image });
    }
  }, [mapReady, listings, selectedId, hoveredId, onSelect, onHover]);

  useEffect(() => {
    const browserWindow = window as GoogleWindow;
    let script = document.querySelector<HTMLScriptElement>("script[data-rentra-google-maps]");
    let createdScript = false;
    const ready = () => setScriptReady(true);
    browserWindow.rentraGoogleMapsReady = ready;
    const previousAuthFailure = browserWindow.gm_authFailure;
    browserWindow.gm_authFailure = () => {
      const message = "Google rejected the Maps API key or its restrictions. See the browser console for Google's authorization error.";
      console.error(`[Rentra map] ${message}`);
      setMapError(message);
    };
    if (browserWindow.google?.maps?.Map && browserWindow.google.maps.marker?.AdvancedMarkerElement) {
      ready();
    } else if (!script) {
      script = document.createElement("script");
      script.dataset.rentraGoogleMaps = "true";
      script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&callback=rentraGoogleMapsReady&libraries=maps,marker&v=weekly`;
      script.async = true;
      script.defer = true;
      script.onerror = () => {
        const message = "The Google Maps JavaScript API script request failed.";
        console.error(`[Rentra map] ${message}`);
        setMapError(message);
      };
      document.head.appendChild(script);
      createdScript = true;
    } else {
      script.addEventListener("load", ready, { once: true });
    }
    return () => {
      if (browserWindow.rentraGoogleMapsReady === ready) delete browserWindow.rentraGoogleMapsReady;
      browserWindow.gm_authFailure = previousAuthFailure;
      if (!createdScript) script?.removeEventListener("load", ready);
    };
  }, [apiKey]);

  useEffect(() => () => {
    for (const { marker } of markers.current.values()) marker.map = null;
    markers.current.clear();
    mapInstance.current = null;
  }, []);

  return (
    <>
      <div ref={canvasRef} className="map-search-google-canvas" aria-label="Google Map with property pins" />
      {mapError ? <div className="map-search-map-notice" role="status">Google Maps could not load: {mapError}</div> : null}
      {!scriptReady && !mapError ? <div className="map-search-map-notice" role="status">Loading Google Maps…</div> : null}
    </>
  );
}

export function MapSearchPage() {
  const [query, setQuery] = useState("");
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const mapRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef(new Map<string, HTMLElement>());
  const [mapScale, setMapScale] = useState(1);
  const [hasHydrated, setHasHydrated] = useState(false);

  useEffect(() => setHasHydrated(true), []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const observer = new ResizeObserver(([entry]) => setMapScale(entry.contentRect.width / 823));
    observer.observe(map);
    return () => observer.disconnect();
  }, []);

  const visibleListings = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return placeholderListings;
    return placeholderListings.filter((listing) => `${listing.title} ${listing.location_label}`.toLowerCase().includes(normalized));
  }, [query]);
  const displayedListings = selectedId && visibleListings.some((listing) => listing.id === selectedId)
    ? visibleListings.filter((listing) => listing.id === selectedId)
    : visibleListings;
  const browserMapsKey = hasHydrated ? process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY : undefined;

  const selectListing = useCallback((id: string) => {
    setSelectedId((current) => current === id ? null : id);
    listRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }, []);
  const setMapHover = useCallback((id: string | null) => setHoveredId(id), []);
  const clearMapHover = useCallback(() => setHoveredId(null), []);

  return (
    <section className="map-search-page" aria-label="Map search">
      <form className="map-search-field" role="search" onSubmit={(event) => event.preventDefault()}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 5 5" /></svg>
        <input aria-label="Search properties" type="search" placeholder="Search" value={query} onChange={(event) => setQuery(event.target.value)} />
      </form>

      <div className="map-search-workspace">
        <div className="map-search-map" ref={mapRef} role="region" aria-label="Kathmandu property map">
          {browserMapsKey ? (
            <GoogleMapCanvas
              apiKey={browserMapsKey}
              listings={visibleListings}
              selectedId={selectedId}
              hoveredId={hoveredId}
              onSelect={selectListing}
              onHover={setMapHover}
            />
          ) : (
            <>
              <div className="map-search-scene" style={{ transform: `scale(${mapScale})` }}>
                <img className="map-search-raster" src="/maps/kathmandu-placeholder.png" alt="Map of Kathmandu and the surrounding valley" draggable={false} />
                {visibleListings.map((listing) => {
                  const originalIndex = placeholderListings.findIndex((item) => item.id === listing.id);
                  const marker = markerPositions[originalIndex];
                  return (
                    <button
                      key={listing.id}
                      type="button"
                      className={`map-search-pin${selectedId === listing.id ? " is-selected" : ""}${hoveredId === listing.id ? " is-hovered" : ""}`}
                      style={{ left: marker.x, top: marker.y }}
                      aria-label={`Show ${listing.title}`}
                      aria-pressed={selectedId === listing.id}
                      onClick={() => selectListing(listing.id)}
                      onMouseEnter={() => setHoveredId(listing.id)}
                      onMouseLeave={clearMapHover}
                    >
                      <img src="/maps/house-pin.svg" alt="" />
                    </button>
                  );
                })}
              </div>
              <div className="map-search-map-notice" role="status">Add NEXT_PUBLIC_GOOGLE_MAPS_API_KEY to load live Google Maps.</div>
            </>
          )}
        </div>

        <div className="map-search-list" ref={listRef} aria-label="Property listings">
          {displayedListings.length ? displayedListings.map((listing) => (
            <div
              className={`map-search-listing${selectedId === listing.id ? " is-selected" : ""}`}
              key={listing.id}
              ref={(element) => { if (element) cardRefs.current.set(listing.id, element); else cardRefs.current.delete(listing.id); }}
              onMouseEnter={() => setHoveredId(listing.id)}
              onMouseLeave={() => setHoveredId(null)}
            >
              <MainCard
                listing={listing}
                saved={savedIds.has(listing.id)}
                saving={false}
                onToggleSaved={() => setSavedIds((current) => {
                  const next = new Set(current);
                  if (next.has(listing.id)) next.delete(listing.id);
                  else next.add(listing.id);
                  return next;
                })}
              />
            </div>
          )) : <p className="map-search-empty">No matching properties.</p>}
        </div>
      </div>
    </section>
  );
}
