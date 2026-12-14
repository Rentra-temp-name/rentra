"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Bell, Bookmark, Building2, CirclePlus, HeartHandshake, House, LogOut, MapPinSearch, Palette, Settings2, UserRound, type LucideIcon } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { deleteMyProfile } from "@/lib/api";
import { AccountSettingsDialog } from "@/components/account-settings-dialog";
import { TenantPreferencesDialog } from "@/components/tenant-preferences-dialog";
import { LandlordPreferencesDialog } from "@/components/landlord-preferences-dialog";
import type { ActiveRole } from "@/lib/api";
import "./app-shell-overrides.css";

type AppShellProps = {
  children: React.ReactNode;
  signedIn: boolean;
  activeRole: ActiveRole;
};

type NavItem = {
  label: string;
  href: string;
  Icon: LucideIcon;
  matchPrefix?: boolean;
  matchPaths?: string[];
};

export function AppShell({ children, signedIn, activeRole }: AppShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [expanded, setExpanded] = useState(false);
  const [error, setError] = useState("");
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const [accountSettingsOpen, setAccountSettingsOpen] = useState(false);
  const [preferencesFromSettings, setPreferencesFromSettings] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const navItems: NavItem[] = activeRole === "landlord" ? [
    { label: "Home", href: "/app", Icon: House },
    { label: "Your listings", href: "/landlord/listings", Icon: Building2, matchPrefix: true },
    { label: "Add Property", href: "/list", Icon: CirclePlus },
    { label: "Matches", href: "/matches", Icon: HeartHandshake },
  ] : [
    { label: "Home", href: signedIn ? "/app" : "/rent", Icon: House, matchPrefix: true },
    { label: "Map search", href: "/map", Icon: MapPinSearch, matchPrefix: true, matchPaths: signedIn ? ["/rent"] : [] },
    { label: "Saved listings", href: "/saved", Icon: Bookmark, matchPrefix: true },
  ];

  function isActive(item: NavItem) {
    if (!pathname) return false;
    if (pathname === item.href) return true;
    if (item.matchPrefix && pathname.startsWith(`${item.href}/`)) return true;
    return Boolean(item.matchPaths?.some((path) => pathname === path || pathname.startsWith(`${path}/`)));
  }

  async function signOut() {
    setError("");
    const supabase = createSupabaseBrowserClient();
    const { error: signOutError } = await supabase.auth.signOut({ scope: "local" });
    if (signOutError) {
      setError("Could not sign out. Please try again.");
      return;
    }
    router.replace("/login");
    router.refresh();
  }

  async function deleteAccount() {
    const confirmed = window.confirm("Delete your Rentra account? This will start the account deletion process and sign you out.");
    if (!confirmed) return;
    setError("");
    try {
      const supabase = createSupabaseBrowserClient();
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error("No active session");
      await deleteMyProfile(session.access_token);
      await supabase.auth.signOut({ scope: "local" });
      setAccountSettingsOpen(false);
      router.replace("/login");
      router.refresh();
    } catch {
      setError("Could not delete your account. Please try again.");
    }
  }

  return (
    <div
      className="app-shell"
      onClick={(event) => {
        if (profileMenuOpen && !profileMenuRef.current?.contains(event.target as Node)) {
          setProfileMenuOpen(false);
        }
      }}
    >
      <aside className="app-sidebar" data-expanded={expanded} aria-label="Main navigation">
        <button
          className="sidebar-logo sidebar-logo--text"
          type="button"
          onClick={() => setExpanded((value) => !value)}
          aria-label={expanded ? "Collapse sidebar" : "Expand sidebar"}
          aria-expanded={expanded}
          title={expanded ? "Collapse sidebar" : "Expand sidebar"}
        >
          <span aria-hidden="true">{expanded ? "rentra" : "r"}</span>
        </button>
        <nav className="sidebar-nav">
          {navItems.map(({ label, href, Icon, ...item }) => {
            const active = isActive({ label, href, Icon, ...item });
            return (
              <Link
                key={href}
                className={`sidebar-link${active ? " is-active" : ""}`}
                href={href}
                aria-label={label}
                aria-current={active ? "page" : undefined}
                title={!expanded ? label : undefined}
              >
                <Icon
                  className={`sidebar-icon sidebar-icon--${href.slice(1)}`}
                  aria-hidden="true"
                  strokeWidth={1.7}
                />
                <span className="sidebar-link-label" aria-hidden={!expanded}>{label}</span>
              </Link>
            );
          })}
          <Link className={`sidebar-link${pathname === "/notifications" ? " is-active" : ""}`} href="/notifications" aria-label="Notifications" title="Notifications" aria-current={pathname === "/notifications" ? "page" : undefined}>
            <Bell className="sidebar-icon sidebar-icon--notification" aria-hidden="true" strokeWidth={1.4} />
            <span className="sidebar-link-label" aria-hidden={!expanded}>Notifications</span>
          </Link>
        </nav>
        <div
          ref={profileMenuRef}
          className="sidebar-user-wrap"
          data-menu-open={profileMenuOpen}
          onMouseEnter={() => setProfileMenuOpen(true)}
          onMouseLeave={(event) => {
            if (!event.currentTarget.contains(document.activeElement)) setProfileMenuOpen(false);
          }}
          onFocus={() => setProfileMenuOpen(true)}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setProfileMenuOpen(false);
          }}
          onKeyDown={(event) => { if (event.key === "Escape") setProfileMenuOpen(false); }}
        >
          {signedIn ? (
            <>
              <button
                className={`sidebar-link sidebar-user sidebar-user-trigger${pathname === "/account" || pathname.startsWith("/account/") ? " is-active" : ""}`}
                aria-label="Account"
                aria-haspopup="true"
                aria-expanded={profileMenuOpen}
                title={!expanded ? "Account" : undefined}
                type="button"
                onClick={() => setProfileMenuOpen((value) => !value)}
              >
                <UserRound className="sidebar-icon sidebar-icon--account" aria-hidden="true" strokeWidth={1.7} />
                <span className="sidebar-link-label" aria-hidden={!expanded}>Account</span>
              </button>
              <div className="sidebar-logout-popup" aria-label="Account menu">
                <button className="sidebar-logout-btn" type="button" onClick={() => { setProfileMenuOpen(false); setAccountSettingsOpen(true); }}>
                  <Settings2 aria-hidden="true" />
                  Settings
                </button>
                <Link className="sidebar-logout-btn" href="/profile" onClick={() => setProfileMenuOpen(false)}>
                  <UserRound aria-hidden="true" />
                  Profile
                </Link>
                <button
                  className="sidebar-logout-btn"
                  type="button"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    setPreferencesFromSettings(false);
                    setPreferencesOpen(true);
                  }}
                >
                  <Palette aria-hidden="true" />
                  Preferences
                </button>
                <button className="sidebar-logout-btn" type="button" onClick={signOut}>
                  <LogOut aria-hidden="true" />
                  Log out
                </button>
              </div>
            </>
          ) : (
            <Link className={`sidebar-link sidebar-user${pathname === "/login" ? " is-active" : ""}`} href="/login" aria-label="Sign in" aria-current={pathname === "/login" ? "page" : undefined} title={!expanded ? "Sign in" : undefined}>
              <UserRound className="sidebar-icon" aria-hidden="true" strokeWidth={1.7} />
              <span className="sidebar-link-label" aria-hidden={!expanded}>Sign in</span>
            </Link>
          )}
        </div>
      </aside>

      <div className="app-main">
        {error ? <p className="shell-error" role="alert">{error}</p> : null}
        <main className="app-content">{children}</main>
      </div>
      {activeRole === "landlord"
        ? <LandlordPreferencesDialog open={preferencesOpen} onClose={() => setPreferencesOpen(false)} onBack={preferencesFromSettings ? () => { setPreferencesOpen(false); setPreferencesFromSettings(false); setAccountSettingsOpen(true); } : undefined} />
        : <TenantPreferencesDialog open={preferencesOpen} onClose={() => setPreferencesOpen(false)} onBack={preferencesFromSettings ? () => { setPreferencesOpen(false); setPreferencesFromSettings(false); setAccountSettingsOpen(true); } : undefined} />}
      <AccountSettingsDialog open={accountSettingsOpen} onClose={() => setAccountSettingsOpen(false)} onOpenPreferences={() => { setPreferencesFromSettings(true); setAccountSettingsOpen(false); setPreferencesOpen(true); }} onLogout={() => { setAccountSettingsOpen(false); void signOut(); }} onDeleteAccount={() => { void deleteAccount(); }} />
    </div>
  );
}
