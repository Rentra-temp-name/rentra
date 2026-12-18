# System Overview

Status: current V1 decisions follow [`rentra-v1-backend-handoff.md`](../rentra-v1-backend-handoff.md).

## Components

- **Frontend (`apps/web`):** Next.js on Cloudflare Workers with OpenNext; Vercel is a later move.
- **Backend (`apps/api`):** FastAPI in Docker. Its hosting provider is still undecided.
- **Database and auth:** Supabase Postgres and Supabase Auth (Google OAuth).
- **Photo storage:** Supabase Storage; uploads go through the API. Public detail and owner detail return the same position-ordered photo array (`id`, `position`, `width`, `height`, `original_url`, `thumb_url`). The API re-encodes originals and creates fixed 400×300 fit-and-pad thumbnails.
- **Tenant home cards:** `MainCard` is shared by For You, New Listings, Your Saved Listings, and Map results. It reads title, rent, point, creation date, numeric listing values, and photos from API listing responses; bedroom, bathroom, and size values are hydrated from `numeric`. Size is square feet. The 4:3 card photo area matches the API thumbnail, so the complete fit-and-pad photo is displayed at the card's intended ratio. Placeholder content was removed from tenant Home; Map now uses the public listings feed.
- **Featured home card:** `FeaturedCard` renders one selected listing's title, point-derived location, bedroom/bathroom counts, rent, and first image with the existing dark overlay. It receives an API-loaded listing from `TenantHome` and does not issue its own request. The featured selection source is still undecided; no `is_featured` database field or endpoint exists.
- **Listing detail:** `/rent/[listing-slug]` uses one reusable Figma composition inside `AppShell`. Its fixed structure is summary, Description (six mandatory numeric facts first), submitted Amenities, submitted Preferences, real pin map/locality, then Neighborhood (currently commented out). The page reads the public listing-detail API response for title, rent, ordered storage photos, numeric facts, selected answers, floor/rooftop/Extras fields, public lister profile/avatar/role, creation date, and coordinates. Saved locality labels are returned as stored; when absent, the UI falls back to the exact coordinates. The page embeds OpenStreetMap at the returned coordinates. Preview-only URLs retain synthetic sample content. The detail target and profile bio/avatar schema migrations are applied to Supabase. Listing-level match badges still need complete per-listing backend results; the frontend must not infer them.
- **Profiles and Settings:** `/profile` reads the signed-in user's data and listings; `/profile/edit` updates name, phone, bio, and avatar. `/profile/[profileId]` is a public landlord profile with profile preferences/match labels and visible non-draft properties, and is linked from the listing's Listed by popup. Settings contains the account preferences/theme controls and confirmed logout/account deletion actions. Public profile fields and uploaded avatars are limited to profiles with an active, unsuspended listing.
- **Saved listings:** the Saved page uses real saved-listing data and the existing save/unsave API, with an optimistic bookmark update. Save API latency measurement remains a follow-up.
- **Email:** Resend for transactional email.
- **Map:** `/map` uses Leaflet/OpenStreetMap tiles with the public listings feed. The landlord enlistment picker uses Photon autocomplete suggestions restricted to Nepal; a landlord must select a suggestion to set the search pin, and Enter never places it. Clicking the map still fine-tunes the exact pin and triggers Nominatim reverse lookup for the saved locality. Google Maps JavaScript and Geocoding APIs have been removed from application code/configuration. OSM attribution is shown in both maps; public Photon is throttled for low-volume use and has no availability guarantee.

## Database boundary

Application tables are in the `app` schema, which is not exposed through PostgREST. `anon` and `authenticated` have no privileges on that schema. The API connects as `rentra_api`, a login role without `BYPASSRLS` and without ownership of application tables. Each request transaction sets `app.user_id`; RLS enforces ownership and public listing visibility, while owner-scoped API queries also include an owner predicate.

The API uses the Supabase transaction pooler. The service role key is reserved for the Auth admin API and Storage API; it is not used for database queries.

## Request flow

1. Visitors browse public pages and publicly visible listings without signing in.
2. Listing reads go through the FastAPI backend. A listing is public only when active and not suspended; public listing details include its point, contact phone, ordered photos, numeric values, and selected answer labels as decided in the handoff.
3. Authenticated writes use the caller's profile identity. Owner listing routes create drafts, apply versioned edits, and call the database lifecycle functions; PATCH answer/numeric maps replace their full sets, answer keys are option labels, and point input uses `lat`/`lng`. Owners can upload, delete, and reorder up to 10 photos; photo writes are locked for suspended and archived listings. Owner predicates and row-level security provide defense in depth.
4. Users can save listings, connect to another user's public listing, and read their own connections and notifications. Connecting does not require a tenant WhatsApp number; a saved number is shared with that listing's owner. Connection-scoped profile reads expose current contact details only under the handoff's connection rules.
5. Users can report another user's listing. Admins can suspend or unsuspend listings and resolve reports; actions are audited. Saved-listing notifications are generated when rent changes or public visibility flips.
6. A contact action opens a WhatsApp link; Rentra does not provide in-app chat (future feature).

Listing lifecycle states are draft, active, rented, sold_out, unavailable, and archived. Only active, unsuspended listings are public. Owners can publish, change status, archive, restore before purge, or force-delete an archived listing; jobs archive eligible inactive listings and purge archived listings after 30 days. Suspended listings are locked from owner lifecycle changes and skipped by jobs.

Clearing WhatsApp through the profile API requires confirmation. In the same transaction, the API archives the owner's active, non-suspended listings before clearing it; an active suspended listing blocks the operation. A database trigger blocks direct clears while any listing remains active. Restoring a listing that was active, and reactivating, require WhatsApp. `PUT /me` with a cleared WhatsApp first returns `WHATSAPP_CLEAR_ARCHIVES_LISTINGS` with the active non-suspended listing count; the client must then send `{confirm:true}` to archive those listings and clear the number.

Matching and ranking belong in the backend domain/SQL layer. See handoff section 5 for scoring, caps, misses, and the explore feed. Secrets are provided through environment variables and are never logged or committed.
