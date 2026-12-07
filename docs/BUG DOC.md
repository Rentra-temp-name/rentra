# Bug Doc

## Up/Down Button Bug: Glitchy Effect

**Recorded:** 2026-11-19
**Status:** Fixed in the shared animated button styles.

### Symptom

The listing detail page's section 1 Call and Message buttons looked glitchy while hovering or pressing: the lower edge appeared to move down and up or snap during the animation. The intended behavior was for only the background width to change. The button's position, height, icon, and label must stay still.

### Cause

The background effect used `transform: scaleX(...)`. Although that is intended to scale horizontally, the pseudo-element's transformed rendering caused a visible vertical edge/rendering artifact in these buttons. Earlier button-specific animation rules also made the top buttons behave differently from the shared buttons at the bottom of the page.

### Fix

- Both button locations use the shared `.tenant-button` background animation in `apps/web/src/app/auth.css`.
- The background pseudo-element is anchored with `top: 0` and `bottom: 0`; its `left` and `width` are the only animated properties.
- On hover, it grows to `106%` width and shifts left to `-3%`.
- While pressed, it narrows to `98%` width and shifts right to `1%`.
- The button element itself has no transform animation. Section 1 also explicitly keeps its outer button transform disabled, preserving its `154px × 50.769px` size.
- Section 1 retains its existing icon, text, spacing, colors, and rounded corners. Its focus outline stays on the stationary outer button rather than the animated background.
- If a listing has no contact destination, the action remains non-navigating with `aria-disabled="true"`; the visual hover/press effect can still run.

### Future reference

Do not add `scale`, `translate`, or other vertical transforms to the button or its background for this effect. Do not animate height, top, or bottom. If the button effect changes, keep it width-only and shared by both the listing-detail section 1 and bottom contact buttons so their behavior cannot drift apart.

### Code locations

- Shared animation and disabled-without-destination behavior: `apps/web/src/app/auth.css`
- Shared reusable button and no-destination semantics: `apps/web/src/components/animated-button.tsx`
- Section 1 sizing and visual overrides: `apps/web/src/components/listing-detail-handoff.css`
- Section 1 Call and Message button usage: `apps/web/src/components/figma-listing-detail.tsx`

### Verification

`git diff --check` passed after the CSS change. The animation behavior should be visually checked in the running browser after future CSS edits.
