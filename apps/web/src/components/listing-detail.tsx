"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { FigmaListingDetail } from "@/components/figma-listing-detail";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import "./listing-detail-handoff.css";

type Photo = { id: string; position: number; width: number; height: number; original_url: string; thumb_url: string | null };
export type ListingDetailData = {
  id: string;
  title: string;
  location_label?: string;
  rent_amount: string;
  display_name: string | null;
  active_role: "tenant" | "landlord" | null;
  avatar_url: string | null;
  owner_profile_id?: string;
  point?: { latitude: number; longitude: number };
  whatsapp: string | null;
  created_at: string;
  photos: Photo[];
  numeric: Record<string, string>;
  answers: Record<string, string[]>;
  preference_match_status?: Record<string, "Match" | "Conflict">;
  amenity_match_status?: Record<string, "Match" | "Conflict">;
  floor_positions?: number[];
  extras_text?: string | null;
  description?: string | null;
  rooftop_access?: { mode: "open" | "restricted"; conditions: string | null } | null;
};

const apiBase = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");

function previewListing(slug: string): ListingDetailData | null {
  const featured = slug.endsWith("-featured-preview");
  const cardPreview = /-(for-you|new-listings|saved|map)-preview-\d+$/.test(slug);
  if (!featured && !cardPreview) return null;
  const mapPreviewIndex = Number(slug.match(/-map-preview-(\d+)$/)?.[1] ?? 0) - 1;
  const mapPreview = mapPreviewIndex >= 0;
  const mapPreviewTitles = [
    "Semi-Furnished Apartment",
    "Sunny Apartment with Balcony",
    "Modern Family Home",
    "Quiet City Studio",
    "Spacious Apartment",
  ];
  const mapPreviewLocations = [
    "Budhanilkantha, Kathmandu",
    "Lazimpat, Kathmandu",
    "Maharajgunj, Kathmandu",
    "Boudha, Kathmandu",
    "Sanepa, Lalitpur",
  ];
  return {
    id: featured ? "featured-preview" : slug.match(/((?:for-you|new-listings|saved|map)-preview-\d+)$/)?.[1] ?? "card-preview",
    title: featured ? "Narayanchaur, Naxal" : mapPreview ? mapPreviewTitles[mapPreviewIndex] ?? mapPreviewTitles[0] : "Semi-Furnished Apartment",
    location_label: featured ? "Narayanchaur, Naxal" : mapPreview ? mapPreviewLocations[mapPreviewIndex] ?? mapPreviewLocations[0] : "Budhanilkantha, Kathmandu",
    rent_amount: featured ? "100000" : "70000",
    display_name: "Rentra Preview",
    active_role: "landlord",
    avatar_url: null,
    whatsapp: null,
    created_at: new Date(Date.now() - 2 * 86_400_000).toISOString(),
    photos: [{ id: "preview-photo", position: 1, width: 624, height: 418, original_url: "/assets/11b5b.png", thumb_url: null }],
    numeric: featured
      ? { bedrooms: "2", bathrooms_total: "3", kitchen_count: "1", total_floors: "5", size_value: "1200", balconies: "1", max_people: "4", road_access_width_ft: "20", main_road_distance_km: "0.8" }
      : { bedrooms: "1", bathrooms_total: "1", kitchen_count: "1", total_floors: "4", size_value: "5000", balconies: "0", max_people: "2", road_access_width_ft: "16", main_road_distance_km: "1.2" },
    floor_positions: featured ? [4] : [1, 3],
    extras_text: "Shared water tank and covered entry",
    rooftop_access: featured ? { mode: "restricted", conditions: "Ask the landlord before use" } : { mode: "open", conditions: null },
    answers: {
      furnishing: [featured ? "fully_furnished" : "semi_furnished"],
      property_type: ["full_flat"],
      bathroom_attachment: ["attached"],
      pooja_room: ["yes"],
      private_rooftop_terrace: ["yes"],
      bike_parking: ["yes"],
      car_parking: ["no"],
      ev_charging: ["no"],
      water_supply: ["yes"],
      hot_water: ["no"],
      backup_power: ["yes"],
      internet_fiber: ["yes"],
      cooling: ["ac_installed", "ceiling_fans"],
      security: ["gate_guard", "cctv"],
      tenant_type: ["bachelors", "family"],
      pets: ["no"],
      dietary: ["non_veg_allowed"],
      parties: ["small_gatherings_only"],
      smoking: ["strictly_non_smoking"],
      alcohol: ["not_allowed"],
      curfew: ["negotiable_curfew"],
      visitors: ["daytime_only_no_overnight"],
      terrace_access: ["fixed_hours_drying_only"],
      religious_events: ["small_pujas_allowed"],
    },
  };
}

export function ListingDetail({ slug }: { slug: string }) {
  const [listing, setListing] = useState<ListingDetailData | null>(null);
  const [isSaved, setIsSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      setSaveError("");
      setListing(null);
      setIsSaved(false);
      const preview = previewListing(slug);
      if (preview) {
        setListing(preview);
        setLoading(false);
        return;
      }
      try {
        if (!apiBase) throw new Error("Listing details are temporarily unavailable.");
        const response = await fetch(`${apiBase}/listings/${encodeURIComponent(slug)}`, { cache: "no-store" });
        if (!response.ok) throw new Error(response.status === 404 ? "This listing is no longer available." : "Could not load this listing. Please try again.");
        const result = await response.json() as ListingDetailData;
        let saved = false;
        try {
          const supabase = createSupabaseBrowserClient();
          const { data: { session } } = await supabase.auth.getSession();
          if (session?.access_token) {
            const saveStatus = await fetch(`${apiBase}/listings/${encodeURIComponent(result.id)}/save`, {
              headers: { Authorization: `Bearer ${session.access_token}` },
              cache: "no-store",
            });
            if (saveStatus.ok) saved = ((await saveStatus.json()) as { saved: boolean }).saved;
          const matchStatus = await fetch(`${apiBase}/listings/${encodeURIComponent(result.id)}/match-status`, {
            headers: { Authorization: `Bearer ${session.access_token}` },
            cache: "no-store",
          });
          if (matchStatus.ok) {
            const payload = await matchStatus.json() as {
              preferences?: Record<string, "Match" | "Conflict">;
              amenities?: Record<string, "Match" | "Conflict">;
            };
            result.preference_match_status = payload.preferences ?? {};
            result.amenity_match_status = payload.amenities ?? {};
          }
          }
        } catch {
          // Listing details remain available even if saved-state lookup fails.
        }
        if (active) {
          setListing({ ...result, photos: result.photos ?? [], numeric: result.numeric ?? {}, answers: result.answers ?? {}, floor_positions: result.floor_positions ?? [], rooftop_access: result.rooftop_access ?? null, description: result.description ?? null });
          setIsSaved(saved);
        }
      } catch (caught) {
        if (active) setError(caught instanceof Error ? caught.message : "Could not load this listing.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [slug]);

  async function toggleSaved() {
    if (!listing || saving) return;
    if (listing.id.includes("preview")) {
      setIsSaved((current) => !current);
      return;
    }
    setSaving(true);
    setSaveError("");
    try {
      if (!apiBase) throw new Error("Saving listings is unavailable right now.");
      const supabase = createSupabaseBrowserClient();
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !session?.access_token) throw new Error("Sign in to save this listing.");
      const response = await fetch(`${apiBase}/listings/${encodeURIComponent(listing.id)}/save`, {
        method: isSaved ? "DELETE" : "POST",
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (!response.ok) throw new Error("Could not update this saved listing. Please try again.");
      const result = await response.json() as { saved: boolean };
      setIsSaved(result.saved);
    } catch (caught) {
      setSaveError(caught instanceof Error ? caught.message : "Could not update this saved listing.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <section className="listing-handoff-state" aria-live="polite">Loading listing details</section>;
  if (error || !listing) return <section className="listing-handoff-state listing-handoff-state--error"><Link href="/app"><ArrowLeft size={18} /> Back to listings</Link><h1>Listing unavailable</h1><p>{error || "This listing could not be found."}</p></section>;
  return <FigmaListingDetail listing={listing} saved={isSaved} saving={saving} saveError={saveError} onToggleSaved={toggleSaved} />;
}
