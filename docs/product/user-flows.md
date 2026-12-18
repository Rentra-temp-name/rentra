# User Flows and Page Structure

Status: partially decided. Items marked "Open" need a decision.

## Layout

- Public pages (landing, Rent, listing pages, About, Contact): top header.
- After login: the app switches to a sidebar layout, similar to MissLogger.
- Browsing is open to everyone. Login is required only for actions like save, requirements, and listing a property.
- Tenant and landlord are switchable modes for a signed-in user, not stored roles. Switching modes keeps both sides' data.

## Public header

- Rent
- List a property (asks for login)
- About
- Contact
- Log in (or account menu when signed in)

## Landing page (public)

1. Hero with headline and search bar
2. Map section (responsive)
3. Listings preview, with "View all" linking to Rent
4. "Are you a landlord looking to enlist?" CTA
5. Footer

## App after login (persistent sidebar)

The signed-in app keeps the sidebar shell across app pages. Its collapsed state is an icon-only rail; the active page uses the filled treatment for that icon while inactive icons remain outlined. The sidebar also contains Notifications and Account.

- **Home** greets the tenant by first name with a time-of-day greeting and shows:
  - **For You:** fetched from the backend `GET /matches` endpoint. Fully satisfied (“perfect”) matches appear first, followed by score-ranked results in backend order; with no requirements, the backend returns its daily explore feed. Geographic filtering and distance tie-breaking are temporarily paused. If these results do not fill six cards, Home appends other active listings from the public feed in feed order, but only when the ranked request succeeds. Home deduplicates and shows up to six cards without adding Best Match/Match badges or re-ranking. Perfect matches are uncapped in the backend, ranked results are capped at 100, and ranked results include named misses. See [the matching contract](../rentra-v1-backend-handoff.md#5-matching).
  - **Featured:** a wide highlighted rental rendered by `FeaturedCard`, with its own image ratio and dark overlay. It currently reuses API-loaded For You/New Listings candidates; the selection rule still needs a real featured-listing source because the current database/API has no `is_featured` field.
  - **New Listings:** recent rentals with a Browse all link below the cards. The next review should confirm newest-first ordering.
  - **Your Saved Listings:** saved rentals with a Browse all link below the cards.
- **MainCard:** one shared listing-card component is used in For You, New Listings, Your Saved Listings, Map results, and landlord listing views. Its full surface opens `/rent/[listing-slug]`; the bookmark remains a separate save action where enabled. It displays the listing title, rent, point-derived location, bedroom count, bathroom count, size in square feet, first photo, and creation date. The photo area is 4:3 to match the API thumbnail ratio; the card's typography, shadow, padding, and spacing are specified in the design system. Tenant Home uses real listings and honest empty states, not placeholder properties.
- **Explore:** listings shuffled once a day.
- **Saved:** favorited listings.
- **Notifications:** connection activity and changes to saved listings.
- **Map:** `/map` loads every page of the public active-listings feed, shows those properties as pins and `MainCard` results, and filters by title, area, or rent. Selecting a pin focuses the sidebar on that listing and hydrates its full card details; signed-in users can save from the card. The map and landlord pin picker use Leaflet with OpenStreetMap tiles. The enlistment picker shows debounced, Nepal-only Photon suggestions; the landlord must select a suggestion, or click the map to set/fine-tune the pin. Enter never places a pin. A manual map click reverse-geocodes the label through Nominatim; existing saved listing labels are preserved.
- **Landlord Home:** Dashboard listing sections show up to 10 property cards in horizontally scrollable rails. A See all link appears when a section has more than 10 properties and opens `/landlord/listings`. Weekly Insights is currently an empty placeholder. Tomorrow's landlord-side work is tracked in [next work session](../next-work-session.md).
- Landlord items: My listings and Dashboard (shown to landlords).
- **Account.**

### Profile and settings

- `/profile` is the signed-in user's own profile. It shows account identity, live and other landlord properties, and preferences. Properties and Preferences switch within the same profile page.
- `/profile/edit` updates the signed-in user's name, phone, bio, and profile photo. Clearing a phone number retains the existing confirmation/archive behavior.
- `/profile/[profileId]` is a public landlord profile. From a listing's Listed by popup, tenants can open the landlord's full profile and see their name, photo, bio, preference cards with backend-provided match labels, live properties, and other visible non-draft properties.
- Settings is a separate account dialog with Preferences, Theme, Support/Legal, and confirmed logout/account-deletion actions. Account deletion is never sent without a user confirmation.

Tenant Home no longer renders placeholder listing content. The Map page now uses published listing data and Leaflet/OpenStreetMap instead of its prior preview.

Landlord listing states are draft, active, rented, sold_out, unavailable, and archived. Only active, unsuspended listings are public. Listing management is available to the owner through draft creation, versioned edits, publish, status changes, archive, restore before purge, and force-delete of archived listings. Jobs archive eligible inactive listings and purge archived listings after 30 days; suspended listings are locked from owner lifecycle changes and skipped by jobs. When editing answers or numeric details, the client submits the full replacement map.

Public detail and owner detail show the same position-ordered photo array. Owners can upload, delete, and reorder up to 10 photos; suspended and archived listings are locked for photo writes. Photos preserve their original aspect ratio, with fit-and-pad thumbnails.

The listing detail route is `/rent/[listing-slug]` and stays inside the existing persistent app sidebar. It ports the attached Figma screen and fetches public `GET /listings/{id}`, accepting the card URL whose final segment is the listing UUID. The title, rent, bedroom/bathroom/size values, ordered uploaded photos, creation age, public lister name, current role, avatar, contact actions, and structured facts/answers use API data. Google OAuth `picture` metadata is copied into `profiles.avatar_url` at sign-in; if unavailable the UI uses initials from the display name. Onboarding already stores the user's tenant/landlord choice in `profiles.active_role`, which the public listing response returns for active listing owners. Saved location labels are returned by the API; the page shows an OpenStreetMap embed at the listing point. New location labels are captured through the landlord's Leaflet/OSM pin picker using Photon autocomplete and Nominatim reverse lookup after a map click. Bind answer tiles to returned selected `answers`; show only what the landlord entered, including explicit “no” answers. Do not render Figma sample content as real data on real listing routes; synthetic images and sample answer values are restricted to explicit preview URLs. Put `tenant_type` and housing rules under the Preferences display group; this is presentation-only and preserves existing registry keys and matching behavior. The product calls the structured bedrooms/bathrooms/size/property-fact area “Description”; it is not a free-text description field. The current schema has no prose description. Match indicators should appear below their relevant icons and be grouped/labeled as amenities, preferences, or structured listing details. The current match API does not provide a complete per-listing met-check breakdown, so the detail match contract must be added before the UI can show every match; the frontend must not calculate status itself.

The approved target landlord inputs, tenant-side fields, icon pairings, and popup options are recorded in [Listing Detail Field and Icon Review](../design-system/listing-detail-icons.md). The direct-link-only `/icon-review` page is for visual verification and is not linked from navigation. Its 46 SVG icons are bundled in the web app public assets and load from Rentra's own host in production. The forward migration and API support are in the repository but still need to be applied to the configured Supabase database; landlord form input and tenant tile rendering remain follow-up work. See the linked field plan for the exact fields, counts, and API contract.

Users can save or unsave listings. They can connect only to another user's public-visible listing; the tenant's WhatsApp is optional, and a saved number is shared with that listing's owner. The owner can view a connector's name and saved number through the connection profile; the connector can view the landlord's profile only while the landlord has a public-visible connected listing. Connection and saved-listing changes appear in the notifications sidebar; notifications have no phone numbers.

Users can report another user's listing. Admins review reports, resolve them with an optional audit note, and suspend or unsuspend listings. These actions are audited.

Clearing WhatsApp in the profile requires confirmation. Active, non-suspended listings are archived in the same transaction as the clear; if an active suspended listing exists, the clear is blocked. Direct database clears are also blocked while any listing is active. Restoring a listing that was active, and reactivating, require WhatsApp. `PUT /me` with a cleared WhatsApp first returns `WHATSAPP_CLEAR_ARCHIVES_LISTINGS` with the active non-suspended listing count; the client must then send `{confirm:true}` to archive those listings and clear the number.

## Page map

- `/` home (landing)
- `/rent` listings with filters and map toggle
- `/rent/[listing-slug]` single listing (public, indexable)
- `/icon-review` direct-link icon/field review (no sidebar navigation link)
- `/map` map view
- `/list` landlord listing form (login required)
- `/saved` favorites (login required)
- `/app` app home after login (For You, Featured, New Listings, Saved Listings)
- `/account` profile and landlord dashboard (login required)
- `/about`, `/contact` static pages

## Login

- Google sign-in through Supabase.
- Google One Tap: decided to use it. Timing (first visit or only on action) is open.

## Open

- **Explore:** decided. Listings are shuffled once a day.
- **For You before requirements:** users without requirements see a prompt to set them in For You. Set-up flow for that prompt is open.
- **Landing map section:** decided. A static image the team designs and supplies, with a "View on map" button. Replaced by the live map once a provider is chosen.
