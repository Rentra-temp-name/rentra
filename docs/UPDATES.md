Append new entries at the bottom only; never edit or delete older entries. The bottom entry is the current state. Do not restate spec text; see docs/rentra-v1-backend-handoff.md. Full detail lives in git history.

## 2026-10-22: 4b photos done
- Commit: 30578f2e79025d91e33c721829e17bb56cc7af84 — Listing photos (4b): upload, thumbnails, delete, reorder, tests, handoff doc
- Shipped the photo metadata migration, upload/thumbnail/delete/reorder API, tests, and handoff updates.
- Done: steps 1, 2, 3, 4a, 4b, 4c, 5, 7, 8, and polish backlog. Not done: 6, 9, 10. Next: step 6, requirements and matching.
- Known non-blocking test gaps: `test_magic_byte_mismatch_rejected` uses junk, not a valid PNG with JPEG magic; `test_photo_cap_race_two_uploads` lacks a barrier; `test_foreign_user_gets_404_on_photo_routes` does not check no row/object after rejected upload; no invalid reorder-list tests found (partial list, duplicate IDs, IDs from another listing). `test_content_length_precheck` does distinguish: its 6 MiB request exceeds the pre-check threshold, while the 5 MiB + 1 byte test stays below it and exercises the stream cap.
- Reported full pytest run was green before the commit; not independently verified here. Section 13 calls accepted formats jpeg/png/webp; code accepts MPO as JPEG first frame, consistent with JPEG support.
- Pending docs: `data-model.md`, `overview.md`, `auth-and-access.md`, and `user-flows.md` need syncing to the handoff.

## 2026-10-23: step 6 remains incomplete
- Requirements and matching remain in progress. Real-Postgres tests are prepared for user execution; do not mark step 6 done until the user confirms they pass.

## 2026-10-23: step 6 implementation update
- Step 6 remains not done pending user execution and confirmation of the real-Postgres matching tests.

## 2026-10-24: step 6 implementation update
- Step 6 remains not done. Waiting for the user's final green real-Postgres run and confirmation.

## 2026-10-24: step 6 done
- Commit: 5f58d03, requirements and matching.
- User ran the real-Postgres suite: 199 passed, 1 skipped
  (the skipped one is the opt-in EXPLAIN test, EXPLAIN_MATCHES=1).
- Local EXPLAIN at 300 listings: about 20 ms execution, sane plan. This is a sanity check only. Step 10 must prove GiST use for st_dwithin at 20k listings, and watch the RLS subplans and the get_public_profile per-row call.
- Done: steps 1-8 and polish. Not done: 9, 10. Next: step 9.

## 2026-10-24: step 9a done
- SQL jobs: job_runs and storage_deletions tables, three job functions (archive stale, purge archived, purge abandoned drafts), guarded pg_cron schedule, force_delete_listing now also queues thumb paths, purge queues paths only for rows actually deleted.
- Full suite run by user: 207 passed, 1 skipped (opt-in EXPLAIN test).
- Cron schedule is guarded and unverified locally. Verify in step 10 staging.
- A job error returns NULL, so cron shows success. The step 10 last-success metric must read job_runs where error IS NULL.
- Not done: 9b (outbox worker), 9c (DELETE /me and deletion sweep), 10. Next: 9b.
- Commit hash: fill in after commit.

## 2026-10-24: step 9b done
- 9a commit hash: c80fa58.
- Outbox worker: rentra_api/worker.py (python -m rentra_api.worker). Claim function leases rows for 5 minutes with FOR UPDATE SKIP LOCKED, complete and fail functions, exponential backoff capped at 6 hours, 404 counts as success, error text is a short code and never contains a path. The worker cycle survives DB errors and retries after 10s.
- rentra_api has no table grants on storage_deletions. The worker only calls the three SECURITY DEFINER functions.
- Full suite run by user: 214 passed, 1 skipped (opt-in EXPLAIN test).
- Not done: 9c (DELETE /me and account deletion sweep), 10. Next: 9c.
- Commit hash: add in the 9c entry.

## 2026-10-24: step 9c done, step 9 complete
- 9b commit hash: 05082db.
- DELETE /me: strict body {confirm}, missing or false returns 400 CONFIRM_REQUIRED. app.request_account_deletion() sets deletion_requested_at, queues storage and thumb paths, deletes the user's listings in one transaction, then the API calls the Auth admin API. Auth failure returns 202 deletion_pending and the worker sweep finishes it (run_deletion_sweep, users stuck over 5 minutes). Already deleted auth user counts as success.
- PRODUCT RULE: a suspended listing stays in the database for legal work, so an account that owns any suspended listing cannot be deleted. DELETE /me returns 409 ACCOUNT_HAS_SUSPENDED_LISTING and changes nothing. The sweep skips such users too. The lifecycle trigger still guards the admin-suspends-mid-delete race.
- Stale JWT of a deleted auth user gets 401 and never re-creates a profile.
- Full suite run by user: 224 passed, 1 skipped (opt-in EXPLAIN test).
- Known gaps: a user who requested deletion and then somehow got a listing suspended would stay pending (believed unreachable, since all their listings are deleted in the same transaction). Cron schedule is still unverified locally, verify in step 10 staging. A job error returns NULL so cron shows success, the step 10 last-success metric must read job_runs where error IS NULL.
- Not done: 10. Next: step 10.
- Commit hash: add in the step 10 entry.

## 2026-10-24: step 10a done
- Step 9c commit hash: e8bfb64.
- Observability (spec section 11): allowlisted JSON logs (message text, args and tracebacks dropped), fresh request id per request (inbound X-Request-ID ignored), Sentry with scrubber (only if SENTRY_DSN set), Prometheus metrics at /metrics (bearer METRICS_TOKEN, 404 if unset), app.get_ops_metrics() for job last success (error IS NULL only) and storage_deletions backlog, new app.connect_listing_counted wrapper so connect_total counts only new rows. httpx and httpcore loggers set to WARNING so URLs never get logged. uvicorn access log disabled, Dockerfile CMD now uvicorn with --no-access-log (fastapi run has no such flag).
- Full suite run by user: 231 passed, 2 skipped (opt-in EXPLAIN test, opt-in pooler test).
- Open: test_api_works_through_transaction_pooler skipped (needs TEST_POOLER_DATABASE_URL), Docker image build not verified (pip network stall), cron schedule unverified locally, Sentry untested against a real DSN.
- Not done: 10b (seed, EXPLAIN GiST proof, p95 at 50k tenants and 20k listings, DBSCAN cap risk). Next: 10b.
- Commit hash: add in the 10b entry.

## 2026-10-24: step 10b done, with open items
- Earlier commits: 9c e8bfb64, 10a acb3486.
- Matching scoring moved into app.match_checks (SECURITY DEFINER, STABLE, fixed search_path, raises MATCH_USER_MISMATCH 42501 if p_uid differs from app.user_id, granted to rentra_api only). MATCHES_SQL no longer does per-row profile lookup; whatsapp joined only for surviving rows.
- Map moved into app.map_clusters and app.map_points (SECURITY DEFINER, rentra_api only). MAP_CLUSTER_SQL and MAP_POINTS_SQL are module constants.
- Migrations: 20261024150000_match_checks_function.sql, 20261024160000_map_functions.sql. Clean db reset applied them with no errors.
- Root cause of slowness: RLS re-checked every row of listings, listing_numeric, listing_answers, listing_photos, and the planner could not use the partial GiST index.
- Results at 20k listings and 50k users: matches T1 median about 190 ms, p95 about 220 to 246 ms (before: median about 270). Map p95 134 ms zoomed out (8,620 in bbox), 48 ms mid zoom, 4 ms street level (before: 242, 25, 124). Targets: matches 300, map 200.
- Accuracy oracle (scripts/check_match_accuracy.py): 500 tenants, 1,448,990 listings compared, 0 mismatches. Rerun of 100 tenants under background load (Windows Update running), 268,825 listings, 0 mismatches. Seed has no tenants for the "only nice rows" and "multi-choice must" buckets, those paths are covered by pytest only.
- Full suite run by user after clean reset: 233 passed, 7 skipped (opt-in tests). test_seed_perf.py with SEED_PERF=1 passed 5 before the reset.
- OPEN: wide-radius heavy tenants (14 requirements, 20 to 50 km radius) take 700 to 880 ms, mixed-sample p95 409 ms (100 tenants), max 1841 ms in the noisy 500 run. Local numbers are indicative only. Re-measure in staging.
- OPEN: GiST not selected at 20k (planner prefers the status index). Speed targets met for typical tenants without it. Revisit in staging. Spec line "prove GiST" is unmet.
- OPEN: DBSCAN clustering has no input cap, only the output is capped (MAP_RESPONSE_CAP, default 500). Nepal-wide zoom 6 view is unmeasured. Grid clustering shelved, revisit only if a wide view gets slow.
- OPEN: load test (many searches at once) deferred to staging, local PC runs app, DB and test together.
- Step 10 is done with logged open items, not fully sealed.
- Not done: sync data-model.md, overview.md, auth-and-access.md, user-flows.md. Spec sections 13 and 15 were updated for step 10 and GiST.
- Commit hash: add in the next entry.

## 2026-10-24: docs synced to handoff
- Step 10b commit hash: 72b36ef.
- data-model.md, overview.md, auth-and-access.md, user-flows.md synced to the handoff (tenant location grid and radius, GiST claim corrected, matching rules, WhatsApp clear flow, account deletion codes).
- Open items unchanged: wide-radius heavy tenants slow, GiST not selected at 20k, DBSCAN input cap unmeasured, load test and real-Supabase p95 in staging.
- Not done: staging run, pre-launch items (spec section 15).
- Commit hash: add in the next entry.

## 2026-10-24: 30 km default and distance tiebreak
- Docs sync commit hash: 26c8558.
- Default search radius is now 30 km (was 5). Migration 20261024170000_default_search_radius_30.sql only sets the column default. Bounds stay 1 to 50. API default and fallback are 30. Existing tenants keep their saved radius.
- Matching tiebreak order is now: score desc, nices met desc (only when musts exist), rent asc, distance asc, created_at desc, id. Migration 20261024180000_match_checks_distance.sql recreates app.match_checks with a distance_m column (sphere distance, used for ordering only, not returned by the API). Accuracy oracle updated to the same order.
- New tests: default radius 30 plus DB default check, distance tiebreak before created_at.
- seed_load.py: new opt-in SEED_WORST_CASE=1 (every tenant 30 km and 14 requirements, 49,999 generated listings plus L2 = 50,000, all active and unsuspended, all near the Kathmandu center). Unset behavior unchanged.
- Full suite run by user on a clean reset: 235 passed, 7 skipped (opt-in tests), 212.81 s.
- Not done: worst-case speed measurement (target 500 ms to 1 s), accuracy oracle on the worst-case seed, GiST proof, DBSCAN input cap decision.
- Commit hash: add in the next entry.

## 2026-10-24: step 6 matches speed fix (lean match_checks)
- Previous commit hash: c7d6aef (30 km default, distance tiebreak, worst-case seed mode).
- New migration `20261024200000_match_checks_lean.sql`: `app.match_checks` keeps its 4-arg signature and 13 columns but returns misses as `'[]'` by design. New `app.match_misses(p_uid, p_listing_ids uuid[])` fills misses for the final page rows only. Both are SECURITY DEFINER, have the MATCH_USER_MISMATCH guard, and are granted to `rentra_api` only. `MATCHES_SQL` in `main.py` has a `final_page` CTE and a LEFT JOIN to `match_misses`.
- Worst case (50,000 listings in the circle, every tenant 30 km, 14 requirements): median went from about 4.5 s to about 1.74 s, p95 about 1.83 to 1.9 s. ACCEPTED by the owner. The original target under 1 s was loosened. Worst case 1.7 s, re-measure on real Supabase. Typical tenants stay about 190 ms on the 20k seed.
- Accuracy oracle on the worst-case seed: 30 tenants, 1,454,513 listings compared, 0 mismatches. Coverage gap: the seed has no tenants for the "only nice rows" and "multi-choice must / all_allowed exclusive" branches, so those are covered by pytest only.
- Map at 50k: valley view median 371 ms, p95 456 ms; mid zoom median 30 ms, p95 36 ms; street level median 2.7 ms, p95 3.4 ms. Map target is anything under 1 s. GiST not used (staging item).
- Seed perf tests (`SEED_PERF=1`): 5 passed. Limits: matches p95 2500 ms, map p95 1000 ms.
- Full suite on a clean reset: 237 passed, 7 skipped.
- New tests: ranked misses show only must labels when musts exist (existing behavior, nice misses hidden); multi-answer listing does not miss a selected option, with a bachelors-only control listing.
- Test fix: `test_connect_creates_both_notifications_atomically` now grants the marker sequence to `rentra_api` and `postgres`, because `connect_listing` is SECURITY DEFINER owned by `postgres`. Why this test was green on the earlier clean run is unexplained.
- Plans B (numeric rewrite) and C (answers rewrite) gave no speedup, kept because results are verified equal. The real cost inside `match_checks` was never isolated.
- Open items: GiST proof, load test with many users, real-Supabase p95, worst-case 1.7 s re-measure, DBSCAN input cap unmeasured, pooler test skipped (needs `TEST_POOLER_DATABASE_URL`), Docker image build not verified, Sentry untested with a real DSN, cron schedule unverified locally.
- Not pushed. Commit hash: add in the next entry.

## 2026-10-24: backend V1 sealed locally, ready for real Supabase
- Commit hash for the lean `match_checks` work: `bc38304` (branch `rentra-v1-backend`). Earlier hash: `c7d6aef` (30 km default, distance tiebreak, worst-case seed mode).
- Backend V1 is committed locally and NOT pushed. Full suite on a clean reset: 237 passed, 7 skipped. All 46 migrations apply from zero with no errors.
- Details live in `docs/rentra-v1-backend-test-report.md` (new file).
- Next: real Supabase checklist (link CLI, `db push`, `rentra_api` password, pooler port 6543, `listing-photos` bucket, Google OAuth, API environment variables), then frontend.
- Open items: GiST proof, load test with many users, real-Supabase p95, worst-case 1.7 s re-measure, DBSCAN input cap unmeasured, pooler test skipped (needs `TEST_POOLER_DATABASE_URL`), Docker image build not verified, Sentry untested with a real DSN, cron schedule unverified locally, restrict or regenerate the leaked `google_maps_key` before launch.
- Unexplained: why `test_connect_creates_both_notifications_atomically` was green on the earlier clean run before the sequence grant fix.
- `profiles.active_role` is a nullable UI-mode field exposed through `GET/PUT /me`; it does not affect authorization or matching.

## 2026-11-18: tenant home and sidebar UI documentation
- Updated `docs/product/user-flows.md` to describe the persistent signed-in sidebar and current tenant home sections: For You, Featured, New Listings, and Your Saved Listings. Browse all links sit below their cards.
- Updated `docs/design-system/README.md` with the current CSS color tokens and the implemented home typography and spacing values. Unspecified system-wide values remain TBD.
- Current home spacing: 10px greeting/subtitle, 100px welcome/sections, 30px within sections, 150px between sections, and 50px between listing cards. The desktop Featured card is 903×579px with details inset 65px from left and bottom.
- Collapsed sidebar documentation now records the 72px rail and visual icon alignment with the `r` mark; active navigation uses the filled icon treatment.

## 2026-11-18: shared MainCard and 4:3 listing photos
- Extracted the existing tenant listing-card UI into the reusable `MainCard` component, retaining its CSS classes, typography, shadow, padding, and spacing.
- Updated listing-card and loading-skeleton photo areas to 4:3. At the 372px card width, the photo area is 279px tall. The bookmark is anchored to the card body so it stays aligned when the image height changes.
- Updated the design system, product flows, and architecture overview with the shared card, its data fields, and photo ratio. Featured selection remains a future wiring item because the current database/API does not expose an `is_featured` field.

## 2026-11-18: documented For You matching flow
- Recorded that `/matches` is the source of For You eligibility, matching, scoring, and ordering; the frontend preserves backend order, deduplicates, caps the home preview at six, and only formats the results in `MainCard`.
- Documented detail hydration through `GET /listings/{id}` for numeric values and ordered photos, plus the current silent summary fallback if that request fails.

## 2026-11-18: extracted FeaturedCard
- Extracted the wide Featured listing presentation into `FeaturedCard`; the existing dark overlay and independent 903:579 image ratio are preserved.
- `FeaturedCard` receives one API-loaded candidate from `FeaturedSection` and renders only the displayed title, location, bedroom/bathroom counts, rent, and image. It makes no separate API request.
- Documented the component and future wiring in the setup checklist. Featured selection remains open because there is no `is_featured` database field or endpoint yet.

## 2026-11-18: listing detail handoff implementation
- Added the responsive `/rent/[listing-slug]` detail screen inside the existing persistent `AppShell`; listing cards already link to the route using a slug ending in the listing UUID.
- The screen requests the public listing detail endpoint and renders its title, rent, ordered photos, numeric facts, creation age, coordinates, and phone/WhatsApp contact actions. The gallery has a photo viewer and full-screen view; the location section uses the returned point.
- Extended public detail JSON with ordered, registry-label `answers` grouped by attribute key so the detail view can show stored amenities and property requirements. No answer values are synthesized.
- The handoff's description text, named address, and user-specific “Match” badges are unavailable from the current schema/API. These remain explicit backend/API gaps; see `docs/product/user-flows.md` and `docs/architecture/overview.md`.
- Updated the design-system notes with listing-detail geometry and the backend handoff contract with detail `numeric`/`answers` fields.

## 2026-11-18: full listing cards navigate to detail
- Made the entire MainCard surface open the listing detail URL in For You, New Listings, and Your Saved Listings; the bookmark remains a separate save action.
- FeaturedCard also links its full surface. Preview cards now follow the same route behavior, though their synthetic IDs will show the unavailable state until replaced with real API listings.

## 2026-11-18: home preview cards show preview detail
- Added a local detail fallback for synthetic For You, New Listings, Saved, and Featured preview IDs. These test cards open the detail layout without requesting a nonexistent backend row; real UUID listing IDs continue to use `GET /listings/{id}`.

## 2026-11-18: replaced detail approximation with Figma handoff
- Removed the separately styled approximation and ported the supplied `src/App.tsx` layout and its image/icon assets into the Rentra detail route. The handoff's own sidebar is excluded so the route keeps Rentra's persistent `AppShell` sidebar.
- Bound title, rent, bedrooms, bathrooms, size, photo, creation age, landlord display name, and phone/WhatsApp actions to listing detail data while preserving the handoff's 1230px frame, exact typography, gallery, section order, amenity/requirement grids, map artwork, and CTA positions.
- At smaller widths, the handoff's photo and summary columns stack. `npm run build` passed after the port.

## 2026-11-18: clarified listing-detail data mapping
- Synced the user-flow, architecture, and real-account setup checklist to distinguish fields already bound from the Figma screen's sample content.
- Listing summary fields and contact actions are API-bound. Amenities/Requirements tile text, map artwork, and nearby examples remain handoff placeholders; selected answers are available in `GET /listings/{id}` but are not yet rendered from that response. Description, named locality, and user-specific match badges still require backend support.

## 2026-11-18: listing-detail product decisions
- Confirmed the detail-page “Description” is structured listing facts (such as bedrooms, bathrooms, and size), not landlord-written prose. No description field or database migration is implied.
- Group `tenant_type` and housing rules under Preferences in the detail UI. This is presentation-only: registry keys, answer storage, required-at-publish rules, and matching remain unchanged.
- Show landlord-submitted answers only, including explicit negative answers; show a zero/empty state when no amenity values were submitted. Never display Figma sample tiles as real listing data.
- Use the lister profile's current `active_role` (tenant/landlord), not a per-listing role. Public detail must expose this field; it is currently available only through `/me`. Show a profile photo when a supported source exists, otherwise initials from display name; avatar storage/source is not currently implemented.
- Match indicators should appear beneath relevant icons and be grouped/labeled as amenities, preferences, or structured listing details. A per-listing response with matched and missed checks is required; the frontend must not score or infer results.

## 2026-11-18: Google profile photos and lister role on listing detail
- Confirmed role onboarding already saves the user's Tenant/Landlord choice in `profiles.active_role`; it is a switchable UI mode, not authorization or a per-listing role.
- Added `profiles.avatar_url` and sync the Google OAuth `picture` value into it on sign-in when it is HTTPS on `googleusercontent.com`. Profiles without a Google picture use initials in the lister card.
- Extended the restricted public profile function and listing API response with the lister's current `active_role` and `avatar_url`. Public exposure remains limited to profiles with an active, unsuspended listing.
- Split the listing registry documentation into 17 amenities, 6 property facts, and 11 preferences (including `tenant_type`); added the exact required/optional numeric publish list. This is presentation grouping only and does not change registry keys or matching behavior.

## 2026-11-18: approved listing-detail icon and field review
- Added the direct-link-only `/icon-review` page inside the existing persistent `AppShell`; it is not added to sidebar navigation. Landlord popup previews show icon-and-name choices but do not save data or call the API.
- Saved all 46 distinct reviewed Iconify icons as named SVG files in `apps/web/public/icons/listing-detail/`. The page loads these bundled assets from `/icons/listing-detail/...`, so production serves them from Rentra's deployed web origin without a runtime Iconify request.
- Added the complete tenant field/icon mapping, landlord input and popup behavior, counts, removed fields, license attribution, and current-schema migration boundary in `docs/design-system/listing-detail-icons.md`.
- Kept backend section 16 as the original V1 registry seed and documented the approved target separately. Added the forward migration and API fields; Supabase apply, landlord form UI, and tenant tile rendering remain follow-up work.

## 2026-11-18: listing field schema/API update
- Added `20261118150000_listing_detail_target_fields.sql`: retires removed registry fields/options without hard-deleting history; changes water supply, hot water, and backup power to Yes/No; keeps backup power single select/deselect; and stores floor positions, rooftop access conditions, and optional Extras text.
- Existing selected water/hot-water/backup options migrate to Yes, known floor labels ground/first/second migrate to 0/1/2, and affected legacy answers/requirements are archived. Removed requirements no longer participate in matching; translated availability requirements use Yes, with must taking priority.
- Owner PATCH and public/owner detail responses now support the added fields. Publish validation requires at least one floor position and rooftop configuration when rooftop access is Yes.
- Updated the icon review and docs to remove the backup-power multi-select popup and its option icons. At this point the target migration was checked in; its later Supabase apply and the outstanding profile migration are recorded in the 2026-11-19 update below.

## 2026-11-19: listing detail preview and spacing
- Extracted the placeholder detail-page content into reusable gallery and detail-section components. The gallery uses text-only See all, an 18px enlarge icon, 42px desktop/36px mobile controls, photo dots and arrows, and an enlarged photo viewer.
- Added the agreed preview grids: Description begins with six fixed numeric facts (including zeroes), while Amenities and Preferences show six items then expand. Preview-only sample Match/Conflict text shows three conflicts per section; live routes do not invent match statuses. Neighborhood remains unchanged.
- Recorded the current layout offsets in `docs/design-system/listing-detail-components-notebook.md`: 125px visible top gap, 50px between the first listing summary and Listed by, and 100px for the other outer/detail section gaps.
- The configured Supabase schema check found `app.profiles.avatar_url` missing while `/health/ready` passed. Apply `20261118130000_profile_google_avatar_and_public_role.sql`; this schema mismatch is the confirmed cause of `/me` returning “Profile storage unavailable.”

## 2026-11-19: reusable listing detail structure and deferred Neighborhood
- Locked the listing-detail composition for reuse across listings: unchanged summary/gallery, Description with six always-visible numeric facts and zero fallback, submitted Amenities, submitted Preferences, then location/map and Neighborhood.
- Commented out the Neighborhood JSX while preserving the map/location block. Its Figma school/hospital/cafe rows are placeholder content and must not be presented as actual nearby data.
- Recorded future landlord profile preference defaults and a listing-time confirmation step with “Save for this listing” and “Save as profile default” choices. This profile/listing preference flow is not implemented yet.
- Location name and map should come from the listing point through a Maps API/geocoding provider; provider credentials remain to be checked.

## 2026-11-19: live listing detail data hookup
- The reusable detail page consumes the public `GET /listings/{id}` response for title, rent, point, ordered uploaded photos, public lister name/role/avatar, creation date, numeric facts, selected answers, floor positions, rooftop access, and Extras text. Placeholder property photos and nonzero bedroom/bathroom values are now limited to explicit preview URLs; live listings show `0` for missing summary numeric facts and an empty-photo state instead of synthetic data.
- The backend resolves `location_label` from the listing point with the backend-only `google_maps_key` setting and an in-process lookup cache. The detail page embeds an OpenStreetMap map centered on the actual listing pin. Add `google_maps_key` to the API environment for locality labels; coordinate text remains the fallback.
- Existing configured Supabase still needs `20261118130000_profile_google_avatar_and_public_role.sql` before validating this response: the checked schema lacked `app.profiles.avatar_url`, which can fail the public profile query as well as `/me`. Per-listing match statuses and landlord profile-default preference saving remain unimplemented. Neighborhood remains commented out. Do not treat preview values as production listing content.

## 2026-11-19: listing detail grid correction
- Corrected Description, Amenities, and Preferences to show at most eight items in four columns and two rows before expansion. Expanded sections keep four columns and flow into additional rows; the View more control appears only when more than eight items exist.
- Matched the Description metric styling to the Figma reference with 20px gray numeric values and gray fact labels; amenity/preference names remain dark with gray values.
- Reduced tile padding/gaps so each icon and its text family hugs its content at 91px wide and 105px minimum height, with a 176px row pitch.

## 2026-11-19: listing detail grid spacing correction
- Removed fixed grid row sizing. Set the four-column desktop horizontal gap to 176px and vertical row gap to 76px. Narrow screens use a 14px column gap and keep the 76px row gap.

## 2026-11-19: listing location section layout
- Aligned the Location heading with the other section headings and replaced the centered 400×300 map with a responsive 800×476 map/locality row. The locality comes from the listing detail API response and sits beside the map on desktop; narrow screens stack it below. The OpenStreetMap embed keeps its marker on the listing's API coordinates.

## 2026-11-19: universal Rentra button design
- Established the section 1 Call/Message pair as the universal Primary (solid blue) and Secondary (blue stroke) button styles. Labels and icons are optional content; all clickable buttons use these treatments and the same animation.
- Recorded the shared width-only animation in `docs/design-system/README.md`: background widens to 106% on hover and narrows to 98% while pressed; button dimensions and content remain stationary. The section 1 pair retains its 154×50.769px size and 20px radius.
- Removed transform-based animation in favor of animating only background `left` and `width`, eliminating the reported up/down edge glitch. See `docs/BUG DOC.md` for the symptom and future implementation rule.
- Replaced the listing-detail page's bottom Call/Message button treatment with the same primary/secondary pair and shared animation from section 1.
- Added a subtle hover-only shadow opacity increase to home listing cards and the Featured card; their dimensions and positions do not change.

## 2026-11-19: listing-detail controls and saved-state hookup
- Replaced the detail page's static bookmark with a save/unsave control. The saved state loads from `GET /listings/{id}/save`; updates use the existing authenticated `POST` and `DELETE` save routes. Preview listing saves remain local-only.
- Added `GET /listings/{id}/save` to return the signed-in user's saved state from the existing RLS-protected `app.saved_listings` table. MainCard home bookmarks now hydrate state per listing through this endpoint and already use the save/unsave routes for updates.
- Added the listing-card shadow hover to the Listed by card, centered the Looks Good heading, and made View more/View less text and arrow turn gray on hover/focus.
- Removed the oversized fixed desktop detail-page height. The page now follows content height and leaves 150px after the final contact buttons, including on narrow screens.
- Gallery image taps now open the full viewer at that image; the viewer locks/restores page scroll and supports Escape and arrow keys without blurring the page underneath. The final page bottom gap is now 100px. Removed the white chip behind the green role label.
- Added a follow-up to the detail component notebook for a user-specific, per-field match-status API. `/matches` ranks listings and includes limited miss information; `/listings/{id}` does not provide complete checks to render live Match/Conflict labels. Keep those labels preview-only until this API is available.

## 2026-11-20: map search placeholder reference
- Replaced the map route placeholder with a visual reference screen: static Kathmandu map artwork, five blue house pins, search field, and five local preview listings.
- Reused `MainCard` for each result. The results column scrolls independently within the map's 635px desktop height; pin selection highlights and scrolls to the associated card.
- Selecting a pin now isolates its corresponding card in the result pane and enlarges the pin icon. Tapping that selected pin again restores the full list. Hover only enlarges the pin, with no shadow.
- Hovering a visible listing card also enlarges its corresponding map pin without adding a card outline or pin shadow.
- Added map-only preview IDs to the existing preview detail handling so selecting a placeholder card opens its preview detail route. Placeholder bookmarks remain local.
- Added an optional Google Maps JavaScript API canvas in the exact existing map viewport. Configure the web-only `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` to load the live map; without it, the static map artwork remains as a reference fallback. The browser key needs Maps JavaScript API enabled, billing enabled, HTTP referrer restrictions for local and production domains, and an API restriction to Maps JavaScript API.
- The five cards and marker coordinates remain preview-only. The API's `google_maps_key` is server-side for geocoding and must not be copied to the browser. Hooking map search to published listings and landlord-set points remains separate work.

## 2026-11-20: Google Maps constructor initialization fix
- Fixed `google.maps.Map is not a constructor` by explicitly importing the Maps and marker libraries before initialization.
- Switched listing pins to accessible `AdvancedMarkerElement` markers with the existing house SVG. The map uses Google's `DEMO_MAP_ID` for this preview; use a project map ID if custom map styling/configuration is needed later.

## 2026-11-20: tenant-side next-session plan
- Added [next work session](next-work-session.md) with today's handoff and tomorrow's order: finalize Maps, Saved, notifications, profile, and the tenant-side app pass.
- The latest Maps runtime report found Next Script's `onReady` fired before the global constructors were available. The loader now uses Google's URL `callback` parameter to wait for API readiness; verify this on `/map` next session.
- Landlord preferences/listing creation and end-to-end match verification are planned after the tenant side is ready.

## 2026-12-07: tenant preference persistence
- Added private `app.tenant_preferences`, keyed by profile with owner-scoped RLS, and authenticated `GET/PUT /me/preferences` endpoints. API validation enforces the dialog's known option keys, one selection for each single-choice group, and exclusive `all_allowed` behavior.
- The preferences dialog loads the signed-in user's saved selections and autosaves changes in order. Data is isolated per profile and retained across reloads and sign-out/sign-in. It is separate from matching requirements so this UI cannot clear existing numeric or must/nice requirements.
- Matching does not yet score these selections; connect tenant choices to landlord listing preferences when that flow is implemented.

## 2026-12-07: tenant preference priorities feed matching
- Added per-category `Must have`, `Nice to have`, and `No priority` controls. Each selected option inherits its category priority; choices with no priority are saved to the preference profile but omitted from matching requirements.
- `PUT /me/preferences` now transactionally saves the UI selections and projects prioritized options into `app.requirements`. The existing `/matches` scoring function consumes those rows, so its algorithm and match semantics remain unchanged.
- The broader `/me/requirements` replacement now leaves preference-owned requirement rows intact, skips those categories in its input, and applies the owner RLS setting inside the same transaction.
- The web production build and local API schema validation passed. The configured Supabase database could not be reached from this environment, so application of `20261207100000_tenant_preferences.sql` remains unverified; preference API calls need that migration applied before they can succeed.


## 2026-12-08: landlord listing V1 manual baseline and refinement plan
- The user manually confirmed that a landlord-created property appeared on the tenant side and that WhatsApp contact opened the intended destination. This is a user-observed end-to-end baseline, not automated test evidence.
- Logged the next tenant-side fixes: photo viewer not opening, unexpected tenant Featured content, raw coordinates instead of a locality name, whole-number facts rendered with `.0`, and landlord prose appearing in the wrong detail section.
- Match highlighting remains unclassified: inspect the match API response and UI rendering first to decide whether the missing emphasis is backend metadata or frontend styling. Do not change match scoring until diagnosed.
- Plan a desktop-focused redesign of landlord enlistment while preserving photo upload, exact map pin, readable location label, preferences, draft saving, and publish behavior.
- Added the detailed sequence and working boundaries to [next work session](next-work-session.md). The user's V1 target is about one week; it is an aspiration, not a delivery estimate.


## 2026-12-08: next work session checklist
- Made tomorrow's order explicit in [next work session](next-work-session.md): fix photo opening, tenant Featured routing, location labels, whole-number formatting, and description placement; then diagnose match highlighting and polish the desktop landlord enlistment flow without regressing the working listing path.


## 2026-12-09: tenant listing details and landlord enlistment polish
- Tenant detail now keeps the saved locality label, formats numeric values without unnecessary decimal zeroes, and separates landlord prose into “About this property.” The photo viewer uses a body-level dialog and keyboard-accessible open control.
- Removed the fake Featured fallback; the section only displays records explicitly marked featured. Normal landlord listings continue through For You and New Listings.
- Reworked the landlord enlistment screen into a responsive progress / form / live-summary workspace using the shared Rentra action buttons. Existing inputs and API save/publish paths remain in place.
- Match highlighting is blocked by missing backend detail metadata: `/matches` returns group-level ranking plus miss strings, and `/listings/{id}` has no tenant-specific per-field checks. The follow-up is an authenticated match-detail payload using existing matching rules, with no change to ranking.
- Taste lint, API Python compilation, and the Next.js production build passed. Automated visual inspection could not open a browser in this environment; manual visual review remains.
- Added [landlord enlistment design notes](design-system/landlord-enlistment.md) and updated [next work session](next-work-session.md).

## 2026-12-09: screenshot-led landlord enlistment flow
- Replaced the landlord builder workspace with a full-screen chronological flow based on the supplied design references. It starts with the guest-facing intro, then property type, title, location, details, amenities, preferences, photos, rent, and review.
- Added segmented progress, backward-only navigation, fixed Save & Quit and Proceed/Publish actions, and a save-before-exit confirmation. Kept listing API integrations and existing data entry/upload behavior in the form.
- Recorded optional step skipping after reliable autosave in [future ideas](next-work-session.md#future-ideas).
- Draft saves still require title, location pin, and positive rent because those fields are mandatory in the existing create-listing API. Local app review remains for the user; the app was not launched here.
- Added the user's next-session checklist to [next work session](next-work-session.md): enlistment design tweaks, removing tenant placeholders, sidebar, ranking/For You, notifications, Saved, and profile. Resume when the user logs in again; tomorrow is tentative.

## 2026-12-12: tenant polish and profile wiring handoff

- Removed tenant Home placeholder content; the Map page was intentionally left as-is. Sidebar styling and the Saved page/save flow were marked complete by the user.
- Completed profile wiring: own profile and edit form, bio and uploaded avatar storage, Settings actions, public landlord profile data/preferences/match labels, and landlord property cards. Applied `20261211100000_profile_bio_and_avatar.sql` to the connected Supabase project and added the public landlord listing route. The profile edit submit button and public profile section switch were fixed after review.
- The user still needs to manually review the profile flows in the app. No npm command, dev server, or tests were run for the handoff.
- Still pending: For You ranking, landlord enlistment design tweaks/cleanup after the user's audit, and notifications. Next session starts with the Map page as the top priority, then enlistment cleanup, tenant cleanup, and the remaining V1 pass. See [next work session](next-work-session.md).
## 2026-12-15: Leaflet map and real listing pins

- Replaced the tenant Map page's Google Maps / placeholder preview with Leaflet and OpenStreetMap tiles. It loads every page of public active listings, displays pins and shared `MainCard` results, fits the map around visible search results, filters by title/area/rent, and hydrates full listing detail when a pin is selected.
- Signed-in users can save and unsave listings from the Map sidebar using the existing API and optimistic UI state.
- Replaced the landlord enlistment Google Maps location picker with Leaflet/OpenStreetMap. Search is an explicit Nominatim request; reverse geocoding occurs when a landlord places a pin. New location labels are saved with exact coordinates.
- Removed Google Maps JavaScript/geocoding settings and backend geocoding calls. Existing listing detail maps and locality labels remain; when a historical listing lacks a saved locality label, its exact coordinates are shown instead.
- Nominatim's public service is currently used with a per-picker 1.1-second request spacing for low-volume use. Shared application-wide throttling/cache or a hosted geocoder is needed before scaling address lookups. No dev server or tests were run; awaiting the user's manual review.
- Map sidebar cards now hydrate full listing details in the background with four concurrent requests, so photos load without the user opening a pin. A shimmer replaces the generic fallback while a card is loading.

## 2026-12-15: For You ordering

- Made the Home ordering explicit: show backend `perfect` results first, then backend score-ranked results, preserving order and deduplicating before the six-card limit. The no-requirements explore feed remains the fallback from the same API.
- No Best Match or Match badges are added; the UI only orders the shared cards. Backend scoring and ordering remain authoritative.
- Fixed an empty/short For You row: append other active listings from the public feed after all available match/explore results until the six-card preview is full. If `/matches` fails, the public feed can still populate the row.
- Map remains in progress pending later visual polish; the user flagged the current sidebar skeletons for refinement.

## 2026-12-18: For You preference ranking
- `/matches` now ranks eligible active listings using the tenant's Must/Nice requirements and numeric criteria without applying the saved geographic search circle. Distance is omitted from tie-breaking while location matching is paused.
- Home preserves backend ordering and no longer fills For You from the public feed when the ranking request fails. When ranking succeeds but returns fewer than six cards, remaining feed cards can still fill the preview.
- Updated the matching handoff, data model, user flow, and setup checklist to describe the temporary location-free matching behavior. No database migration was needed; no tests or dev server were run.

## 2026-12-18: landlord enlistment pages 1–3 approved
- Marked the cover/intro, property-type selection, and listing-title pages complete in the enlistment checklist after the user's review.
- The intro is not counted among the nine steps and uses a centered Start action without progress dots or persistent footer actions. Property type has three centered choices with a blue selected stroke and no tick. The title page shares the other steps' title position and uses a compact, left-aligned field.
- Remaining audit items are location, details, amenities, preferences, photos, rent, review/publish, plus investigating the unexpected step reset and publishing delay. Preference/amenity card redesign stays pending the user's design direction. No app launch or tests were performed.

## 2026-12-18: landlord location suggestions
- Replaced the enlistment location search's submit-only Nominatim lookup with debounced Photon autocomplete suggestions restricted to Nepal. Tapping a suggestion moves the existing Leaflet pin/map and sets the location label. Pressing Enter cannot select a result or place a pin; manual map clicks still fine-tune the exact point and use Nominatim reverse lookup.
- Kept the existing map and search-field design. Throttled Photon suggestions to at most one request per second for low-volume use. Updated the architecture, enlistment, user-flow, and backend notes to document the provider split and scale limitation. No app launch or tests were run.

## 2026-12-18: landlord home listings and enlistment performance note
- Landlord home listing sections now show up to 10 property cards in a horizontal, horizontally scrollable rail. Sections with more than 10 items show a See all link to `/landlord/listings`.
- The user confirmed the enlistment redesign is complete and reported that listing a property takes around 1–2 minutes. This is a high-priority follow-up: measure total user-perceived time and isolate photo upload, API, database, and sequential-work delays before optimizing.

## 2026-12-18: enlistment review editing and next-session handoff
- Added a footer Edit mode to the final enlistment review page. Inline section edit controls are hidden until Edit is tapped; Done returns to the clean tenant-facing preview. Editors cover photos, title, property facts, rent, description, amenities, preferences, and location.
- The details editor reuses the enlistment page's room, measurement, and floor cards. Property-type choices use matching icons. Amenity option dialogs stay open above the editor during multi-select; selected preference cards keep the brand-blue stroke. Removed the unnecessary extra-amenities text box and contact-number edit control from review.
- Added overflow clearance for the review page and adjusted section/edit control alignment. Fixed the landlord Home stylesheet import by placing the rail rules in the already loaded app-shell stylesheet.
- Recorded the user's 15-item tomorrow checklist in `docs/next-work-session.md`. It covers Map popup/search/filter work, landlord listing and Home rails, skeletons, New Listings order, Saved filters, notifications, tenant/landlord polish, Weekly Insights, Settings, and landlord Matches.
- No app server or tests were run; the user reviews the app locally.
