"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ChangeEvent, type PointerEvent as ReactPointerEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ListingDraftTenantPreview } from "@/components/listing-draft-tenant-preview";
import type { ListingDraftEditTarget } from "@/components/listing-draft-review-sections";
import type { ListingDetailData } from "@/components/listing-detail";
import {
  ArrowLeft, ArrowRight, CheckCircle2, ChevronRight, Image, ImagePlus, Pencil,
  LoaderCircle, MapPin, Minus, Plus, Save, UploadCloud, X,
  House, Building2, BedDouble, Store, ShieldCheck,
} from "lucide-react";
import { ListingLocationPicker, type ListingPoint } from "@/components/listing-location-picker";
import { AnimatedLinkButton } from "@/components/animated-button";
import { preferenceGroups } from "@/components/tenant-preferences-dialog";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  createMyListing, deleteMyListingPhoto, emptyLandlordPreferences, getListingRegistry, getMyLandlordPreferences,
  getMyListing, getMyProfile, publishMyListing, updateMyProfile, updateMyListing,
  reorderMyListingPhotos, uploadMyListingPhoto, type ListingPhoto, type ListingRegistryAttribute, type ListingRegistry,
  type OwnerListing, type Profile, type TenantPreferenceSelections,
} from "@/lib/api";
import "./tenant-preferences-dialog.css";
import "./listing-draft-form.css";
import "./listing-detail-handoff.css";

const flowSteps = ["Property type", "Title", "Location", "Details", "Amenities", "Preferences", "Photos", "Rent", "Finish"];
const preferenceKeys = new Set(preferenceGroups.map((group) => group.key as string));
const requiredNumericKeys = new Set(["bedrooms", "bathrooms_total", "kitchen_count", "balconies", "total_floors"]);
const numericCountIcons = {
  bedrooms: "material-symbols-light--bed-outline-rounded",
  bathrooms_total: "solar--bath-linear",
  kitchen_count: "material-symbols-light--countertops-outline",
  balconies: "iconoir--balcony",
  total_floors: "material-symbols-light--stairs-outline-rounded",
  max_people: "material-symbols-light--groups-outline",
} as const;
const numericMeasurementIcons = {
  size_value: "material-symbols-light--square-foot-outline",
  road_access_width_ft: "material-symbols-light--road-outline",
  main_road_distance_km: "material-symbols-light--route-outline",
} as const;
const countFieldDisplayOrder = ["bedrooms", "bathrooms_total", "kitchen_count", "balconies", "max_people", "total_floors"];
const listingDetailIconBase = "/icons/listing-detail";
const amenityFieldIcons: Record<string, string> = {
  pooja_room: "material-symbols-light--temple-hindu-outline",
  private_rooftop_terrace: "material-symbols-light--roofing-outline",
  study_room: "material-symbols-light--chair-outline",
  yard_garden: "material-symbols-light--roofing-outline",
  bike_parking: "material-symbols-light--pedal-bike-outline",
  car_parking: "material-symbols-light--local-parking-outline",
  ev_charging: "material-symbols--ev-charger",
  water_supply: "material-symbols-light--water-drop-outline",
  hot_water: "material-symbols-light--water-heater-outline",
  backup_power: "material-symbols-light--power-plug-outline",
  internet_fiber: "material-symbols-light--wifi-outline",
  cooling: "material-symbols-light--mode-fan-outline-rounded",
  security: "healthicons--security-worker-outline",
  laundry: "material-symbols-light--home-repair-service-outline",
  kitchen_appliances: "material-symbols-light--home-repair-service-outline",
  elevator: "material-symbols-light--apartment-outline",
  bathroom_attachment: "solar--bath-linear",
  furnishing: "material-symbols-light--chair-outline",
};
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

type PropertyPhoto = { id: string; file: File; preview: string };
type DraftPhotoItem = { key: string; src: string; saved?: ListingPhoto; pending?: PropertyPhoto };
type RooftopAccess = { mode: "open" | "restricted"; conditions: string | null };

function prettyKey(key: string) {
  return labels[key] ?? key.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function amenityIconPath(attributeKey: string, optionLabel?: string) {
  const label = optionLabel?.toLowerCase() ?? "";
  if (label === "no") return "/icons/preferences/ban.svg";
  if (attributeKey === "cooling") return `${listingDetailIconBase}/${label.includes("ac") ? "material-symbols-light--ac-unit" : "material-symbols-light--mode-fan-outline-rounded"}.svg`;
  if (attributeKey === "security") return `${listingDetailIconBase}/${label.includes("cctv") ? "mdi--cctv" : "healthicons--security-worker-outline"}.svg`;
  if (attributeKey === "bathroom_attachment") return `${listingDetailIconBase}/${label.includes("common") ? "material-symbols-light--shower-outline" : "solar--bath-linear"}.svg`;
  if (attributeKey === "furnishing" && label.includes("fully")) return `${listingDetailIconBase}/material-symbols-light--weekend-outline.svg`;
  return `${listingDetailIconBase}/${amenityFieldIcons[attributeKey] ?? "material-symbols-light--home-repair-service-outline"}.svg`;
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
  const [photoOrder, setPhotoOrder] = useState<string[]>([]);
  const [coverPhotoKey, setCoverPhotoKey] = useState<string | null>(null);
  const [draggingPhotoKey, setDraggingPhotoKey] = useState<string | null>(null);
  const [photoNotice, setPhotoNotice] = useState("");
  const [rent, setRent] = useState("");
  const [rentFocused, setRentFocused] = useState(false);
  const [whatsapp, setWhatsapp] = useState("");
  const [landlordProfile, setLandlordProfile] = useState<Profile | null>(null);
  const [previewSaved, setPreviewSaved] = useState(false);
  const [previewEditing, setPreviewEditing] = useState(false);
  const [previewEditSection, setPreviewEditSection] = useState<ListingDraftEditTarget | null>(null);
  const [busy, setBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [confirmExit, setConfirmExit] = useState(false);
  const [validationTarget, setValidationTarget] = useState<string | null>(null);
  const [validationSequence, setValidationSequence] = useState(0);
  const [activeAttributeDialog, setActiveAttributeDialog] = useState<string | null>(null);
  const [dialogSelections, setDialogSelections] = useState<string[]>([]);
  const [dialogRooftopAccess, setDialogRooftopAccess] = useState<RooftopAccess | null>(null);
  const flowMainRef = useRef<HTMLElement | null>(null);
  const listingRef = useRef<{ id: string } | null>(null);
  const photoListRef = useRef(photos);
  const photoTileRefs = useRef(new Map<string, HTMLElement>());
  const photoTilePositions = useRef(new Map<string, DOMRect>());
  const photoPointerDrag = useRef<{ key: string; pointerId: number; startX: number; startY: number; lastReorderX: number; lastReorderY: number; latestX: number; latestY: number; lastTargetKey: string; pendingTargetKey: string | null; reorderTimer: ReturnType<typeof setTimeout> | null; started: boolean } | null>(null);
  photoListRef.current = photos;

  const attributes = registry?.attributes ?? [];
  const propertyTypeAttribute = attributes.find((attribute) => attribute.key === "property_type");
  const amenityAttributes = attributes.filter((attribute) => !preferenceKeys.has(attribute.key) && attribute.key !== "property_type");
  const numericFields = (registry?.numeric_fields ?? []).filter((field) => field.key !== "rent_amount");
  const rentDisplay = rent && !rentFocused ? Number(rent).toLocaleString("en-NP") : rent;
  const photoItems: DraftPhotoItem[] = photoOrder.flatMap((key) => {
    if (key.startsWith("saved:")) {
      const saved = savedPhotos.find((photo) => `saved:${photo.id}` === key);
      return saved ? [{ key, saved, src: saved.thumb_url ?? saved.original_url }] : [];
    }
    const pending = photos.find((photo) => `pending:${photo.id}` === key);
    return pending ? [{ key, pending, src: pending.preview }] : [];
  });
  const coverPhoto = photoItems.find((photo) => photo.key === coverPhotoKey) ?? null;
  const tenantPreviewListing: ListingDetailData = {
    id: "enlistment-review",
    title: title.trim() || "Unfinished property",
    location_label: locationLabel || undefined,
    rent_amount: rent.trim() ? String(Number(rent)) : "000",
    display_name: landlordProfile?.display_name ?? null,
    active_role: landlordProfile?.active_role ?? "landlord",
    avatar_url: landlordProfile?.avatar_url ?? null,
    owner_profile_id: landlordProfile?.id,
    point: point ? { latitude: point.lat, longitude: point.lng } : undefined,
    whatsapp: whatsapp.trim() || null,
    created_at: new Date().toISOString(),
    photos: (coverPhoto ? [coverPhoto, ...photoItems.filter((photo) => photo.key !== coverPhoto.key)] : photoItems)
      .map((photo, index) => ({
        id: photo.key,
        position: index + 1,
        width: photo.saved?.width ?? 0,
        height: photo.saved?.height ?? 0,
        original_url: photo.src,
        thumb_url: photo.saved?.thumb_url ?? photo.src,
      })),
    numeric,
    answers: {
      ...answers,
      property_type: propertyType ? [propertyType] : [],
      ...Object.fromEntries(preferenceGroups.map((group) => [group.key, preferences[group.key]])),
    },
    floor_positions: floorPositions,
    extras_text: extras.trim() || null,
    description: description.trim() || null,
    rooftop_access: rooftopAccess,
  };

  useLayoutEffect(() => {
    const nextPositions = new Map<string, DOMRect>();
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    photoTileRefs.current.forEach((element) => {
      element.getAnimations().forEach((animation) => animation.cancel());
    });
    photoTileRefs.current.forEach((element, key) => {
      const next = element.getBoundingClientRect();
      const previous = photoTilePositions.current.get(key);
      if (previous && !reduceMotion) {
        const x = previous.left - next.left;
        const y = previous.top - next.top;
        if (x || y) {
          element.animate(
            [{ transform: `translate(${x}px, ${y}px)` }, { transform: "translate(0, 0)" }],
            { duration: 240, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
          );
        }
      }
      nextPositions.set(key, next);
    });
    photoTilePositions.current = nextPositions;
  }, [photoOrder, coverPhotoKey]);

  useEffect(() => {
    if (!draggingPhotoKey) return;
    const stopDragging = (event: PointerEvent) => {
      if (photoPointerDrag.current?.pointerId !== event.pointerId) return;
      completePhotoPointerDrag(event.pointerId);
    };
    window.addEventListener("pointerup", stopDragging, true);
    window.addEventListener("pointercancel", stopDragging, true);
    return () => {
      window.removeEventListener("pointerup", stopDragging, true);
      window.removeEventListener("pointercancel", stopDragging, true);
    };
  }, [draggingPhotoKey]);

  useEffect(() => {
    if (!previewEditSection) return;
    const main = flowMainRef.current;
    const previousOverflow = main?.style.overflow;
    if (main) main.style.overflow = "hidden";
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (activeAttributeDialog) {
        setActiveAttributeDialog(null);
        return;
      }
      setPreviewEditSection(null);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      if (main) main.style.overflow = previousOverflow ?? "";
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [previewEditSection, activeAttributeDialog]);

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
        setLandlordProfile(profile);
        setWhatsapp(profile.whatsapp ?? "");
        let savedPreferences = defaults?.selections ?? initialPreferences;
        if (defaults) {
          setPreferencesNote("Saved landlord defaults loaded.");
        } else {
          setPreferencesNote("Choose the rules for this listing. Your profile defaults could not be loaded.");
        }
        if (resumeDraftId) {
          const draft = await getMyListing(session.access_token, resumeDraftId);
          if (draft.status !== "draft") throw new Error("Only saved drafts can be resumed from this flow.");
          setTitle(draft.title);
          setRent(Number(draft.rent_amount) === 0 ? "000" : draft.rent_amount);
          setDescription(draft.description ?? "");
          setPoint(draft.point);
          setLocationLabel(draft.location_label ?? "");
          setNumeric(draft.numeric);
          setAnswers(draft.answers);
          setPropertyType(draft.answers.property_type?.[0] ?? "");
          setFloorPositions(draft.floor_positions);
          setExtras(draft.extras_text ?? "");
          setRooftopAccess(draft.rooftop_access ?? null);
          const existingPhotos = draft.photos ?? [];
          setSavedPhotos(existingPhotos);
          setPhotoOrder(existingPhotos.map((photo) => `saved:${photo.id}`));
          setCoverPhotoKey(existingPhotos[0] ? `saved:${existingPhotos[0].id}` : null);
          listingRef.current = { id: draft.id };
          for (const group of preferenceGroups) {
            const saved = draft.answers[group.key];
            if (saved) savedPreferences = { ...savedPreferences, [group.key]: saved } as TenantPreferenceSelections;
          }
          setStep(0);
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

  useEffect(() => {
    if (!validationTarget) return;
    const frame = window.requestAnimationFrame(() => {
      const target = Array.from(flowMainRef.current?.querySelectorAll<HTMLElement>("[data-validation-key]") ?? [])
        .find((element) => element.dataset.validationKey === validationTarget);
      target?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [validationTarget, validationSequence]);

  const requiredAttributes = useMemo(
    () => attributes.filter((attribute) => attribute.required_at_publish),
    [attributes],
  );
  const currentPreferences = useMemo(() => preferences as Record<string, string[]>, [preferences]);

  function setPreference(groupKey: keyof TenantPreferenceSelections, value: string, multiSelect = false, exclusiveValue?: string) {
    clearValidationHighlight(groupKey);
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

  function openAttributeDialog(attributeKey: string, preserveValidation = false) {
    setActiveAttributeDialog(attributeKey);
    setDialogSelections(answers[attributeKey] ?? []);
    if (attributeKey === "private_rooftop_terrace") setDialogRooftopAccess(rooftopAccess);
    if (!preserveValidation) clearValidationHighlight(attributeKey);
  }

  function finishAttributeDialog(save: boolean) {
    const attributeKey = activeAttributeDialog;
    if (save && attributeKey === "private_rooftop_terrace") {
      setRooftopAccess(dialogRooftopAccess);
      clearValidationHighlight("rooftop_access");
      clearValidationHighlight("rooftop_conditions");
    } else if (save && attributeKey) {
      setAnswers((current) => ({ ...current, [attributeKey]: dialogSelections }));
      clearValidationHighlight(attributeKey);
    }
    setActiveAttributeDialog(null);
  }

  function toggleYesNoAttribute(attribute: ListingRegistryAttribute) {
    clearValidationHighlight(attribute.key);
    const next = (answers[attribute.key] ?? []).includes("yes") ? "no" : "yes";
    setAnswers((current) => ({ ...current, [attribute.key]: [next] }));
    if (attribute.key === "private_rooftop_terrace") {
      if (next === "yes") openAttributeDialog(attribute.key);
      else {
        setRooftopAccess(null);
        setDialogRooftopAccess(null);
        setActiveAttributeDialog(null);
      }
    }
  }

  function handlePhotos(event: ChangeEvent<HTMLInputElement>) {
    addPhotoFiles(Array.from(event.target.files ?? []));
    event.target.value = "";
  }

  function addPhotoFiles(files: File[]) {
    setPhotoNotice("");
    const remaining = Math.max(0, 10 - savedPhotos.length - photos.length);
    const exceedsLimit = files.length > remaining;
    if (remaining === 0) {
      setPhotoNotice("You can only add 10 photos.");
      return;
    }
    const acceptedFiles = files.slice(0, remaining);
    const invalid = acceptedFiles.find((file) => !["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024);
    if (invalid) {
      setPhotoNotice("Photos must be JPG, PNG, or WebP and no larger than 5 MB each.");
      return;
    }
    const additions = acceptedFiles.map((file) => ({ id: crypto.randomUUID(), file, preview: URL.createObjectURL(file) }));
    setPhotos((current) => [...current, ...additions]);
    setPhotoOrder((current) => [...current, ...additions.map((photo) => `pending:${photo.id}`)]);
    if (exceedsLimit) setPhotoNotice("You can only add 10 photos.");
  }

  function removePhoto(photoId: string) {
    const removed = photos.find((photo) => photo.id === photoId);
    if (!removed) return;
    setPhotoNotice("");
    URL.revokeObjectURL(removed.preview);
    setPhotos((current) => {
      return current.filter((photo) => photo.id !== photoId);
    });
    const key = `pending:${photoId}`;
    setPhotoOrder((current) => current.filter((photoKey) => photoKey !== key));
    setCoverPhotoKey((current) => current === key ? null : current);
  }

  async function removeSavedPhoto(photoId: string) {
    if (!listingRef.current || busy) return;
    setBusy(true);
    setError("");
    setPhotoNotice("");
    try {
      await deleteMyListingPhoto(accessToken, listingRef.current.id, photoId);
      const photoKey = `saved:${photoId}`;
      const remainingSaved = savedPhotos.filter((photo) => photo.id !== photoId);
      const remainingOrder = photoOrder.filter((key) => key !== photoKey);
      setSavedPhotos(remainingSaved);
      setPhotoOrder(remainingOrder);
      setCoverPhotoKey((current) => current === photoKey ? null : current);
      const remainingIds = remainingOrder.flatMap((key) => key.startsWith("saved:") ? [key.slice("saved:".length)] : []);
      if (remainingIds.length) {
        const reordered = await reorderMyListingPhotos(accessToken, listingRef.current.id, remainingIds);
        setSavedPhotos(reordered);
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not remove this saved photo.");
    } finally {
      setBusy(false);
    }
  }

  function movePhoto(draggedKey: string, targetKey: string) {
    if (!draggedKey || draggedKey === targetKey || !photoOrder.includes(draggedKey)) return;
    setPhotoOrder((current) => {
      const from = current.indexOf(draggedKey);
      const to = current.indexOf(targetKey);
      if (from < 0 || to < 0) return current;
      const next = [...current];
      next.splice(from, 1);
      next.splice(to, 0, draggedKey);
      return next;
    });
  }

  function cancelQueuedPhotoMove(drag: NonNullable<typeof photoPointerDrag.current>) {
    if (drag.reorderTimer) clearTimeout(drag.reorderTimer);
    drag.reorderTimer = null;
    drag.pendingTargetKey = null;
  }

  function handlePhotoPointerDown(event: ReactPointerEvent<HTMLElement>, key: string) {
    if (busy || event.button !== 0 || (event.target as HTMLElement).closest("button")) return;
    event.preventDefault();
    photoPointerDrag.current = { key, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, lastReorderX: event.clientX, lastReorderY: event.clientY, latestX: event.clientX, latestY: event.clientY, lastTargetKey: key, pendingTargetKey: null, reorderTimer: null, started: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handlePhotoPointerMove(event: ReactPointerEvent<HTMLElement>) {
    const drag = photoPointerDrag.current;
    if (!drag || drag.pointerId !== event.pointerId || busy) return;
    drag.latestX = event.clientX;
    drag.latestY = event.clientY;
    if (!drag.started && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 14) return;
    if (!drag.started) {
      drag.started = true;
      setDraggingPhotoKey(drag.key);
    }
    const target = document.elementFromPoint(event.clientX, event.clientY);
    if (target?.closest(".listing-flow-cover-selector")) {
      cancelQueuedPhotoMove(drag);
      event.currentTarget.releasePointerCapture(event.pointerId);
      setCoverPhotoKey(drag.key);
      photoPointerDrag.current = null;
      setDraggingPhotoKey(null);
      return;
    }
    const targetPhoto = target?.closest<HTMLElement>("[data-photo-key]")?.dataset.photoKey;
    if (!targetPhoto || targetPhoto === drag.key || targetPhoto === drag.lastTargetKey) {
      cancelQueuedPhotoMove(drag);
      return;
    }
    if (targetPhoto === drag.pendingTargetKey) return;
    if (Math.hypot(event.clientX - drag.lastReorderX, event.clientY - drag.lastReorderY) < 34) return;
    drag.pendingTargetKey = targetPhoto;
    if (!drag.reorderTimer) {
      drag.reorderTimer = setTimeout(() => {
        if (photoPointerDrag.current !== drag) return;
        const nextTarget = drag.pendingTargetKey;
        drag.reorderTimer = null;
        drag.pendingTargetKey = null;
        if (!nextTarget || nextTarget === drag.key || nextTarget === drag.lastTargetKey) return;
        drag.lastTargetKey = nextTarget;
        drag.lastReorderX = drag.latestX;
        drag.lastReorderY = drag.latestY;
        movePhoto(drag.key, nextTarget);
      }, 280);
    }
  }

  function finishPhotoPointerDrag(event: ReactPointerEvent<HTMLElement>) {
    completePhotoPointerDrag(event.pointerId);
  }

  function completePhotoPointerDrag(pointerId: number) {
    const drag = photoPointerDrag.current;
    if (!drag || drag.pointerId !== pointerId) return;
    if (drag.reorderTimer) clearTimeout(drag.reorderTimer);
    if (drag.pendingTargetKey && drag.pendingTargetKey !== drag.lastTargetKey) {
      movePhoto(drag.key, drag.pendingTargetKey);
    }
    photoPointerDrag.current = null;
    setDraggingPhotoKey(null);
  }

  function validateStep(): boolean {
    setError("");
    setValidationTarget(null);
    if (step === 1 && !propertyType) return directToRequiredField("property_type");
    if (step === 2 && !title.trim()) return directToRequiredField("title");
    if (step === 3 && (!point || !locationLabel.trim())) return directToRequiredField("location");
    if (step === 4) {
      const missing = [...requiredNumericKeys].filter((key) => numeric[key] === undefined || numeric[key] === "");
      if (missing.length) return directToRequiredField(missing[0]);
      if (!floorPositions.length) return directToRequiredField("floor_positions");
    }
    if (step === 6) {
      const missing = requiredAttributes.filter((attribute) => preferenceKeys.has(attribute.key) && !(currentPreferences[attribute.key] ?? []).length);
      if (missing.length) return directToRequiredField(missing[0].key);
    }
    if (step === 8 && (!rent || Number(rent) <= 0)) return directToRequiredField("rent");
    return true;
  }

  function directToRequiredField(key: string) {
    setError("");
    setValidationTarget(key);
    setValidationSequence((current) => current + 1);
    if (key === "rooftop_access" || key === "rooftop_conditions") openAttributeDialog("private_rooftop_terrace", true);
    return false;
  }

  function clearValidationHighlight(key: string) {
    setValidationTarget((current) => current === key ? null : current);
  }

  function changeNumericCount(key: string, delta: number, minimum: number) {
    setNumeric((values) => {
      const raw = values[key];
      if (raw === undefined || raw === "") {
        return delta > 0 ? { ...values, [key]: String(minimum === 0 ? 1 : minimum) } : values;
      }
      const current = Number(raw);
      return { ...values, [key]: String(Math.max(minimum, (Number.isFinite(current) ? current : minimum) + delta)) };
    });
  }

  function nextStep() {
    if (!validateStep()) return;
    setNotice("");
    setStep((current) => Math.min(flowSteps.length, current + 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function previousStep() {
    setError("");
    setNotice("");
    setValidationTarget(null);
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
    if (publish && !validateStep()) return;
    if (publish && !whatsapp.trim()) return directToRequiredField("whatsapp");
    const savedTitle = title.trim() || "Unfinished property";
    const parsedRent = Number(rent);
    const savedRent = rent.trim() && Number.isFinite(parsedRent) && parsedRent >= 0 ? rent : "000";
    const savedRooftopAccess = rooftopAccess?.mode === "open"
      ? rooftopAccess
      : rooftopAccess?.mode === "restricted" && rooftopAccess.conditions?.trim()
        ? { mode: "restricted" as const, conditions: rooftopAccess.conditions.trim() }
        : null;
    setBusy(true);
    setBusyLabel("Saving listing details");
    setError("");
    setNotice("");
    try {
      let listing: OwnerListing;
      if (!listingRef.current) {
        listing = await createMyListing(accessToken, {
          title: savedTitle,
          rent_amount: savedRent,
          ...(point ? { point } : {}),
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
        title: savedTitle,
        rent_amount: savedRent,
        ...(point ? { point } : {}),
        description: description.trim() || null,
        location_label: locationLabel.trim(),
        answers: details.answers,
        numeric: details.numeric,
        floor_positions: floorPositions,
        extras_text: extras.trim() || null,
        rooftop_access: savedRooftopAccess,
      });

      const serverPhotoIds = new Map(savedPhotos.map((photo) => [`saved:${photo.id}`, photo.id]));
      const pendingPhotos = new Map(photos.map((photo) => [`pending:${photo.id}`, photo]));
      const pendingOrder = photoOrder.flatMap((key) => pendingPhotos.has(key) ? [key] : []);
      for (const [index, photoKey] of pendingOrder.entries()) {
        const pending = pendingPhotos.get(photoKey)!;
        setBusyLabel(`Uploading photo ${index + 1} of ${pendingOrder.length}`);
        const uploaded = await uploadMyListingPhoto(accessToken, listing.id, pending.file);
        URL.revokeObjectURL(pending.preview);
        const savedKey = `saved:${uploaded.id}`;
        serverPhotoIds.set(photoKey, uploaded.id);
        setSavedPhotos((current) => [...current, uploaded]);
        setPhotos((current) => current.filter((photo) => photo.id !== pending.id));
        setPhotoOrder((current) => current.map((key) => key === photoKey ? savedKey : key));
        setCoverPhotoKey((current) => current === photoKey ? savedKey : current);
      }
      const orderedServerIds = photoOrder.flatMap((key) => {
        const id = serverPhotoIds.get(key);
        return id ? [id] : [];
      });
      const coverServerId = coverPhotoKey ? serverPhotoIds.get(coverPhotoKey) : undefined;
      if (coverServerId && orderedServerIds.includes(coverServerId)) {
        orderedServerIds.splice(orderedServerIds.indexOf(coverServerId), 1);
        orderedServerIds.unshift(coverServerId);
      }
      if (orderedServerIds.length) {
        const reordered = await reorderMyListingPhotos(accessToken, listing.id, orderedServerIds);
        setSavedPhotos(reordered);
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
    const fieldIcon = amenityIconPath(attribute.key);
    const isYes = selected.includes("yes");
    const selectedSummary = selected.map(prettyKey).join(", ");
    const rooftopSummary = attribute.key === "private_rooftop_terrace" && isYes
      ? rooftopAccess ? (rooftopAccess.mode === "open" ? "Open access" : "Restricted access") : "Set access details"
      : "";
    return (
      <section className={`listing-flow-amenity-card${validationTarget === attribute.key ? " is-invalid" : ""}`} key={attribute.key} data-validation-key={attribute.key}>
        {attribute.pick_rule === "yes_no" ? <>
          <button type="button" className={`listing-flow-amenity-toggle${isYes ? " is-selected" : ""}`} aria-pressed={isYes} onClick={() => toggleYesNoAttribute(attribute)}>
            <img src={fieldIcon} alt="" aria-hidden="true" />
            <span><strong>{prettyKey(attribute.key)}</strong>{rooftopSummary ? <small>{rooftopSummary}</small> : null}</span>
          </button>
        </> : <button type="button" className={`listing-flow-amenity-picker${selected.length ? " is-selected" : ""}`} aria-pressed={Boolean(selected.length)} onClick={() => openAttributeDialog(attribute.key)}>
          <img src={fieldIcon} alt="" aria-hidden="true" />
          <span><strong>{prettyKey(attribute.key)}</strong><small>{selectedSummary || (attribute.pick_rule === "multi" ? "Choose options" : "Choose an option")}</small></span>
        </button>}
      </section>
    );
  }

  if (loading) return <div className="listing-flow-state"><LoaderCircle className="listing-flow-spin" />Preparing your listing flow…</div>;
  if (loadError || !registry) return <section className="listing-flow-state listing-flow-state--error"><h1>Can’t start this listing</h1><p>{loadError || "The property registry is unavailable."}</p><button type="button" onClick={() => router.push("/app")}>Back to Rentra</button></section>;
  const dialogAttribute = amenityAttributes.find((attribute) => attribute.key === activeAttributeDialog);

  return (
    <div className="listing-flow-page">
      <header className="listing-flow-topbar">
        {step > 0 ? <button className="listing-flow-back" type="button" onClick={previousStep} aria-label="Go to previous step"><ArrowLeft size={20} /></button> : null}
        <div className="listing-flow-topbar__copy"><span>PROPERTY ENLISTMENT</span><strong>{step} <i>/</i> {flowSteps.length}</strong></div>
        <button className="listing-flow-exit" type="button" onClick={() => setConfirmExit(true)} aria-label="Close property enlistment"><X size={22} /></button>
      </header>
      <main ref={flowMainRef} className={`listing-flow-main${step === 0 ? " is-intro" : ""}${step === 3 ? " is-location" : ""}${step === 4 ? " is-details" : ""}${step === 5 ? " is-amenities" : ""}${step === 6 ? " is-preferences" : ""}${step === 7 ? " is-photos" : ""}${step === 9 ? " is-review" : ""}`} key={step}>
        {step > 0 ? <div className="listing-flow-progress" aria-label={`Step ${step} of ${flowSteps.length}`} role="progressbar" aria-valuemin={1} aria-valuemax={flowSteps.length} aria-valuenow={step}>{flowSteps.map((label, index) => <span key={label} className={index === step - 1 ? "is-current" : index < step - 1 ? "is-complete" : ""} aria-hidden="true" />)}</div> : null}
        {step === 0 ? <section className="listing-flow-welcome">
          <h1>Let’s Find You a <span>Great</span> Guest!</h1>
          <div className="listing-flow-guidelines"><article><ShieldCheck aria-hidden="true" /><div><h2>Show It Off</h2><p>Upload clear, high-quality photos of every room.</p></div></article><article><BedDouble aria-hidden="true" /><div><h2>List Right</h2><p>Enter accurate amenities and their counts so tenants know what your property offers.</p></div></article><article><MapPin aria-hidden="true" /><div><h2>Verified &amp; Approved</h2><p>Review your photos and details before your property goes live.</p></div></article><article><CheckCircle2 aria-hidden="true" /><div><h2>Subscription</h2><p>Your listing becomes available after the required review is complete.</p></div></article></div>
          <AnimatedLinkButton className="listing-flow-welcome__start" onClick={nextStep}>Start</AnimatedLinkButton>
        </section> : null}

        {step === 1 ? <section className="listing-flow-panel listing-flow-panel--property-type">
          <h1>What are you renting out?</h1><p className="listing-flow-intro">Choose the option that best describes the listing.</p>
          <div className={`listing-flow-type-grid${validationTarget === "property_type" ? " is-invalid" : ""}`} data-validation-key="property_type">
            {(propertyTypeAttribute?.options ?? []).map((option) => { const TypeIcon = /house|home/i.test(option.label) ? House : /flat|apartment/i.test(option.label) ? Building2 : /hostel|room/i.test(option.label) ? BedDouble : /retail|shop/i.test(option.label) ? Store : Building2; return <button key={option.id} type="button" className={`listing-flow-type-card${propertyType === option.label ? " is-selected" : ""}`} aria-pressed={propertyType === option.label} onClick={() => { setPropertyType(option.label); clearValidationHighlight("property_type"); }}><span className="listing-flow-type-card__icon"><TypeIcon /></span><strong>{prettyKey(option.label)}</strong><span>{option.label === "full_flat" ? "A private apartment" : option.label === "single_room" ? "One room in a shared property" : "A complete property"}</span></button>; })}
          </div>
        </section> : null}

        {step === 2 ? <section className="listing-flow-panel listing-flow-panel--narrow listing-flow-panel--title">
          <h1>Give your listing a suitable title.</h1><p className="listing-flow-intro">Keep it clear and specific so tenants can recognize the property.</p>
          <label className={`listing-flow-field${validationTarget === "title" ? " is-invalid" : ""}`} data-validation-key="title"><span>Property title</span><input autoFocus maxLength={500} value={title} onFocus={() => clearValidationHighlight("title")} onClick={() => clearValidationHighlight("title")} onChange={(event) => { clearValidationHighlight("title"); setTitle(event.target.value); }} placeholder="Bright two-bedroom flat in Lazimpat" /><small>{title.length}/500</small></label>
        </section> : null}

        {step === 3 ? <section className="listing-flow-panel">
          <h1>Drop a pin on your property.</h1><p className="listing-flow-intro">Search for the area, then click the exact building on the map. OpenStreetMap will fill the nearby area name for you.</p>
          <div className={`listing-flow-location-validation${validationTarget === "location" ? " is-invalid" : ""}`} data-validation-key="location" onClick={() => clearValidationHighlight("location")}>
            <ListingLocationPicker point={point} onChange={(nextPoint) => { setPoint(nextPoint); clearValidationHighlight("location"); }} locationLabel={locationLabel} onLocationLabelChange={(label) => { setLocationLabel(label); if (label) clearValidationHighlight("location"); }} />
            <label className="listing-flow-field listing-flow-field--area"><span>Nearby area from OpenStreetMap</span><input maxLength={180} value={locationLabel} onFocus={() => clearValidationHighlight("location")} onChange={(event) => { setLocationLabel(event.target.value); clearValidationHighlight("location"); }} placeholder="Filled when you drop a pin" /><small>This name is saved with the exact map coordinates.</small></label>
          </div>
        </section> : null}

        {step === 4 ? <section className="listing-flow-panel">
          <h1>Tell tenants what the property includes.</h1><p className="listing-flow-intro">Add a description and the facts used on your listing card and detail page.</p>
          {numericFields.some((field) => field.unit === "count") ? <div className="listing-flow-counts">
            <h2 className="listing-flow-details-heading"><span>How many rooms and spaces?</span><small>Required</small></h2>
            <p className="listing-flow-details-note">Use the controls or type each number directly.</p>
            <div className="listing-flow-count-grid">
              {numericFields.filter((field) => field.unit === "count").sort((a, b) => countFieldDisplayOrder.indexOf(a.key) - countFieldDisplayOrder.indexOf(b.key)).map((field) => {
                const icon = numericCountIcons[field.key as keyof typeof numericCountIcons] ?? "material-symbols-light--apartment-outline";
                const minimum = field.key === "total_floors" ? 1 : 0;
                const current = numeric[field.key] === undefined || numeric[field.key] === "" ? null : Number(numeric[field.key]);
                const canDecrease = current !== null && Number.isFinite(current) && current > minimum;
                return <article className={`listing-flow-count-card${validationTarget === field.key ? " is-invalid" : ""}`} key={field.key} data-validation-key={field.key}>
                  <div className="listing-flow-count-card__copy">
                    <div className="listing-flow-count-card__heading"><img src={`/icons/listing-detail/${icon}.svg`} alt="" aria-hidden="true" /><span>{prettyKey(field.key)}</span></div>
                    {numericHints[field.key] ? <p>{numericHints[field.key]}</p> : null}
                  </div>
                  <div className="listing-flow-count-control">
                    <button type="button" aria-label={`Decrease ${prettyKey(field.key)}`} disabled={!canDecrease} onClick={() => { clearValidationHighlight(field.key); changeNumericCount(field.key, -1, minimum); }}><Minus aria-hidden="true" /></button>
                    <input aria-label={prettyKey(field.key)} type="number" min={minimum} step="1" value={numeric[field.key] ?? ""} placeholder="0" onFocus={() => clearValidationHighlight(field.key)} onClick={() => clearValidationHighlight(field.key)} onChange={(event) => { clearValidationHighlight(field.key); setNumeric((values) => ({ ...values, [field.key]: event.target.value })); }} />
                    <button type="button" aria-label={`Increase ${prettyKey(field.key)}`} onClick={() => { clearValidationHighlight(field.key); changeNumericCount(field.key, 1, minimum); }}><Plus aria-hidden="true" /></button>
                  </div>
                </article>;
              })}
            </div>
          </div> : null}
          {numericFields.some((field) => field.unit !== "count") ? <div className="listing-flow-measurements">
            <h2 className="listing-flow-details-heading">Other measurements</h2>
            <div className="listing-flow-count-grid">
              {numericFields.filter((field) => field.unit !== "count").map((field) => {
                const icon = numericMeasurementIcons[field.key as keyof typeof numericMeasurementIcons] ?? "material-symbols-light--square-foot-outline";
                return <article className="listing-flow-count-card listing-flow-measurement-card" key={field.key}>
                  <div className="listing-flow-count-card__copy">
                    <div className="listing-flow-count-card__heading"><img src={`/icons/listing-detail/${icon}.svg`} alt="" aria-hidden="true" /><span>{prettyKey(field.key)}</span></div>
                    {numericHints[field.key] ? <p>{numericHints[field.key]}</p> : null}
                  </div>
                  <div className="listing-flow-number"><input aria-label={prettyKey(field.key)} type="number" min="0" step="any" value={numeric[field.key] ?? ""} onChange={(event) => setNumeric((current) => ({ ...current, [field.key]: event.target.value }))} placeholder="Add value" /><em>{field.unit === "feet" ? "ft" : field.unit === "kilometers" ? "km" : field.unit}</em></div>
                </article>;
              })}
            </div>
          </div> : null}
          {numericFields.some((field) => field.key === "total_floors") ? <section className="listing-flow-floor-section"><div className={`listing-flow-count-card listing-flow-floor-card${validationTarget === "floor_positions" ? " is-invalid" : ""}`} data-validation-key="floor_positions"><div className="listing-flow-floor-card__heading"><img src="/icons/listing-detail/material-symbols-light--stairs-outline-rounded.svg" alt="" aria-hidden="true" /><span>Which floors does this listing include?</span><small>Choose all that apply</small></div><div className="listing-flow-floor-options">{Array.from({ length: Math.min(30, Number(numeric.total_floors) || 0) }, (_, floor) => <button key={floor} type="button" className={`listing-flow-option${floorPositions.includes(floor) ? " is-selected" : ""}`} aria-pressed={floorPositions.includes(floor)} onClick={() => { clearValidationHighlight("floor_positions"); setFloorPositions((current) => current.includes(floor) ? current.filter((item) => item !== floor) : [...current, floor].sort((a, b) => a - b)); }}>{floor === 0 ? "Ground floor" : `${floor}${floor % 10 === 1 && floor % 100 !== 11 ? "st" : floor % 10 === 2 && floor % 100 !== 12 ? "nd" : floor % 10 === 3 && floor % 100 !== 13 ? "rd" : "th"} floor`}</button>)}</div>{!Number(numeric.total_floors) ? <small>Enter total floors above to select a floor.</small> : null}</div></section> : null}
          <div className="listing-flow-description-last">
            <label className="listing-flow-field"><span>Property description <em>Optional</em></span><textarea rows={5} maxLength={3000} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Describe the layout, natural light, nearby essentials, or anything else tenants should know." /><small>{description.length}/3000</small></label>
          </div>
        </section> : null}

        {step === 5 ? <section className="listing-flow-panel">
          <h1>Select your amenities</h1><p className="listing-flow-intro">Add details about what this property offers.</p>
          <div className="listing-flow-amenity-grid">{amenityAttributes.map(renderAttribute)}</div>
        </section> : null}

        {step === 6 ? <section className="listing-flow-panel listing-flow-panel--preferences">
          <h1>Are your preferences correct?</h1><p className="listing-flow-intro">Your saved landlord defaults are prefilled. Changes here apply only to this listing, not your profile.</p>
          {preferencesNote ? <p className={`listing-flow-pref-note${preferencesReady ? "" : " is-loading"}`}>{preferencesReady ? <CheckCircle2 /> : null}{preferencesNote}</p> : null}
          <div className="listing-flow-preferences tenant-preferences-dialog__groups">{preferenceGroups.map((group) => {
            const groupValues = preferences[group.key] as string[];
             return <section className={`tenant-preferences-group listing-flow-preference-group${validationTarget === group.key ? " is-invalid" : ""}`} key={group.key} data-validation-key={group.key}><div className="tenant-preferences-group__heading"><h3>{group.title}</h3></div><div className="tenant-preferences-group__options" role="group" aria-label={group.title}>{group.options.map((option) => {
              const active = groupValues.includes(option.value);
              return <button key={option.value} type="button" className="tenant-preference-option" aria-label={option.note ? `${option.label}, ${option.note}` : option.label} aria-pressed={active} onClick={() => setPreference(group.key, option.value, Boolean(group.multiSelect), group.exclusiveValue)}>{option.icon ? <img className="tenant-preference-option__icon" src={option.icon} alt="" /> : null}<span className={`tenant-preference-option__copy${option.note ? " has-note" : ""}`}><span>{option.label}</span>{option.note ? <span className="tenant-preference-option__note">{option.note}</span> : null}</span></button>;
            })}</div></section>;
          })}</div>
        </section> : null}

        {step === 7 ? <section className="listing-flow-panel listing-flow-panel--photos">
          <h1>Show the property off.</h1><p className="listing-flow-intro">Add up to 10 clear JPG, PNG, or WebP photos, 5 MB each. Photos upload to your listing when you save or publish.</p>
          <div className="listing-flow-photo-layout">
            <div className="listing-flow-photo-upload-column">
              <label className="listing-flow-upload" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); event.stopPropagation(); addPhotoFiles(Array.from(event.dataTransfer.files)); }}><input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={busy} onChange={handlePhotos} /><UploadCloud /><strong>Add property photos</strong><span>Select files or drag them here · up to 10 images</span></label>
              {photoNotice ? <p className="listing-flow-photo-notice" role="alert">{photoNotice}</p> : null}
            </div>
            <div className="listing-flow-photo-grid" aria-label="Property photos, drag to reorder">
              {photoItems.length ? <>
              <figure className={`listing-flow-cover-selector${coverPhoto ? " is-filled" : ""}`}>
                {coverPhoto ? <><img src={coverPhoto.src} alt="Selected cover photo" /><button type="button" aria-label="Remove cover photo" onClick={() => setCoverPhotoKey(null)}><X size={16} /></button><figcaption>Cover photo</figcaption></> : <div className="listing-flow-cover-empty"><ImagePlus aria-hidden="true" /><strong>Cover photo</strong><span>Drag a photo here to make it the cover</span></div>}
              </figure>
              {photoItems.filter((photo) => photo.key !== coverPhotoKey).map((photo, index) => <figure ref={(element) => { if (element) photoTileRefs.current.set(photo.key, element); else photoTileRefs.current.delete(photo.key); }} data-photo-key={photo.key} key={photo.key} className={draggingPhotoKey === photo.key ? "is-dragging" : undefined} onPointerDown={(event) => handlePhotoPointerDown(event, photo.key)} onPointerMove={handlePhotoPointerMove} onPointerUp={finishPhotoPointerDrag} onPointerCancel={finishPhotoPointerDrag}>
                <img src={photo.src} alt={`Property photo ${index + 1}`} draggable={false} />
                <button type="button" disabled={busy} onClick={() => photo.saved ? void removeSavedPhoto(photo.saved.id) : photo.pending ? removePhoto(photo.pending.id) : undefined} aria-label={`Remove photo ${index + 1}`}><X size={16} /></button>
                <figcaption>Photo {index + 1}</figcaption>
              </figure>)}
              </> : <p className="listing-flow-photo-empty"><Image aria-hidden="true" />Your uploaded photos will appear here.</p>}
            </div>
          </div>
        </section> : null}

        {step === 8 ? <section className="listing-flow-panel listing-flow-panel--narrow listing-flow-panel--rent">
          <h1>Set your rent price.</h1><p className="listing-flow-intro">Enter the monthly rent in Nepalese rupees.</p>
          <label className={`listing-flow-field${validationTarget === "rent" ? " is-invalid" : ""}`} data-validation-key="rent"><span>Monthly rent</span><div className="listing-flow-rent"><span>Rs.</span><input autoFocus type="text" inputMode="numeric" autoComplete="off" value={rentDisplay} style={{ width: `${Math.min(Math.max(rentDisplay.length, 6), 14)}ch` }} onFocus={() => { setRentFocused(true); clearValidationHighlight("rent"); }} onBlur={() => setRentFocused(false)} onClick={() => clearValidationHighlight("rent")} onChange={(event) => { clearValidationHighlight("rent"); setRent(event.target.value.replace(/\D/g, "")); }} placeholder="70,000" /><span>/ month</span></div></label>
        </section> : null}

        {step === 9 ? <section className={`listing-flow-panel listing-flow-panel--tenant-preview${previewEditing ? " is-editing" : ""}`} aria-label="Tenant listing preview">
          <h1>Review and publish.</h1>
          <p className="listing-flow-intro">Save this as a draft to finish later, or publish it now to make it visible to tenants.</p>
          <ListingDraftTenantPreview listing={tenantPreviewListing} saved={previewSaved} saving={false} saveError="" onToggleSaved={() => setPreviewSaved((current) => !current)} onEdit={setPreviewEditSection} />
        </section> : null}

        {error ? <p className="listing-flow-error" role="alert">{error}</p> : null}
        {notice ? <p className="listing-flow-notice" role="status">{notice}</p> : null}
      </main>

      {activeAttributeDialog ? <div className="listing-flow-choice-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) finishAttributeDialog(false); }}>
        <section className="listing-flow-choice-dialog" role="dialog" aria-modal="true" aria-labelledby="listing-flow-choice-title">
          <button type="button" className="listing-flow-choice-close" aria-label="Close choices" onClick={() => finishAttributeDialog(false)}><X size={18} /></button>
          <h2 id="listing-flow-choice-title">{activeAttributeDialog === "private_rooftop_terrace" ? "Rooftop access" : prettyKey(dialogAttribute?.key ?? activeAttributeDialog)}</h2>
          <p className="listing-flow-choice-dialog__note">{activeAttributeDialog === "private_rooftop_terrace" ? "Choose how tenants can use the rooftop." : dialogAttribute?.pick_rule === "multi" ? "Choose every option that applies." : "Choose one option"}</p>
          {activeAttributeDialog === "private_rooftop_terrace" ? <>
            <div className={`listing-flow-choice-grid${validationTarget === "rooftop_access" ? " is-invalid" : ""}`} data-validation-key="rooftop_access">
              <button type="button" className={`listing-flow-choice-option${dialogRooftopAccess?.mode === "open" ? " is-selected" : ""}`} aria-pressed={dialogRooftopAccess?.mode === "open"} onClick={() => { clearValidationHighlight("rooftop_access"); setDialogRooftopAccess({ mode: "open", conditions: null }); }}><img src={`${listingDetailIconBase}/material-symbols-light--door-open-outline.svg`} alt="" aria-hidden="true" /><span>Open access</span></button>
              <button type="button" className={`listing-flow-choice-option${dialogRooftopAccess?.mode === "restricted" ? " is-selected" : ""}`} aria-pressed={dialogRooftopAccess?.mode === "restricted"} onClick={() => { clearValidationHighlight("rooftop_access"); setDialogRooftopAccess({ mode: "restricted", conditions: dialogRooftopAccess?.conditions ?? "" }); }}><img src={`${listingDetailIconBase}/material-symbols-light--lock-outline.svg`} alt="" aria-hidden="true" /><span>Restricted access</span></button>
            </div>
            {dialogRooftopAccess?.mode === "restricted" ? <label className={`listing-flow-field listing-flow-choice-conditions${validationTarget === "rooftop_conditions" ? " is-invalid" : ""}`} data-validation-key="rooftop_conditions"><span>Access conditions</span><input maxLength={500} value={dialogRooftopAccess.conditions ?? ""} onFocus={() => clearValidationHighlight("rooftop_conditions")} onChange={(event) => { clearValidationHighlight("rooftop_conditions"); setDialogRooftopAccess({ mode: "restricted", conditions: event.target.value }); }} placeholder="e.g. Ask the landlord before use" /><small>Required for restricted access.</small></label> : null}
          </> : dialogAttribute ? <div className={`listing-flow-choice-grid${validationTarget === dialogAttribute.key ? " is-invalid" : ""}`} role="group" aria-label={prettyKey(dialogAttribute.key)} data-validation-key={dialogAttribute.key}>
            {dialogAttribute.options.map((option) => {
              const active = dialogSelections.includes(option.label);
              return <button key={option.id} type="button" className={`listing-flow-choice-option${active ? " is-selected" : ""}`} aria-pressed={active} onClick={() => setDialogSelections((current) => toggleChoice(current, { label: option.label, is_exclusive: option.is_exclusive }, dialogAttribute.pick_rule === "multi"))}><img src={amenityIconPath(dialogAttribute.key, option.label)} alt="" aria-hidden="true" /><span>{prettyKey(option.label)}</span></button>;
            })}
          </div> : null}
          <div className="listing-flow-choice-dialog__actions">
            <AnimatedLinkButton variant="outline" onClick={() => finishAttributeDialog(false)}>Cancel</AnimatedLinkButton>
            <AnimatedLinkButton onClick={() => finishAttributeDialog(true)}>Done</AnimatedLinkButton>
          </div>
        </section>
      </div> : null}

      {previewEditSection ? <div className="listing-flow-review-editor-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setPreviewEditSection(null); }}>
        <section className="listing-flow-review-editor" role="dialog" aria-modal="true" aria-labelledby="listing-flow-review-editor-title">
          <header className="listing-flow-review-editor__header">
            <div>
              <h2 id="listing-flow-review-editor-title">{{ title: "Edit title", photos: "Edit photos", details: "Edit property details", price: "Edit rent", description: "Edit description", amenities: "Edit amenities", preferences: "Edit preferences", location: "Edit location" }[previewEditSection]}</h2>
              <p>Changes update your tenant preview right away.</p>
            </div>
            <button className="listing-flow-review-editor__close" type="button" aria-label="Close editor" onClick={() => setPreviewEditSection(null)}><X size={19} /></button>
          </header>
          <div className={`listing-flow-review-editor__body${previewEditSection === "location" ? " listing-flow-review-editor__map" : ""}`}>
            {previewEditSection === "title" ? <label className="listing-flow-review-editor__field"><span>Property title</span><input autoFocus maxLength={500} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Bright two-bedroom flat in Lazimpat" /></label> : null}
            {previewEditSection === "price" ? <label className="listing-flow-review-editor__field"><span>Monthly rent (Rs.)</span><input autoFocus inputMode="numeric" value={rent} onChange={(event) => setRent(event.target.value.replace(/\D/g, ""))} placeholder="70,000" /><small className="listing-flow-review-editor__hint">The tenant preview shows the amount per month.</small></label> : null}
            {previewEditSection === "description" ? <label className="listing-flow-review-editor__field"><span>Property description</span><textarea autoFocus rows={6} maxLength={3000} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Describe the property for tenants." /><small className="listing-flow-review-editor__hint">{description.length}/3000</small></label> : null}
            {previewEditSection === "details" ? <div className="listing-flow-review-editor__detail-cards">
              {propertyTypeAttribute ? <div className="listing-flow-review-editor__field listing-flow-review-editor__field--wide"><span>Property type</span><div className="listing-flow-review-editor__choices listing-flow-review-editor__property-types">{propertyTypeAttribute.options.map((option) => { const TypeIcon = /house|home/i.test(option.label) ? House : /flat|apartment/i.test(option.label) ? Building2 : /hostel|room/i.test(option.label) ? BedDouble : /retail|shop/i.test(option.label) ? Store : Building2; return <button key={option.id} type="button" className={propertyType === option.label ? "is-selected" : ""} aria-pressed={propertyType === option.label} onClick={() => setPropertyType(option.label)}><TypeIcon aria-hidden="true" /><span>{prettyKey(option.label)}</span></button>; })}</div></div> : null}
              {numericFields.some((field) => field.unit === "count") ? <div className="listing-flow-counts">
                <h3 className="listing-flow-details-heading"><span>How many rooms and spaces?</span><small>Required</small></h3>
                <p className="listing-flow-details-note">Use the controls or type each number directly.</p>
                <div className="listing-flow-count-grid">{numericFields.filter((field) => field.unit === "count").sort((a, b) => countFieldDisplayOrder.indexOf(a.key) - countFieldDisplayOrder.indexOf(b.key)).map((field) => {
                  const icon = numericCountIcons[field.key as keyof typeof numericCountIcons] ?? "material-symbols-light--apartment-outline";
                  const minimum = field.key === "total_floors" ? 1 : 0;
                  const current = numeric[field.key] === undefined || numeric[field.key] === "" ? null : Number(numeric[field.key]);
                  const canDecrease = current !== null && Number.isFinite(current) && current > minimum;
                  return <article className="listing-flow-count-card" key={field.key}>
                    <div className="listing-flow-count-card__copy"><div className="listing-flow-count-card__heading"><img src={`/icons/listing-detail/${icon}.svg`} alt="" aria-hidden="true" /><span>{prettyKey(field.key)}</span></div>{numericHints[field.key] ? <p>{numericHints[field.key]}</p> : null}</div>
                    <div className="listing-flow-count-control"><button type="button" aria-label={`Decrease ${prettyKey(field.key)}`} disabled={!canDecrease} onClick={() => changeNumericCount(field.key, -1, minimum)}><Minus aria-hidden="true" /></button><input aria-label={prettyKey(field.key)} type="number" min={minimum} step="1" value={numeric[field.key] ?? ""} placeholder="0" onChange={(event) => setNumeric((values) => ({ ...values, [field.key]: event.target.value }))} /><button type="button" aria-label={`Increase ${prettyKey(field.key)}`} onClick={() => changeNumericCount(field.key, 1, minimum)}><Plus aria-hidden="true" /></button></div>
                  </article>;
                })}</div>
              </div> : null}
              {numericFields.some((field) => field.unit !== "count") ? <div className="listing-flow-measurements">
                <h3 className="listing-flow-details-heading">Other measurements</h3>
                <div className="listing-flow-count-grid">{numericFields.filter((field) => field.unit !== "count").map((field) => {
                  const icon = numericMeasurementIcons[field.key as keyof typeof numericMeasurementIcons] ?? "material-symbols-light--square-foot-outline";
                  return <article className="listing-flow-count-card listing-flow-measurement-card" key={field.key}><div className="listing-flow-count-card__copy"><div className="listing-flow-count-card__heading"><img src={`/icons/listing-detail/${icon}.svg`} alt="" aria-hidden="true" /><span>{prettyKey(field.key)}</span></div>{numericHints[field.key] ? <p>{numericHints[field.key]}</p> : null}</div><div className="listing-flow-number"><input aria-label={prettyKey(field.key)} type="number" min="0" step="any" value={numeric[field.key] ?? ""} onChange={(event) => setNumeric((current) => ({ ...current, [field.key]: event.target.value }))} placeholder="Add value" /><em>{field.unit === "feet" ? "ft" : field.unit === "kilometers" ? "km" : field.unit}</em></div></article>;
                })}</div>
              </div> : null}
              {numericFields.some((field) => field.key === "total_floors") ? <section className="listing-flow-floor-section"><div className="listing-flow-count-card listing-flow-floor-card"><div className="listing-flow-floor-card__heading"><img src="/icons/listing-detail/material-symbols-light--stairs-outline-rounded.svg" alt="" aria-hidden="true" /><span>Which floors does this listing include?</span><small>Choose all that apply</small></div><div className="listing-flow-floor-options">{Array.from({ length: Math.min(30, Number(numeric.total_floors) || 0) }, (_, floor) => <button key={floor} type="button" className={`listing-flow-option${floorPositions.includes(floor) ? " is-selected" : ""}`} aria-pressed={floorPositions.includes(floor)} onClick={() => setFloorPositions((current) => current.includes(floor) ? current.filter((item) => item !== floor) : [...current, floor].sort((a, b) => a - b))}>{floor === 0 ? "Ground floor" : `${floor}${floor % 10 === 1 && floor % 100 !== 11 ? "st" : floor % 10 === 2 && floor % 100 !== 12 ? "nd" : floor % 10 === 3 && floor % 100 !== 13 ? "rd" : "th"} floor`}</button>)}</div>{!Number(numeric.total_floors) ? <small>Enter total floors above to select a floor.</small> : null}</div></section> : null}
            </div> : null}
            {previewEditSection === "amenities" ? <div className="listing-flow-review-editor__amenities listing-flow-amenity-grid">{amenityAttributes.map(renderAttribute)}</div> : null}
            {previewEditSection === "preferences" ? <div className="listing-flow-review-editor__preferences tenant-preferences-dialog__groups">{preferenceGroups.map((group) => {
              const groupValues = preferences[group.key] as string[];
              return <section className="tenant-preferences-group listing-flow-preference-group" key={group.key}><div className="tenant-preferences-group__heading"><h3>{group.title}</h3></div><div className="tenant-preferences-group__options" role="group" aria-label={group.title}>{group.options.map((option) => {
                const active = groupValues.includes(option.value);
                return <button key={option.value} type="button" className={`tenant-preference-option${active ? " is-selected" : ""}`} aria-label={option.note ? `${option.label}, ${option.note}` : option.label} aria-pressed={active} onClick={() => setPreference(group.key, option.value, Boolean(group.multiSelect), group.exclusiveValue)}>{option.icon ? <img className="tenant-preference-option__icon" src={option.icon} alt="" /> : null}<span className={`tenant-preference-option__copy${option.note ? " has-note" : ""}`}><span>{option.label}</span>{option.note ? <span className="tenant-preference-option__note">{option.note}</span> : null}</span></button>;
              })}</div></section>;
            })}</div> : null}
            {previewEditSection === "location" ? <ListingLocationPicker point={point} onChange={setPoint} locationLabel={locationLabel} onLocationLabelChange={setLocationLabel} /> : null}
            {previewEditSection === "photos" ? <>
              <label className="listing-flow-upload"><input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={busy} onChange={handlePhotos} /><UploadCloud /><strong>Add property photos</strong><span>Select files · up to 10 images</span></label>
              {photoNotice ? <p className="listing-flow-photo-notice" role="alert">{photoNotice}</p> : null}
              <div className="listing-flow-review-editor__photos">{photoItems.map((photo, index) => <figure className="listing-flow-review-editor__photo" key={photo.key}><img src={photo.src} alt={`Property photo ${index + 1}`} /><button type="button" disabled={busy} aria-label={`Remove photo ${index + 1}`} onClick={() => photo.saved ? void removeSavedPhoto(photo.saved.id) : photo.pending ? removePhoto(photo.pending.id) : undefined}><X size={16} /></button><figcaption><span>{photo.key === coverPhotoKey ? "Cover photo" : `Photo ${index + 1}`}</span>{photo.key !== coverPhotoKey ? <button type="button" onClick={() => setCoverPhotoKey(photo.key)}>Set as cover</button> : null}</figcaption></figure>)}</div>
            </> : null}
          </div>
          <footer className="listing-flow-review-editor__footer"><AnimatedLinkButton onClick={() => setPreviewEditSection(null)}>Done</AnimatedLinkButton></footer>
        </section>
      </div> : null}

      {step > 0 ? <footer className="listing-flow-footer">
        <div className="listing-flow-footer__meta"><span>Step {step} of {flowSteps.length}</span><strong>{flowSteps[step - 1]}</strong></div>
        <div className="listing-flow-footer__actions">
          {step === 9 ? <AnimatedLinkButton variant="outline" className="listing-flow-action listing-flow-secondary" onClick={() => { setPreviewEditing((editing) => !editing); setPreviewEditSection(null); setActiveAttributeDialog(null); }} icon={previewEditing ? <CheckCircle2 size={17} /> : <Pencil size={17} />}>{previewEditing ? "Done" : "Edit"}</AnimatedLinkButton> : null}
          <AnimatedLinkButton variant="outline" className="listing-flow-action listing-flow-secondary" disabled={busy} onClick={() => void saveListing(false)} icon={<Save size={17} />}>Save</AnimatedLinkButton>
          {step === 9 ? <>
            <AnimatedLinkButton className="listing-flow-action listing-flow-primary" disabled={busy} onClick={() => void saveListing(true)} icon={busy ? <LoaderCircle className="listing-flow-spin" /> : undefined}>{busy ? "Saving…" : <>Publish<ArrowRight size={18} /></>}</AnimatedLinkButton>
          </> : <AnimatedLinkButton className="listing-flow-action listing-flow-primary" disabled={busy || (step === 6 && !preferencesReady)} onClick={nextStep} icon={<ChevronRight size={18} />}>Proceed</AnimatedLinkButton>}
        </div>
      </footer> : null}
      {confirmExit ? <div className="listing-flow-confirm-backdrop" role="presentation"><section className="listing-flow-confirm" role="dialog" aria-modal="true" aria-labelledby="listing-flow-confirm-title"><button type="button" className="listing-flow-confirm__close" aria-label="Keep editing" onClick={() => setConfirmExit(false)}><X size={18} /></button><h2 id="listing-flow-confirm-title">Save before you leave?</h2><p>Your details stay on your landlord profile as a draft so you can finish later.</p><div><AnimatedLinkButton variant="outline" disabled={busy} onClick={() => setConfirmExit(false)}>Keep editing</AnimatedLinkButton><AnimatedLinkButton disabled={busy} onClick={() => void saveListing(false)} icon={busy ? <LoaderCircle className="listing-flow-spin" /> : <Save size={16} />}>{busy ? busyLabel || "Saving" : "Save & quit"}</AnimatedLinkButton></div></section></div> : null}
    </div>
  );
}
