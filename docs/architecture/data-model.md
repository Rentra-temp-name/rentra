# Data Model

Status: current V1 database scope follows [`rentra-v1-backend-handoff.md`](../rentra-v1-backend-handoff.md), which is authoritative over earlier drafts.

All application tables live in the private `app` schema. PostgREST does not expose it. Row Level Security (RLS) is enabled for each table, and `rentra_api` receives explicit table grants. The API sets `app.user_id` inside each request transaction and includes the owner in owner-scoped queries.

## Profiles and locations

### `app.profiles`

- `id` — primary key and foreign key to `auth.users(id)`, `ON DELETE CASCADE`
- `display_name`, `whatsapp`, `active_role`, `avatar_url`, `avatar_path`, `bio`, `deletion_requested_at`, `created_at`
- `active_role` is selected during onboarding as `tenant` or `landlord` and stored here; it is a switchable UI mode, not authorization.
- `avatar_url` stores the Google OAuth `picture` metadata URL when it is HTTPS on `googleusercontent.com`; otherwise it is null. The detail page falls back to initials from `display_name`.
- `avatar_path` stores an owner-uploaded image in the public `profile-avatars` Storage bucket; uploaded objects are constrained to a profile-owned UUID filename and normalized JPEG/PNG/WebP files. `bio` is optional and limited to 500 characters. Both fields are editable through the profile UI and authenticated profile API.
- WhatsApp is stored in normalized Nepal E.164 form.
- Clearing WhatsApp through `PUT /me` requires confirmation and archives the owner's active, non-suspended listings. A suspended active listing prevents clearing; a profile trigger also blocks direct clearing while any active listing exists. Restoring a listing that was active, and reactivating, require WhatsApp.

### `app.tenant_preferences`

- One row per profile, keyed by `user_id` and deleted with the profile.
- Stores the tenant preferences dialog's selected option keys in a private JSONB object and records `updated_at`.
- Access is through authenticated `GET/PUT /me/preferences`; the API validates the known groups/options and single-select/exclusive rules. RLS scopes reads and writes to the authenticated profile.
- This saved profile data is separate from `app.requirements`, so changing dialog choices cannot erase numeric or must/nice matching requirements. Public landlord profile views compare these saved tenant choices with the landlord's default preferences for display; the comparison does not change `/matches` scoring.

Public profile fields (`display_name`, `whatsapp`, `active_role`, `avatar_url`, `avatar_path`, `bio`) are returned only if the profile owns a listing with `status = 'active'` and `suspended_at IS NULL`. The public profile API also returns landlord preferences and aggregate listing counts; `/profiles/{profile_id}/listings` returns only non-draft, non-suspended public profile cards. Public property photos and profile avatars are served from their respective public Storage buckets.
`app.get_connected_profile(p_other_id)` also exposes a profile through an existing connection: a listing owner can read the connector's profile regardless of listing status; a connector can read the owner only while that owner has a publicly visible connected listing. WhatsApp is read live and is null when not saved.

### `app.tenant_locations`

The tenant search point is rounded to a coarse grid before storage (never the exact location) and stored as a point plus radius, default 30 km, which the tenant can adjust. A listing's point must fall inside the search circle.

## Registry

- `app.attributes`: `id`, `key`, `type`, `pick_rule`, `is_active`, `required_at_publish`
- `app.attribute_options`: `id`, `attribute_id`, `label`, `sort_order`, `is_exclusive`, `is_active`
- `app.numeric_fields`: `key`, `unit`, `is_active`

Registry values are owner-managed and are not writable by landlords or `rentra_api`.
`western_commodes` and `indian_squat_toilets` are retired inactive numeric fields; their listing and requirement references were removed.

The registry catalog below preserves the original V1 seed for reference. The approved listing-detail field/input plan and target registry changes are documented separately in [Listing Detail Field and Icon Review](../design-system/listing-detail-icons.md); the user applied its forward migration to Supabase on 2026-11-19. The configured Supabase profile schema was aligned on 2026-12-11 by migration `20261211100000_profile_bio_and_avatar.sql`.

## Listings

### `app.listings`

- `id` — UUID primary key
- `owner_id` — profile foreign key, `ON DELETE CASCADE`
- `title`
- `rent_amount` — `numeric(12,2)`, strictly positive; rent is stored here, not in `listing_numeric`
- `point` — `geography(Point, 4326)`, checked for NaN and within the Nepal bounding box
- `status` — `draft`, `active`, `rented`, `sold_out`, `unavailable`, or `archived`
- `archived_from_status`, `archived_at`, `status_changed_at`
- `suspended_at`, `suspended_by`, `suspended_reason`
- `version`, `created_at`, `updated_at`

There is no free-text description field. The detail-page “Description” section is a UI label for structured listing facts such as bedroom/bathroom counts and size. Location matching uses the listing point and the tenant search point/radius. A listing is public only while active and not suspended. Owners can read their own listings at every status and can write only their own through the versioned owner listing routes; submitted answer and numeric maps replace the full sets, and answer option keys are registry option labels. Point input uses `lat`/`lng`.

Detail-page display grouping is not persisted: `tenant_type` stays the same registry attribute and matching key, but is presented under Preferences alongside housing rules. Property facts and amenities remain in their own display group. The detail UI shows submitted answers only, including an explicit negative answer when selected; unanswered optional values are not fabricated. If no amenity values are present, show an empty state/zero count.

`profiles.active_role` remains the user's switchable tenant/landlord UI mode, selected during onboarding and already stored in the database. The detail page shows that current profile value as the lister role; do not create a separate listing role. The public profile function returns it with display name, phone, and `avatar_url` for active listing owners only. Google OAuth `picture` metadata is persisted as `avatar_url`; when absent, the UI derives initials from `display_name`.
`size_value` is stored in square feet only; `app.listings` has no `size_unit` column.

The applied target migration adds optional `listings.extras_text`, `app.listing_floor_positions` for ordered unique floor numbers (0 is ground), and `app.listing_rooftop_access` for open/restricted mode and restricted-access conditions. Owner PATCH and listing-detail responses include these values. The migration retains retired registry/answer history and archives affected tenant requirements before changing matching choices; details and migration semantics are in the [field/icon plan](../design-system/listing-detail-icons.md).

### Listing children

- `app.listing_answers(listing_id, attribute_id, option_id)` — composite primary key; listing deletion cascades, registry references are restricted.
- `app.listing_numeric(listing_id, field, value)` — composite primary key; `field` references `app.numeric_fields(key)`. `rent_amount` is excluded because it belongs on the listing.
- `app.listing_photos(id, listing_id, storage_path, thumb_path, width, height, position)` — `thumb_path` is NOT NULL; width and height are NOT NULL and positive; position is NOT NULL and constrained to 1–10 by `listing_photos_position_check`; `listing_photos_listing_position_key` is unique per listing and DEFERRABLE INITIALLY DEFERRED. Listing deletion cascades.

Publicly visible listings' answers, numeric values, and photo metadata are readable. Otherwise, children are owner-readable and writable. Child insert, update, and delete operations increment the parent listing's `version`.

## Listing indexes

- Partial `listings(rent_amount)` index where status is active and `suspended_at IS NULL`
- Partial GiST index on `point` where status is active and `suspended_at IS NULL`
- `listing_answers(attribute_id, option_id, listing_id)`
- `listings(owner_id, status)`
- `listings(status, status_changed_at)`
- Partial `listings(archived_at)` where status is archived
- Child-side indexes for foreign keys

GiST was NOT selected by the planner at 20k listings locally (status index preferred). Speed targets met without it. Revisit in staging.

## Other application tables

- `app.requirements` stores one row per selected attribute option with `importance` (`must` or `nice`) and the attribute's `pick_rule`; multi-choice selections are separate rows. `app.requirement_numeric` stores one value and importance per user and numeric field. The API replaces both sets together and accepts active registry fields only.
- `app.connections(user_id, listing_id)` is unique per user/listing. `app.notifications` stores typed sidebar events with nullable listing and other-user references; read-time joins produce the display fields, and deleted references render as null.
- `app.saved_listings(user_id, listing_id)` has a composite primary key.
- `app.reports` stores listing snapshots and an open/resolved state; reporter and listing deletion do not erase the snapshot.
- `app.admins`, `app.admin_actions`, and `app.legal_access_log` support admin authorization and auditing. `app.job_runs` and `app.storage_deletions` support jobs and storage cleanup.

## Requirements and matching

Each selected option is scored as a separate check, including each multi-choice must; an exclusive listing answer satisfies every pick for that attribute. Numeric matching uses rent as the tenant's maximum and bedrooms, bathrooms, `size_value` (sq ft), and `max_people` as tenant minimums. Score is must rows met / must rows total; with no musts, the score uses nice rows. Every must met is perfect and uncapped; ranked results are capped at 100. Geographic filtering is temporarily paused for For You. Ordering is score desc, nices met desc (only when musts exist), rent asc, created_at desc, id; distance is not used. Every ranked result names its misses. With no requirements, matching returns the daily md5 explore feed, keyset paginated, with a nudge flag.
