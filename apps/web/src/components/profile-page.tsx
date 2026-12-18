"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { Building2, LoaderCircle, Pencil, Share2, SlidersHorizontal, Upload } from "lucide-react";
import { AnimatedLinkButton } from "@/components/animated-button";
import { DetailTile, makePreferenceItems } from "@/components/listing-detail-sections";
import { MainCard, type MainCardListing } from "@/components/main-card";
import { ListingContactButtons } from "@/components/listing-contact-buttons";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  getMyLandlordPreferences,
  getMyListings,
  getMyProfile,
  getMyTenantPreferences,
  getPublicProfile,
  getPublicProfileListings,
  updateMyProfile,
  uploadMyAvatar,
  type LandlordPreferences,
  type OwnerListing,
  type Profile,
  type PublicProfile,
  type TenantPreferences,
} from "@/lib/api";
import "./profile-page.css";

type ProfilePreferences = TenantPreferences | LandlordPreferences;

function toProfileCard(listing: OwnerListing): MainCardListing {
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

function initials(name: string | null | undefined) {
  return (name ?? "").trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join("");
}

export function ProfilePage() {
  const [section, setSection] = useState<"properties" | "preferences">("properties");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [listings, setListings] = useState<OwnerListing[]>([]);
  const [preferences, setPreferences] = useState<ProfilePreferences | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const sync = () => setSection(window.location.hash === "#preferences" ? "preferences" : "properties");
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const supabase = createSupabaseBrowserClient();
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.access_token) throw new Error("Sign in to view your profile.");
        const myProfile = await getMyProfile(session.access_token);
        const myListings = myProfile.active_role === "landlord" ? await getMyListings(session.access_token) : [];
        const myPreferences = myProfile.active_role === "landlord"
          ? await getMyLandlordPreferences(session.access_token)
          : await getMyTenantPreferences(session.access_token);
        if (!active) return;
        setProfile(myProfile);
        setListings(myListings);
        setPreferences(myPreferences);
      } catch (caught) {
        if (active) setError(caught instanceof Error ? caught.message : "Could not load your profile.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, []);

  function selectSection(value: "properties" | "preferences") {
    setSection(value);
    window.history.replaceState(null, "", `${window.location.pathname}#${value}`);
  }

  const liveListings = listings.filter((listing) => listing.status === "active");
  const otherListings = listings.filter((listing) => listing.status !== "active" && listing.status !== "draft");
  const selectionData = preferences ? ("selections" in preferences ? preferences.selections : {}) : {};
  const preferenceItems = makePreferenceItems({ answers: selectionData as Record<string, string[]> });
  const profileName = profile?.display_name || "Your profile";

  return (
    <section className="rentra-profile-page" aria-label="Your profile">
      <header className="rentra-profile-page__topbar"><h1>Profile</h1><div><button type="button" aria-label="Copy profile link" onClick={() => void navigator.clipboard?.writeText(window.location.href)}><Share2 aria-hidden="true" /></button><button type="button" aria-label="More profile options"><span aria-hidden="true">•••</span></button></div></header>
      {loading ? <p className="rentra-profile-state"><LoaderCircle className="listing-flow-spin" aria-hidden="true" />Loading your profile…</p> : null}
      {error ? <p className="rentra-profile-error" role="alert">{error}</p> : null}
      {!loading && !error && profile ? <>
        <section className="rentra-profile-hero" aria-label="Profile details">
          {profile.avatar_url ? <img className="rentra-profile-hero__avatar" src={profile.avatar_url} alt={`${profileName} profile`} /> : <div className="rentra-profile-hero__avatar rentra-profile-hero__avatar-fallback" aria-label="No profile photo">{initials(profile.display_name)}</div>}
          <div className="rentra-profile-hero__body">
            <div className="rentra-profile-hero__identity"><h2>{profileName}</h2><span>{profile.active_role === "landlord" ? "Landlord" : profile.active_role === "tenant" ? "Tenant" : "Member"}</span></div>
            {profile.bio ? <p className="rentra-profile-hero__bio">{profile.bio}</p> : null}
            {profile.whatsapp ? <p className="rentra-profile-hero__phone">{profile.whatsapp}</p> : null}
            <div className="rentra-profile-hero__actions"><AnimatedLinkButton href="/profile/edit" variant="outline" icon={<Pencil aria-hidden="true" />} ariaLabel="Edit your profile">Edit Profile</AnimatedLinkButton></div>
          </div>
        </section>
        <nav className="rentra-profile-tabs" aria-label="Profile sections">
          <button type="button" className={section === "properties" ? "is-active" : ""} aria-current={section === "properties" ? "page" : undefined} onClick={() => selectSection("properties")}><Building2 aria-hidden="true" />Properties</button>
          <button type="button" className={section === "preferences" ? "is-active" : ""} aria-current={section === "preferences" ? "page" : undefined} onClick={() => selectSection("preferences")}><SlidersHorizontal aria-hidden="true" />Preferences</button>
        </nav>
        {section === "properties" ? <div className="rentra-profile-properties" id="properties">
          <section aria-labelledby="rentra-profile-live-title"><div className="rentra-profile-properties__heading"><h2 id="rentra-profile-live-title">Live Properties</h2><span>{liveListings.length}</span></div>{liveListings.length ? <div className="tenant-listing-grid">{liveListings.map((listing) => <MainCard key={listing.id} listing={toProfileCard(listing)} saved={false} saving={false} showBookmark={false} onToggleSaved={() => undefined} />)}</div> : <p className="rentra-profile-properties__empty-copy">No live properties to show yet.</p>}</section>
          <section className="rentra-profile-other-properties" aria-labelledby="rentra-profile-other-title"><div className="rentra-profile-properties__heading"><h2 id="rentra-profile-other-title">Other Properties</h2><span>{otherListings.length}</span></div>{otherListings.length ? <div className="tenant-listing-grid">{otherListings.map((listing) => <MainCard key={listing.id} listing={toProfileCard(listing)} saved={false} saving={false} showBookmark={false} onToggleSaved={() => undefined} />)}</div> : <p className="rentra-profile-properties__empty-copy">No other properties to show yet.</p>}</section>
        </div> : <section className="rentra-profile-preferences" id="preferences" aria-label="Preferences">{preferenceItems.length ? <div className="rentra-profile-preferences__grid">{preferenceItems.map((item) => <DetailTile item={item} key={item.id} />)}</div> : <p className="rentra-profile-preferences__empty">No preferences have been set yet.</p>}</section>}
      </> : null}
    </section>
  );
}

export function PublicLandlordProfilePage({ profileId }: { profileId: string }) {
  const [section, setSection] = useState<"properties" | "preferences">("properties");
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [listings, setListings] = useState<OwnerListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const sync = () => setSection(window.location.hash === "#preferences" ? "preferences" : "properties");
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  function selectSection(value: "properties" | "preferences") {
    setSection(value);
    window.history.replaceState(null, "", `${window.location.pathname}#${value}`);
  }

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        let accessToken: string | undefined;
        try {
          const supabase = createSupabaseBrowserClient();
          const { data: { session } } = await supabase.auth.getSession();
          accessToken = session?.access_token;
        } catch {
          // Public landlord profiles can be viewed while signed out.
        }
        const [publicProfile, publicListings] = await Promise.all([
          getPublicProfile(profileId, accessToken),
          getPublicProfileListings(profileId),
        ]);
        if (!active) return;
        setProfile(publicProfile);
        setListings(publicListings);
      } catch (caught) {
        if (active) setError(caught instanceof Error ? caught.message : "Could not load this landlord profile.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [profileId]);

  const liveListings = listings.filter((listing) => listing.status === "active");
  const otherListings = listings.filter((listing) => listing.status !== "active");
  const preferenceItems = profile
    ? makePreferenceItems({ answers: profile.preferences.selections, preference_match_status: profile.preference_match_status })
    : [];
  const profileName = profile?.display_name || "Landlord";
  const whatsappHref = profile?.whatsapp ? `https://wa.me/${profile.whatsapp.replace(/\D/g, "")}` : null;

  return (
    <section className="rentra-profile-page" aria-label={`${profileName} profile`}>
      <header className="rentra-profile-page__topbar"><h1>Profile</h1><div><button type="button" aria-label="Copy profile link" onClick={() => void navigator.clipboard?.writeText(window.location.href)}><Share2 aria-hidden="true" /></button></div></header>
      {loading ? <p className="rentra-profile-state"><LoaderCircle className="listing-flow-spin" aria-hidden="true" />Loading landlord profile…</p> : null}
      {error ? <p className="rentra-profile-error" role="alert">{error}</p> : null}
      {!loading && !error && profile ? <>
        <section className="rentra-profile-hero" aria-label="Landlord details">
          {profile.avatar_url ? <img className="rentra-profile-hero__avatar" src={profile.avatar_url} alt={`${profileName} profile`} /> : <div className="rentra-profile-hero__avatar rentra-profile-hero__avatar-fallback" aria-label="No profile photo">{initials(profile.display_name)}</div>}
          <div className="rentra-profile-hero__body">
            <div className="rentra-profile-hero__identity"><h2>{profileName}</h2><span>Landlord</span></div>
            {profile.bio ? <p className="rentra-profile-hero__bio">{profile.bio}</p> : null}
            {profile.whatsapp ? <p className="rentra-profile-hero__phone">{profile.whatsapp}</p> : null}
            <ListingContactButtons callHref={profile.whatsapp ? `tel:${profile.whatsapp}` : null} messageHref={whatsappHref} labels={{ call: "Call landlord", message: "Message landlord" }} />
          </div>
        </section>
        <nav className="rentra-profile-tabs" aria-label="Profile sections">
          <button type="button" className={section === "properties" ? "is-active" : ""} aria-current={section === "properties" ? "page" : undefined} onClick={() => selectSection("properties")}><Building2 aria-hidden="true" />Properties</button>
          <button type="button" className={section === "preferences" ? "is-active" : ""} aria-current={section === "preferences" ? "page" : undefined} onClick={() => selectSection("preferences")}><SlidersHorizontal aria-hidden="true" />Preferences</button>
        </nav>
        {section === "properties" ? <section className="rentra-profile-properties" id="properties">
          <section aria-labelledby="public-profile-live-title"><div className="rentra-profile-properties__heading"><h2 id="public-profile-live-title">Live Properties</h2><span>{liveListings.length}</span></div>{liveListings.length ? <div className="tenant-listing-grid">{liveListings.map((listing) => <MainCard key={listing.id} listing={toProfileCard(listing)} saved={false} saving={false} showBookmark={false} onToggleSaved={() => undefined} />)}</div> : <p className="rentra-profile-properties__empty-copy">No live properties to show.</p>}</section>
          <section className="rentra-profile-other-properties" aria-labelledby="public-profile-other-title"><div className="rentra-profile-properties__heading"><h2 id="public-profile-other-title">Other Properties</h2><span>{otherListings.length}</span></div>{otherListings.length ? <div className="tenant-listing-grid">{otherListings.map((listing) => <MainCard key={listing.id} listing={toProfileCard(listing)} saved={false} saving={false} showBookmark={false} onToggleSaved={() => undefined} />)}</div> : <p className="rentra-profile-properties__empty-copy">No other properties to show.</p>}</section>
        </section> : <section className="rentra-profile-preferences" id="preferences" aria-label="Landlord preferences">{preferenceItems.length ? <div className="rentra-profile-preferences__grid">{preferenceItems.map((item) => <DetailTile item={item} key={item.id} />)}</div> : <p className="rentra-profile-preferences__empty">No preferences have been set.</p>}</section>}
      </> : null}
    </section>
  );
}

export function ProfileEditPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [bio, setBio] = useState("");
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const supabase = createSupabaseBrowserClient();
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.access_token) throw new Error("Sign in to edit your profile.");
        const result = await getMyProfile(session.access_token);
        if (!active) return;
        setProfile(result);
        setName(result.display_name ?? "");
        setPhone(result.whatsapp ?? "");
        setBio(result.bio ?? "");
      } catch (caught) {
        if (active) setError(caught instanceof Error ? caught.message : "Could not load your profile.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, []);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profile) return;
    setSaving(true);
    setError("");
    setStatus("");
    try {
      const supabase = createSupabaseBrowserClient();
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error("Sign in again to save your profile.");
      const normalizedPhone = phone.trim() || null;
      const clearingPhone = Boolean(profile.whatsapp && !normalizedPhone);
      if (clearingPhone && !window.confirm("Clearing your phone number can affect active listings. Continue?")) return;
      let updated = await updateMyProfile(session.access_token, {
        display_name: name.trim() || null,
        whatsapp: normalizedPhone,
        bio: bio.trim() || null,
        ...(clearingPhone ? { confirm: true } : {}),
      });
      if (avatarFile) updated = await uploadMyAvatar(session.access_token, avatarFile);
      setProfile(updated);
      setAvatarFile(null);
      setAvatarPreview(null);
      setStatus("Profile saved.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save your profile.");
    } finally {
      setSaving(false);
    }
  }

  function chooseAvatar(file?: File) {
    if (!file) return;
    if (avatarPreview) URL.revokeObjectURL(avatarPreview);
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
    setStatus("");
  }

  const photo = avatarPreview ?? profile?.avatar_url ?? null;
  return (
    <section className="rentra-profile-page rentra-profile-edit" aria-label="Edit profile">
      <header className="rentra-profile-page__topbar"><h1>Edit Profile</h1><Link href="/profile">Cancel</Link></header>
      {loading ? <p className="rentra-profile-state"><LoaderCircle className="listing-flow-spin" aria-hidden="true" />Loading your profile…</p> : null}
      {error && !profile ? <p className="rentra-profile-error" role="alert">{error}</p> : null}
      {profile ? <form onSubmit={(event) => void saveProfile(event)}>
        <label className="rentra-profile-edit__photo">{photo ? <img src={photo} alt="Profile preview" /> : <span className="rentra-profile-edit__avatar-fallback">{initials(profile.display_name)}</span>}<span><Upload aria-hidden="true" />Change photo<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => chooseAvatar(event.currentTarget.files?.[0])} /></span></label>
        <label>Full name<input value={name} maxLength={120} onChange={(event) => { setName(event.target.value); setStatus(""); }} /></label>
        <label>Phone number<input type="tel" value={phone} placeholder="Add phone number" onChange={(event) => { setPhone(event.target.value); setStatus(""); }} /></label>
        <label>Bio<textarea rows={4} maxLength={500} value={bio} placeholder="Tell people a little about yourself" onChange={(event) => { setBio(event.target.value); setStatus(""); }} /><small>{bio.length}/500</small></label>
        {error ? <p className="rentra-profile-error" role="alert">{error}</p> : null}
        <div className="rentra-profile-edit__footer"><span role="status" aria-live="polite">{saving ? "Saving…" : status}</span><AnimatedLinkButton type="submit" className="rentra-profile-edit__save" disabled={saving} ariaLabel="Save profile changes">Save changes</AnimatedLinkButton></div>
      </form> : null}
    </section>
  );
}
