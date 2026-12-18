# Listing detail components notebook

This notebook records the approved reusable component behavior for every listing detail page and its placeholder preview. The first photo/listing summary remains in the supplied Figma layout. Neighborhood is temporarily commented out in the current page and will be designed/implemented later.

## Photo gallery

- Keep the existing property photo area, the **See all** control, and the enlarge control at the top of the image.
- The **See all** control is text only; it has no photos/library glyph. The enlarge control uses an 18px expand icon. Both controls have matching heights: 42px on desktop and 36px on mobile. The enlarge button resets global button padding so the icon is not squeezed.
- Show one pagination dot per ordered photo; the active dot marks the current photo. Tapping dots or the left/right arrows changes the active photo. Hide the arrows when there is only one photo.
- Tapping the active photo, See all, or Enlarge opens the same full gallery, initially on the selected photo. While open, lock page scrolling; Escape closes it and arrow keys change photos. Do not blur the page behind the viewer.
- Keep See all and Enlarge in the same position in the normal gallery.
- Use the image URLs returned in the ordered `photos` array. The preview fallback uses the existing sample property image.

## Listing summary and lister

- Preserve the existing title, location, rent, and remaining first-section layout.
- Keep the “Listed by” card layout and change its typography to IBM Plex Sans with lighter weights.
- Keep the Listed by card's existing shadow and smoothly make it slightly stronger on hover; do not move or resize the card.
- Profile navigation is still unimplemented: this component currently receives no public profile ID and the web app has no public profile page route. The hover shadow must not imply that tapping opens a profile until that route is added.
- The bookmark by the title is the detail page's Save action. It reflects saved state, toggles through the authenticated save API, and keeps the preview route local-only.

## Reusable listing-detail structure

Use the same page composition for every listing. The structure and placement stay constant; listing-specific data supplies the title, rent, location, photos, numeric facts, amenities, and preferences. Keep the first photo/listing summary design as handed off.

1. **Listing summary:** preserve the title, location, rent, and photo presentation already in the first section.
2. **Description:** use the exact existing Figma detail styling. Always render Bedrooms, Bathrooms, Kitchens, Total floors, Size (sq ft), and Balconies first, including a visible `0` when not supplied. The remaining property facts are optional and render only when submitted.
3. **Amenities:** use the same styling and expansion behavior. This section is optional from the landlord's point of view: render only selected/submitted amenities and any Extras text; never fill unselected values with invented content.
4. **Preferences:** use the same styling and expansion behavior. Render the landlord's submitted tenant preferences/rules. Tenants already save requirements on their profile for matching; future detail match labels must come from backend results. Future landlord behavior: default tenant rules come from the landlord profile. During listing creation, show a “Confirm your preferences” step prefilled from those defaults; allow edits, then offer **Save for this listing** (temporary override) or **Save as profile default** (updates the saved landlord defaults). The landlord default/save flow is a future feature, not an implemented API contract yet.
5. **Location:** align the heading with the other section headings. Center a wide map/locality row beneath it: an 800×476 proportional OpenStreetMap embed with the listing point marker, and the saved locality text beside it. On narrow screens stack the locality below the map. New location labels are captured in the landlord pin picker using a selected Photon autocomplete suggestion or a Nominatim reverse lookup after a pin click. The public listing API does not perform bulk reverse geocoding; when no label was saved it falls back to coordinates.
6. **Neighborhood:** currently commented out in the detail component. The user will work on it later; do not show the Figma's sample school/hospital/cafe counts as real nearby data.
7. **Contact CTA:** center the “Looks Good?” heading. The bottom Call/Message controls use the same section 1 Primary/Secondary buttons, sizing, and background-only width animation.

## Shared detail-section layout

- Description, Amenities, and Preferences each show a four-column preview grid with at most eight items (two rows) and a centered View more arrow/button when additional items exist. Expanded state reveals the remaining items in the same four-column grid for as many rows as needed, then offers View less. Each tile hugs its icon/text stack at a 91px width and 105px minimum height. Desktop uses four fixed 91px columns with 230px between tile edges and a 76px row gap; layouts at 1100px and narrower use flexible columns with a 14px column gap while retaining the 76px row gap.
- The detail subsections use a 100px vertical gap. On desktop, the AppShell contributes 40px top padding and the detail content group is offset 85px within it, giving the first section a 125px visible top gap. The first listing summary to **Listed by** gap is 50px; the remaining outer section gaps stay 100px. On mobile, the group returns to normal flow with its existing responsive padding/gaps.
- Each item uses its approved local Iconify SVG, label, landlord-entered value, and—only on the static preview route—a text Match or Conflict status. Description's six fixed numeric facts use 20px gray numbers with gray labels; Amenity and Preference names remain dark with gray values.
- Placeholder statuses show Match except for exactly three Conflict items in each of Description, Amenities, and Preferences. They are display-only examples. Live listing detail does not invent a match result; wire real per-check API status when that API contract is ready.
- **Follow-up — real Match/Conflict labels:** the matching algorithm currently ranks listings through `GET /matches`, but the listing detail page loads `GET /listings/{id}`, which does not include the current tenant's per-field match results. The matches response provides limited miss information for ranked results, not a complete set of checks for every displayed field. Design and implement an authenticated, user-specific per-listing match-status API response, then wire its field results into Description, Amenities, and Preferences. Until then, keep Match/Conflict labels preview-only; do not infer or calculate them in the frontend.
- Keep the current Neighborhood JSX commented out until the user returns to it.
- View more/View less and its arrow transition to muted gray on hover/focus; the control does not move.
- The page uses natural content height and leaves 100px of scroll space after the final contact button pair. Expanded sections add only their actual content height; avoid a fixed oversized page minimum height.
- The “Landlord” role label has no white background chip; keep the green role text directly on the lister card.
- The saved bookmark control fills to its active saved icon after a successful save response.

## Description

The heading is **Description**, but this is structured property data, not free-form prose. The first six items always appear in this order, including a numeric zero when the value is zero or absent in the preview:

1. Bedrooms
2. Bathrooms
3. Kitchens
4. Total floors
5. Size (square feet)
6. Balconies

Rent remains in the first listing-summary section. View more reveals the remaining values only when they were entered: floor level(s), furnishing, property type, bathroom attachment, maximum people, road access width, and distance to the main road. A missing optional value is omitted. Floor `0` displays as Ground floor; positive floor values use ordinal labels.

## Amenities

Show only amenities the landlord chose to include. A landlord-selected Yes or No is displayed as entered. The placeholder preview supplies sample answers so the full behavior can be reviewed. The listing's fixed field choices and optional typed Extras are listed below; do not invent extra fields or values.

Approved fields and behaviors:

- Pooja room — Yes/No toggle.
- Private rooftop terrace — Yes/No; when Yes, show Open access or Restricted access and its landlord-written conditions.
- Bike parking, Car parking, EV charging — Yes/No toggles.
- Water supply, Hot water, Backup power, Internet fiber — Yes/No toggles. Backup power has no source-type popup.
- Cooling — multi-select values: AC installed, Ceiling fans.
- Security — multi-select values: Gate guard, CCTV.
- Extras — show landlord-entered text when present.

## Preferences

Show the submitted listing preferences. Tenant type is a multi-select; All allowed is exclusive, and Family means married couples only. The landlord enlistment flow preloads profile preference defaults and keeps listing edits scoped to that listing. Tenant-facing detail and landlord profile views render their respective saved preferences; match labels come from backend-provided statuses.

- Tenant type — Bachelors, Family, All allowed.
- Pets — Yes, No.
- Dietary — Non-veg allowed, Pure veg only.
- Parties — Parties allowed, Small gatherings only, Quiet hours.
- Smoking — Inside allowed, Balcony/outdoors only, Strictly non-smoking.
- Alcohol — Allowed, Not allowed.
- Curfew — No curfew, Strict curfew, Negotiable curfew.
- Visitors — Anytime, Daytime only/no overnight, Family only/friends restricted.
- Terrace access — Open rooftop, Fixed hours/drying only. This is a tenant preference and remains distinct from rooftop availability under Amenities.
- Religious events — Small pujas allowed, Fire/havan restricted.

## Placeholder versus live data

`/rent/*-preview` uses local sample values for visual review, including zero-valued numeric facts, all planned amenity/preference examples, and the temporary Match/Conflict text. Preview saves are local-only. Real listing routes render values from `GET /listings/{id}` and its ordered photos, `numeric`, `answers`, `floor_positions`, `extras_text`, and `rooftop_access`. Saved state uses authenticated `GET /listings/{id}/save`; save/remove uses `POST`/`DELETE /listings/{id}/save`. The UI does not calculate match results.

## Component files

- `apps/web/src/components/listing-photo-gallery.tsx` — photo pagination, arrows, See all, enlarge viewer.
- `apps/web/src/components/listing-detail-sections.tsx` — Description, Amenities, and Preferences grids, expansion, icon/value rendering, preview-only status text.
- `apps/web/src/components/figma-listing-detail.tsx` — reusable Figma detail-page composition; Neighborhood markup is retained as a JSX comment for later.
- `apps/web/src/components/listing-detail-handoff.css` — layout, typography, responsive styles, and gallery viewer.

## Supabase setup status

- The user ran `20261118150000_listing_detail_target_fields.sql` in Supabase; the new listing-detail schema is applied.
- A read-only check through the API's configured database connection found `app.profiles.avatar_url` is still missing. Apply `20261118130000_profile_google_avatar_and_public_role.sql`; until then authenticated `/me` can return “Profile storage unavailable.”
