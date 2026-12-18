# Landlord Enlistment Flow

## Purpose

The flow follows the landlord's listing journey from first impression through publish. It uses the supplied Rentra references: a full-screen, chronological sequence, a small segmented progress marker with only the current segment blue, a close control at the upper right, and fixed bottom actions.

## Data and states

The redesign removes the separate live-summary column. Listing values remain in the existing form state and are reviewed on the final screen. The form continues to use the listing API and preserves the exact landlord pin, landlord defaults, listing-specific preference edits, photo uploads, draft save, and publish behavior. The location picker uses Leaflet/OpenStreetMap tiles and debounced Photon autocomplete suggestions limited to Nepal. A landlord must tap a suggestion to set the map/pin; Enter does not select or place anything. Clicking the map still fine-tunes the exact pin and reverse-geocodes the locality through Nominatim. The public Photon demo endpoint is used with a one-request-per-second client throttle for this low-volume workflow; it has no availability guarantee, so evaluate a hosted/self-hosted geocoder before scaling.

## Layout and order

- The flow opens above the app shell so the landlord sidebar is hidden. The order is: an unnumbered introduction, then nine counted steps for property type, title, exact location, description and numeric facts, amenities, listing preferences, photos, rent, and review/publish.
- Navigation is linear: Proceed advances one validated step, and the back arrow returns to the previous step. The progress segments do not act as navigation controls.
- The introduction has no progress indicator or persistent save/proceed controls; a centered Start button enters the first counted step. From property type onward, Save and Proceed/Publish stay fixed at the bottom while the current step scrolls independently. The upper-right close control asks whether to save the draft before leaving.
- The introduction and property-type cards follow the screenshots. Amenity option cards match the tenant-preference cards: yes/no is a direct toggle, while single- and multi-choice options open a compact choice dialog. Landlord listing preferences remain listing-specific overrides of the profile defaults.
- Retain IBM Plex Sans, Rentra's existing blue, neutral text colors, and shared primary/outline button components. At narrow widths, preserve the fixed controls and stack card grids for touch use.

## Design reference

Use the five landlord-provided screenshots as the visual source of truth. Do not add a separate builder sidebar or live summary beside the form. The final review step intentionally renders the tenant-facing listing detail preview, with a footer Edit mode for listing-field changes. Preserve all existing listing data and API behavior behind the redesigned screens.

## Review status

The user confirmed the full enlistment redesign is complete on 2026-12-18. The final review page uses the tenant-facing listing detail design, with a footer Edit control that reveals section-level editors only in edit mode. The detail editor reuses the same room, measurement, and floor cards; property-type options have matching icons; amenity multi-select dialogs layer over the editor and keep it open. The horizontal page overflow and editor alignment were refined. The earlier amenity-card stroke and light-shadow treatment is documented for possible future revision in `property-offer-option-cards.md`.

The user reports that listing a property takes around 1–2 minutes. This is a high-priority performance follow-up, separate from the approved design: measure end-to-end perceived time and profile photo uploads, API calls, database writes, and sequential operations. The user runs the app locally; no app launch or tests were performed for this handoff.
