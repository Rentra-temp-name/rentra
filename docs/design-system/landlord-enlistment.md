# Landlord Enlistment Screen

## Purpose

The screen answers: **What is still needed to publish this property?** The landlord's main action is completing the current step, then saving a draft or publishing from review.

## Data and states

The live summary uses only values entered in the form: property type, title, saved nearby area, rent, uploaded photos, bedrooms, and bathrooms. Missing values stay explicit (“not set” or an em dash). No listing image, location, or count is invented.

The form continues to save through the existing listing API and preserves the existing Google Maps pin, landlord defaults, listing-specific preference edits, photo uploads, draft save, and publish behavior.

## Layout

- Desktop: existing Rentra app shell, left progress navigation, one active form column, and a live property summary on the right.
- Completed steps can be revisited; future steps stay disabled until reached. The footer retains the current-step context and save/publish actions.
- Below 1180px, hide the side summary; below 820px, fold progress into a numbered grid; below 560px, use compact page gutters and full-size touch targets.
- Preserve the Rentra universal primary and outline button motion. Form labels stay above fields, with IBM Plex Sans and Rentra's blue action color.

## Taste direction

The local app-screen direction selected `framed-sheet` (seed `1480366383`), keeping the existing Rentra palette and type. The freeform builder-canvas pattern was adapted to a linear property workflow: progress navigation, the form as the work area, and the entered listing itself as the product-specific live summary. The existing global Rentra shell remains in place.

## Review status

Taste lint: 0 failures, 0 warnings. `npm run build` and API `compileall` passed. Browser screenshot inspection could not run in this environment because the bundled Chrome exited early and the in-app browser could not connect to localhost; a manual visual review is still required.
