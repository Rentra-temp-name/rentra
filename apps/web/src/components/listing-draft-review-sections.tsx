"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import type { ListingDetailData } from "@/components/listing-detail";
import { AnimatedLinkButton } from "@/components/animated-button";

type MatchStatus = "Match" | "Conflict";
export type DetailItem = { id: string; label: string; value: string; icon: string; status?: MatchStatus };
export type ListingDraftEditTarget = "title" | "photos" | "details" | "price" | "description" | "amenities" | "preferences" | "location";

const icon = (name: string) => `/icons/listing-detail/${name}.svg`;
const optionLabels: Record<string, string> = {
  ac_installed: "AC installed",
  all_allowed: "All allowed",
  attached: "Attached",
  bachelors: "Bachelors",
  balcony_outdoor_only: "Balcony/outdoors only",
  car_parking: "Car parking",
  cctv: "CCTV",
  ceiling_fans: "Ceiling fans",
  daytime_only_no_overnight: "Daytime only, no overnight",
  electric_geyser: "Electric geyser",
  family: "Family",
  fire_havan_restricted: "Fire/havan restricted",
  fixed_hours_drying_only: "Fixed hours/drying only",
  full_flat: "Full flat",
  fully_furnished: "Fully furnished",
  gate_guard: "Gate guard",
  inside_allowed: "Inside allowed",
  negotiable_curfew: "Negotiable curfew",
  no_curfew: "No curfew",
  no: "No",
  non_veg_allowed: "Non-veg allowed",
  not_allowed: "Not allowed",
  open_rooftop: "Open rooftop",
  parties_allowed: "Parties allowed",
  pure_veg_only: "Pure veg only",
  quiet_hours: "Quiet hours",
  restricted: "Restricted access",
  single_room: "Single room",
  small_gatherings_only: "Small gatherings only",
  strictly_non_smoking: "Strictly non-smoking",
  strict_curfew: "Strict curfew",
  whole_house: "Whole house",
  yes: "Yes",
};

function readable(value: string) {
  return optionLabels[value] ?? value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function formatNumeric(value: string) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return value;
  return new Intl.NumberFormat("en", { maximumFractionDigits: 6, useGrouping: false }).format(parsed);
}

function answerValues(listing: ListingDetailData, key: string) {
  return listing.answers[key] ?? [];
}

function hasNumeric(listing: ListingDetailData, key: string) {
  return listing.numeric[key] !== undefined && listing.numeric[key].trim() !== "";
}

const previewConflicts = {
  description: new Set(["size_value", "balconies", "bathroom_attachment"]),
  amenities: new Set(["bike_parking", "hot_water", "security"]),
  preferences: new Set(["tenant_type", "smoking", "visitors"]),
};

function withPlaceholderStatus(items: DetailItem[], group: keyof typeof previewConflicts, isPreview: boolean) {
  return items.map((item) => ({
    ...item,
    ...(isPreview ? { status: previewConflicts[group].has(item.id) ? "Conflict" as const : "Match" as const } : {}),
  }));
}

function formatFloor(value: number) {
  if (value === 0) return "Ground floor";
  const suffix = value % 100 >= 11 && value % 100 <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[value % 10] ?? "th";
  return `${value}${suffix} floor`;
}

function makeDescriptionItems(listing: ListingDetailData, isPreview: boolean) {
  const fixedFields: [string, string, string][] = [
    ["bedrooms", "Bedrooms", "material-symbols-light--bed-outline-rounded"],
    ["bathrooms_total", "Bathrooms", "solar--bath-linear"],
    ["kitchen_count", "Kitchens", "material-symbols-light--countertops-outline"],
    ["total_floors", "Total floors", "material-symbols-light--stairs-outline-rounded"],
    ["size_value", "Size (sq ft)", "material-symbols-light--square-foot-outline"],
    ["balconies", "Balconies", "iconoir--balcony"],
  ];
  const fixed: DetailItem[] = fixedFields.flatMap(([key, label, image]) =>
    hasNumeric(listing, key)
      ? [{ id: key, label, value: formatNumeric(listing.numeric[key]), icon: image }]
      : [],
  );
  const optional: DetailItem[] = [];
  if (listing.floor_positions?.length) optional.push({ id: "floor_positions", label: "Floor level", value: listing.floor_positions.map(formatFloor).join(", "), icon: "material-symbols-light--stairs-outline-rounded" });
  for (const [key, label, image] of [
    ["furnishing", "Furnishing", "material-symbols-light--chair-outline"],
    ["property_type", "Property type", "material-symbols-light--apartment-outline"],
    ["bathroom_attachment", "Bathroom attachment", "solar--bath-linear"],
  ]) {
    const values = answerValues(listing, key);
    if (values.length) optional.push({ id: key, label, value: values.map(readable).join(", "), icon: image });
  }
  for (const [key, label, suffix, image] of [
    ["max_people", "Maximum people", " people", "material-symbols-light--groups-outline"],
    ["road_access_width_ft", "Road access", " ft", "material-symbols-light--road-outline"],
    ["main_road_distance_km", "Distance to main road", " km", "material-symbols-light--route-outline"],
  ]) {
    if (hasNumeric(listing, key)) optional.push({ id: key, label, value: `${formatNumeric(listing.numeric[key])}${suffix}`, icon: image });
  }
  return [...withPlaceholderStatus(fixed, "description", isPreview), ...withPlaceholderStatus(optional, "description", isPreview)];
}

function makeAmenityItems(listing: ListingDetailData, isPreview: boolean) {
  const items: DetailItem[] = [];
  const simple: [string, string, string][] = [
    ["pooja_room", "Pooja room", "material-symbols-light--temple-hindu-outline"],
    ["private_rooftop_terrace", "Private rooftop terrace", "material-symbols-light--roofing-outline"],
    ["bike_parking", "Bike parking", "material-symbols-light--pedal-bike-outline"],
    ["car_parking", "Car parking", "material-symbols-light--local-parking-outline"],
    ["ev_charging", "EV charging", "material-symbols--ev-charger"],
    ["water_supply", "Water supply", "material-symbols-light--water-drop-outline"],
    ["hot_water", "Hot water", "material-symbols-light--water-heater-outline"],
    ["backup_power", "Backup power", "material-symbols-light--power-plug-outline"],
    ["internet_fiber", "Internet fiber", "material-symbols-light--wifi-outline"],
  ];
  for (const [key, label, image] of simple) {
    const values = answerValues(listing, key);
    if (!values.length) continue;
    let value = readable(values[0]);
    if (key === "private_rooftop_terrace" && values[0] === "yes") {
      value = listing.rooftop_access?.mode === "restricted"
        ? `Restricted: ${listing.rooftop_access.conditions ?? ""}`.trim()
        : "Open access";
    }
    items.push({ id: key, label, value, icon: image });
  }
  for (const [key, label, image] of [
    ["cooling", "Cooling", "material-symbols-light--mode-fan-outline-rounded"],
    ["security", "Security", "healthicons--security-worker-outline"],
  ]) {
    const values = answerValues(listing, key);
    if (values.length) items.push({ id: key, label, value: values.map(readable).join(", "), icon: image });
  }
  if (listing.extras_text?.trim()) items.push({ id: "extras_text", label: "Extras", value: listing.extras_text.trim(), icon: "material-symbols-light--edit-note-outline" });
  return withPlaceholderStatus(items, "amenities", isPreview).map((item) => ({
    ...item,
    ...(listing.amenity_match_status?.[item.id]
      ? { status: listing.amenity_match_status[item.id] }
      : {}),
  }));
}

export function makePreferenceItems(
  listing: Pick<ListingDetailData, "answers"> & Partial<Pick<ListingDetailData, "preference_match_status">>,
  isPreview = false,
) {
  const fields: [string, string, string][] = [
    ["tenant_type", "Tenant type", "material-symbols-light--groups-outline"],
    ["pets", "Pets", "guidance--no-pets-allowed"],
    ["dietary", "Dietary", "material-symbols-light--restaurant-outline"],
    ["parties", "Parties", "material-symbols-light--celebration-outline"],
    ["smoking", "Smoking", "fluent-emoji-flat--no-smoking"],
    ["alcohol", "Alcohol", "material-symbols-light--liquor-outline"],
    ["curfew", "Curfew", "material-symbols-light--bedtime-outline"],
    ["visitors", "Visitors", "material-symbols-light--doorbell-outline"],
    ["terrace_access", "Terrace access", "material-symbols-light--roofing-outline"],
    ["religious_events", "Religious events", "material-symbols-light--temple-hindu-outline"],
  ];
  const items = fields.flatMap(([key, label, image]) => {
    const values = answerValues(listing, key);
    return values.length ? [{ id: key, label, value: values.map(readable).join(", "), icon: image }] : [];
  });
  return withPlaceholderStatus(items, "preferences", isPreview).map((item) => ({
    ...item,
    ...(listing.preference_match_status?.[item.id]
      ? { status: listing.preference_match_status[item.id] }
      : {}),
  }));
}

export function DetailTile({ item, numeric = false }: { item: DetailItem; numeric?: boolean }) {
  return (
    <article className={`listing-detail-tile${numeric ? " is-numeric" : ""}${item.status === "Conflict" ? " is-conflict" : ""}`}>
      <img className="listing-detail-tile__icon" src={icon(item.icon)} alt="" />
      {numeric ? <strong className="listing-detail-tile__number">{item.value}</strong> : null}
      <span className="listing-detail-tile__label">{item.label}</span>
      {!numeric ? <span className="listing-detail-tile__value">{item.value}</span> : null}
      {item.status ? <span className={`listing-detail-tile__status ${item.status === "Conflict" ? "is-conflict" : ""}`}>{item.status}</span> : null}
    </article>
  );
}

function ExpandableSection({ title, items, numericPreview = false, onEdit }: { title: string; items: DetailItem[]; numericPreview?: boolean; onEdit: () => void }) {
  const [expanded, setExpanded] = useState(false);
  const visibleItems = expanded ? items : items.slice(0, 8);
  const canExpand = items.length > 8;
  return (
    <section className="listing-detail-section" aria-label={title}>
      <div className="listing-draft-preview-section-heading"><h2 className="listing-detail-section__title">{title}</h2><AnimatedLinkButton variant="outline" className="listing-draft-preview-edit" onClick={onEdit}>Edit</AnimatedLinkButton></div>
      <div className="listing-detail-section__grid">
        {visibleItems.map((item) => <DetailTile key={item.id} item={item} numeric={numericPreview && ["bedrooms", "bathrooms_total", "kitchen_count", "total_floors", "size_value", "balconies"].includes(item.id)} />)}
      </div>
      {canExpand ? (
        <button className="listing-detail-section__toggle" type="button" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>
          <span>{expanded ? "View less" : "View more"}</span>
          <ChevronDown size={19} className={expanded ? "is-expanded" : ""} aria-hidden="true" />
        </button>
      ) : null}
    </section>
  );
}

export function ListingDraftReviewSections({ listing, onEdit }: { listing: ListingDetailData; onEdit: (target: ListingDraftEditTarget) => void }) {
  const isPreview = listing.id.includes("preview");
  return (
    <div className="listing-detail-sections">
      {listing.description?.trim() ? (
        <section className="listing-detail-about" aria-label="Property description">
          <AnimatedLinkButton variant="outline" className="listing-draft-preview-edit listing-draft-preview-edit--about" onClick={() => onEdit("description")}>Edit description</AnimatedLinkButton>
          <p className="listing-detail-description-copy">{listing.description.trim()}</p>
        </section>
      ) : null}
      {!listing.description?.trim() ? <AnimatedLinkButton variant="outline" className="listing-draft-preview-edit listing-draft-preview-edit--about" onClick={() => onEdit("description")}>Add description</AnimatedLinkButton> : null}
      <ExpandableSection title="Description" items={makeDescriptionItems(listing, isPreview)} numericPreview onEdit={() => onEdit("details")} />
      <ExpandableSection title="Amenities" items={makeAmenityItems(listing, isPreview)} onEdit={() => onEdit("amenities")} />
      <ExpandableSection title="Preferences" items={makePreferenceItems(listing, isPreview)} onEdit={() => onEdit("preferences")} />
    </div>
  );
}
