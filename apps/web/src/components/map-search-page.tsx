"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MainCard, type MainCardListing } from "@/components/main-card";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import "leaflet/dist/leaflet.css";

type MapListing = MainCardListing & {
  point: { latitude: number; longitude: number };
  display_name?: string | null;
  location_label?: string | null;
  numeric?: Record<string, string>;
};
type ListingPage = { listings: MapListing[]; next_cursor: string | null };
type SavedPage = { saved: { id: string; visible: boolean }[]; next_cursor?: string | null };
type ListingDetails = MapListing & { photos?: { original_url?: string; thumb_url?: string | null }[] };

const apiBase = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");

async function loadAllPublicListings(): Promise<MapListing[]> {
  if (!apiBase) throw new Error("Property search is not connected yet.");
  const listings: MapListing[] = [];
  let cursor: string | null = null;
  do {
    const params = new URLSearchParams({ page_size: "50" });
    if (cursor) params.set("cursor", cursor);
    const response = await fetch(`${apiBase}/listings?${params}`, { cache: "no-store" });
    if (!response.ok) throw new Error(response.status === 503 ? "Properties are temporarily unavailable." : "Could not load properties.");
    const page = (await response.json()) as ListingPage;
    listings.push(...page.listings);
    cursor = page.next_cursor;
  } while (cursor);
  return listings;
}

async function loadSavedIds(token: string): Promise<Set<string>> {
  if (!apiBase) return new Set();
  const ids = new Set<string>();
  let cursor: string | null = null;
  do {
    const params = new URLSearchParams({ page_size: "50" });
    if (cursor) params.set("cursor", cursor);
    const response = await fetch(`${apiBase}/me/saved?${params}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!response.ok) break;
    const page = (await response.json()) as SavedPage;
    page.saved.forEach((item) => { if (item.visible) ids.add(item.id); });
    cursor = page.next_cursor ?? null;
  } while (cursor);
  return ids;
}

function LeafletMap({
  listings,
  selectedId,
  hoveredId,
  onSelect,
  onHover,
}: {
  listings: MapListing[];
  selectedId: string | null;
  hoveredId: string | null;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
}) {
  const canvasRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const layerRef = useRef<import("leaflet").LayerGroup | null>(null);
  const markersRef = useRef(new Map<string, import("leaflet").Marker>());
  const [mapReady, setMapReady] = useState(false);

  useEffect(() => {
    const element = canvasRef.current;
    if (!element) return;
    let disposed = false;
    let map: import("leaflet").Map | null = null;
    void import("leaflet").then((leaflet) => {
      if (disposed || !canvasRef.current) return;
      map = leaflet.map(canvasRef.current, { center: [27.7172, 85.324], zoom: 11, scrollWheelZoom: true });
      leaflet.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
        keepBuffer: 2,
      }).addTo(map);
      mapRef.current = map;
      layerRef.current = leaflet.layerGroup().addTo(map);
      setMapReady(true);
      requestAnimationFrame(() => map?.invalidateSize());
    });
    return () => {
      disposed = true;
      markersRef.current.clear();
      layerRef.current?.clearLayers();
      layerRef.current = null;
      mapRef.current?.remove();
      mapRef.current = null;
      setMapReady(false);
    };
  }, []);

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer || !mapReady) return;
    let cancelled = false;
    void import("leaflet").then((leaflet) => {
      if (cancelled || !layerRef.current) return;
      layer.clearLayers();
      markersRef.current.clear();
      for (const listing of listings) {
        if (!listing.point) continue;
        const marker = leaflet.marker([listing.point.latitude, listing.point.longitude], {
          icon: leaflet.divIcon({
            className: "map-search-leaflet-pin",
            html: '<img src="/maps/house-pin.svg" alt="">',
            iconSize: [51, 51],
            iconAnchor: [25, 44],
          }),
          title: listing.title,
          keyboard: true,
        }).addTo(layer);
        marker.on("click", () => onSelect(listing.id));
        marker.on("mouseover", () => onHover(listing.id));
        marker.on("mouseout", () => onHover(null));
        markersRef.current.set(listing.id, marker);
      }
      const points = listings
        .filter((listing) => Number.isFinite(listing.point?.latitude) && Number.isFinite(listing.point?.longitude))
        .map((listing) => [listing.point.latitude, listing.point.longitude] as [number, number]);
      if (points.length) mapRef.current?.fitBounds(leaflet.latLngBounds(points), { padding: [36, 36], maxZoom: 12 });
    });
    return () => { cancelled = true; };
  }, [listings, onSelect, onHover, mapReady]);

  useEffect(() => {
    for (const [id, marker] of markersRef.current) {
      const element = marker.getElement();
      element?.classList.toggle("is-selected", id === selectedId);
      element?.classList.toggle("is-hovered", id === hoveredId && id !== selectedId);
      if (id === selectedId) marker.setZIndexOffset(1000);
      else marker.setZIndexOffset(0);
    }
  }, [selectedId, hoveredId, listings]);

  return <div ref={canvasRef} className="map-search-leaflet-map" aria-label="OpenStreetMap with published property pins" />;
}

function MapCardSkeleton() {
  return (
    <div className="map-search-card-skeleton" aria-hidden="true">
      <div className="map-search-card-skeleton__photo map-search-skeleton-piece" />
      <div className="map-search-card-skeleton__body">
        <div className="map-search-skeleton-piece map-search-skeleton-piece--title" />
        <div className="map-search-skeleton-piece map-search-skeleton-piece--location" />
        <div className="map-search-skeleton-piece map-search-skeleton-piece--specs" />
        <div className="map-search-skeleton-piece map-search-skeleton-piece--price" />
        <div className="map-search-skeleton-piece map-search-skeleton-piece--status" />
      </div>
    </div>
  );
}

export function MapSearchPage() {
  const [query, setQuery] = useState("");
  const [listings, setListings] = useState<MapListing[]>([]);
  const [detailsById, setDetailsById] = useState<Record<string, ListingDetails>>({});
  const [detailFailures, setDetailFailures] = useState<Set<string>>(new Set());
  const detailRequestsRef = useRef(new Map<string, Promise<ListingDetails>>());
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [savingIds, setSavingIds] = useState<Set<string>>(new Set());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saveError, setSaveError] = useState("");
  const listRef = useRef<HTMLDivElement>(null);

  const loadListingDetails = useCallback((listingId: string) => {
    const existing = detailRequestsRef.current.get(listingId);
    if (existing) return existing;
    const request = fetch(`${apiBase}/listings/${encodeURIComponent(listingId)}`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load this property.");
        return await response.json() as ListingDetails;
      });
    detailRequestsRef.current.set(listingId, request);
    void request.catch(() => detailRequestsRef.current.delete(listingId));
    return request;
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        let token: string | null = null;
        try {
          const supabase = createSupabaseBrowserClient();
          const { data: { session } } = await supabase.auth.getSession();
          token = session?.access_token ?? null;
        } catch {
          // Map browsing remains public when signed out.
        }
        const publicListings = await loadAllPublicListings();
        const saved = token ? await loadSavedIds(token) : new Set<string>();
        if (!active) return;
        setAccessToken(token);
        setListings(publicListings);
        setSavedIds(saved);
      } catch (caught) {
        if (active) setError(caught instanceof Error ? caught.message : "Could not load map properties.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, []);

  // Public listing summaries intentionally stay small; hydrate card photos/details in the
  // background so map cards show their real images without waiting for a pin click.
  useEffect(() => {
    if (!apiBase || !listings.length) return;
    let active = true;
    let nextIndex = 0;
    const workers = Array.from({ length: Math.min(4, listings.length) }, async () => {
      while (active) {
        const listing = listings[nextIndex++];
        if (!listing) return;
        try {
          const details = await loadListingDetails(listing.id);
          if (active) setDetailsById((current) => current[listing.id] ? current : { ...current, [listing.id]: details });
          if (active) setDetailFailures((current) => { const next = new Set(current); next.delete(listing.id); return next; });
        } catch {
          // A failed detail read leaves the public summary available in its card.
          if (active) setDetailFailures((current) => new Set(current).add(listing.id));
        }
      }
    });
    void Promise.all(workers);
    return () => { active = false; };
  }, [listings, loadListingDetails]);

  const visibleListings = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return listings;
    return listings.filter((listing) => `${listing.title} ${listing.location_label ?? ""} ${listing.rent_amount ?? ""}`.toLowerCase().includes(normalized));
  }, [listings, query]);
  const displayedListings = selectedId && visibleListings.some((listing) => listing.id === selectedId)
    ? visibleListings.filter((listing) => listing.id === selectedId)
    : visibleListings;

  useEffect(() => {
    if (selectedId && !visibleListings.some((listing) => listing.id === selectedId)) setSelectedId(null);
  }, [selectedId, visibleListings]);

  useEffect(() => {
    if (!selectedId || !apiBase || detailsById[selectedId]) return;
    let active = true;
    void loadListingDetails(selectedId)
      .then((details) => {
        if (!active) return;
        setDetailsById((current) => ({ ...current, [selectedId]: details }));
        setDetailFailures((current) => { const next = new Set(current); next.delete(selectedId); return next; });
      })
      .catch((caught: unknown) => {
        if (!active) return;
        setDetailFailures((current) => new Set(current).add(selectedId));
        setError(caught instanceof Error ? caught.message : "Could not load this property.");
      });
    return () => { active = false; };
  }, [selectedId, detailsById, loadListingDetails]);

  const selectListing = useCallback((id: string) => {
    setSelectedId((current) => current === id ? null : id);
    listRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }, []);
  const setMapHover = useCallback((id: string | null) => setHoveredId(id), []);

  async function toggleSaved(listing: MapListing) {
    if (!accessToken || !apiBase || savingIds.has(listing.id)) return;
    const wasSaved = savedIds.has(listing.id);
    setSaveError("");
    setSavingIds((current) => new Set(current).add(listing.id));
    setSavedIds((current) => {
      const next = new Set(current);
      if (wasSaved) next.delete(listing.id);
      else next.add(listing.id);
      return next;
    });
    try {
      const response = await fetch(`${apiBase}/listings/${encodeURIComponent(listing.id)}/save`, {
        method: wasSaved ? "DELETE" : "POST",
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!response.ok) throw new Error("Could not update saved listings. Please try again.");
    } catch (caught) {
      setSavedIds((current) => {
        const next = new Set(current);
        if (wasSaved) next.add(listing.id);
        else next.delete(listing.id);
        return next;
      });
      setSaveError(caught instanceof Error ? caught.message : "Could not update saved listings.");
    } finally {
      setSavingIds((current) => {
        const next = new Set(current);
        next.delete(listing.id);
        return next;
      });
    }
  }

  function mapCardListing(listing: MapListing): MainCardListing {
    const details = detailsById[listing.id];
    return details ? {
      ...listing,
      ...details,
      bedrooms: details.numeric?.bedrooms ?? listing.bedrooms,
      bathrooms_total: details.numeric?.bathrooms_total ?? listing.bathrooms_total,
      size_value: details.numeric?.size_value ?? listing.size_value,
    } : listing;
  }

  return (
    <section className="map-search-page" aria-label="Map search">
      <form className="map-search-field" role="search" onSubmit={(event) => event.preventDefault()}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 5 5" /></svg>
        <input aria-label="Search properties" type="search" placeholder="Search properties by title, area, or rent" value={query} onChange={(event) => setQuery(event.target.value)} />
      </form>

      {saveError ? <p className="map-search-error" role="alert">{saveError}</p> : null}
      {error ? <p className="map-search-error" role="alert">{error}</p> : null}
      <div className="map-search-workspace">
        <div className="map-search-map" role="region" aria-label="Kathmandu property map">
          <LeafletMap listings={visibleListings} selectedId={selectedId} hoveredId={hoveredId} onSelect={selectListing} onHover={setMapHover} />
          {loading ? <div className="map-search-map-notice" role="status">Loading listed properties…</div> : null}
          {!loading && !visibleListings.length ? <div className="map-search-map-notice" role="status">No listed properties found.</div> : null}
        </div>

        <div className="map-search-list" ref={listRef} aria-label={`Property listings (${visibleListings.length})`} aria-busy={loading}>
          {loading ? Array.from({ length: 3 }, (_, index) => <MapCardSkeleton key={index} />) : displayedListings.length ? displayedListings.map((listing) => (
            <div
              className={`map-search-listing${selectedId === listing.id ? " is-selected" : ""}${detailsById[listing.id] || detailFailures.has(listing.id) ? "" : " is-loading-details"}`}
              key={listing.id}
              onMouseEnter={() => setHoveredId(listing.id)}
              onMouseLeave={() => setHoveredId(null)}
            >
              <MainCard
                listing={mapCardListing(listing)}
                saved={savedIds.has(listing.id)}
                saving={savingIds.has(listing.id)}
                onToggleSaved={() => void toggleSaved(listing)}
                showBookmark={Boolean(accessToken)}
              />
            </div>
          )) : <p className="map-search-empty">No matching properties.</p>}
        </div>
      </div>
    </section>
  );
}
