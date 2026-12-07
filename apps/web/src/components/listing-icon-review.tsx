"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, ExternalLink, X } from "lucide-react";
import Link from "next/link";
import "./listing-icon-review.css";

type IconOption = {
  label: string;
  icon: string;
  note?: string;
};

type Picker = {
  title: string;
  mode: "multi" | "single" | "conditional" | "floor";
  options: IconOption[];
  note?: string;
};

type ReviewField = {
  label: string;
  icon: string;
  note: string;
  state: string;
  picker?: string;
};

const pickers: Record<string, Picker> = {
  tenant_type: {
    title: "Tenant type",
    mode: "multi",
    options: [
      { label: "Bachelors", icon: "material-symbols-light:person-outline" },
      { label: "Family", icon: "material-symbols-light:family-restroom-outline", note: "Married couples only" },
      { label: "All allowed", icon: "carbon:user-multiple", note: "Exclusive choice" },
    ],
    note: "Landlord can choose more than one. All allowed clears the other selections.",
  },
  private_rooftop_terrace: {
    title: "Private rooftop terrace",
    mode: "conditional",
    options: [
      { label: "Open access", icon: "material-symbols-light:door-open-outline" },
      { label: "Restricted access", icon: "material-symbols-light:lock-outline", note: "Add the access conditions" },
    ],
    note: "Restricted access reveals a conditions field. Exact condition choices are still to be decided.",
  },
  floor_level: {
    title: "Floor selection",
    mode: "floor",
    options: [{ label: "Floor number", icon: "material-symbols-light:stairs-outline-rounded", note: "Shown as an ordinal, e.g. 4th floor" }],
    note: "The landlord can add another floor beside the first. This is a multi-floor listing preview.",
  },
  cooling: {
    title: "Cooling",
    mode: "multi",
    options: [
      { label: "AC installed", icon: "material-symbols-light:ac-unit" },
      { label: "Ceiling fans", icon: "material-symbols-light:mode-fan-outline-rounded" },
    ],
    note: "Landlord opens the option picker and can select every cooling feature that applies.",
  },
  security: {
    title: "Security",
    mode: "multi",
    options: [
      { label: "Gate guard", icon: "healthicons:security-worker-outline" },
      { label: "CCTV", icon: "mdi:cctv" },
    ],
    note: "Only gate guard and CCTV remain; landlord can select either or both.",
  },
  bathroom_attachment: {
    title: "Bathroom attachment",
    mode: "single",
    options: [
      { label: "Attached", icon: "solar:bath-linear" },
      { label: "Common", icon: "material-symbols-light:shower-outline" },
    ],
  },
  furnishing: {
    title: "Furnishing",
    mode: "single",
    options: [
      { label: "Unfurnished", icon: "material-symbols-light:chair-outline" },
      { label: "Semi-furnished", icon: "material-symbols-light:chair-outline" },
      { label: "Fully furnished", icon: "material-symbols-light:weekend-outline" },
    ],
  },
  property_type: {
    title: "Property type",
    mode: "single",
    options: [
      { label: "Full flat", icon: "material-symbols-light:apartment-outline" },
      { label: "Single room", icon: "material-symbols-light:bed-outline-rounded" },
      { label: "Whole house", icon: "material-symbols-light:house-outline" },
    ],
  },
};

const summaryFields: ReviewField[] = [
  { label: "Title", icon: "material-symbols-light:title-outline", note: "Listing title", state: "Landlord's title" },
  { label: "Rent", icon: "material-symbols-light:payments-outline", note: "NPR per month", state: "Rent amount" },
  { label: "Bedrooms", icon: "material-symbols-light:bed-outline-rounded", note: "Exact number", state: "Bedroom count" },
  { label: "Bathrooms", icon: "solar:bath-linear", note: "Exact number", state: "Bathroom count" },
  { label: "Size", icon: "material-symbols-light:square-foot-outline", note: "Square feet only", state: "Size in sq ft" },
  { label: "Location pin", icon: "lucide:map-pin-search", note: "Exact landlord pin", state: "Map point" },
  { label: "Posted date", icon: "material-symbols-light:calendar-month-outline", note: "Formatted from created_at", state: "Creation date" },
  { label: "Listing photos", icon: "material-symbols-light:photo-library-outline", note: "Ordered API photos", state: "Photo gallery" },
];

const descriptionFields: ReviewField[] = [
  { label: "Floor level", icon: "material-symbols-light:stairs-outline-rounded", note: "Pick a number; add another floor beside it.", state: "Ordinal floor labels", picker: "floor_level" },
  { label: "Furnishing", icon: "material-symbols-light:chair-outline", note: "Unfurnished · Semi-furnished · Fully furnished", state: "Landlord selection", picker: "furnishing" },
  { label: "Property type", icon: "material-symbols-light:apartment-outline", note: "Full flat · Single room · Whole house", state: "Landlord selection", picker: "property_type" },
  { label: "Bathroom attachment", icon: "solar:bath-linear", note: "Attached · Common", state: "Popup selection", picker: "bathroom_attachment" },
  { label: "Rent amount", icon: "material-symbols-light:payments-outline", note: "NPR per month · required", state: "Numeric" },
  { label: "Bedrooms", icon: "material-symbols-light:bed-outline-rounded", note: "Required numeric count", state: "Numeric" },
  { label: "Bathrooms", icon: "solar:bath-linear", note: "Required numeric count", state: "Numeric" },
  { label: "Kitchen count", icon: "material-symbols-light:countertops-outline", note: "Required numeric count; kitchen appliances are removed", state: "Numeric" },
  { label: "Balconies", icon: "iconoir:balcony", note: "Required numeric count", state: "Numeric" },
  { label: "Total floors", icon: "material-symbols-light:stairs-outline-rounded", note: "Required numeric count", state: "Numeric" },
  { label: "Size", icon: "material-symbols-light:square-foot-outline", note: "Square feet · optional", state: "Numeric" },
  { label: "Max people", icon: "material-symbols-light:groups-outline", note: "Optional listing capacity", state: "Numeric" },
  { label: "Road access width", icon: "material-symbols-light:road-outline", note: "Feet · optional", state: "Numeric" },
  { label: "Main road distance", icon: "material-symbols-light:route-outline", note: "Kilometers · optional", state: "Numeric" },
];

const amenityFields: ReviewField[] = [
  { label: "Pooja room", icon: "material-symbols-light:temple-hindu-outline", note: "Select = Yes · unselected = No", state: "Yes / No" },
  { label: "Private rooftop terrace", icon: "material-symbols-light:roofing-outline", note: "Open access or restricted with conditions", state: "Configure in popup", picker: "private_rooftop_terrace" },
  { label: "Bike parking", icon: "material-symbols-light:pedal-bike-outline", note: "Select = Yes · unselected = No", state: "Yes / No" },
  { label: "Car parking", icon: "material-symbols-light:local-parking-outline", note: "Select = Yes · unselected = No", state: "Yes / No" },
  { label: "EV charging", icon: "material-symbols:ev-charger", note: "Select = Yes · unselected = No", state: "Yes / No" },
  { label: "Water supply", icon: "material-symbols-light:water-drop-outline", note: "Select = Yes · unselected = No", state: "Yes / No" },
  { label: "Hot water", icon: "material-symbols-light:water-heater-outline", note: "Select = Yes · unselected = No", state: "Yes / No" },
  { label: "Backup power", icon: "material-symbols-light:power-plug-outline", note: "Select = Yes · unselected = No", state: "Yes / No" },
  { label: "Internet fiber", icon: "material-symbols-light:wifi-outline", note: "Select = Yes · unselected = No", state: "Yes / No" },
  { label: "Cooling", icon: "material-symbols-light:mode-fan-outline-rounded", note: "AC installed · Ceiling fans", state: "Multi-select popup", picker: "cooling" },
  { label: "Security", icon: "healthicons:security-worker-outline", note: "Gate guard · CCTV", state: "Multi-select popup", picker: "security" },
  { label: "Extras", icon: "material-symbols-light:edit-note-outline", note: "Landlord writes extra amenities in a text field", state: "Free text" },
];

const preferenceFields: ReviewField[] = [
  { label: "Tenant type", icon: "material-symbols-light:groups-outline", note: "Bachelors · Family · All allowed", state: "Multi-select popup", picker: "tenant_type" },
  { label: "Pets", icon: "guidance:no-pets-allowed", note: "Yes · No", state: "Optional" },
  { label: "Dietary", icon: "material-symbols-light:restaurant-outline", note: "Non-veg allowed · Pure veg only", state: "Optional" },
  { label: "Parties", icon: "material-symbols-light:celebration-outline", note: "Parties · Small gatherings · Quiet hours", state: "Optional" },
  { label: "Smoking", icon: "fluent-emoji-flat:no-smoking", note: "Inside · Balcony/outdoors · Strictly non-smoking", state: "Optional" },
  { label: "Alcohol", icon: "material-symbols-light:liquor-outline", note: "Allowed · Not allowed", state: "Optional" },
  { label: "Curfew", icon: "material-symbols-light:bedtime-outline", note: "No curfew · Strict · Negotiable", state: "Optional" },
  { label: "Visitors", icon: "material-symbols-light:doorbell-outline", note: "Anytime · Daytime only · Family only", state: "Optional" },
  { label: "Terrace access", icon: "material-symbols-light:roofing-outline", note: "Open rooftop · Fixed hours/drying only", state: "Optional" },
  { label: "Religious events", icon: "material-symbols-light:temple-hindu-outline", note: "Small pujas · Fire/havan restricted", state: "Optional" },
];

const matchGroups = [
  { label: "Amenities", icon: "material-symbols-light:home-repair-service-outline", note: "Match result appears below this icon and label." },
  { label: "Preferences", icon: "material-symbols-light:groups-outline", note: "Includes tenant type and housing rules." },
  { label: "Description", icon: "material-symbols-light:apartment-outline", note: "Structured property facts and numeric details." },
];

function iconifyUrl(icon: string) {
  return `/icons/listing-detail/${icon.replace(":", "--")}.svg`;
}

function IconifyGlyph({ icon, size = 24 }: { icon: string; size?: number }) {
  return <img className="icon-review-glyph" src={iconifyUrl(icon)} width={size} height={size} alt="" aria-hidden="true" loading="lazy" />;
}

function IconLink({ icon }: { icon: string }) {
  const [prefix, name] = icon.split(":");
  return (
    <a className="icon-review-icon-id" href={`https://icon-sets.iconify.design/${prefix}/${name}/`} target="_blank" rel="noreferrer">
      {icon}<ExternalLink size={11} aria-hidden="true" />
    </a>
  );
}

function FieldRow({ field, onOpen }: { field: ReviewField; onOpen: (key: string) => void }) {
  return (
    <article className="icon-review-field">
      <div className="icon-review-field-head">
        <IconifyGlyph icon={field.icon} size={25} />
        <div className="icon-review-field-copy">
          <div className="icon-review-label-line">
            <h3>{field.label}</h3>
            <span>{field.state}</span>
          </div>
          <p>{field.note}</p>
        </div>
      </div>
      <div className="icon-review-field-foot">
        <IconLink icon={field.icon} />
        {field.picker ? <button type="button" onClick={() => onOpen(field.picker!)}>Preview landlord popup</button> : null}
      </div>
    </article>
  );
}

function FieldSection({ title, count, note, fields, onOpen }: { title: string; count: string; note: string; fields: ReviewField[]; onOpen: (key: string) => void }) {
  return (
    <section className="icon-review-section" aria-label={title}>
      <div className="icon-review-section-heading">
        <div><h2>{title}</h2><p>{note}</p></div>
        <span>{count}</span>
      </div>
      <div className="icon-review-fields">
        {fields.map((field) => <FieldRow key={field.label} field={field} onOpen={onOpen} />)}
      </div>
    </section>
  );
}

function PickerDialog({ picker, onClose }: { picker: Picker; onClose: () => void }) {
  const [selected, setSelected] = useState<string[]>([]);
  const [floors, setFloors] = useState([1]);
  const [restricted, setRestricted] = useState(false);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) { if (event.key === "Escape") onClose(); }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  function toggleOption(label: string) {
    setSelected((current) => picker.mode === "multi"
      ? current.includes(label) ? current.filter((item) => item !== label) : [...current, label]
      : [label]);
    if (picker.mode === "conditional") setRestricted(label === "Restricted access");
  }

  return (
    <div className="icon-review-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="icon-review-modal" role="dialog" aria-modal="true" aria-labelledby="icon-review-modal-title">
        <div className="icon-review-modal-header">
          <div><span className="icon-review-kicker">Landlord input preview</span><h2 id="icon-review-modal-title">{picker.title}</h2></div>
          <button className="icon-review-close" type="button" onClick={onClose} aria-label="Close preview"><X size={20} /></button>
        </div>
        <p className="icon-review-modal-note">Tap a choice to preview the popup. These selections are only for icon review; nothing is saved.</p>
        {picker.mode === "floor" ? (
          <div className="icon-review-floor-widget">
            <div className="icon-review-floor-title"><IconifyGlyph icon={picker.options[0].icon} size={26} /><div><strong>Choose floor number(s)</strong><p>Each selection is shown as an ordinal, for example “4th floor”. Add another selector beside it when needed.</p></div></div>
            <div className="icon-review-floor-selectors">
              {floors.map((floor, index) => (
                <label key={index} className="icon-review-floor-selector">
                  <span>Floor {index + 1}</span>
                  <select value={floor} onChange={(event) => setFloors((current) => current.map((value, item) => item === index ? Number(event.target.value) : value))}>
                    {Array.from({ length: 201 }, (_, value) => value).map((value) => <option key={value} value={value}>{value === 0 ? "Ground floor" : `${value}${value % 100 >= 11 && value % 100 <= 13 ? "th" : value % 10 === 1 ? "st" : value % 10 === 2 ? "nd" : value % 10 === 3 ? "rd" : "th"} floor`}</option>)}
                  </select>
                  {floors.length > 1 ? <button type="button" onClick={() => setFloors((current) => current.filter((_, item) => item !== index))} aria-label={`Remove floor ${index + 1}`}>Remove</button> : null}
                </label>
              ))}
              <button className="icon-review-add-floor" type="button" disabled={floors.length >= 50} onClick={() => setFloors((current) => [...current, current.length + 1])}>+ Add another floor</button>
            </div>
            <div className="icon-review-floor-result"><strong>Tenant display preview</strong><span>{floors.map((floor) => floor === 0 ? "Ground floor" : `${floor}${floor % 100 >= 11 && floor % 100 <= 13 ? "th" : floor % 10 === 1 ? "st" : floor % 10 === 2 ? "nd" : floor % 10 === 3 ? "rd" : "th"} floor`).join(" · ")}</span></div>
          </div>
        ) : (
          <div className="icon-review-picker-options">
            {picker.options.map((option) => {
              const active = selected.includes(option.label);
              return (
                <button key={option.label} type="button" className={`icon-review-option${active ? " is-selected" : ""}`} onClick={() => toggleOption(option.label)} aria-pressed={active}>
                  <IconifyGlyph icon={option.icon} size={24} />
                  <span><strong>{option.label}</strong>{option.note ? <small>{option.note}</small> : null}</span>
                  <i aria-hidden="true">{active ? "✓" : ""}</i>
                </button>
              );
            })}
            {picker.mode === "conditional" && restricted ? (
              <label className="icon-review-condition">Access conditions<input type="text" placeholder="Landlord describes the restriction" /></label>
            ) : null}
          </div>
        )}
        {picker.note ? <p className="icon-review-note-box">{picker.note}</p> : null}
        <div className="icon-review-modal-footer"><span>{picker.mode === "multi" ? "Multiple choices" : picker.mode === "conditional" ? "Choose one; restriction reveals conditions" : "Choose one"}</span><button type="button" onClick={onClose}>Done</button></div>
      </section>
    </div>
  );
}

export function ListingIconReview() {
  const [activePicker, setActivePicker] = useState<string | null>(null);
  const activePickerConfig = activePicker ? pickers[activePicker] : null;

  return (
    <div className="icon-review-page">
      <header className="icon-review-header">
        <Link href="/app" className="icon-review-back"><ArrowLeft size={16} /> Back to Rentra</Link>
        <div className="icon-review-title-row">
          <div><span className="icon-review-kicker">Tenant listing detail · review draft</span><h1>Field & icon review</h1></div>
          <span className="icon-review-version">ICON REVIEW ONLY</span>
        </div>
        <p className="icon-review-intro">Review the renter-facing icon and label pairings before we lock the listing detail components. Open a landlord popup preview to see how configurable choices are entered.</p>
      </header>

      <section className="icon-review-counts" aria-label="Planned listing information counts">
        <div><strong>25</strong><span>registry fields</span></div>
        <div><strong>10</strong><span>numeric values</span></div>
        <div><strong>1</strong><span>free-text Extras field</span></div>
        <p>Display grouping: Description · Amenities · Preferences</p>
      </section>

      <FieldSection title="Listing summary" count="8 display items" note="Fetched from listing detail; photos remain the ordered gallery." fields={summaryFields} onOpen={setActivePicker} />
      <FieldSection title="Description" count="4 property facts · 10 numeric values" note="Structured listing information, not free-text prose. Required numeric values are marked in each row." fields={descriptionFields} onOpen={setActivePicker} />
      <FieldSection title="Amenities" count="11 fields + Extras text" note="Unselected yes/no controls mean No. Configurable fields open a landlord popup; only entered values appear to tenants." fields={amenityFields} onOpen={setActivePicker} />
      <FieldSection title="Preferences" count="10 fields · tenant type included" note="Tenant type stays multi-select and is displayed under Preferences with housing rules." fields={preferenceFields} onOpen={setActivePicker} />

      <section className="icon-review-section icon-review-match-section" aria-label="Match indicators">
        <div className="icon-review-section-heading"><div><h2>Match indicators</h2><p>Tenant-side presentation plan. Backend match status must be returned by the API; the page never calculates it.</p></div><span>3 groups</span></div>
        <div className="icon-review-match-rows">
          {matchGroups.map((group) => (
            <div key={group.label} className="icon-review-match-row"><IconifyGlyph icon={group.icon} size={23} /><div><strong>{group.label}</strong><p>{group.note}</p></div><span>Match result below icon</span></div>
          ))}
        </div>
        <p className="icon-review-api-note"><strong>API status:</strong> listing summary, numeric fields, active answers, floor positions, Extras text, and rooftop access are supported by the repository API/migration. Apply the migration to Supabase and wire the landlord form before these values are saved from the product UI. A complete per-listing matched/missed-check response is still needed for real match indicators.</p>
      </section>

      <footer className="icon-review-footer">
        <div><strong>Before final detail hookup</strong><p>Verify icons and label pairings here. Then we can make the approved rows reusable and finish the API-bound detail page.</p></div>
        <a href="https://icon-sets.iconify.design/material-symbols-light/" target="_blank" rel="noreferrer">Browse Material Symbols Light <ExternalLink size={14} /></a>
      </footer>
      {activePickerConfig && activePicker ? <PickerDialog key={activePicker} picker={activePickerConfig} onClose={() => setActivePicker(null)} /> : null}
    </div>
  );
}
