"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import { ArrowLeft, X } from "lucide-react";
import { AnimatedLinkButton } from "@/components/animated-button";
import { preferenceGroups } from "@/components/tenant-preferences-dialog";
import { emptyLandlordPreferences, getMyLandlordPreferences, saveMyLandlordPreferences, type TenantPreferenceSelections } from "@/lib/api";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { useDialogScrollLock } from "@/lib/use-dialog-scroll-lock";

export function LandlordPreferencesDialog({ open, onClose, onBack }: { open: boolean; onClose: () => void; onBack?: () => void }) {
  useDialogScrollLock(open);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const tokenRef = useRef<string | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveVersionRef = useRef(0);
  const [selections, setSelections] = useState<TenantPreferenceSelections>(emptyLandlordPreferences().selections);
  const [loading, setLoading] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);
    setError("");
    setStatus("");
    setDirty(false);
    async function load() {
      try {
        const supabase = createSupabaseBrowserClient();
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();
        if (sessionError || !session?.access_token) throw new Error("Your session expired. Sign in again.");
        const saved = await getMyLandlordPreferences(session.access_token);
        if (!active) return;
        tokenRef.current = session.access_token;
        setSelections(saved.selections);
      } catch (caught) {
        if (active) setError(caught instanceof Error ? caught.message : "Could not load your default preferences.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [open]);

  useEffect(() => {
    if (!open || !dirty || !tokenRef.current) return;
    const version = ++saveVersionRef.current;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    setStatus("Saving");
    setError("");
    saveTimerRef.current = setTimeout(() => {
      void saveMyLandlordPreferences(tokenRef.current!, { selections }).then(() => {
        if (version === saveVersionRef.current) {
          setDirty(false);
          setStatus("Saved");
        }
      }).catch((caught: unknown) => {
        if (version === saveVersionRef.current) {
          setDirty(false);
          setStatus("");
          setError(caught instanceof Error ? caught.message : "Could not save your default preferences.");
        }
      });
    }, 200);
  }, [dirty, open, selections]);

  useEffect(() => () => { if (saveTimerRef.current) clearTimeout(saveTimerRef.current); }, []);

  function closeDialog() { onClose(); }
  function dismissFromBackdrop(event: MouseEvent<HTMLDialogElement>) {
    if (event.target !== event.currentTarget) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) closeDialog();
  }

  return (
    <dialog
      ref={dialogRef}
      className="tenant-preferences-dialog landlord-preferences-dialog"
      aria-labelledby="landlord-preferences-title"
      onCancel={(event) => { event.preventDefault(); closeDialog(); }}
      onClose={closeDialog}
      onClick={dismissFromBackdrop}
    >
      {onBack ? <button className="tenant-preferences-dialog__back" type="button" aria-label="Back to Settings" onClick={onBack}><ArrowLeft aria-hidden="true" /></button> : null}
      <button className="tenant-preferences-dialog__close" type="button" aria-label="Close preferences" onClick={closeDialog}><X aria-hidden="true" /></button>
      <div className="tenant-preferences-dialog__content">
        <header className="tenant-preferences-dialog__header">
          <h2 id="landlord-preferences-title">Your Preferences</h2>
          <p>Set your default property preferences. You can adjust them for each listing.</p>
        </header>
        {error ? <p className="tenant-preferences-dialog__load-error" role="alert">{error}</p> : null}
        <div className="tenant-preferences-dialog__groups">
          {preferenceGroups.map((group) => (
            <section className="tenant-preferences-group" key={group.key} aria-labelledby={`landlord-preference-${group.key}`}>
              <div className="tenant-preferences-group__heading"><h3 id={`landlord-preference-${group.key}`}>{group.title}</h3></div>
              <div className="tenant-preferences-group__options">
                {group.options.map((option) => {
                  const selected = (selections[group.key] as string[]).includes(option.value);
                  return (
                    <button
                      className="tenant-preference-option"
                      key={option.value}
                      type="button"
                      disabled={loading || Boolean(error)}
                      aria-label={option.note ? `${option.label}, ${option.note}` : option.label}
                      aria-pressed={selected}
                      onClick={() => {
                        setSelections((current) => {
                        const values = current[group.key] as string[];
                        let next: string[];
                        if (group.multiSelect) {
                          if (option.value === group.exclusiveValue) next = values.includes(option.value) ? [] : [option.value];
                          else {
                            const compatible = values.filter((item) => item !== group.exclusiveValue);
                            next = compatible.includes(option.value) ? compatible.filter((item) => item !== option.value) : [...compatible, option.value];
                          }
                        } else next = values.includes(option.value) ? [] : [option.value];
                        return { ...current, [group.key]: next } as TenantPreferenceSelections;
                        });
                        setDirty(true);
                      }}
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
          <span className="tenant-preferences-dialog__save-status" role="status" aria-live="polite">{loading ? "Loading preferences" : status}</span>
          <AnimatedLinkButton className="tenant-preferences-dialog__done-button" onClick={closeDialog} ariaLabel="Done with preferences">Done</AnimatedLinkButton>
        </footer>
      </div>
    </dialog>
  );
}
