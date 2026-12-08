# Landlord Enlistment Flow

## Purpose

The flow follows the landlord's listing journey from first impression through publish. It uses the supplied Rentra references: a full-screen, chronological sequence, a small segmented progress marker with only the current segment blue, a close control at the upper right, and fixed bottom actions.

## Data and states

The redesign removes the separate live-summary column. Listing values remain in the existing form state and are reviewed on the final screen. The form continues to use the listing API and preserves the existing Google Maps pin, landlord defaults, listing-specific preference edits, photo uploads, draft save, and publish behavior.

## Layout and order

- The flow opens above the app shell so the landlord sidebar is hidden. The order is: introduction, property type, title, exact location, description and numeric facts, amenities, listing preferences, photos, rent, and review/publish.
- Navigation is linear: Proceed advances one validated step, and the back arrow returns to the previous step. The progress segments do not act as navigation controls.
- Save & Quit and Proceed/Publish stay fixed at the bottom while the current step scrolls independently. The upper-right close control asks whether to save the draft before leaving.
- The introduction and option cards follow the screenshots; cards are reused for property types, amenities, and listing preferences. Landlord listing preferences remain listing-specific overrides of the profile defaults.
- Retain IBM Plex Sans, Rentra's existing blue, neutral text colors, and shared primary/outline button components. At narrow widths, preserve the fixed controls and stack card grids for touch use.

## Design reference

Use the five landlord-provided screenshots as the visual source of truth. Do not add a separate builder sidebar or live listing preview to this sequence; preserve all existing listing data and API behavior behind the redesigned screens.

## Review status

Implementation is complete for local manual review. The app was not launched and no browser check was run; the user will inspect the flow locally.
