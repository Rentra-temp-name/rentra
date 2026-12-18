# Things to Do After Setting Everything Up

## Purpose

Use this checklist after the real Supabase project, API, Storage bucket, and frontend environment are connected, and separate real tenant and landlord accounts are available. The goal is to verify that a landlord's published listing reaches the tenant's home through backend matching, with the existing card design intact.

## Current implementation status — 2026-12-18

The tenant Home uses API-backed listings and honest empty states; its old synthetic listing records were removed. The Map page uses Leaflet/OpenStreetMap and the public active-listing feed. Listing detail, profile, landlord listing creation, drafts, photos, preferences, and publishing are wired to the API/Supabase flow. The user has approved the full landlord enlistment redesign. Treat the older “After setup” cells below as historical verification notes where they conflict with current implementation.

**High-priority open issue:** the user reports that listing/publishing takes around 1–2 minutes. Measure total perceived time and separately profile photo uploads, API requests, database writes, and sequential work before optimizing.

## Home components and what needs wiring

| Component or data source | Current state | After setup |
| --- | --- | --- |
| `TenantHome` (`apps/web/src/components/tenant-home.tsx`) | Requests `/matches?page_size=6`, `/listings?page_size=6`, and `/me/saved?page_size=6`. It displays at most six For You cards; under requirements the matches API can return all perfect matches plus up to 100 ranked matches, while `page_size` limits the no-requirements explore feed. | Verify these requests with the live API and real user accounts; keep matching/ranking in the backend. |
| `MainCard` (`apps/web/src/components/main-card.tsx`) | Built as the shared listing card used by For You, New Listings, and Your Saved Listings. The full card opens the detail route; the bookmark stays a separate save action. Its CSS supplies the typography, image treatment, shadow, padding, bookmark position, and spacing. | Keep and populate it with API listing data. Do not recreate the card separately for each section. If its design changes, update this shared component and its shared CSS. |
| `ListingSection` in `tenant-home.tsx` | Renders the three home sections, loading skeletons, honest empty states, and Browse all links using API results. | Keep matching in the backend; confirm New Listings is newest-first in the next review. |
| Former `previewListings()` and `featuredPreview` | Removed from tenant Home; these were old hard-coded layout records. Explicit preview-only detail routes remain separate. | No action. Do not restore synthetic Home listings as real inventory. |
| `getCardDetails()` in `tenant-home.tsx` | Hydrates the summary rows with `GET /listings/{id}` to get numeric values and ordered photos. If this detail request fails, it currently silently falls back to the summary row, which may lack numeric values or photos. | Confirm that the live API response includes the fields below and that hydration succeeds for For You, New Listings, and Saved. Before launch, decide whether detail failures should show a retry/error state instead of a partial card. Consider a combined response later if per-card detail requests become a performance issue. |
| `FeaturedSection` in `tenant-home.tsx` | Owns the Featured heading, slide selection/dots, loading state, and Browse all link. It displays only API listings marked `is_featured`; otherwise it shows an honest empty state. | Choose a true featured-listing source before launch; the database/API currently has no `is_featured` field or featured-selection endpoint. |
| `FeaturedCard` (`apps/web/src/components/featured-card.tsx`) | Reusable wide-card presentation. Receives one selected listing from `FeaturedSection`; it makes no API call itself and renders only title, point-derived location, bedroom/bathroom counts, rent, and the first image. | Keep it wired to the selected API-fed listing. It has its own independent image ratio and dark overlay; tune its ratio later without changing `MainCard`. |
| Listing detail (`apps/web/src/components/listing-detail.tsx`, `figma-listing-detail.tsx`) | Reusable Figma composition inside persistent `AppShell`; reads the real public detail endpoint for photos, facts, answers, public profile, date, and point. The API returns a saved locality label when present; the page embeds an OpenStreetMap map at the listing pin. Neighborhood JSX is commented out. Only explicit `*-preview` routes contain synthetic data and placeholder match/conflict labels. | The profile/avatar and listing-detail migrations were applied to Supabase. Verify authenticated `/me` and listing detail with a published listing. Keep Description's six top numeric values mandatory with `0` fallback; show optional facts only when entered. Show only landlord-submitted amenities/preferences. Still implement landlord confirmation of profile-default preferences with Save for this listing vs Save as profile default, and a per-listing backend match-check contract. Never compute match status in the frontend. Neighborhood is deferred.
| `ListingSkeleton` in `tenant-home.tsx` | Loading placeholder for regular cards. | Keep its 4:3 photo shape aligned with `MainCard`. |

## Listing detail icon review and next implementation

The approved field plan and selected icon IDs are in [Listing Detail Field and Icon Review](design-system/listing-detail-icons.md). The direct-link-only `/icon-review` page has no navigation entry; it previews tenant-side pairings and landlord popup choices without saving values or calling the API. Its 46 SVG assets are bundled under `apps/web/public/icons/listing-detail/`, so the deployed app serves them from Rentra's origin.

The user applied the listing-detail and profile migrations in Supabase; owner/public API fields and the landlord form are in place. Continue real-account verification as needed. Per-listing match results must come from the backend; the UI must never calculate match status. Listing detail uses the saved locality label and an OpenStreetMap embed. The `/map` page and enlistment pin picker use Leaflet/OpenStreetMap; the enlistment picker uses Photon autocomplete suggestions and Nominatim reverse lookup after a map pin. The final landlord review page mirrors tenant-facing listing detail and its popup editors update the listing draft; save/publish actions persist through the API. Neighborhood remains deferred and commented out.

## For You matching and API flow

1. `TenantHome` requests `GET /matches?page_size=6` with the signed-in tenant's access token. This request reaches FastAPI; the browser does not query Supabase or calculate match scores.
2. The backend applies the matching contract in [handoff section 5](rentra-v1-backend-handoff.md#5-matching): only active, unsuspended, non-owner listings are currently eligible; geographic filtering is paused. It evaluates the tenant's current must/nice requirements and returns `{perfect, ranked: [{listing, misses}], explore, nudge, explore_listings, next_cursor}`. Without requirements, the rows are the daily `explore_listings` feed.
3. Preserve the backend's order: perfect listings first in returned order, followed by each ranked item's `listing` in returned order; use `explore_listings` for the no-requirements explore response. If fewer than six match/explore rows are returned, append other active public-feed listings in feed order to fill the Home preview. Do not re-score or sort the match results in the frontend. Home deduplicates by listing ID and shows at most six cards. The backend's perfect matches are uncapped and ranked matches are capped at 100, but this Home preview still renders only six.
4. For each visible match, `getCardDetails()` calls `GET /listings/{id}` to hydrate `numeric` values and ordered photo URLs. The client maps `numeric.bedrooms`, `numeric.bathrooms_total`, and `numeric.size_value` to the card's display fields.
5. `MainCard` only formats and displays the returned listing. It must not decide eligibility, calculate scores, or reorder the results. Backend miss reasons remain part of the match response but are not currently displayed on the home card. The home currently ignores `nudge` and `next_cursor`; if the no-requirements prompt or additional pages are wired later, use those response fields and keep backend ordering.

New Listings and Saved use their own list endpoints, then the same detail hydration and `MainCard`; they do not run tenant matching. Featured currently reuses the API-loaded For You/New Listings candidates, so there is no separate Featured request. `FeaturedCard` reads only the fields it presents from the selected candidate. If Featured later needs independent selection, add a deliberate backend source/API contract rather than making the card query Supabase or picking arbitrary records.

## MainCard data mapping

The component should display values from the landlord's listing record and its linked records:

| Card display | API/database source |
| --- | --- |
| Title | `listings.title` / API `title` |
| Rent | `listings.rent_amount` / API `rent_amount` (NPR per month) |
| Bedrooms | `listing_numeric` row with field `bedrooms`, returned in API `numeric.bedrooms` |
| Bathrooms | `listing_numeric` row with field `bathrooms_total`, returned in API `numeric.bathrooms_total` |
| Size | `listing_numeric` row with field `size_value`, returned in API `numeric.size_value`; input and display are square feet only |
| Location | `listings.point` / API `point`; the current card formats the coordinates for display. A named neighborhood is not currently stored or returned. |
| Created date | `listings.created_at` / API `created_at`; the card formats it as a posted-age label |
| Photo | First position-ordered `listing_photos` item from API `photos`; use its `thumb_url`, with `original_url` as fallback |

The card also uses listing ID for its detail link and the saved-listings response for the bookmark state. Public listing endpoints already filter to active, unsuspended listings, so the card's Active indicator follows that visibility rule.

## Verify with real tenant and landlord accounts

1. Finish real Supabase setup from the [backend handoff](rentra-v1-backend-handoff.md): apply migrations, configure the `rentra_api` pooler credentials, create the public `listing-photos` bucket, configure Google OAuth with profile access (`userinfo.profile`) enabled so Google can return a picture, and set the API and web environment variables.
2. Create two separate accounts: one landlord account and one tenant account. The tenant and landlord modes on one profile are UI modes; matching should be checked across different users because users do not match their own listings.
3. As the landlord, set the required profile contact information, create a listing, enter its title, rent, point, bedroom count, bathroom count, and size in square feet, upload a photo, complete required answers, and publish it.
4. Check `GET /listings/{id}` for the published listing. Confirm `title`, `rent_amount`, `point`, `created_at`, `numeric.bedrooms`, `numeric.bathrooms_total`, `numeric.size_value`, ordered `photos`, and `answers` agree with the landlord's entries. Confirm answer tiles show only submitted values and that no-amenity listings show a zero/empty state. Open the listing card and check its detail page contact actions and visible fields against the same response. Before relying on public lister role, verify the detail response returns the profile's current `active_role`; before showing a photo, verify an avatar source and initials fallback.
5. As the tenant, save a search point/radius and requirements that the test listing satisfies. Check `GET /matches` and verify the backend's eligible IDs and order. Then confirm For You keeps that order, shows at most six cards, and `MainCard` displays the actual values and image.
6. Check New Listings, save the listing, and confirm it appears in Your Saved Listings. Verify that removing the save removes it from that section.
7. Check a no-match tenant and an empty saved list. Confirm the production empty-state decision and that test preview data is not shown as a real listing.
8. Decide and verify the Featured selection rule separately; it is not currently represented in the database.
9. Before enabling detail-page match indicators, define and verify the per-listing match endpoint/response. It must return matched and missed checks for the signed-in tenant, grouped for display; the frontend must not recalculate matching.

## Locked card geometry

- Regular card width: at most 372px.
- Photo area: 4:3; 279px tall at 372px width. The loading skeleton uses the same ratio.
- The API makes 400×300 4:3 fit-and-pad thumbnails. The card displays the thumbnail in the matching 4:3 area.
- Existing card radius, shadow, fonts, internal padding, bookmark placement, 50px card gap, 30px section content gap, and 150px section gap are recorded in the [design system](design-system/README.md).
- `MainCard` is a shared component: maintain the styling in one place so a design adjustment applies consistently across all three listing sections.
- `FeaturedCard` has its own current 903:579 image ratio and dark overlay; both are independent of `MainCard` and may be tuned later.
