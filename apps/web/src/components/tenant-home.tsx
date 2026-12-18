"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, RefreshCw } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { MainCard, type MainCardListing } from "@/components/main-card";
import { FeaturedCard } from "@/components/featured-card";

type Listing = MainCardListing;

type FeedResponse = { listings?: Listing[]; next_cursor?: string | null };
type MatchesResponse = {
  perfect?: Listing[];
  ranked?: { listing: Listing }[];
  explore_listings?: Listing[];
};
type SavedResponse = { saved?: Listing[] };
type SaveStatusResponse = { saved: boolean };

const apiBase = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");

async function getJson<T>(path: string, token: string): Promise<T> {
  if (!apiBase) throw new Error("Rental search is not connected yet.");
  const response = await fetch(`${apiBase}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!response.ok) throw new Error(response.status === 503 ? "Listings are temporarily unavailable." : "Could not load listings. Please try again.");
  return (await response.json()) as T;
}

async function getCardDetails(listing: Listing, token: string): Promise<Listing> {
  try {
    const [details, saveStatus] = await Promise.all([
      getJson<Listing>(`/listings/${listing.id}`, token),
      getJson<SaveStatusResponse>(`/listings/${listing.id}/save`, token).catch(() => null),
    ]);
    return {
      ...listing,
      ...details,
      is_saved: saveStatus?.saved ?? listing.is_saved,
      bedrooms: details.numeric?.bedrooms ?? details.bedrooms ?? listing.bedrooms,
      bathrooms_total: details.numeric?.bathrooms_total ?? details.bathrooms_total ?? listing.bathrooms_total,
      size_value: details.numeric?.size_value ?? details.size_value ?? listing.size_value,
    };
  } catch {
    return listing;
  }
}

function uniqueListings(listings: Listing[]) {
  return [...new Map(listings.map((listing) => [listing.id, listing])).values()];
}

function forYouListings(matches: MatchesResponse, fallbackListings: Listing[] = []) {
  // Keep the API's match ranking intact, then fill remaining slots with other live
  // listings so For You doesn't disappear when the tenant has few eligible matches.
  // Match/Best Match labels are intentionally not rendered.
  return uniqueListings([
    ...(matches.perfect ?? []),
    ...(matches.ranked ?? []).map((item) => item.listing),
    ...(matches.explore_listings ?? []),
    ...fallbackListings,
  ]).slice(0, 6);
}

export function TenantHome({ firstName }: { firstName: string }) {
  const [forYou, setForYou] = useState<Listing[]>([]);
  const [newListings, setNewListings] = useState<Listing[]>([]);
  const [savedListings, setSavedListings] = useState<Listing[]>([]);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [savingIds, setSavingIds] = useState<Set<string>>(new Set());
  const [bookmarkError, setBookmarkError] = useState("");
  const [greeting, setGreeting] = useState("Good morning");

  useEffect(() => {
    const hour = new Date().getHours();
    setGreeting(hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening");
  }, []);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const supabase = createSupabaseBrowserClient();
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();
        if (sessionError || !session?.access_token) throw new Error("Your session expired. Sign in again.");
        const cardDetailsCache = new Map<string, Promise<Listing>>();
        const hydrateCard = (listing: Listing) => {
          const existing = cardDetailsCache.get(listing.id);
          if (existing) return existing;
          const request = getCardDetails(listing, session.access_token);
          cardDetailsCache.set(listing.id, request);
          return request;
        };
        const [matchesResult, feedResult, savedResult] = await Promise.allSettled([
          getJson<MatchesResponse>("/matches?page_size=6", session.access_token),
          getJson<FeedResponse>("/listings?page_size=6", session.access_token),
          getJson<SavedResponse>("/me/saved?page_size=6", session.access_token),
        ]);
        if (!active) return;
        const matches = matchesResult.status === "fulfilled" ? matchesResult.value : {};
        // Keep unrated public-feed cards from taking over For You if ranking fails.
        const generalListings = matchesResult.status === "fulfilled" && feedResult.status === "fulfilled"
          ? feedResult.value.listings ?? []
          : [];
        const matchedListings = forYouListings(matches, generalListings);
        setForYou(matchedListings);
        const details = await Promise.all(matchedListings.map(hydrateCard));
        if (active) {
          setForYou(details);
          setSavedIds((current) => mergeSavedIds(current, details));
        }
        if (feedResult.status === "fulfilled") setNewListings(feedResult.value.listings ?? []);
        if (savedResult.status === "fulfilled") {
          const saved = (savedResult.value.saved ?? []).filter((item) => item.visible !== false);
          setSavedListings(saved);
          setSavedIds(new Set((savedResult.value.saved ?? []).map((item) => item.id)));
        }
        const failures = [matchesResult, feedResult, savedResult].filter((result) => result.status === "rejected");
        if (failures.length === 3) throw new Error((failures[0] as PromiseRejectedResult).reason instanceof Error ? (failures[0] as PromiseRejectedResult).reason.message : "Listings are unavailable right now.");
        // The public feed does not include photos; hydrate only its visible cards from the public detail endpoint.
        if (feedResult.status === "fulfilled") {
          const details = await Promise.all((feedResult.value.listings ?? []).map(hydrateCard));
          if (active) {
            setNewListings(details);
            setSavedIds((current) => mergeSavedIds(current, details));
          }
        }
        if (savedResult.status === "fulfilled") {
          const visibleSaved = (savedResult.value.saved ?? []).filter((item) => item.visible !== false);
          const details = await Promise.all(visibleSaved.map(hydrateCard));
          if (active) {
            setSavedListings(details);
            setSavedIds((current) => mergeSavedIds(current, details));
          }
        }
      } catch (caught) {
        if (active) setError(caught instanceof Error ? caught.message : "Could not load your home. Please try again.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, []);

  async function toggleSaved(listing: Listing) {
    if (savingIds.has(listing.id)) return;
    const wasSaved = savedIds.has(listing.id);
    setSavingIds((current) => new Set(current).add(listing.id));
    setBookmarkError("");
    setSavedIds((current) => {
      const next = new Set(current);
      if (wasSaved) next.delete(listing.id);
      else next.add(listing.id);
      return next;
    });
    setSavedListings((current) => wasSaved
      ? current.filter((item) => item.id !== listing.id)
      : [listing, ...current.filter((item) => item.id !== listing.id)].slice(0, 6));
    try {
      const supabase = createSupabaseBrowserClient();
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !session?.access_token || !apiBase) throw new Error("Could not update saved listings. Please try again.");
      const response = await fetch(`${apiBase}/listings/${listing.id}/save`, {
        method: wasSaved ? "DELETE" : "POST",
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (!response.ok) throw new Error("Could not update saved listings. Please try again.");
    } catch (caught) {
      setSavedIds((current) => {
        const next = new Set(current);
        if (wasSaved) next.add(listing.id);
        else next.delete(listing.id);
        return next;
      });
      setSavedListings((current) => wasSaved
        ? [listing, ...current.filter((item) => item.id !== listing.id)].slice(0, 6)
        : current.filter((item) => item.id !== listing.id));
      setBookmarkError(caught instanceof Error ? caught.message : "Could not update saved listings.");
    } finally {
      setSavingIds((current) => {
        const next = new Set(current);
        next.delete(listing.id);
        return next;
      });
    }
  }

  return (
    <div className="tenant-home" aria-label="Tenant home">
      <header className="tenant-welcome">
        <h1>{greeting}, {firstName}</h1>
        <p>Matched rentals, new listings, and places you’ve saved.</p>
      </header>

      {bookmarkError ? <p className="tenant-inline-error" role="alert">{bookmarkError}</p> : null}
      {error ? (
        <div className="tenant-load-error" role="alert">
          <p>{error}</p>
          <button className="tenant-retry" type="button" onClick={() => window.location.reload()}><RefreshCw aria-hidden="true" /> Try again</button>
        </div>
      ) : null}

      <div className="tenant-sections" aria-busy={loading}>
        <ListingSection title="For You" listings={forYou} loading={loading} savedIds={savedIds} savingIds={savingIds} onToggleSaved={toggleSaved} />
        <FeaturedSection
          loading={loading}
          listings={uniqueListings([...forYou, ...newListings]).filter((listing) => listing.is_featured)}
        />
        <ListingSection title="New Listings" listings={newListings} loading={loading} savedIds={savedIds} savingIds={savingIds} onToggleSaved={toggleSaved} />
        <ListingSection title="Your Saved Listings" listings={savedListings} loading={loading} savedIds={savedIds} savingIds={savingIds} onToggleSaved={toggleSaved} />
      </div>
    </div>
  );
}

function mergeSavedIds(current: Set<string>, listings: Listing[]) {
  const next = new Set(current);
  for (const listing of listings) {
    if (listing.is_saved === true) next.add(listing.id);
    else if (listing.is_saved === false) next.delete(listing.id);
  }
  return next;
}

function ListingSection({
  title,
  listings,
  loading,
  savedIds,
  savingIds,
  onToggleSaved,
}: {
  title: string;
  listings: Listing[];
  loading: boolean;
  savedIds: Set<string>;
  savingIds: Set<string>;
  onToggleSaved: (listing: Listing) => void;
}) {
  return (
    <section className="tenant-listing-section" aria-label={title}>
      <div className="tenant-section-heading">
        <h2>{title}</h2>
      </div>
      {loading ? (
        <div className="tenant-listing-grid" aria-hidden="true">
          {[0, 1, 2].map((item) => <ListingSkeleton key={item} />)}
        </div>
      ) : listings.length ? (
        <div className="tenant-listing-grid">
          {listings.map((listing) => (
            <MainCard key={listing.id} listing={listing} saved={savedIds.has(listing.id)} saving={savingIds.has(listing.id)} onToggleSaved={() => onToggleSaved(listing)} />
          ))}
        </div>
      ) : (
        <p className="tenant-empty-state">
          {title === "Your Saved Listings" ? "Save a home you like and it will show up here." : title === "For You" ? "Homes that match your search will appear here." : "New rental listings will appear here when they’re available."}
        </p>
      )}
      <Link className="tenant-section-link" href={title === "Your Saved Listings" ? "/saved" : "/rent"}>
        Browse all <ArrowRight aria-hidden="true" />
      </Link>
    </section>
  );
}

function ListingSkeleton() {
  return (
    <div className="tenant-listing-skeleton">
      <div className="tenant-skeleton-photo" />
      <div className="tenant-skeleton-body" aria-hidden="true">
        <div className="tenant-skeleton-details"><i /><i /><i /></div>
        <div className="tenant-skeleton-footer">
          <i className="tenant-skeleton-price" />
          <div className="tenant-skeleton-status"><i /><i /><i /></div>
        </div>
      </div>
    </div>
  );
}

function FeaturedSection({ loading, listings }: { loading: boolean; listings: Listing[] }) {
  const [slide, setSlide] = useState(0);
  const visibleListings = uniqueListings(listings).slice(0, 3);
  const featured = visibleListings[slide] ?? null;
  return (
    <section className="tenant-featured-section" aria-label="Featured">
      <h2>Featured</h2>
      {loading ? <div className="tenant-featured-skeleton" aria-hidden="true" /> : (
        featured ? <FeaturedCard listing={featured} /> : <div className="tenant-featured-empty"><p>Featured homes will appear here as they become available.</p></div>
      )}
      {!loading && visibleListings.length > 1 ? (
        <div className="tenant-featured-dots" aria-label="Featured property carousel">
          {visibleListings.map((listing, index) => <button key={listing.id} className={index === slide ? "is-active" : ""} type="button" aria-label={`Show featured property ${index + 1}`} aria-pressed={index === slide} onClick={() => setSlide(index)} />)}
        </div>
      ) : null}
      <Link className="tenant-section-link tenant-featured-browse-all" href="/rent">
        Browse all <ArrowRight aria-hidden="true" />
      </Link>
    </section>
  );
}
