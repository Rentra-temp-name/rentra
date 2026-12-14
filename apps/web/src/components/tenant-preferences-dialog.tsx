"use client";

import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import { ArrowLeft, Check, X } from "lucide-react";
import { AnimatedLinkButton } from "@/components/animated-button";
import {
  emptyTenantPreferences,
  getMyTenantPreferences,
  saveMyTenantPreferences,
  type PreferencePriority,
  type TenantPreferences,
  type TenantPreferenceSelections,
  type TenantAmenitySelections,
} from "@/lib/api";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { useDialogScrollLock } from "@/lib/use-dialog-scroll-lock";
import "./tenant-preferences-dialog.css";

export type PreferenceOption = {
  value: string;
  label: string;
  note?: string;
  icon?: string;
};

export type PreferenceGroup = {
  key: keyof TenantPreferenceSelections;
  title: string;
  multiSelect?: boolean;
  exclusiveValue?: string;
  options: PreferenceOption[];
};

type AmenityGroup = Omit<PreferenceGroup, "key"> & { key: keyof TenantAmenitySelections };
type PreferenceCardGroup = PreferenceGroup | AmenityGroup;

const ICON = "/icons/preferences";
const AMENITY_ICON = "/icons/listing-detail";

const amenityGroups: AmenityGroup[] = [
  ["pooja_room", "Pooja room", "material-symbols-light--temple-hindu-outline"],
  ["private_rooftop_terrace", "Private rooftop terrace", "material-symbols-light--roofing-outline"],
  ["bike_parking", "Bike parking", "material-symbols-light--pedal-bike-outline"],
  ["car_parking", "Car parking", "material-symbols-light--local-parking-outline"],
  ["ev_charging", "EV charging", "material-symbols--ev-charger"],
  ["water_supply", "Water supply", "material-symbols-light--water-drop-outline"],
  ["hot_water", "Hot water", "material-symbols-light--water-heater-outline"],
  ["backup_power", "Backup power", "material-symbols-light--power-plug-outline"],
  ["internet_fiber", "Internet fiber", "material-symbols-light--wifi-outline"],
].map(([key, title, image]) => ({
  key: key as keyof TenantAmenitySelections,
  title: title as string,
  options: [
    { value: "yes", label: "Yes", icon: `${AMENITY_ICON}/${image}.svg` },
    { value: "no", label: "No", icon: `${ICON}/ban.svg` },
  ],
}));

amenityGroups.push(
  {
    key: "cooling",
    title: "Cooling",
    multiSelect: true,
    exclusiveValue: "none",
    options: [
      { value: "ac_installed", label: "AC installed", icon: `${AMENITY_ICON}/material-symbols-light--ac-unit.svg` },
      { value: "ceiling_fans", label: "Ceiling fans", icon: `${AMENITY_ICON}/material-symbols-light--mode-fan-outline-rounded.svg` },
      { value: "none", label: "None", icon: `${ICON}/ban.svg` },
    ],
  },
  {
    key: "security",
    title: "Security",
    multiSelect: true,
    exclusiveValue: "none",
    options: [
      { value: "gate_guard", label: "Gate guard", icon: `${AMENITY_ICON}/healthicons--security-worker-outline.svg` },
      { value: "cctv", label: "CCTV", icon: `${AMENITY_ICON}/mdi--cctv.svg` },
      { value: "none", label: "None", icon: `${ICON}/ban.svg` },
    ],
  },
);

type PendingPreferenceSave = {
  accessToken: string;
  preferences: TenantPreferences;
  version: number;
};

export const preferenceGroups: PreferenceGroup[] = [
  {
    key: "tenant_type",
    title: "Tenant type",
    multiSelect: true,
    exclusiveValue: "all_allowed",
    options: [
      { value: "bachelors", label: "Bachelors", icon: `${ICON}/user.svg` },
      { value: "family", label: "Family", note: "Married couples only", icon: `${ICON}/users-round.svg` },
      { value: "all_allowed", label: "All allowed", icon: `${ICON}/users.svg` },
    ],
  },
  {
    key: "pets",
    title: "Pets",
    options: [
      { value: "yes", label: "Yes", icon: `${ICON}/paw-print.svg` },
      { value: "no", label: "No", icon: `${ICON}/ban.svg` },
    ],
  },
  {
    key: "dietary",
    title: "Dietary",
    options: [
      { value: "non_veg_allowed", label: "Non-veg allowed", icon: `${ICON}/drumstick.svg` },
      { value: "pure_veg_only", label: "Pure veg only", icon: `${ICON}/leaf.svg` },
    ],
  },
  {
    key: "parties",
    title: "Parties",
    options: [
      { value: "parties_allowed", label: "Parties allowed", icon: `${ICON}/party-popper.svg` },
      { value: "small_gatherings_only", label: "Small gatherings only", icon: `${ICON}/users-round.svg` },
      { value: "quiet_hours", label: "Quiet hours", icon: `${ICON}/moon.svg` },
    ],
  },
  {
    key: "smoking",
    title: "Smoking",
    options: [
      { value: "inside_allowed", label: "Inside allowed", icon: `${ICON}/cigarette.svg` },
      { value: "balcony_outdoor_only", label: "Balcony/outdoors only", icon: `${ICON}/wind.svg` },
      { value: "strictly_non_smoking", label: "Strictly non-smoking", icon: `${ICON}/cigarette-off.svg` },
    ],
  },
  {
    key: "alcohol",
    title: "Alcohol",
    options: [
      { value: "allowed", label: "Allowed", icon: `${ICON}/wine.svg` },
      { value: "not_allowed", label: "Not allowed", icon: `${ICON}/wine-off.svg` },
    ],
  },
  {
    key: "curfew",
    title: "Curfew",
    options: [
      { value: "no_curfew", label: "No curfew", icon: `${ICON}/sun.svg` },
      { value: "strict_curfew", label: "Strict curfew", icon: `${ICON}/alarm-clock.svg` },
      { value: "negotiable_curfew", label: "Negotiable curfew", icon: `${ICON}/handshake.svg` },
    ],
  },
  {
    key: "visitors",
    title: "Visitors",
    options: [
      { value: "anytime", label: "Anytime", icon: `${ICON}/door-open.svg` },
      { value: "daytime_only_no_overnight", label: "Daytime only/no overnight", icon: `${ICON}/sun-moon.svg` },
      { value: "family_only_friends_restricted", label: "Family only/friends restricted", icon: `${ICON}/heart.svg` },
    ],
  },
  {
    key: "terrace_access",
    title: "Terrace access",
    options: [
      { value: "open_rooftop", label: "Open rooftop", icon: `${ICON}/cloud-sun.svg` },
      { value: "fixed_hours_drying_only", label: "Fixed hours/drying only", icon: `${ICON}/shirt.svg` },
    ],
  },
  {
    key: "religious_events",
    title: "Religious events",
    options: [
      { value: "small_pujas_allowed", label: "Small pujas allowed", icon: `${ICON}/flower-2.svg` },
      { value: "fire_havan_restricted", label: "Fire/havan restricted", icon: `${ICON}/flame.svg` },
    ],
  },
];

export function TenantPreferencesDialog({ open, onClose, onBack }: { open: boolean; onClose: () => void; onBack?: () => void }) {
  useDialogScrollLock(open);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [selections, setSelections] = useState<TenantPreferences>(emptyTenantPreferences);
  const selectionsRef = useRef<TenantPreferences>(emptyTenantPreferences());
  const accessTokenRef = useRef<string | null>(null);
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve());
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingSaveRef = useRef<PendingPreferenceSave | null>(null);
  const saveVersionRef = useRef(0);
  const [loadingPreferences, setLoadingPreferences] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [page, setPage] = useState<"rules" | "amenities">("rules");

  const flushPendingSave = useCallback((): Promise<void> => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const pending = pendingSaveRef.current;
    if (!pending) return saveQueueRef.current;
    pendingSaveRef.current = null;
    saveQueueRef.current = saveQueueRef.current
      .catch(() => undefined)
      .then(async () => { await saveMyTenantPreferences(pending.accessToken, pending.preferences); })
      .then(() => {
        if (pending.version === saveVersionRef.current) {
          setSaving(false);
          setSaved(true);
          if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
          savedTimerRef.current = setTimeout(() => setSaved(false), 1500);
        }
      })
      .catch((error: unknown) => {
        if (pending.version === saveVersionRef.current) {
          setSaving(false);
          setSaveError(error instanceof Error ? error.message : "Could not save your preferences.");
        }
      });
    return saveQueueRef.current;
  }, []);

  useEffect(() => () => {
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    accessTokenRef.current = null;
    setLoadingPreferences(true);
    setLoadError("");
    setSaveError("");
    setSaving(false);
    setSaved(false);
    setPage("rules");
    if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
    const empty = emptyTenantPreferences();
    selectionsRef.current = empty;
    setSelections(empty);

    async function loadPreferences() {
      try {
        await flushPendingSave();
        const supabase = createSupabaseBrowserClient();
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();
        if (sessionError || !session?.access_token) throw new Error("Your session expired. Sign in again.");
        const preferences = await getMyTenantPreferences(session.access_token);
        if (!active) return;
        accessTokenRef.current = session.access_token;
        selectionsRef.current = preferences;
        setSelections(preferences);
      } catch (error) {
        if (active) {
          setLoadError(error instanceof Error ? error.message : "Could not load your saved preferences.");
        }
      } finally {
        if (active) setLoadingPreferences(false);
      }
    }

    void loadPreferences();
    return () => { active = false; };
  }, [open, flushPendingSave]);

  function saveUpdatedPreferences(updated: TenantPreferences) {
    if (loadingPreferences || loadError || !accessTokenRef.current) return;
    selectionsRef.current = updated;
    setSelections(updated);
    setSaving(true);
    setSaved(false);
    if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
    setSaveError("");
    const token = accessTokenRef.current;
    const version = ++saveVersionRef.current;
    pendingSaveRef.current = { accessToken: token, preferences: updated, version };
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => { void flushPendingSave(); }, 150);
  }

  function toggleOption(group: PreferenceCardGroup, value: string, isAmenity: boolean) {
    if (loadingPreferences || loadError || !accessTokenRef.current) return;
    const selected = (isAmenity
      ? selectionsRef.current.amenity_selections[group.key as keyof TenantAmenitySelections]
      : selectionsRef.current.selections[group.key as keyof TenantPreferenceSelections]) as string[];
    let next: string[];

    if (group.multiSelect) {
      if (value === group.exclusiveValue) {
        next = selected.includes(value) ? [] : [value];
      } else {
        const withoutExclusive = selected.filter((item) => item !== group.exclusiveValue);
        next = withoutExclusive.includes(value)
          ? withoutExclusive.filter((item) => item !== value)
          : [...withoutExclusive, value];
      }
    } else {
      next = selected.includes(value) ? [] : [value];
    }

    const updated: TenantPreferences = {
      ...selectionsRef.current,
      ...(isAmenity
        ? { amenity_selections: { ...selectionsRef.current.amenity_selections, [group.key]: next } as TenantAmenitySelections }
        : { selections: { ...selectionsRef.current.selections, [group.key]: next } as TenantPreferenceSelections }),
    };
    saveUpdatedPreferences(updated);
  }

  function setGroupPriority(group: PreferenceCardGroup, priority: PreferencePriority | null, isAmenity: boolean) {
    if (loadingPreferences || loadError || !accessTokenRef.current) return;
    const current = (isAmenity
      ? selectionsRef.current.amenity_priorities[group.key as keyof TenantPreferences["amenity_priorities"]]
      : selectionsRef.current.priorities[group.key as keyof TenantPreferences["priorities"]]) ?? null;
    if (current === priority) return;
    if (isAmenity) {
      const amenity_priorities = { ...selectionsRef.current.amenity_priorities };
      if (priority === null) delete amenity_priorities[group.key as keyof TenantPreferences["amenity_priorities"]];
      else amenity_priorities[group.key as keyof TenantPreferences["amenity_priorities"]] = priority;
      saveUpdatedPreferences({ ...selectionsRef.current, amenity_priorities });
    } else {
      const priorities = { ...selectionsRef.current.priorities };
      if (priority === null) delete priorities[group.key as keyof TenantPreferences["priorities"]];
      else priorities[group.key as keyof TenantPreferences["priorities"]] = priority;
      saveUpdatedPreferences({ ...selectionsRef.current, priorities });
    }
  }

  async function goToAmenities() {
    await flushPendingSave();
    setPage("amenities");
  }

  async function finishPreferences() {
    await flushPendingSave();
    onClose();
  }

  function closeDialog() {
    void flushPendingSave();
    onClose();
  }

  function dismissFromBackdrop(event: MouseEvent<HTMLDialogElement>) {
    if (event.target !== event.currentTarget) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const outside = event.clientX < bounds.left || event.clientX > bounds.right
      || event.clientY < bounds.top || event.clientY > bounds.bottom;
    if (outside) closeDialog();
  }

  return (
    <dialog
      ref={dialogRef}
      className="tenant-preferences-dialog"
      aria-labelledby="tenant-preferences-title"
      onCancel={(event) => { event.preventDefault(); closeDialog(); }}
      onClose={closeDialog}
      onClick={dismissFromBackdrop}
    >
      {onBack ? <button className="tenant-preferences-dialog__back" type="button" aria-label="Back to Settings" onClick={onBack}><ArrowLeft aria-hidden="true" /></button> : null}
      <button
        className="tenant-preferences-dialog__close"
        type="button"
        aria-label="Close preferences"
        onClick={closeDialog}
      >
        <X aria-hidden="true" />
      </button>
      <div className="tenant-preferences-dialog__content">
        <header className="tenant-preferences-dialog__header">
          <h2 id="tenant-preferences-title">Your Preferences</h2>
          <p>Select your preferences to see only properties that match your needs. Leave any unselected to stay neutral</p>
        </header>

        <div className="tenant-preferences-dialog__switcher" role="tablist" aria-label="Preference sections">
          <button type="button" role="tab" aria-selected={page === "rules"} onClick={() => setPage("rules")}>Rules</button>
          <button type="button" role="tab" aria-selected={page === "amenities"} onClick={() => { void goToAmenities(); }}>Amenities</button>
        </div>

        <div className="tenant-preferences-dialog__groups">
          {loadingPreferences ? Array.from({ length: 7 }, (_, index) => (
            <section className="tenant-preferences-skeleton" key={`skeleton-${index}`} aria-hidden="true">
              <div className="tenant-preferences-skeleton__heading" />
              <div className="tenant-preferences-skeleton__priorities">
                <i /><i /><i />
              </div>
              <div className="tenant-preferences-skeleton__options"><i /><i /><i /></div>
            </section>
          )) : (page === "rules" ? preferenceGroups : amenityGroups).map((group) => {
            const isAmenity = page === "amenities";
            const selectedOptions = isAmenity
              ? selections.amenity_selections[group.key as keyof TenantAmenitySelections]
              : selections.selections[group.key as keyof TenantPreferenceSelections];
            const groupPriority = isAmenity
              ? selections.amenity_priorities[group.key as keyof TenantPreferences["amenity_priorities"]]
              : selections.priorities[group.key as keyof TenantPreferences["priorities"]];
            return (
            <section className="tenant-preferences-group" key={group.key} aria-labelledby={`preference-${group.key}`}>
              <div className="tenant-preferences-group__heading">
                <h3 id={`preference-${group.key}`}>{group.title}</h3>
                <div className="tenant-preferences-group__priority" role="group" aria-label={`${group.title} priority`}>
                  {[
                    { value: "must" as const, label: "Must have" },
                    { value: "nice" as const, label: "Nice to have" },
                    { value: null, label: "No priority" },
                  ].map((priority) => (
                    <button
                      key={priority.value ?? "none"}
                      className="tenant-preference-priority"
                      type="button"
                      disabled={loadingPreferences || Boolean(loadError)}
                      aria-pressed={(groupPriority ?? null) === priority.value}
                      onClick={() => setGroupPriority(group, priority.value, isAmenity)}
                    >
                      {priority.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="tenant-preferences-group__options">
                {group.options.map((option) => {
                  const selected = (selectedOptions as string[]).includes(option.value);
                  return (
                    <button
                      key={option.value}
                      className="tenant-preference-option"
                      type="button"
                      disabled={loadingPreferences || Boolean(loadError)}
                      aria-label={option.note ? `${option.label}, ${option.note}` : option.label}
                      aria-pressed={selected}
                      onClick={() => toggleOption(group, option.value, isAmenity)}
                    >
                      {option.icon ? <img className="tenant-preference-option__icon" src={option.icon} alt="" /> : null}
                      <span className={option.note ? "tenant-preference-option__copy has-note" : "tenant-preference-option__copy"}>
                        <span>{option.label}</span>
                        {option.note ? <span className="tenant-preference-option__note">{option.note}</span> : null}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          ); })}
        </div>

        <footer className="tenant-preferences-dialog__footer">
          <span className="tenant-preferences-dialog__save-status" role={saveError ? "alert" : "status"} aria-live="polite">
            {loadError || saveError || (saving ? <><span className="tenant-preferences-dialog__spinner" aria-hidden="true" />Saving</> : saved ? <><Check aria-hidden="true" />Saved</> : "")}
          </span>
          <AnimatedLinkButton
            className="tenant-preferences-dialog__done-button"
            onClick={page === "rules" ? () => { void goToAmenities(); } : () => { void finishPreferences(); }}
            ariaLabel={page === "rules" ? "Continue to amenities" : "Done with preferences"}
          >
            {page === "rules" ? "Next" : "Done"}
          </AnimatedLinkButton>
        </footer>
      </div>
    </dialog>
  );
}
