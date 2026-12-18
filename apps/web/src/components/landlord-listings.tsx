"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, LoaderCircle, Plus } from "lucide-react";
import { MainCard, type MainCardListing } from "@/components/main-card";
import { getMyListings, type OwnerListing } from "@/lib/api";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import "./landlord-listings.css";

function toCard(listing: OwnerListing): MainCardListing {
  return {
    id: listing.id,
    title: listing.title,
    location_label: listing.location_label ?? "",
    bedrooms: listing.numeric.bedrooms,
    bathrooms_total: listing.numeric.bathrooms_total,
    size_value: listing.numeric.size_value,
    numeric: listing.numeric,
    rent_amount: listing.rent_amount,
    ...(listing.point ? { point: { latitude: listing.point.lat, longitude: listing.point.lng } } : {}),
    photos: listing.photos,
    created_at: listing.created_at,
    status: listing.status,
  };
}

export function LandlordListings() {
  const [listings, setListings] = useState<OwnerListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const supabase = createSupabaseBrowserClient();
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.access_token) throw new Error("Sign in again to see your properties.");
        const result = await getMyListings(session.access_token);
        if (active) setListings(result);
      } catch (caught) {
        if (active) setError(caught instanceof Error ? caught.message : "Could not load your listings.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, []);

  const active = listings.filter((listing) => listing.status === "active");
  const drafts = listings.filter((listing) => listing.status === "draft");
  const other = listings.filter((listing) => listing.status !== "active" && listing.status !== "draft");

  return (
    <main className="landlord-listings-page">
      <header className="landlord-listings-header"><div><span>LANDLORD</span><h1>Your Listings</h1><p>Manage the properties on your landlord profile.</p></div><Link href="/list"><Plus size={18} />Add Property</Link></header>
      {loading ? <p className="landlord-listings-state"><LoaderCircle className="listing-flow-spin" />Loading your listings…</p> : null}
      {error ? <p className="landlord-listings-error" role="alert">{error}</p> : null}
      {!loading && !error && listings.length === 0 ? <section className="landlord-listings-empty"><span><Plus /></span><h2>Your first property starts here.</h2><p>Add the details, photos, tenant preferences, and rent to get your listing ready.</p><Link href="/list">Start a listing<ArrowRight size={17} /></Link></section> : null}
      {!loading && !error && listings.length > 0 ? <div className="landlord-listings-sections">
        <ListingSection title="Active listings" items={active} emptyText="No active listings yet." />
        <ListingSection title="Drafts" items={drafts} emptyText="Saved drafts will appear here." />
        <ListingSection title="Past listings" items={other} emptyText="Rented, archived, or unavailable properties will appear here." />
      </div> : null}
    </main>
  );
}

function ListingSection({ title, items, emptyText }: { title: string; items: OwnerListing[]; emptyText: string }) {
  return <section className="landlord-listings-section"><h2>{title}<span>{items.length}</span></h2>{items.length ? <div className="tenant-listing-grid">{items.map((listing) => <MainCard key={listing.id} listing={toCard(listing)} saved={false} saving={false} showBookmark={false} hrefOverride={listing.status === "draft" ? `/list?draft=${encodeURIComponent(listing.id)}` : undefined} onToggleSaved={() => undefined} />)}</div> : <p>{emptyText}</p>}</section>;
}
