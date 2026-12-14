"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { MainCard, type MainCardListing } from "@/components/main-card";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type Listing = MainCardListing & { rent?: string; is_saved?: boolean };
type SavedResponse = {
  saved?: Pick<Listing, "id" | "title" | "rent" | "visible">[];
  next_cursor?: string | null;
};

const apiBase = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");

async function loadSaved(token: string, cursor?: string | null) {
  if (!apiBase) throw new Error("Saved listings are temporarily unavailable.");
  const query = new URLSearchParams({ page_size: "12" });
  if (cursor) query.set("cursor", cursor);
  const response = await fetch(`${apiBase}/me/saved?${query}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Could not load your saved listings. Please try again.");
  const payload = await response.json() as SavedResponse;
  const saved = (payload.saved ?? []).filter((item) => item.visible !== false);
  const listings = await Promise.all(saved.map(async (item): Promise<Listing> => {
    try {
      const detailsResponse = await fetch(`${apiBase}/listings/${item.id}`, { cache: "no-store" });
      if (!detailsResponse.ok) return { ...item, is_saved: true };
      const details = await detailsResponse.json() as Listing;
      return { ...item, ...details, is_saved: true };
    } catch {
      return { ...item, is_saved: true };
    }
  }));
  return { listings, nextCursor: payload.next_cursor ?? null };
}

export function TenantSavedPage() {
  const [listings, setListings] = useState<Listing[]>([]);
  const [token, setToken] = useState("");
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [savingIds, setSavingIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const supabase = createSupabaseBrowserClient();
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();
        if (sessionError || !session?.access_token) throw new Error("Sign in to view your saved listings.");
        setToken(session.access_token);
        const result = await loadSaved(session.access_token);
        if (!active) return;
        setListings(result.listings);
        setNextCursor(result.nextCursor);
      } catch (caught) {
        if (active) setError(caught instanceof Error ? caught.message : "Could not load your saved listings.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, []);

  async function toggleSaved(listing: Listing) {
    if (!token || savingIds.has(listing.id) || !apiBase) return;
    setError("");
    setSavingIds((current) => new Set(current).add(listing.id));
    setListings((current) => current.filter((item) => item.id !== listing.id));
    try {
      const response = await fetch(`${apiBase}/listings/${listing.id}/save`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error("Could not remove this saved listing. Please try again.");
    } catch (caught) {
      setListings((current) => [listing, ...current.filter((item) => item.id !== listing.id)]);
      setError(caught instanceof Error ? caught.message : "Could not remove this saved listing.");
    } finally {
      setSavingIds((current) => {
        const next = new Set(current);
        next.delete(listing.id);
        return next;
      });
    }
  }

  async function loadMore() {
    if (!token || !nextCursor || loadingMore) return;
    setLoadingMore(true);
    setError("");
    try {
      const result = await loadSaved(token, nextCursor);
      setListings((current) => [...current, ...result.listings.filter((item) => !current.some((existing) => existing.id === item.id))]);
      setNextCursor(result.nextCursor);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load more saved listings.");
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <section className="tenant-home tenant-saved-page" aria-label="Saved listings" aria-busy={loading}>
      <header className="tenant-welcome">
        <h1>Your saved listings</h1>
      </header>
      {error ? <p className="tenant-inline-error" role="alert">{error}</p> : null}
      {loading ? (
        <div className="tenant-listing-grid tenant-saved-listings" aria-hidden="true">
          {Array.from({ length: 6 }, (_, index) => (
            <div className="tenant-listing-skeleton" key={`saved-skeleton-${index}`}>
              <div className="tenant-skeleton-photo" />
              <div className="tenant-skeleton-body">
                <div className="tenant-skeleton-details"><i /><i /><i /></div>
                <div className="tenant-skeleton-footer">
                  <i className="tenant-skeleton-price" />
                  <div className="tenant-skeleton-status"><i /><i /><i /></div>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : listings.length ? (
        <>
          <div className="tenant-listing-grid tenant-saved-listings">
            {listings.map((listing) => <MainCard key={listing.id} listing={listing} saved saving={savingIds.has(listing.id)} onToggleSaved={() => void toggleSaved(listing)} />)}
          </div>
          {nextCursor ? <button className="tenant-section-link tenant-saved-more" type="button" disabled={loadingMore} onClick={() => void loadMore()}>{loadingMore ? "Loading…" : "Load more"}</button> : null}
        </>
      ) : !error ? <p className="tenant-empty-state">Save a home you like and it will show up here.</p> : null}
      {!token && !loading ? <Link className="tenant-section-link" href="/login">Sign in</Link> : null}
    </section>
  );
}
