# Listing Detail Field and Icon Review

Status: approved icon and presentation plan. The user applied the listing-detail database/API migration in Supabase on 2026-11-19. The separate profile migration is still required: a read-only check found `app.profiles.avatar_url` missing from the configured Supabase database. The direct review page is `/icon-review`; it is intentionally omitted from sidebar navigation.

## Local icon assets

The 46 distinct Iconify IDs used by the review page are saved as SVG files in `apps/web/public/icons/listing-detail/`. Filenames preserve the source ID by replacing `:` with `--`, for example `material-symbols-light--bed-outline-rounded.svg`. The review page loads them from `/icons/listing-detail/{prefix}--{name}.svg`; the production build serves these bundled static files from Rentra's own host and does not need a runtime Iconify request.

`scripts/sync-listing-detail-icons.mjs` is the source-sync helper. Do not rename files without updating the icon IDs in `apps/web/src/components/listing-icon-review.tsx` and this inventory.

### Icon set credits and licenses

| Iconify prefix | Source | License |
| --- | --- | --- |
| `material-symbols-light`, `material-symbols` | Google Material Symbols | Apache-2.0 |
| `carbon` | IBM Carbon Icons | Apache-2.0 |
| `mdi` | Pictogrammers Material Design Icons | Apache-2.0 |
| `lucide` | Lucide | ISC |
| `iconoir` | Luca Burgio / Iconoir | MIT |
| `healthicons` | Resolve to Save Lives / Health Icons | MIT |
| `fluent-emoji-flat` | Microsoft Fluent Emoji | MIT |
| `solar` | 480 Design | CC BY 4.0; attribution required |
| `guidance` | Streamline | CC BY 4.0; attribution required |

Attribution for the sets that require it: **Solar icons by 480 Design** and **Guidance icons by Streamline**, both under CC BY 4.0. The set-level license and source links are available from [Iconify's collection metadata](https://github.com/iconify/icon-sets/blob/master/collections.md). Iconify is the discovery/delivery format; each icon set keeps its own license.

## Display structure and counts

- **Listing summary:** 8 displayed values — title, rent, bedrooms, bathrooms, size, location pin, creation date, and ordered photos. These are read from the listing-detail API response.
- **Description:** structured property facts, not free-form prose — 4 property-answer fields and 10 numeric display values (including rent; 9 values live in `listing_numeric`).
- **Amenities:** 11 registry-style choices plus one landlord-entered free-text Extras value. Yes/no features use a selected/unselected input (selected means Yes; unselected means No). Only entered values are shown to tenants.
- **Preferences:** 10 fields, with tenant type grouped here alongside housing rules.
- **Target logical field total:** 25 fields = 4 property facts + 11 amenities + 10 preferences. The three fixed property attributes plus the `floor_positions` value table make those 4 property facts. Extras is a separate text input, not included in that count. Numeric display values overlap the summary and property fields; they are not 10 extra registry attributes.
- **Icon inventory:** 46 unique SVG assets, including summary/numeric icons, field icons, popup-option icons, and match-group icons.

The tenant display keeps the approved Figma detail layout and its existing design system. The review page is only an icon/field verification surface; its landlord popup previews do not save data or make API requests.

## Listing summary mapping

| Display value | Source | Iconify ID |
| --- | --- | --- |
| Title | `title` | `material-symbols-light:title-outline` |
| Rent | `rent_amount`, NPR/month | `material-symbols-light:payments-outline` |
| Bedrooms | `numeric.bedrooms` | `material-symbols-light:bed-outline-rounded` |
| Bathrooms | `numeric.bathrooms_total` | `solar:bath-linear` |
| Size | `numeric.size_value`, square feet only | `material-symbols-light:square-foot-outline` |
| Location pin | `point` | `lucide:map-pin-search` |
| Posted date | `created_at`, formatted for display | `material-symbols-light:calendar-month-outline` |
| Listing photos | ordered `photos` | `material-symbols-light:photo-library-outline` |

The existing photo ratio remains 4:3 for the regular listing card. The detail gallery keeps the Figma handoff's existing layout and image behavior.

## Description: structured property facts

| Field | Landlord input/display | Iconify ID |
| --- | --- | --- |
| Floor level | Select a floor number; show ordinal text (for example, `4th floor`); allow another floor selector beside it | `material-symbols-light:stairs-outline-rounded` |
| Furnishing | Unfurnished, Semi-furnished, Fully furnished | `material-symbols-light:chair-outline` |
| Property type | Full flat, Single room, Whole house; sharing room/PG is removed | `material-symbols-light:apartment-outline` |
| Bathroom attachment | Popup: Attached or Common | `solar:bath-linear` |

Floor option icon: `material-symbols-light:stairs-outline-rounded`. Property-type popup icons: Full flat `material-symbols-light:apartment-outline`; Single room `material-symbols-light:bed-outline-rounded`; Whole house `material-symbols-light:house-outline`. Bathroom popup uses `solar:bath-linear` for Attached and `material-symbols-light:shower-outline` for Common. Furnishing uses `material-symbols-light:chair-outline` for Unfurnished and Semi-furnished and `material-symbols-light:weekend-outline` for Fully furnished.

## Description: numeric display values

All counts are shown as entered. Size is stored and displayed in square feet only.

| Field | Required at publish | Unit / note | Iconify ID |
| --- | --- | --- | --- |
| `rent_amount` | Yes | NPR per month; on `listings`, not `listing_numeric` | `material-symbols-light:payments-outline` |
| `bedrooms` | Yes | Count | `material-symbols-light:bed-outline-rounded` |
| `bathrooms_total` | Yes | Count | `solar:bath-linear` |
| `kitchen_count` | Yes | Count; kitchen-appliance choices removed | `material-symbols-light:countertops-outline` |
| `balconies` | Yes | Count | `iconoir:balcony` |
| `total_floors` | Yes | Count of floors | `material-symbols-light:stairs-outline-rounded` |
| `size_value` | No | Square feet | `material-symbols-light:square-foot-outline` |
| `max_people` | No | People | `material-symbols-light:groups-outline` |
| `road_access_width_ft` | No | Feet | `material-symbols-light:road-outline` |
| `main_road_distance_km` | No | Kilometers | `material-symbols-light:route-outline` |

## Amenities

For yes/no rows, a landlord selects the button when the feature exists; no selection means No. A value that was explicitly submitted is displayed. The fields described as multi-purpose open a popup with separate named and icon-labeled options.

| Field | Landlord input | Field icon | Popup option icons |
| --- | --- | --- | --- |
| Pooja room | Select / unselect (Yes / No) | `material-symbols-light:temple-hindu-outline` | — |
| Private rooftop terrace | Popup: Open access or Restricted access; restriction reveals a landlord-written conditions input | `material-symbols-light:roofing-outline` | Open `material-symbols-light:door-open-outline`; Restricted `material-symbols-light:lock-outline` |
| Bike parking | Select / unselect | `material-symbols-light:pedal-bike-outline` | — |
| Car parking | Select / unselect | `material-symbols-light:local-parking-outline` | — |
| EV charging | Select / unselect | `material-symbols:ev-charger` | — |
| Water supply | Select / unselect (Yes / No) | `material-symbols-light:water-drop-outline` | — |
| Hot water | Select / unselect (Yes / No) | `material-symbols-light:water-heater-outline` | — |
| Backup power | Select / unselect (Yes / No); no source-type popup | `material-symbols-light:power-plug-outline` | — |
| Internet fiber | Select / unselect | `material-symbols-light:wifi-outline` | — |
| Cooling | Multi-select popup | `material-symbols-light:mode-fan-outline-rounded` | AC installed `material-symbols-light:ac-unit`; Ceiling fans `material-symbols-light:mode-fan-outline-rounded` |
| Security | Multi-select popup; only these two options | `healthicons:security-worker-outline` | Gate guard `healthicons:security-worker-outline`; CCTV `mdi:cctv` |
| Extras | Landlord-entered free text | `material-symbols-light:edit-note-outline` | — |

## Preferences

Tenant type remains a multi-select landlord input and is shown inside Preferences. `All allowed` is exclusive: selecting it clears the other tenant-type choices. “Family” means married couples only. Optional preferences are displayed only when the landlord submits a value.

| Field | Planned choices / behavior | Iconify ID |
| --- | --- | --- |
| Tenant type | Bachelors; Family (married couples only); All allowed (exclusive) | `material-symbols-light:groups-outline` |
| Pets | Yes / No | `guidance:no-pets-allowed` |
| Dietary | Non-veg allowed; Pure veg only | `material-symbols-light:restaurant-outline` |
| Parties | Parties allowed; Small gatherings only; Quiet hours | `material-symbols-light:celebration-outline` |
| Smoking | Inside allowed; Balcony/outdoors only; Strictly non-smoking | `fluent-emoji-flat:no-smoking` |
| Alcohol | Allowed; Not allowed | `material-symbols-light:liquor-outline` |
| Curfew | No curfew; Strict curfew; Negotiable curfew | `material-symbols-light:bedtime-outline` |
| Visitors | Anytime; Daytime only/no overnight; Family only/friends restricted | `material-symbols-light:doorbell-outline` |
| Terrace access | Open rooftop; Fixed hours/drying only | `material-symbols-light:roofing-outline` |
| Religious events | Small pujas allowed; Fire/havan restricted | `material-symbols-light:temple-hindu-outline` |

Remove from the target detail/landlord form plan: `study_room`, `kitchen_appliances`, `elevator`, `yard_garden`, `laundry`, `road_type`, `separate_living_room`, and `wall_decor`. Kitchen count remains a numeric field. Extras remains as free text rather than a set of predefined options. These removals describe the target; they do not mean the current registry or API has already been changed.

## Match indicators and API boundary

The tenant sees match indicators grouped as **Amenities**, **Preferences**, and **Description**. Each result sits below its icon and label. Icons for the groups are `material-symbols-light:home-repair-service-outline`, `material-symbols-light:groups-outline`, and `material-symbols-light:apartment-outline`, respectively. The API must supply matched/missed status for the signed-in tenant and listing; the frontend must not infer or calculate a result from listing answers. The existing `/matches` endpoint does not return a complete per-listing met-check breakdown, so this remains an API task.

## Backend migration and API contract

The section 16 registry tables in the V1 database handoff describe the original backend seed. The forward migration `supabase/migrations/20261118150000_listing_detail_target_fields.sql` applies the approved field changes when run. It deactivates removed registry rows/options and keeps historical answers; converts old selected water/hot-water/backup source types to Yes while preserving archived snapshots; and converts old floor labels `ground`, `first`, and `second` to numeric floor positions. Existing `top`/`penthouse` labels remain preserved in the inactive answer/archive rows because they cannot be safely inferred as a specific floor number.

Owner `PATCH /listings/{id}` accepts `answers` and `numeric` as before, plus:

| Field | Contract |
| --- | --- |
| `floor_positions` | Full replacement list of unique integers 0–200, max 50 values. `0` is ground; 1+ displays with ordinal suffixes. Empty/null clears it. At least one position is required to publish. |
| `extras_text` | Optional free text, max 1000 characters. `null` or blank clears it. |
| `rooftop_access` | Optional object `{ "mode": "open" }` or `{ "mode": "restricted", "conditions": "..." }`; restricted requires nonblank conditions, max 500 characters. Null clears only when rooftop is not selected. |

When `answers.private_rooftop_terrace` is `yes`, rooftop configuration is required before publishing; `no` clears any saved configuration. Old rooftop Yes answers migrate to Open because the prior schema had no restriction setting. The public and owner listing-detail responses include `floor_positions`, `extras_text`, and `rooftop_access`; public/owner `answers` omit inactive legacy attributes/options. The new child tables use owner/public RLS and version updates, and publish validation checks the new required data.

Changing availability fields also changes matching: old selected source-specific water, hot-water, and backup-power requirements are converted to a Yes requirement, with `must` taking priority if both importance rows existed. Requirements for retired fields/options are archived and removed from active matching. Backup power is now Yes/No, per the latest product decision. No tenant requirement is created for floor positions or Extras. `tenant_type` remains under Preferences only as display grouping; its key and exclusive `all_allowed` behavior remain intact.

The migration file is not the same as applying it to a live database. Apply it through the normal Supabase migration process before production landlord writes. The landlord form route remains a placeholder, and the tenant detail tile rendering still needs to bind these response fields to the approved Figma layout.
