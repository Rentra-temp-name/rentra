"use client";

import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft, ArrowRight, Check, CheckCircle2, ChevronRight, ImagePlus,
  LoaderCircle, MapPin, Save, Trash2, UploadCloud,
} from "lucide-react";
import { ListingLocationPicker, type ListingPoint } from "@/components/listing-location-picker";
import { AnimatedLinkButton } from "@/components/animated-button";
import { preferenceGroups } from "@/components/tenant-preferences-dialog";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  createMyListing, deleteMyListingPhoto, emptyLandlordPreferences, getListingRegistry, getMyLandlordPreferences,
  getMyListing, getMyProfile, publishMyListing, updateMyProfile, updateMyListing,
  uploadMyListingPhoto, type ListingPhoto, type ListingRegistryAttribute, type ListingRegistry,
  type OwnerListing, type TenantPreferenceSelections,
} from "@/lib/api";
import "./listing-draft-form.css";

const flowSteps = ["Welcome", "Guidelines", "Property type", "Title", "Location", "Details", "Amenities", "Preferences", "Photos", "Rent", "Finish"];
const preferenceKeys = new Set(preferenceGroups.map((group) => group.key as string));
const requiredNumericKeys = new Set(["bedrooms", "bathrooms_total", "kitchen_count", "balconies", "total_floors"]);
const labels: Record<string, string> = {
  property_type: "Property type", tenant_type: "Tenant type", backup_power: "Backup power",
  bathroom_attachment: "Bathroom setup", bike_parking: "Bike parking", car_parking: "Car parking",
  cooling: "Cooling", ev_charging: "EV charging", furnishing: "Furnishing", hot_water: "Hot water",
  internet_fiber: "Internet", pooja_room: "Pooja room", private_rooftop_terrace: "Private rooftop terrace",
  security: "Security", water_supply: "Water supply", pets: "Pets", dietary: "Dietary",
  parties: "Parties", smoking: "Smoking", alcohol: "Alcohol", curfew: "Curfew",
  visitors: "Visitors", terrace_access: "Terrace access", religious_events: "Religious events",
  bedrooms: "Bedrooms", bathrooms_total: "Bathrooms", kitchen_count: "Kitchens", balconies: "Balconies",
  total_floors: "Total floors", size_value: "Floor area", max_people: "Maximum people",
  road_access_width_ft: "Road access width", main_road_distance_km: "Distance from main road",
};
const numericHints: Record<string, string> = {
  bedrooms: "Enter 0 for a studio.",
  bathrooms_total: "Count all bathrooms in the property.",
  kitchen_count: "Count each separate kitchen.",
  balconies: "Enter 0 if there are no balconies.",
  total_floors: "Include all floors in the building.",
  size_value: "Enter the area in square feet.",
};
const initialPreferences = emptyLandlordPreferences().selections;

type PropertyPhoto = { file: File; preview: string };
type RooftopAccess = { mode: "open" | "restricted"; conditions: string | null };

function prettyKey(key: string) {
  return labels[key] ?? key.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function toggleChoice(current: string[], option: { label: string; is_exclusive: boolean }, multi: boolean) {
  if (!multi) return current.includes(option.label) ? [] : [option.label];
  if (option.is_exclusive) return current.includes(option.label) ? [] : [option.label];
  const nonExclusive = current.filter((value) => value !== "all_allowed" && value !== "none");
  return nonExclusive.includes(option.label)
    ? nonExclusive.filter((value) => value !== option.label)
    : [...nonExclusive, option.label];
}

export function ListingDraftForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const resumeDraftId = searchParams.get("draft");
  const [step, setStep] = useState(0);
  const [registry, setRegistry] = useState<ListingRegistry | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [accessToken, setAccessToken] = useState("");
  const [preferencesReady, setPreferencesReady] = useState(false);
  const [preferencesNote, setPreferencesNote] = useState("");
  const [preferences, setPreferences] = useState<TenantPreferenceSelections>(initialPreferences);
  const [propertyType, setPropertyType] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [point, setPoint] = useState<ListingPoint | null>(null);
  const [locationLabel, setLocationLabel] = useState("");
  const [numeric, setNumeric] = useState<Record<string, string>>({});
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [floorPositions, setFloorPositions] = useState<number[]>([]);
  const [extras, setExtras] = useState("");
  const [rooftopAccess, setRooftopAccess] = useState<RooftopAccess | null>(null);
  const [photos, setPhotos] = useState<PropertyPhoto[]>([]);
  const [savedPhotos, setSavedPhotos] = useState<ListingPhoto[]>([]);
  const [rent, setRent] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [busy, setBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const listingRef = useRef<{ id: string } | null>(null);
  const uploadedPhotoCount = useRef(0);
  const photoListRef = useRef(photos);
  photoListRef.current = photos;

  const attributes = registry?.attributes ?? [];
  const propertyTypeAttribute = attributes.find((attribute) => attribute.key === "property_type");
  const amenityAttributes = attributes.filter((attribute) => !preferenceKeys.has(attribute.key) && attribute.key !== "property_type");
  const numericFields = (registry?.numeric_fields ?? []).filter((field) => field.key !== "rent_amount");
  const progress = Math.round((step / (flowSteps.length - 1)) * 100);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setLoadError("");
      try {
        const [registryResponse, sessionResponse] = await Promise.all([
          getListingRegistry(),
          createSupabaseBrowserClient().auth.getSession(),
        ]);
        const session = sessionResponse.data.session;
        if (sessionResponse.error || !session?.access_token) throw new Error("Sign in as a landlord to create a property listing.");
        if (!active) return;
        setRegistry(registryResponse);
        setAccessToken(session.access_token);
        const [profile, defaults] = await Promise.all([
          getMyProfile(session.access_token),
          getMyLandlordPreferences(session.access_token).catch(() => null),
        ]);
        if (!active) return;
        setWhatsapp(profile.whatsapp ?? "");
        let savedPreferences = defaults?.selections ?? initialPreferences;
        if (defaults) {
          setPreferencesNote("Your saved landlord defaults are prefilled. Changes here apply to this listing only.");
        } else {
          setPreferencesNote("Choose the rules for this listing. Your profile defaults could not be loaded.");
        }
        if (resumeDraftId) {
          const draft = await getMyListing(session.access_token, resumeDraftId);
          if (draft.status !== "draft") throw new Error("Only saved drafts can be resumed from this flow.");
          setTitle(draft.title);
          setRent(draft.rent_amount);
          setDescription(draft.description ?? "");
          setPoint(draft.point);
          setLocationLabel(draft.location_label ?? "");
          setNumeric(draft.numeric);
          setAnswers(draft.answers);
          setPropertyType(draft.answers.property_type?.[0] ?? "");
          setFloorPositions(draft.floor_positions);
          setExtras(draft.extras_text ?? "");
          setRooftopAccess(draft.rooftop_access ?? null);
          setSavedPhotos(draft.photos ?? []);
          listingRef.current = { id: draft.id };
          for (const group of preferenceGroups) {
            const saved = draft.answers[group.key];
            if (saved) savedPreferences = { ...savedPreferences, [group.key]: saved } as TenantPreferenceSelections;
          }
          setStep(flowSteps.length - 1);
        }
        setPreferences(savedPreferences);
        setPreferencesReady(true);
      } catch (caught) {
        if (active) setLoadError(caught instanceof Error ? caught.message : "Could not load the listing form.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [resumeDraftId]);

  useEffect(() => () => photoListRef.current.forEach((photo) => URL.revokeObjectURL(photo.preview)), []);

  const requiredAttributes = useMemo(
    () => attributes.filter((attribute) => attribute.required_at_publish),
    [attributes],
  );
  const currentPreferences = useMemo(() => preferences as Record<string, string[]>, [preferences]);

  function setAttributeChoice(attribute: ListingRegistryAttribute, label: string) {
    if (attribute.key === "private_rooftop_terrace" && (label !== "yes" || (answers[attribute.key] ?? []).includes("yes"))) {
      setRooftopAccess(null);
    }
    setAnswers((current) => {
      const next = toggleChoice(current[attribute.key] ?? [], { label, is_exclusive: Boolean(attribute.options.find((option) => option.label === label)?.is_exclusive) }, attribute.pick_rule === "multi");
      return { ...current, [attribute.key]: next };
    });
  }

  function setPreference(groupKey: keyof TenantPreferenceSelections, value: string, multiSelect = false, exclusiveValue?: string) {
    setPreferences((current) => {
      const values = current[groupKey] as string[];
      let next: string[];
      if (!multiSelect) next = values.includes(value) ? [] : [value];
      else if (value === exclusiveValue) next = values.includes(value) ? [] : [value];
      else {
        const compatible = values.filter((item) => item !== exclusiveValue);
        next = compatible.includes(value) ? compatible.filter((item) => item !== value) : [...compatible, value];
      }
      return { ...current, [groupKey]: next } as TenantPreferenceSelections;
    });
  }

  function handlePhotos(event: ChangeEvent<HTMLInputElement>) {
    addPhotoFiles(Array.from(event.target.files ?? []));
    event.target.value = "";
  }

  function addPhotoFiles(files: File[]) {
    setError("");
    if (savedPhotos.length + photos.length + files.length > 10) {
      setError("Add up to 10 photos to a listing.");
      return;
    }
    const invalid = files.find((file) => !["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024);
    if (invalid) {
      setError("Photos must be JPG, PNG, or WebP and no larger than 5 MB each.");
      return;
    }
    setPhotos((current) => [...current, ...files.map((file) => ({ file, preview: URL.createObjectURL(file) }))]);
  }

  function removePhoto(index: number) {
    if (index < uploadedPhotoCount.current) return;
    setPhotos((current) => {
      const removed = current[index];
      if (removed) URL.revokeObjectURL(removed.preview);
      return current.filter((_, photoIndex) => photoIndex !== index);
    });
  }

  async function removeSavedPhoto(photoId: string) {
    if (!listingRef.current || busy) return;
    setBusy(true);
    setError("");
    try {
      await deleteMyListingPhoto(accessToken, listingRef.current.id, photoId);
      setSavedPhotos((current) => current.filter((photo) => photo.id !== photoId));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not remove this saved photo.");
    } finally {
      setBusy(false);
    }
  }

  function validateStep(): boolean {
    setError("");
    if (step === 2 && !propertyType) return setError("Choose a property type to continue."), false;
    if (step === 3 && !title.trim()) return setError("Add a title for this listing."), false;
    if (step === 4 && (!point || !locationLabel.trim())) return setError("Drop a pin and wait for Google Maps to return the nearby area name."), false;
    if (step === 5) {
      const missing = [...requiredNumericKeys].filter((key) => numeric[key] === undefined || numeric[key] === "");
      if (missing.length) return setError(`Complete the required property facts: ${missing.map(prettyKey).join(", ")}.`), false;
      if (!floorPositions.length) return setError("Choose at least one floor where this property is located."), false;
    }
    if (step === 6) {
      const missing = requiredAttributes.filter((attribute) => {
        if (preferenceKeys.has(attribute.key)) return false;
        if (attribute.key === "property_type") return !propertyType;
        return !(answers[attribute.key] ?? []).length;
      });
      if (missing.length) return setError(`Answer the required items: ${missing.map((attribute) => prettyKey(attribute.key)).join(", ")}.`), false;
      if ((answers.private_rooftop_terrace ?? []).includes("yes") && !rooftopAccess) return setError("Choose how tenants can use the rooftop terrace."), false;
      if (rooftopAccess?.mode === "restricted" && !rooftopAccess.conditions?.trim()) return setError("Describe the rooftop access conditions."), false;
    }
    if (step === 7) {
      const missing = requiredAttributes.filter((attribute) => preferenceKeys.has(attribute.key) && !(currentPreferences[attribute.key] ?? []).length);
      if (missing.length) return setError(`Choose the required listing preferences: ${missing.map((attribute) => prettyKey(attribute.key)).join(", ")}.`), false;
    }
    if (step === 9 && (!rent || Number(rent) <= 0)) return setError("Enter a monthly rent greater than zero."), false;
    return true;
  }

  function nextStep() {
    if (!validateStep()) return;
    setNotice("");
    setStep((current) => Math.min(flowSteps.length - 1, current + 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function previousStep() {
    setError("");
    setNotice("");
    setStep((current) => Math.max(0, current - 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function listingPayload() {
    const listingAnswers: Record<string, string[]> = { ...answers };
    if (propertyType) listingAnswers.property_type = [propertyType];
    for (const group of preferenceGroups) listingAnswers[group.key] = currentPreferences[group.key] ?? [];
    const listingNumeric = Object.fromEntries(
      numericFields.filter((field) => numeric[field.key] !== undefined && numeric[field.key] !== "")
        .map((field) => [field.key, Number(numeric[field.key])]),
    );
    return { answers: listingAnswers, numeric: listingNumeric };
  }

  async function saveListing(publish: boolean) {
    if (!validateStep()) return;
    if (publish && !whatsapp.trim()) {
      setError("Add your WhatsApp number so interested tenants can contact you.");
      return;
    }
    setBusy(true);
    setBusyLabel("Saving listing details");
    setError("");
    setNotice("");
    try {
      let listing: OwnerListing;
      if (!listingRef.current) {
        listing = await createMyListing(accessToken, {
          title: title.trim(),
          rent_amount: rent,
          point: point!,
          description: description.trim() || undefined,
          location_label: locationLabel.trim(),
        });
        listingRef.current = { id: listing.id };
      } else {
        listing = await getMyListing(accessToken, listingRef.current.id);
      }
      const details = listingPayload();
      listing = await updateMyListing(accessToken, listing.id, {
        version: listing.version,
        title: title.trim(),
        rent_amount: rent,
        point: point!,
        description: description.trim() || null,
        location_label: locationLabel.trim(),
        answers: details.answers,
        numeric: details.numeric,
        floor_positions: floorPositions,
        extras_text: extras.trim() || null,
        rooftop_access: rooftopAccess,
      });

      while (uploadedPhotoCount.current < photos.length) {
        setBusyLabel(`Uploading photo ${uploadedPhotoCount.current + 1} of ${photos.length}`);
        const uploaded = await uploadMyListingPhoto(accessToken, listing.id, photos[uploadedPhotoCount.current].file);
        setSavedPhotos((current) => [...current, uploaded]);
        uploadedPhotoCount.current += 1;
      }
      if (publish) {
        setBusyLabel("Checking your contact details");
        const normalizedPhone = whatsapp.replace(/[\s()-]/g, "");
        if (!/^\+977[1-9][0-9]{7,9}$/.test(normalizedPhone)) throw new Error("Use a Nepal WhatsApp number in +977 format.");
        const profile = await getMyProfile(accessToken);
        if (profile.whatsapp !== normalizedPhone) await updateMyProfile(accessToken, { whatsapp: normalizedPhone });
        setBusyLabel("Publishing your property");
        await publishMyListing(accessToken, listing.id);
        router.push(`/landlord/listings?published=${encodeURIComponent(listing.id)}`);
      } else {
        setBusyLabel("Draft saved");
        router.push(`/landlord/listings?draft=${encodeURIComponent(listing.id)}`);
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save your listing. Your entered details are still here; retry when ready.");
    } finally {
      setBusy(false);
      setBusyLabel("");
    }
  }

  function renderAttribute(attribute: ListingRegistryAttribute) {
    const selected = answers[attribute.key] ?? [];
    return (
      <section className="listing-flow-attribute" key={attribute.key}>
        <div className="listing-flow-attribute__heading">
          <h3>{prettyKey(attribute.key)}</h3>
          {attribute.required_at_publish ? <span>Required to publish</span> : null}
        </div>
        <div className="listing-flow-options" role="group" aria-label={prettyKey(attribute.key)}>
          {attribute.options.map((option) => {
            const active = selected.includes(option.label);
            return <button key={option.id} type="button" className={`listing-flow-option${active ? " is-selected" : ""}`} aria-pressed={active} onClick={() => setAttributeChoice(attribute, option.label)}>
              <span>{prettyKey(option.label)}</span>{active ? <Check size={16} aria-hidden="true" /> : null}
            </button>;
          })}
        </div>
        {attribute.key === "private_rooftop_terrace" && selected.includes("yes") ? (
          <div className="listing-flow-subpanel">
            <h4>Rooftop access</h4>
            <div className="listing-flow-options">
              <button type="button" className={`listing-flow-option${rooftopAccess?.mode === "open" ? " is-selected" : ""}`} aria-pressed={rooftopAccess?.mode === "open"} onClick={() => setRooftopAccess({ mode: "open", conditions: null })}>Open access</button>
              <button type="button" className={`listing-flow-option${rooftopAccess?.mode === "restricted" ? " is-selected" : ""}`} aria-pressed={rooftopAccess?.mode === "restricted"} onClick={() => setRooftopAccess({ mode: "restricted", conditions: rooftopAccess?.conditions ?? "" })}>Restricted access</button>
            </div>
            {rooftopAccess?.mode === "restricted" ? <label className="listing-flow-field"><span>Access conditions</span><input maxLength={500} value={rooftopAccess.conditions ?? ""} onChange={(event) => setRooftopAccess({ mode: "restricted", conditions: event.target.value })} placeholder="e.g. Ask the landlord before use" /></label> : null}
          </div>
        ) : null}
      </section>
    );
  }

  if (loading) return <div className="listing-flow-state"><LoaderCircle className="listing-flow-spin" />Preparing your listing flow…</div>;
  if (loadError || !registry) return <section className="listing-flow-state listing-flow-state--error"><h1>Can’t start this listing</h1><p>{loadError || "The property registry is unavailable."}</p><button type="button" onClick={() => router.push("/app")}>Back to Rentra</button></section>;

  return (
    <div className="listing-flow-page">
      <header className="listing-flow-topbar">
        {step > 0 ? <button className="listing-flow-back" type="button" onClick={previousStep} aria-label="Go to previous step"><ArrowLeft size={19} /></button> : <span className="listing-flow-brand">RENTra</span>}
        <div className="listing-flow-topbar__copy"><span>Property enlistment</span><strong>{step + 1} <i>/</i> {flowSteps.length}</strong></div>
        <button className="listing-flow-exit" type="button" onClick={() => router.push("/app")}>Exit</button>
      </header>
      <div className="listing-flow-progress" aria-label={`${progress}% complete`}><span style={{ width: `${progress}%` }} /></div>
      <div className="listing-flow-workspace" data-ui="builder">
        <nav className="listing-flow-steps" aria-label="Listing steps">
          <p>Listing progress</p>
          {flowSteps.map((label, index) => (
            <button
              key={label}
              className={`listing-flow-step${index === step ? " is-current" : ""}${index < step ? " is-complete" : ""}`}
              type="button"
              aria-current={index === step ? "step" : undefined}
              disabled={index > step || busy}
              onClick={() => { if (index <= step) { setError(""); setNotice(""); setStep(index); } }}
            >
              <span className="listing-flow-step__mark">{index < step ? <Check size={14} aria-hidden="true" /> : index + 1}</span>
              <span>{label}</span>
            </button>
          ))}
        </nav>
      <main className="listing-flow-main" key={step}>
        {step === 0 ? <section className="listing-flow-welcome">
          <h1>Let’s get your property<br />ready to rent.</h1>
          <p>Add the details tenants need to find the right place. You can save a draft before publishing.</p>
          <div className="listing-flow-welcome__facts"><span><CheckCircle2 />Your listing saves to your landlord profile</span><span><MapPin />Exact location pin and nearby area</span><span><ImagePlus />Up to 10 property photos</span></div>
        </section> : null}

        {step === 1 ? <section className="listing-flow-panel">
          <h1>List it right.</h1><p className="listing-flow-intro">A few clear details help tenants understand the property and help Rentra match it accurately.</p>
          <div className="listing-flow-guidelines"><article><Check size={17} aria-hidden="true" /><div><h2>Show the real space</h2><p>Upload clear photos that show the rooms and shared areas.</p></div></article><article><Check size={17} aria-hidden="true" /><div><h2>Describe it accurately</h2><p>Enter the actual amenities, rent, and tenant preferences for this property.</p></div></article><article><Check size={17} aria-hidden="true" /><div><h2>Pin the exact place</h2><p>Place the marker on the property. Rentra saves the pin and area name from Google Maps.</p></div></article></div>
        </section> : null}

        {step === 2 ? <section className="listing-flow-panel">
          <h1>What are you renting out?</h1><p className="listing-flow-intro">Choose the option that best describes the listing.</p>
          <div className="listing-flow-type-grid">
            {(propertyTypeAttribute?.options ?? []).map((option) => <button key={option.id} type="button" className={`listing-flow-type-card${propertyType === option.label ? " is-selected" : ""}`} aria-pressed={propertyType === option.label} onClick={() => setPropertyType(option.label)}><span className="listing-flow-type-card__icon"><MapPin /></span><strong>{prettyKey(option.label)}</strong><span>{option.label === "full_flat" ? "A private apartment" : option.label === "single_room" ? "One room in a shared property" : "A complete house"}</span>{propertyType === option.label ? <CheckCircle2 className="listing-flow-type-card__check" /> : null}</button>)}
          </div>
        </section> : null}

        {step === 3 ? <section className="listing-flow-panel listing-flow-panel--narrow">
          <h1>Give your listing a suitable title.</h1><p className="listing-flow-intro">Keep it clear and specific so tenants can recognize the property.</p>
          <label className="listing-flow-field"><span>Property title</span><input autoFocus maxLength={500} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Bright two-bedroom flat in Lazimpat" /><small>{title.length}/500</small></label>
        </section> : null}

        {step === 4 ? <section className="listing-flow-panel">
          <h1>Drop a pin on your property.</h1><p className="listing-flow-intro">Search for the area, then click the exact building on the map. Google Maps will fill the nearby area name for you.</p>
          <ListingLocationPicker point={point} onChange={(nextPoint) => { setPoint(nextPoint); setLocationLabel(""); }} locationLabel={locationLabel} onLocationLabelChange={setLocationLabel} />
          <label className="listing-flow-field listing-flow-field--area"><span>Nearby area from Google Maps</span><input maxLength={180} value={locationLabel} onChange={(event) => setLocationLabel(event.target.value)} placeholder="Filled when you drop a pin" /><small>This name is saved with the exact map coordinates.</small></label>
        </section> : null}

        {step === 5 ? <section className="listing-flow-panel">
          <h1>Tell tenants what the property includes.</h1><p className="listing-flow-intro">Add a description and the facts used on your listing card and detail page.</p>
          <label className="listing-flow-field"><span>Description <em>Optional</em></span><textarea rows={5} maxLength={3000} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Describe the layout, natural light, nearby essentials, or anything else tenants should know." /><small>{description.length}/3000</small></label>
          <div className="listing-flow-numeric-grid">
            {numericFields.map((field) => <label className="listing-flow-field" key={field.key}><span>{prettyKey(field.key)}{requiredNumericKeys.has(field.key) ? <b>Required</b> : null}</span><div className="listing-flow-number"><input type="number" min={field.key === "total_floors" ? "1" : "0"} step={field.unit === "count" ? "1" : "any"} value={numeric[field.key] ?? ""} onChange={(event) => setNumeric((current) => ({ ...current, [field.key]: event.target.value }))} placeholder={field.unit === "count" ? "0" : "Add value"} /><em>{field.unit === "count" ? "count" : field.unit === "feet" ? "ft" : field.unit === "kilometers" ? "km" : field.unit}</em></div>{numericHints[field.key] ? <small>{numericHints[field.key]}</small> : null}</label>)}
          </div>
          <section className="listing-flow-attribute"><div className="listing-flow-attribute__heading"><h3>Which floors is the property on?</h3><span>Choose at least one</span></div><div className="listing-flow-floor-options">{Array.from({ length: Math.min(30, Number(numeric.total_floors) || 0) }, (_, floor) => <button key={floor} type="button" className={`listing-flow-option${floorPositions.includes(floor) ? " is-selected" : ""}`} aria-pressed={floorPositions.includes(floor)} onClick={() => setFloorPositions((current) => current.includes(floor) ? current.filter((item) => item !== floor) : [...current, floor].sort((a, b) => a - b))}>{floor === 0 ? "Ground floor" : `${floor}${floor % 10 === 1 && floor % 100 !== 11 ? "st" : floor % 10 === 2 && floor % 100 !== 12 ? "nd" : floor % 10 === 3 && floor % 100 !== 13 ? "rd" : "th"} floor`}</button>)}</div>{!Number(numeric.total_floors) ? <small>Enter total floors above to select a floor.</small> : null}</section>
        </section> : null}

        {step === 6 ? <section className="listing-flow-panel">
          <h1>What does this property offer?</h1><p className="listing-flow-intro">These answers describe this listing. Required items must be answered before you can publish.</p>
          <div className="listing-flow-attribute-list">{amenityAttributes.map(renderAttribute)}</div>
        </section> : null}

        {step === 7 ? <section className="listing-flow-panel">
          <h1>Who is this property right for?</h1><p className="listing-flow-intro">Your landlord profile defaults are prefilled. Adjust any choice for this property; it won’t change your other listings.</p>
          {preferencesNote ? <p className={`listing-flow-pref-note${preferencesReady ? "" : " is-loading"}`}>{preferencesReady ? <CheckCircle2 /> : null}{preferencesNote}</p> : null}
          <div className="listing-flow-preferences">{preferenceGroups.map((group) => {
            const groupValues = preferences[group.key] as string[];
            return <section className="listing-flow-attribute" key={group.key}><div className="listing-flow-attribute__heading"><h3>{group.title}</h3>{requiredAttributes.some((attribute) => attribute.key === group.key) ? <span>Required to publish</span> : null}</div><div className="listing-flow-options">{group.options.map((option) => {
              const active = groupValues.includes(option.value);
              return <button key={option.value} type="button" className={`listing-flow-option listing-flow-preference-option${active ? " is-selected" : ""}`} aria-pressed={active} onClick={() => setPreference(group.key, option.value, Boolean(group.multiSelect), group.exclusiveValue)}>{option.icon ? <img src={option.icon} alt="" /> : null}<span>{option.label}{option.note ? <small>{option.note}</small> : null}</span>{active ? <Check size={16} aria-hidden="true" /> : null}</button>;
            })}</div></section>;
          })}</div>
        </section> : null}

        {step === 8 ? <section className="listing-flow-panel">
          <h1>Show the property off.</h1><p className="listing-flow-intro">Add up to 10 clear JPG, PNG, or WebP photos, 5 MB each. Photos upload to your listing when you save or publish.</p>
          <label className="listing-flow-upload" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); addPhotoFiles(Array.from(event.dataTransfer.files)); }}><input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={busy} onChange={handlePhotos} /><UploadCloud /><strong>Add property photos</strong><span>Select files or drag them here · up to 10 images</span></label>
          {savedPhotos.length + photos.length ? <div className="listing-flow-photo-grid">
            {savedPhotos.map((photo, index) => <figure key={photo.id}><img src={photo.thumb_url ?? photo.original_url} alt={`Saved property photo ${index + 1}`} /><button type="button" disabled={busy} onClick={() => void removeSavedPhoto(photo.id)} aria-label={`Remove saved photo ${index + 1}`}><Trash2 size={16} /></button><figcaption>{index === 0 ? "Cover photo" : `Photo ${index + 1}`}</figcaption></figure>)}
            {photos.map((photo, index) => <figure key={`${photo.file.name}-${index}`}><img src={photo.preview} alt={`Property preview ${savedPhotos.length + index + 1}`} /><button type="button" disabled={busy || index < uploadedPhotoCount.current} onClick={() => removePhoto(index)} aria-label={`Remove photo ${savedPhotos.length + index + 1}`}><Trash2 size={16} /></button><figcaption>{savedPhotos.length + index === 0 ? "Cover photo" : `Photo ${savedPhotos.length + index + 1}`}</figcaption></figure>)}
          </div> : <p className="listing-flow-photo-empty"><ImagePlus />Your listing photos will show here.</p>}
        </section> : null}

        {step === 9 ? <section className="listing-flow-panel listing-flow-panel--narrow">
          <h1>Set your rent price.</h1><p className="listing-flow-intro">Enter the monthly rent in Nepalese rupees.</p>
          <label className="listing-flow-field"><span>Monthly rent</span><div className="listing-flow-rent"><span>Rs.</span><input autoFocus type="number" min="1" step="1" value={rent} onChange={(event) => setRent(event.target.value)} placeholder="70,000" /><span>/ month</span></div></label>
        </section> : null}

        {step === 10 ? <section className="listing-flow-panel">
          <h1>Review and publish.</h1><p className="listing-flow-intro">Save this as a draft to finish later, or publish it now to make it visible to tenants.</p>
          <div className="listing-flow-review"><div className="listing-flow-review__cover">{savedPhotos[0] ? <img src={savedPhotos[0].thumb_url ?? savedPhotos[0].original_url} alt="Property cover" /> : photos[0] ? <img src={photos[0].preview} alt="Property cover preview" /> : <div><ImagePlus /><span>No cover photo selected</span></div>}</div><div className="listing-flow-review__details"><span>{prettyKey(propertyType || "property_type")}</span><h2>{title || "Untitled property"}</h2><p><MapPin size={16} />{locationLabel || "Location not selected"}</p><strong>Rs. {rent ? Number(rent).toLocaleString("en-NP") : "—"}<small>/ month</small></strong><p>{savedPhotos.length + photos.length} photo{savedPhotos.length + photos.length === 1 ? "" : "s"} · {Object.values(answers).filter((values) => values.length).length + preferenceGroups.filter((group) => preferences[group.key].length).length} property answers</p></div></div>
          {description.trim() ? <div className="listing-flow-review__description"><h3>About this property</h3><p>{description}</p></div> : null}
          <label className="listing-flow-field"><span>WhatsApp number for tenant enquiries</span><input type="tel" value={whatsapp} onChange={(event) => setWhatsapp(event.target.value)} placeholder="+977 98XXXXXXXX" /><small>Required by Rentra before a listing can be published.</small></label>
          <div className="listing-flow-finish-note"><CheckCircle2 /><p>Submitting publishes your listing to Rentra and connects it to your landlord profile.</p></div>
        </section> : null}

        {error ? <p className="listing-flow-error" role="alert">{error}</p> : null}
        {notice ? <p className="listing-flow-notice" role="status">{notice}</p> : null}
      </main>
        <aside className="listing-flow-preview" aria-label="Live property summary">
          <p className="listing-flow-preview__eyebrow">Your listing</p>
          <div className="listing-flow-preview__cover">
            {savedPhotos[0] ? <img src={savedPhotos[0].thumb_url ?? savedPhotos[0].original_url} alt="Property cover" />
              : photos[0] ? <img src={photos[0].preview} alt="Property cover preview" />
                : <div><ImagePlus size={22} aria-hidden="true" /><span>Cover photo will appear here</span></div>}
          </div>
          <div className="listing-flow-preview__details">
            <span>{propertyType ? prettyKey(propertyType) : "Property type not selected"}</span>
            <h2>{title.trim() || "Untitled property"}</h2>
            <p><MapPin size={15} aria-hidden="true" />{locationLabel.trim() || "Location not added"}</p>
            <strong>{rent ? `Rs. ${Number(rent).toLocaleString("en-NP")}` : "Monthly rent not set"}<small>{rent ? "/ month" : ""}</small></strong>
          </div>
          <div className="listing-flow-preview__facts">
            <div><span>Photos</span><strong>{savedPhotos.length + photos.length} / 10</strong></div>
            <div><span>Bedrooms</span><strong>{numeric.bedrooms || "—"}</strong></div>
            <div><span>Bathrooms</span><strong>{numeric.bathrooms_total || "—"}</strong></div>
          </div>
          <p className="listing-flow-preview__note">Updates as you add details. Only information you enter is shown.</p>
        </aside>
      </div>

      <footer className="listing-flow-footer">
        <div className="listing-flow-footer__meta"><span>Step {step + 1} of {flowSteps.length}</span><strong>{flowSteps[step]}</strong></div>
        <div className="listing-flow-footer__actions">
          {step === 10 ? <>
            <AnimatedLinkButton variant="outline" className="listing-flow-action listing-flow-secondary" disabled={busy} onClick={() => void saveListing(false)} icon={<Save size={17} />}>Save draft & quit</AnimatedLinkButton>
            <AnimatedLinkButton className="listing-flow-action listing-flow-primary" disabled={busy} onClick={() => void saveListing(true)} icon={busy ? <LoaderCircle className="listing-flow-spin" /> : undefined}>{busy ? busyLabel || "Saving" : <>Publish property<ArrowRight size={18} /></>}</AnimatedLinkButton>
          </> : <AnimatedLinkButton className="listing-flow-action listing-flow-primary" disabled={busy || (step === 7 && !preferencesReady)} onClick={step === 0 ? () => setStep(1) : nextStep} icon={step === 0 ? <ArrowRight size={18} /> : <ChevronRight size={18} />}>{step === 0 ? "Get started" : "Continue"}</AnimatedLinkButton>}
        </div>
      </footer>
    </div>
  );
}
