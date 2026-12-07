"use client";

import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import { Check, X } from "lucide-react";
import { AnimatedLinkButton } from "@/components/animated-button";
import {
  emptyTenantPreferences,
  getMyTenantPreferences,
  saveMyTenantPreferences,
  type PreferencePriority,
  type TenantPreferences,
  type TenantPreferenceSelections,
} from "@/lib/api";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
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

type PendingPreferenceSave = {
  accessToken: string;
  preferences: TenantPreferences;
  version: number;
};

const ICON = "/icons/preferences";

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

export function TenantPreferencesDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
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

  function toggleOption(group: PreferenceGroup, value: string) {
    if (loadingPreferences || loadError || !accessTokenRef.current) return;
    const selected = selectionsRef.current.selections[group.key] as string[];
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
      selections: { ...selectionsRef.current.selections, [group.key]: next } as TenantPreferenceSelections,
    };
    saveUpdatedPreferences(updated);
  }

  function setGroupPriority(group: PreferenceGroup, priority: PreferencePriority | null) {
    if (loadingPreferences || loadError || !accessTokenRef.current) return;
    const current = selectionsRef.current.priorities[group.key] ?? null;
    if (current === priority) return;
    const priorities = { ...selectionsRef.current.priorities };
    if (priority === null) delete priorities[group.key];
    else priorities[group.key] = priority;
    saveUpdatedPreferences({ ...selectionsRef.current, priorities });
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

        <div className="tenant-preferences-dialog__groups">
          {loadingPreferences ? Array.from({ length: 7 }, (_, index) => (
            <section className="tenant-preferences-skeleton" key={`skeleton-${index}`} aria-hidden="true">
              <div className="tenant-preferences-skeleton__heading" />
              <div className="tenant-preferences-skeleton__priorities">
                <i /><i /><i />
              </div>
              <div className="tenant-preferences-skeleton__options"><i /><i /><i /></div>
            </section>
          )) : preferenceGroups.map((group) => (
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
                      aria-pressed={(selections.priorities[group.key] ?? null) === priority.value}
                      onClick={() => setGroupPriority(group, priority.value)}
                    >
                      {priority.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="tenant-preferences-group__options">
                {group.options.map((option) => {
                  const selected = (selections.selections[group.key] as string[]).includes(option.value);
                  return (
                    <button
                      key={option.value}
                      className="tenant-preference-option"
                      type="button"
                      disabled={loadingPreferences || Boolean(loadError)}
                      aria-label={option.note ? `${option.label}, ${option.note}` : option.label}
                      aria-pressed={selected}
                      onClick={() => toggleOption(group, option.value)}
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
          ))}
        </div>

        <footer className="tenant-preferences-dialog__footer">
          <span className="tenant-preferences-dialog__save-status" role={saveError ? "alert" : "status"} aria-live="polite">
            {loadError || saveError || (saving ? <><span className="tenant-preferences-dialog__spinner" aria-hidden="true" />Saving</> : saved ? <><Check aria-hidden="true" />Saved</> : "")}
          </span>
          <AnimatedLinkButton
            className="tenant-preferences-dialog__done-button"
            onClick={closeDialog}
            ariaLabel="Done with preferences"
          >
            Done
          </AnimatedLinkButton>
        </footer>
      </div>
    </dialog>
  );
}
