"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Bell, Bookmark, Building2, CirclePlus, HeartHandshake, House, LogOut, MapPinSearch, Palette, UserRound, type LucideIcon } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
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
                {active && Icon === House ? (
                  <svg className="sidebar-icon sidebar-icon--house" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path
                      d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"
                      fillRule="evenodd"
                      clipRule="evenodd"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      strokeLinejoin="round"
                    />
                  </svg>
                ) : (
                  <Icon
                    className={`sidebar-icon sidebar-icon--${href.slice(1)}`}
                    aria-hidden="true"
                    strokeWidth={1.7}
                  />
                )}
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
                <Link className="sidebar-logout-btn" href="/account" onClick={() => setProfileMenuOpen(false)}>
                  <UserRound aria-hidden="true" />
                  Account
                </Link>
                <button
                  className="sidebar-logout-btn"
                  type="button"
                  onClick={() => {
                    setProfileMenuOpen(false);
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
            <Link className="sidebar-link sidebar-user" href="/login" aria-label="Sign in" title={!expanded ? "Sign in" : undefined}>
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
        ? <LandlordPreferencesDialog open={preferencesOpen} onClose={() => setPreferencesOpen(false)} />
        : <TenantPreferencesDialog open={preferencesOpen} onClose={() => setPreferencesOpen(false)} />}
    </div>
  );
}
