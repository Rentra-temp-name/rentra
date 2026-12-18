"use client";

import { useEffect, useState } from "react";
import { ArrowRight, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { MainCard, type MainCardListing } from "@/components/main-card";
import { getMyListings, type OwnerListing } from "@/lib/api";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

function cardListing(listing: OwnerListing): MainCardListing {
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

export function LandlordHome({ firstName }: { firstName: string }) {
  const [greeting, setGreeting] = useState("Good morning");
  const [listings, setListings] = useState<OwnerListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const hour = new Date().getHours();
    setGreeting(hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening");
    let active = true;
    async function load() {
      try {
        const supabase = createSupabaseBrowserClient();
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.access_token) throw new Error("Sign in again to load your listings.");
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

  const activeListings = listings.filter((listing) => listing.status === "active").map(cardListing);
  const yourListings = listings.map(cardListing);

  return (
    <div className="tenant-home landlord-home" aria-label="Landlord home">
      <header className="tenant-welcome">
        <h1>{greeting}, {firstName}</h1>
        <p>Keep track of your properties and the tenants looking for a home.</p>
      </header>
      {error ? <p className="landlord-listing-empty" role="alert">{error}</p> : null}
      {loading ? <p className="landlord-listing-empty"><LoaderCircle className="listing-flow-spin" />Loading your properties…</p> : null}
      <div className="tenant-sections landlord-home__sections">
        <LandlordListingSection title="Active Listings" listings={activeListings} emptyText="Your active properties will appear here." />
        <section className="tenant-listing-section landlord-insights" aria-labelledby="landlord-insights-title">
          <div className="tenant-section-heading"><h2 id="landlord-insights-title">Weekly Insights</h2></div>
          <div className="landlord-insights__empty" aria-label="Weekly insights are not available yet" />
        </section>
        <LandlordListingSection title="Your Listings" listings={yourListings} emptyText="Properties you add will appear here." />
      </div>
    </div>
  );
}

function LandlordListingSection({ title, listings, emptyText }: { title: string; listings: MainCardListing[]; emptyText: string }) {
  return (
    <section className="tenant-listing-section landlord-home-listing-section" aria-label={title}>
      <div className="tenant-section-heading"><h2>{title}</h2>{listings.length > 10 ? <Link className="tenant-section-link" href="/landlord/listings">See all<ArrowRight size={16} aria-hidden="true" /></Link> : null}</div>
      {listings.length ? (
        <div className="tenant-listing-grid landlord-home-listing-rail" aria-label={`${title}, first 10 properties`}>
          {listings.slice(0, 10).map((listing) => <MainCard key={listing.id} listing={listing} saved={false} saving={false} showBookmark={false} hrefOverride={listing.status === "draft" ? "/landlord/listings" : undefined} onToggleSaved={() => undefined} />)}
        </div>
      ) : <p className="landlord-listing-empty">{emptyText}</p>}
    </section>
  );
}
