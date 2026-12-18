"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { LoaderCircle, MapPin, Search } from "lucide-react";
import "leaflet/dist/leaflet.css";

export type ListingPoint = { lat: number; lng: number };

type NominatimAddress = {
  neighbourhood?: string;
  suburb?: string;
  quarter?: string;
  city_district?: string;
  village?: string;
  town?: string;
  city?: string;
  municipality?: string;
  county?: string;
  state_district?: string;
  state?: string;
};
type NominatimResult = { lat: string; lon: string; display_name?: string; address?: NominatimAddress };
type PhotonFeature = {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    name?: string;
    housenumber?: string;
    street?: string;
    district?: string;
    city?: string;
    county?: string;
    state?: string;
    country?: string;
    countrycode?: string;
  };
};
type PhotonResponse = { features?: PhotonFeature[] };

const NOMINATIM_URL = "https://nominatim.openstreetmap.org";
const PHOTON_URL = "https://photon.komoot.io/api/";
const NEPAL_BOUNDS = { minLat: 26.3, maxLat: 30.5, minLng: 80, maxLng: 88.3 };

function formatArea(result: NominatimResult) {
  const address = result.address ?? {};
  const locality = address.neighbourhood ?? address.quarter ?? address.suburb ?? address.city_district
    ?? address.village ?? address.town ?? address.city ?? address.municipality;
  const district = address.county ?? address.state_district ?? address.state;
  if (locality && district && locality.toLowerCase() !== district.toLowerCase()) return `${locality}, ${district}`;
  if (locality || district) return locality ?? district ?? "";
  return result.display_name?.split(",").slice(0, 2).join(",").trim() ?? "";
}

function getPhotonSuggestion(feature: PhotonFeature) {
  const properties = feature.properties ?? {};
  const streetAddress = [properties.housenumber, properties.street].filter(Boolean).join(" ");
  const title = properties.name ?? streetAddress ?? properties.district ?? properties.city ?? properties.county ?? "Place";
  const details = [properties.district, properties.city, properties.county, properties.state, properties.country]
    .filter((part, index, parts): part is string => Boolean(part) && part !== title && parts.indexOf(part) === index);
  return { title, label: [title, ...details].join(", ") };
}

function getPhotonPoint(feature: PhotonFeature): ListingPoint | null {
  const coordinates = feature.geometry?.coordinates;
  if (!coordinates) return null;
  const [lng, lat] = coordinates;
  if (lat < NEPAL_BOUNDS.minLat || lat > NEPAL_BOUNDS.maxLat || lng < NEPAL_BOUNDS.minLng || lng > NEPAL_BOUNDS.maxLng) return null;
  if (feature.properties?.countrycode?.toUpperCase() !== "NP") return null;
  return { lat, lng };
}

export function ListingLocationPicker({ point, onChange, locationLabel, onLocationLabelChange }: { point: ListingPoint | null; onChange: (point: ListingPoint) => void; locationLabel: string; onLocationLabelChange: (label: string) => void }) {
  const mapElementRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const markerRef = useRef<import("leaflet").Marker | null>(null);
  const latestLookupRef = useRef(0);
  const lastRequestAtRef = useRef(0);
  const lastSuggestionAtRef = useRef(0);
  const suggestionAbortRef = useRef<AbortController | null>(null);
  const suggestionTimerRef = useRef<number | null>(null);
  const animateNextPointRef = useRef(false);
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState("");
  const [search, setSearch] = useState("");
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [suggestions, setSuggestions] = useState<PhotonFeature[]>([]);
  const [suggestionError, setSuggestionError] = useState("");
  const [resolving, setResolving] = useState(false);

  async function nominatimRequest(path: string, params: URLSearchParams) {
    const wait = Math.max(0, 1100 - (Date.now() - lastRequestAtRef.current));
    if (wait) await new Promise((resolve) => window.setTimeout(resolve, wait));
    lastRequestAtRef.current = Date.now();
    const response = await fetch(`${NOMINATIM_URL}/${path}?${params.toString()}`, {
      headers: { Accept: "application/json" },
    });
    if (!response.ok) throw new Error("OpenStreetMap address lookup is temporarily unavailable.");
    return await response.json() as NominatimResult | NominatimResult[];
  }

  useEffect(() => {
    const query = search.trim();
    suggestionAbortRef.current?.abort();
    if (suggestionTimerRef.current !== null) window.clearTimeout(suggestionTimerRef.current);
    setSuggestionError("");
    if (!suggestionsOpen || query.length < 3) {
      setSuggestions([]);
      setSearching(false);
      return;
    }

    const controller = new AbortController();
    suggestionAbortRef.current = controller;
    setSuggestions([]);
    setSearching(true);
    const waitForThrottle = Math.max(0, 1000 - (Date.now() - lastSuggestionAtRef.current));
    suggestionTimerRef.current = window.setTimeout(async () => {
      try {
        const params = new URLSearchParams({ q: query, limit: "6", lang: "en", countrycode: "NP" });
        if (point) {
          params.set("lat", String(point.lat));
          params.set("lon", String(point.lng));
          params.set("zoom", "12");
        } else {
          params.set("lat", "27.7172");
          params.set("lon", "85.324");
          params.set("zoom", "12");
        }
        lastSuggestionAtRef.current = Date.now();
        const response = await fetch(`${PHOTON_URL}?${params.toString()}`, {
          headers: { Accept: "application/geo+json, application/json" },
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Location suggestions are temporarily unavailable.");
        const result = await response.json() as PhotonResponse;
        if (!controller.signal.aborted) {
          setSuggestions((result.features ?? []).filter((feature) => getPhotonPoint(feature) !== null));
        }
      } catch (caught) {
        if (!controller.signal.aborted) {
          setSuggestionError(caught instanceof Error ? caught.message : "Could not load location suggestions.");
        }
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, Math.max(350, waitForThrottle));

    return () => {
      controller.abort();
      if (suggestionTimerRef.current !== null) window.clearTimeout(suggestionTimerRef.current);
    };
  }, [search, point, suggestionsOpen]);

  async function resolveArea(location: ListingPoint) {
    const requestId = ++latestLookupRef.current;
    setResolving(true);
    onLocationLabelChange("");
    try {
      const params = new URLSearchParams({ format: "jsonv2", lat: String(location.lat), lon: String(location.lng), zoom: "16", addressdetails: "1" });
      const result = await nominatimRequest("reverse", params) as NominatimResult;
      const label = formatArea(result);
      if (requestId !== latestLookupRef.current) return;
      if (!label) throw new Error("No nearby area name was returned. Enter it below.");
      onLocationLabelChange(label.slice(0, 180));
      setMapError("");
    } catch (caught) {
      if (requestId === latestLookupRef.current) setMapError(caught instanceof Error ? caught.message : "Could not find this area. Enter it below.");
    } finally {
      if (requestId === latestLookupRef.current) setResolving(false);
    }
  }

  function choosePoint(next: ListingPoint) {
    if (next.lat < NEPAL_BOUNDS.minLat || next.lat > NEPAL_BOUNDS.maxLat || next.lng < NEPAL_BOUNDS.minLng || next.lng > NEPAL_BOUNDS.maxLng) {
      setMapError("Rentra currently supports properties in Nepal.");
      return;
    }
    suggestionAbortRef.current?.abort();
    if (suggestionTimerRef.current !== null) window.clearTimeout(suggestionTimerRef.current);
    setSuggestions([]);
    setSuggestionsOpen(false);
    setSearching(false);
    setSuggestionError("");
    setMapError("");
    onChange(next);
    void resolveArea(next);
  }

  useEffect(() => {
    let cancelled = false;
    let clickHandler: ((event: import("leaflet").LeafletMouseEvent) => void) | undefined;
    void import("leaflet").then((leaflet) => {
      const element = mapElementRef.current;
      if (cancelled || !element) return;
      const map = leaflet.map(element, { center: point ? [point.lat, point.lng] : [27.7172, 85.324], zoom: point ? 15 : 11, scrollWheelZoom: true });
      leaflet.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
        keepBuffer: 2,
      }).addTo(map);
      clickHandler = (event) => choosePoint({ lat: event.latlng.lat, lng: event.latlng.lng });
      map.on("click", clickHandler);
      mapRef.current = map;
      setMapReady(true);
      requestAnimationFrame(() => map.invalidateSize());
    });
    return () => {
      cancelled = true;
      if (clickHandler) mapRef.current?.off("click", clickHandler);
      markerRef.current?.remove();
      markerRef.current = null;
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (!mapReady || !point) {
      markerRef.current?.remove();
      markerRef.current = null;
      return;
    }
    void import("leaflet").then((leaflet) => {
      if (cancelled || !mapRef.current) return;
      if (!markerRef.current) {
        markerRef.current = leaflet.marker([point.lat, point.lng], {
          icon: leaflet.divIcon({ className: "listing-location-pin", html: '<img src="/maps/house-pin.svg" alt="">', iconSize: [51, 51], iconAnchor: [25, 44] }),
          title: "Selected property location",
          keyboard: false,
        }).addTo(mapRef.current);
      } else {
        markerRef.current.setLatLng([point.lat, point.lng]);
      }
      if (animateNextPointRef.current) {
        animateNextPointRef.current = false;
        mapRef.current.flyTo([point.lat, point.lng], Math.max(mapRef.current.getZoom(), 15));
      } else {
        mapRef.current.panTo([point.lat, point.lng]);
        if (mapRef.current.getZoom() < 15) mapRef.current.setZoom(15);
      }
    });
    return () => { cancelled = true; };
  }, [point, mapReady]);

  function selectSuggestion(feature: PhotonFeature) {
    const next = getPhotonPoint(feature);
    if (!next) return;
    const { label } = getPhotonSuggestion(feature);
    const nearbyArea = label.split(",").map((part) => part.trim()).filter(Boolean).slice(0, 2).join(", ");
    suggestionAbortRef.current?.abort();
    if (suggestionTimerRef.current !== null) window.clearTimeout(suggestionTimerRef.current);
    setSuggestions([]);
    setSuggestionsOpen(false);
    setSearching(false);
    setSuggestionError("");
    setMapError("");
    setResolving(false);
    latestLookupRef.current += 1;
    animateNextPointRef.current = true;
    setSearch(label);
    onLocationLabelChange((nearbyArea || label).slice(0, 180));
    onChange(next);
  }

  function preventEnterSearch(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") event.preventDefault();
  }

  function keepSuggestionFocus(event: PointerEvent<HTMLButtonElement>) {
    event.preventDefault();
  }

  return (
    <div className="listing-location-picker">
      <div className="listing-location-search">
        <div className="listing-field">
          <label className="listing-location-search__label" htmlFor="listing-location-search">Search an area or address</label>
          <span className="listing-location-search__row">
            <Search className="listing-location-search__icon" size={18} aria-hidden="true" />
            <input id="listing-location-search" className="listing-input" type="text" autoComplete="off" role="combobox" aria-autocomplete="list" aria-expanded={suggestionsOpen && search.trim().length >= 3} aria-controls="listing-location-suggestions" value={search} onChange={(event) => { setSearch(event.target.value); setSuggestionsOpen(true); }} onKeyDown={preventEnterSearch} onBlur={() => setSuggestionsOpen(false)} placeholder="Type an area or address" />
          </span>
          {suggestionsOpen && search.trim().length >= 3 ? <div className="listing-location-suggestions" id="listing-location-suggestions" role="listbox" aria-label="Nepal location suggestions">
            {searching ? <p className="listing-location-suggestions__status" role="status"><LoaderCircle className="listing-spin" size={15} aria-hidden="true" />Finding places…</p>
              : suggestionError ? <p className="listing-location-suggestions__status" role="status">{suggestionError}</p>
                : suggestions.length ? suggestions.map((feature, index) => {
                  const suggestion = getPhotonSuggestion(feature);
                  const pointKey = getPhotonPoint(feature);
                  const key = `${pointKey?.lat ?? ""},${pointKey?.lng ?? ""}-${index}`;
                  return <button key={key} type="button" className="listing-location-suggestion" role="option" aria-selected="false" onPointerDown={keepSuggestionFocus} onClick={() => selectSuggestion(feature)}><strong>{suggestion.title}</strong><span>{suggestion.label === suggestion.title ? "Nepal" : suggestion.label}</span></button>;
                })
                  : <p className="listing-location-suggestions__status" role="status">No Nepal locations found. Try another search or place the pin on the map.</p>}
          </div> : null}
        </div>
      </div>
      <div className="listing-location-map-wrap">
        <div ref={mapElementRef} className="listing-location-map" aria-label="Click the OpenStreetMap to place the property's pin" />
        {!mapReady ? <div className="listing-location-map__loading"><LoaderCircle className="listing-spin" aria-hidden="true" />Loading OpenStreetMap…</div> : null}
      </div>
      {mapError ? <p className="listing-error" role="status">{mapError}</p> : null}
      {point && (resolving ? <p className="listing-location-help">Finding the nearby area…</p> : locationLabel ? <p className="listing-location-coordinates"><MapPin aria-hidden="true" />{locationLabel}</p> : null)}
      {point ? <p className="listing-location-coordinates">Pinned at {point.lat.toFixed(5)}, {point.lng.toFixed(5)}</p> : <p className="listing-location-help">No location selected yet.</p>}
      <p className="listing-location-attribution">Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a></p>
    </div>
  );
}
