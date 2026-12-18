# Rentra Design System

Status: implementation reference for the current app UI; broader brand decisions still need input from Kritagya. Values below reflect the existing CSS tokens and implemented home/sidebar styles, not additional inferred brand rules.

## Colors

- Primary: `--color-primary` `#2275D8`
- Secondary: TBD
- Accent: TBD
- Background: `--color-background` `#F7F7F7`
- Surface: `--color-surface` `#FFFFFF`
- Text primary: `--color-text` `#2B2B2B`
- Text secondary: `--color-muted` `#7A7A7A`
- Success: TBD
- Error: `--color-error` `#D6453D`
- Warning: TBD

## Typography

- Font family (headings): IBM Plex Sans for the app home headings
- Font family (body): IBM Plex Sans (`--font-ui`)
- Type scale: Home greeting 32px/500; supporting text 16px/400; section headings 28px/500
- Line heights: Home greeting, supporting text, and section headings use 100%; letter spacing 0
- Font weights: Home heading 500; supporting text 400

## Spacing

- Base unit: TBD
- Scale: The home currently uses 10px between greeting and subtitle, 100px from welcome block to sections, 30px between section title/cards/Browse all, 150px between sections, and 50px between listing cards. These are page-specific values, not a global spacing scale.

## Radius and elevation

- Border radius: TBD
- Shadows: TBD

## Breakpoints

- Mobile: TBD
- Tablet: TBD
- Desktop: TBD

## Components

- Buttons: Rentra's universal button system is defined by the Call/Message pair in section 1 of the listing detail page. Every clickable button/action uses one of these two visual variants and the same width-only hover/press animation. Text and icon are content and may change or be omitted; the button treatment does not.
  - **Primary:** solid Rentra blue (`#2275D8`) background with white label/icon.
  - **Secondary:** transparent background with a 2px Rentra-blue stroke and blue label/icon.
  - **Canonical section 1 size:** 154 × 50.769px, 20px radius, 16px Inter Bold label, 10px icon/label gap. Keep this size where the layout uses the section 1 button size; any responsive/context sizing must retain the same primary/secondary treatment and animation.
  - **Animation:** on hover, only the background width expands smoothly to 106% (`left: -3%`); while pressed, only the background narrows to 98% (`left: 1%`). The button box, height, position, icon, and label stay fixed. Animate `left` and `width` on the background layer; do not scale or translate the button/background, or animate `height`, `top`, or `bottom`.
  - **Implementation:** use the shared `AnimatedLinkButton` / `.tenant-button` styles. Both the section 1 pair and the bottom Call/Message pair use the section 1 appearance and shared width-only effect.
  - **Non-negotiable reuse rule:** every primary or secondary action uses the exact shared `AnimatedLinkButton` component. Do not write one-off button markup or override its visual treatment with page-specific button styles. Local classes may position the shared button in its layout; any actual size or treatment change must be made once in the shared component/style and then reused everywhere. A new screen's primary action uses `AnimatedLinkButton` with its default primary variant unless the design calls for the shared outline variant.
- Inputs and form fields: TBD
- Cards (listing card, dashboard card): `MainCard` is reused for For You, New Listings, and Your Saved Listings.
  - Geometry: at most 372px wide; photo area 4:3 (279px tall at 372px wide), matching the API's 400×300 4:3 thumbnail. The photo uses `object-fit: cover`; matching ratios preserve the full padded thumbnail. The card has a 30px radius and `0 2px 7.5px rgba(104, 104, 104, .08)` shadow.
  - Spacing: body padding `20px 25px 20px 20px`, body/footer gap 20px, detail gap 10px, grid gap 50px, section content gap 30px, and section-to-section gap 150px. The 36×36 bookmark sits 10px from the card body's top and 11px from its right edge, so it follows the image height.
  - Type: title and rent use IBM Plex Sans 16px/500; location uses IBM Plex Sans 14px; specs use Segoe UI 14px/600; Active uses Inter 12px/500; posted age uses IBM Plex Sans 16px.
  - Hover: listing cards and Featured card keep their resting shadows and get a subtle increase in shadow opacity on hover. Do not scale or shift the cards.
  - `FeaturedCard` is separate, at most 903px wide with a current 903:579 aspect ratio and a dark `rgba(34, 32, 32, .5)` overlay. This ratio is intentionally independent and may be changed later. Home Browse all links are below their section content and left aligned.
- Navigation and header: Persistent signed-in sidebar. Collapsed rail is 72px wide; 23px Lucide icon boxes have 24px horizontal margins and a 7px optical correction so the visible icons align with the centered `r` mark. Active icons use a filled treatment while inactive icons stay outlined. Home greeting is time-of-day plus the user's first name.
- Empty states and loading states: TBD
- Listing detail: the attached Figma Make screen is ported with its 1230px desktop content frame, 624.867×418 gallery, 30px photo radius, original IBM Plex Sans styles, map artwork, and CTA layout. The handoff sidebar is omitted; the existing `AppShell` sidebar remains. At narrower widths, the photo/summary columns stack. The preview has reusable photo-gallery and Description/Amenities/Preferences components; exact section spacing and controls are in the [components notebook](listing-detail-components-notebook.md).
- Listing-detail data presentation: group `tenant_type` and housing rules under Preferences without changing registry keys or backend matching. The “Description” section means structured listing facts, not free-text prose. Render actual landlord-entered answers only; preserve explicit negative answers and show an empty/zero state when there are no amenity values. Match status belongs beneath the relevant icon and is labeled/grouped as amenities, preferences, or structured listing details; consume backend results rather than calculating in the UI. The lister label uses the profile's current `active_role`, already saved during onboarding. Google OAuth `picture` metadata is persisted as `avatar_url`; show initials derived from the name when no photo exists. Per-listing matched checks still require a dedicated API contract.

## Map search reference screen

- `/map` uses the persistent `AppShell` sidebar and the shared `MainCard` component for each result; it does not recreate the listing-card design.
- The desktop layout has a 1256px-wide workspace: an 823×635 map viewport, 61px gap, and 372px result cards. The results column is independently scrollable and capped to the map's 635px height. On narrow screens, the map and scrollable results stack.
- `/map` keeps the reviewed two-column layout and shared `MainCard`, now on Leaflet with OpenStreetMap raster tiles. It loads every page from the public `/listings` feed, places a pin at each returned exact point, and shows every public listing in the sidebar. It hydrates card details in the background with four concurrent requests so real photos replace loading shimmer without requiring a pin click. Selecting a pin filters the sidebar to that listing; selecting it again restores the list. Search filters real title, area, and rent values, and signed-in bookmark actions use the existing save API. The map does not need a Google key or static map preview.
- The landlord location picker uses the same Leaflet/OSM tiles. Its dark search field shows debounced Photon autocomplete suggestions restricted to Nepal; only tapping a suggestion sets the map pin, and Enter does not place a pin. A map click remains available to fine-tune the exact point, then triggers a Nominatim reverse lookup for the locality. Preserve OSM attribution. The public Photon demo endpoint is throttled to at most one suggestion request per second for this low-volume temporary setup; it offers no availability guarantee. Existing saved location labels are used as-is. The listing detail remains an OpenStreetMap embed at the API point.

The approved listing-detail field plan and icon map are in [listing-detail-icons.md](listing-detail-icons.md). Its 46 selected SVGs are bundled in `apps/web/public/icons/listing-detail/`; `/icon-review` is a direct-link-only review page inside the existing `AppShell`, not a navigation item. The listing detail, profile/avatar, and incomplete-draft migrations and API wiring are in place. Landlord enlistment is complete and approved; the review page uses a tenant-facing preview with an explicit Edit mode. A reported 1–2 minute listing/publish delay is a high-priority performance follow-up. Landlord Home listing rows now scroll horizontally, show at most 10 cards, and link to `/landlord/listings` when more are available.

## Motion

- Button hover/press uses the shared width-only background motion above, with a 300ms ease-out transition. Button content and dimensions do not move. See [BUG DOC](../BUG%20DOC.md) for the recorded vertical-edge glitch and its fix.
- Other transitions and durations: TBD

## Rules

- Home colors use the existing background/text/muted/surface tokens above; no new palette is introduced for the dashboard.
- All clickable button actions use the universal Primary or Secondary button treatment above; icons and labels may vary, but do not create a separate button animation or move button content.
- Reuse the exact `AnimatedLinkButton` component for every action across the app. Never build or restyle a page-specific primary button; fix the shared component once if its standard needs to change.
- Featured card is 903×579px on desktop, with details inset 65px from the left and bottom. Browse all sits below each section's cards and is left aligned.
