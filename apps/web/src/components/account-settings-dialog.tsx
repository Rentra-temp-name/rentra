"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronRight, ExternalLink, Heart, LifeBuoy, LogOut, Palette, Shield, X } from "lucide-react";
import { AnimatedLinkButton } from "@/components/animated-button";
import "./account-settings-dialog.css";
import { useDialogScrollLock } from "@/lib/use-dialog-scroll-lock";

const accountRows = [
  { label: "Preferences", icon: Heart },
  { label: "Subscription Status", icon: Shield },
  { label: "Theme", icon: Palette },
];

const supportRows = [
  { label: "Help & FAQs", icon: LifeBuoy },
  { label: "Report a Problem", icon: ExternalLink },
  { label: "Privacy Policy", icon: Shield },
  { label: "Terms and Conditions", icon: ExternalLink },
];

export function AccountSettingsDialog({ open, onClose, onOpenPreferences, onLogout, onDeleteAccount }: { open: boolean; onClose: () => void; onOpenPreferences: () => void; onLogout: () => void; onDeleteAccount: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  useDialogScrollLock(open);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className="account-settings-dialog"
      aria-labelledby="account-settings-title"
      onClose={onClose}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div className="account-settings-dialog__content">
        <header className="account-settings-dialog__topbar">
          <h2 id="account-settings-title">Settings</h2>
          <div><button className="account-settings-dialog__close" type="button" aria-label="Close settings" onClick={onClose}><X aria-hidden="true" /></button></div>
        </header>

        <section className="account-settings-dialog__section">
          <h3>Account and Settings</h3>
          <div className="account-settings-dialog__rows">
            {accountRows.map(({ label, icon: Icon }) => <button className="account-settings-dialog__row" type="button" key={label} onClick={label === "Preferences" ? onOpenPreferences : label === "Theme" ? () => setTheme((value) => value === "light" ? "dark" : "light") : undefined}><Icon aria-hidden="true" /><span>{label}</span>{label === "Theme" ? <span className={`account-settings-dialog__theme is-${theme}`} aria-label={`${theme} mode`}><span aria-hidden="true">{theme === "light" ? "☼" : "☾"}</span></span> : <ChevronRight aria-hidden="true" />}</button>)}
          </div>
        </section>

        <section className="account-settings-dialog__section">
          <h3>Support and Legal</h3>
          <div className="account-settings-dialog__rows">
            {supportRows.map(({ label, icon: Icon }) => <button className="account-settings-dialog__row" type="button" key={label}><Icon aria-hidden="true" /><span>{label}</span><ChevronRight aria-hidden="true" /></button>)}
          </div>
        </section>

        <footer className="account-settings-dialog__footer">
          <AnimatedLinkButton className="account-settings-dialog__delete" onClick={onDeleteAccount} ariaLabel="Delete account">Delete Account</AnimatedLinkButton>
          <AnimatedLinkButton className="account-settings-dialog__logout" variant="outline" icon={<LogOut aria-hidden="true" />} onClick={onLogout} ariaLabel="Log out">Log Out</AnimatedLinkButton>
        </footer>
      </div>
    </dialog>
  );
}
