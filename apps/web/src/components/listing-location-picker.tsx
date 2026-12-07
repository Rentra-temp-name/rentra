"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { LoaderCircle, MapPin, Search } from "lucide-react";

export type ListingPoint = { lat: number; lng: number };

type LatLngLike = { lat(): number; lng(): number };
type GoogleMapEvent = { latLng?: LatLngLike };
type ReverseGeocodeResult = {
  address_components?: { long_name: string; types: string[] }[];
  formatted_address?: string;
  geometry: { location: LatLngLike };
};
type RentraMap = {
  addListener: (event: string, callback: (event: GoogleMapEvent) => void) => { remove: () => void };
  panTo: (position: ListingPoint) => void;
  setZoom: (zoom: number) => void;
};
type RentraMarker = { map: RentraMap | null; position: ListingPoint };
type MapsRuntime = {
  Map: new (element: HTMLElement, options: Record<string, unknown>) => RentraMap;
  Geocoder: new () => {
    geocode: (
      request: { address?: string; region?: string; location?: ListingPoint },
      callback: (results: ReverseGeocodeResult[] | null, status: string) => void,
    ) => void;
  };
  marker?: { AdvancedMarkerElement: new (options: { map: RentraMap; position: ListingPoint; title: string }) => RentraMarker };
};
type GoogleWindow = Window & { google?: { maps?: MapsRuntime } };

export function ListingLocationPicker({ point, onChange, locationLabel, onLocationLabelChange }: { point: ListingPoint | null; onChange: (point: ListingPoint) => void; locationLabel: string; onLocationLabelChange: (label: string) => void }) {
  const mapElementRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<RentraMap | null>(null);
  const markerRef = useRef<RentraMarker | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState("");
  const [search, setSearch] = useState("");
  const [searching, setSearching] = useState(false);
  const [resolving, setResolving] = useState(false);

  function resolveArea(location: ListingPoint) {
    const maps = (window as GoogleWindow).google?.maps;
    if (!maps?.Geocoder) return;
    setResolving(true);
    onLocationLabelChange("");
    new maps.Geocoder().geocode({ location }, (results, status) => {
      setResolving(false);
      if (status !== "OK" || !results?.length) {
        setMapError("We couldn't read the nearby area from Google Maps. Try placing the pin again.");
        return;
      }
      const parts = results[0].address_components ?? [];
      const pick = (...types: string[]) => parts.find((part) => types.some((type) => part.types.includes(type)))?.long_name;
      const neighborhood = pick("sublocality_level_1", "neighborhood", "locality", "administrative_area_level_3");
      const district = pick("administrative_area_level_2", "locality");
      const label = neighborhood && district && neighborhood.toLowerCase() !== district.toLowerCase()
        ? `${neighborhood}, ${district}`
        : neighborhood ?? district ?? results[0].formatted_address ?? "";
      if (!label) {
        setMapError("Google Maps couldn't provide a nearby area name. Try another pin location.");
        return;
      }
      setMapError("");
      onLocationLabelChange(label.slice(0, 180));
    });
  }

  useEffect(() => {
    const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
    if (!apiKey) return;
    const browser = window as GoogleWindow;
    let cancelled = false;
    let script = document.querySelector<HTMLScriptElement>('script[src*="maps.googleapis.com/maps/api/js"]');
    const ready = () => { if (!cancelled) setMapReady(true); };
    if (browser.google?.maps?.Map && browser.google.maps.marker?.AdvancedMarkerElement) ready();
    else if (script) script.addEventListener("load", ready, { once: true });
    else {
      script = document.createElement("script");
      script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=maps,marker,geocoding&v=weekly`;
      script.async = true;
      script.defer = true;
      script.addEventListener("load", ready, { once: true });
      script.addEventListener("error", () => { if (!cancelled) setMapError("Google Maps could not load. Enter the property's coordinates below instead."); }, { once: true });
      document.head.appendChild(script);
    }
    return () => { cancelled = true; script?.removeEventListener("load", ready); };
  }, []);

  useEffect(() => {
    const element = mapElementRef.current;
    const maps = (window as GoogleWindow).google?.maps;
    if (!mapReady || !element || !maps?.Map) return;
    const map = new maps.Map(element, {
      center: point ?? { lat: 27.7172, lng: 85.324 },
      zoom: point ? 15 : 11,
      mapId: process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID || "DEMO_MAP_ID",
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: false,
      clickableIcons: false,
    });
    mapRef.current = map;
    const click = map.addListener("click", (event) => {
      const lat = event.latLng?.lat();
      const lng = event.latLng?.lng();
      if (lat !== undefined && lng !== undefined) {
        const next = { lat, lng };
        if (lat < 26.3 || lat > 30.5 || lng < 80 || lng > 88.3) {
          setMapError("Rentra currently supports properties in Nepal.");
          return;
        }
        setMapError("");
        onChange(next);
        resolveArea(next);
      }
    });
    return () => { click.remove(); markerRef.current && (markerRef.current.map = null); mapRef.current = null; };
  }, [mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    const maps = (window as GoogleWindow).google?.maps;
    if (!map || !maps?.marker?.AdvancedMarkerElement || !point) return;
    if (!markerRef.current) {
      markerRef.current = new maps.marker.AdvancedMarkerElement({ map, position: point, title: "Selected property location" });
    } else {
      markerRef.current.position = point;
      markerRef.current.map = map;
    }
    map.panTo(point);
    map.setZoom(16);
  }, [point, mapReady]);

  function findAddress(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const maps = (window as GoogleWindow).google?.maps;
    if (!maps?.Geocoder || !search.trim()) return;
    setSearching(true);
    setMapError("");
    new maps.Geocoder().geocode({ address: search.trim(), region: "np" }, (results, status) => {
      setSearching(false);
      const result = status === "OK" ? results?.[0] : undefined;
      if (!result) {
        setMapError("We couldn't find that place. Try a nearby area name or drop a pin on the map.");
        return;
      }
      const nextPoint = { lat: result.geometry.location.lat(), lng: result.geometry.location.lng() };
      if (nextPoint.lat < 26.3 || nextPoint.lat > 30.5 || nextPoint.lng < 80 || nextPoint.lng > 88.3) {
        setMapError("Rentra currently supports properties in Nepal.");
        return;
      }
      onChange(nextPoint);
      resolveArea(nextPoint);
    });
  }

  return (
    <div className="listing-location-picker">
      {process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ? (
        <>
          <form className="listing-location-search" onSubmit={findAddress}>
            <label className="listing-field" htmlFor="listing-location-search">
              <span>Search an area or address</span>
              <span className="listing-location-search__row">
                <input id="listing-location-search" className="listing-input" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="e.g. Lazimpat, Kathmandu" />
                <button className="listing-icon-button" type="submit" disabled={searching || !search.trim()} aria-label="Find address on map">
                  {searching ? <LoaderCircle className="listing-spin" aria-hidden="true" /> : <Search aria-hidden="true" />}
                </button>
              </span>
            </label>
          </form>
          <div className="listing-location-map-wrap">
            <div ref={mapElementRef} className="listing-location-map" aria-label="Click the map to place the property's pin" />
            {!mapReady && !mapError ? <div className="listing-location-map__loading"><LoaderCircle className="listing-spin" />Loading map…</div> : null}
            {!mapReady && mapError ? <div className="listing-location-map__loading"><MapPin aria-hidden="true" />Map unavailable</div> : null}
          </div>
          <p className="listing-location-help"><MapPin aria-hidden="true" />Search for the area, then click the map to place the exact pin.</p>
        </>
      ) : (
        <div className="listing-location-map__unavailable"><MapPin aria-hidden="true" /><span>Add <code>NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> to use the map picker, or enter the coordinates below.</span></div>
      )}
      {mapError && mapReady ? <p className="listing-error" role="status">{mapError}</p> : null}
      {point ? <p className="listing-location-coordinates">Pinned at {point.lat.toFixed(5)}, {point.lng.toFixed(5)}</p> : <p className="listing-location-help">No location selected yet.</p>}
      {point && (resolving ? <p className="listing-location-help">Finding the nearby area…</p> : locationLabel ? <p className="listing-location-coordinates"><MapPin aria-hidden="true" />{locationLabel}</p> : null)}
    </div>
  );
}
