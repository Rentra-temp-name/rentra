"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Building2, ChevronDown, Share2, SlidersHorizontal, X } from "lucide-react";
import type { ListingDetailData } from "@/components/listing-detail";
import { DetailTile, formatNumeric, makePreferenceItems } from "@/components/listing-detail-sections";
import { ListingDraftReviewSections, type ListingDraftEditTarget } from "@/components/listing-draft-review-sections";
import { ListingPhotoGallery } from "@/components/listing-photo-gallery";
import { ListingContactButtons } from "@/components/listing-contact-buttons";
import { AnimatedLinkButton } from "@/components/animated-button";
import { useDialogScrollLock } from "@/lib/use-dialog-scroll-lock";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { getPublicProfile, type PublicProfile } from "@/lib/api";

const assetPathPrefix = "/assets";
const imgBasemapImage = `${assetPathPrefix}/d6c9f.png`;
const imgVector = `${assetPathPrefix}/6ea88.svg`;
const imgEllipse2 = `${assetPathPrefix}/56c7d.svg`;
const imgVector1 = `${assetPathPrefix}/98df3.svg`;
const imgVector2 = `${assetPathPrefix}/7b8b2.svg`;
const imgHeroiconsOutlineStatusOnline = `${assetPathPrefix}/26bc2.svg`;
const imgEllipse4 = `${assetPathPrefix}/5a07e.svg`;
const imgWeuiArrowOutlined = `${assetPathPrefix}/3ed55.svg`;
const imgWeuiArrowOutlined1 = `${assetPathPrefix}/84591.svg`;

export function ListingDraftTenantPreview({
  listing,
  saved,
  saving,
  saveError,
  onToggleSaved,
  onEdit,
}: {
  listing: ListingDetailData;
  saved: boolean;
  saving: boolean;
  saveError: string;
  onToggleSaved: () => void;
  onEdit: (target: ListingDraftEditTarget) => void;
}) {
  const [listerProfileOpen, setListerProfileOpen] = useState(false);
  const [preferencesExpanded, setPreferencesExpanded] = useState(false);
  const [publicProfile, setPublicProfile] = useState<PublicProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const listerProfileDialogRef = useRef<HTMLDialogElement>(null);
  useDialogScrollLock(listerProfileOpen);
  useEffect(() => {
    let active = true;
    if (!listerProfileOpen || !listing.owner_profile_id) {
      setPublicProfile(null);
      setProfileLoading(false);
      return;
    }
    setProfileLoading(true);
    void (async () => {
      try {
        let accessToken: string | undefined;
        try {
          const supabase = createSupabaseBrowserClient();
          const { data: { session } } = await supabase.auth.getSession();
          accessToken = session?.access_token;
        } catch {
          // Public profile data can still be loaded while signed out.
        }
        const result = await getPublicProfile(listing.owner_profile_id!, accessToken);
        if (active) setPublicProfile(result);
      } catch {
        if (active) setPublicProfile(null);
      } finally {
        if (active) setProfileLoading(false);
      }
    })();
    return () => { active = false; };
  }, [listerProfileOpen, listing.owner_profile_id]);
  useEffect(() => {
    const dialog = listerProfileDialogRef.current;
    if (!dialog) return;
    if (listerProfileOpen && !dialog.open) dialog.showModal();
    else if (!listerProfileOpen && dialog.open) dialog.close();
  }, [listerProfileOpen]);

  const previewPhoto = listing.id.includes("preview") ? `${assetPathPrefix}/11b5b.png` : null;
  const listerInitials = (listing.display_name ?? "Rentra")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
  const location = listing.location_label ?? (listing.point ? `${Math.abs(listing.point.latitude).toFixed(3)}° ${listing.point.latitude >= 0 ? "N" : "S"}, ${Math.abs(listing.point.longitude).toFixed(3)}° ${listing.point.longitude >= 0 ? "E" : "W"}` : "");
  const mapSrc = listing.point
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${listing.point.longitude - 0.012}%2C${listing.point.latitude - 0.008}%2C${listing.point.longitude + 0.012}%2C${listing.point.latitude + 0.008}&layer=mapnik&marker=${listing.point.latitude}%2C${listing.point.longitude}`
    : null;
  const rentValue = Number(listing.rent_amount);
  const rent = `Rs. ${Number.isFinite(rentValue) ? new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(rentValue) : listing.rent_amount}/month`;
  const primarySpecs = ([
    ["bedrooms", "Bed"],
    ["bathrooms_total", "Bath"],
    ["size_value", "Sq.ft"],
  ] as const).flatMap(([key, label]) => {
    const value = listing.numeric[key];
    return value?.trim() ? [{ key, text: `${formatNumeric(value)} ${label}` }] : [];
  });
  const whatsappNumber = listing.whatsapp?.replace(/\D/g, "");
  const whatsappHref = whatsappNumber ? `https://wa.me/${whatsappNumber.startsWith("977") ? whatsappNumber : `977${whatsappNumber.replace(/^0/, "")}`}` : null;
  const profileName = publicProfile?.display_name ?? listing.display_name ?? "Landlord";
  const profileInitials = profileName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join("");
  const profilePreferenceItems = publicProfile
    ? makePreferenceItems({ answers: publicProfile.preferences.selections, preference_match_status: publicProfile.preference_match_status })
    : [];
  const postedAge = (value: string) => { const days = Math.floor(Math.max(0, Date.now() - new Date(value).getTime()) / 86400000); return !Number.isFinite(days) || days === 0 ? "Today" : days === 1 ? "1 day ago" : `${days} days ago`; };
  return (
    <div
      className="listing-handoff-root bg-[#f7f7f7] relative min-h-[4427px] w-full overflow-hidden"
      data-node-id="1:18"
      data-name="Tenant - Card Screen"
    >
      <div
        className="absolute h-[10px] left-[calc(25%+29px)] top-[28px] w-[6px]"
        data-node-id="1:25"
        data-name="mdi:letter-r"
      />
      <div
        className="absolute content-stretch flex flex-col gap-[100px] items-start left-[8px] top-[151px] w-[1230px]"
        data-node-id="1:26"
      >
        <div
          className="content-stretch flex gap-[30px] items-center relative shrink-0 w-full"
          data-node-id="1:27"
        >
          <ListingPhotoGallery photos={listing.photos} fallbackPhoto={previewPhoto} />
          <AnimatedLinkButton variant="outline" className="listing-draft-preview-edit listing-draft-preview-edit--photos" onClick={() => onEdit("photos")}>Edit photos</AnimatedLinkButton>
          <div
            className="content-stretch flex flex-col gap-[45px] items-start relative shrink-0 w-[561px]"
            data-node-id="1:40"
          >
            <div
              className="content-stretch flex flex-col gap-[20px] items-start relative shrink-0 w-full"
              data-node-id="1:41"
            >
              <div
                className="content-stretch flex items-center justify-between relative shrink-0 w-full"
                data-node-id="1:42"
              >
                <div
                  className="content-stretch flex items-center mr-[-498.463px] pr-[11px] relative shrink-0 w-[1038px]"
                  data-node-id="1:43"
                >
                  <p
                    className="[word-break:break-word] font-['IBM_Plex_Sans:Medium'] font-medium leading-[normal] relative shrink-0 text-[#2b2b2b] text-[28px] w-[713px]"
                    data-node-id="1:44"
                    style={{ fontVariationSettings: '"wdth" 100' }}
                  >
                    {listing.title}
                  </p>
                </div>
                <AnimatedLinkButton variant="outline" className="listing-draft-preview-edit listing-draft-preview-edit--title" onClick={() => onEdit("title")}>Edit title</AnimatedLinkButton>
                <button
                  className="listing-detail-save-button"
                  type="button"
                  aria-label={saved ? "Remove from saved listings" : "Save listing"}
                  aria-pressed={saved}
                  disabled={saving}
                  onClick={onToggleSaved}
                  data-node-id="1:45"
                >
                  <img alt="" src={saved ? "/rentra-cards/83d3b.svg" : imgVector} />
                </button>
              </div>
              <div
                className="content-stretch flex items-center justify-center relative shrink-0"
                data-node-id="1:46"
              >
                <p
                  className="[word-break:break-word] font-['IBM_Plex_Sans:Regular'] font-normal leading-[1.5] relative shrink-0 text-[#908e8e] text-[16px] w-[498px]"
                  data-node-id="1:47"
                  style={{ fontVariationSettings: '"wdth" 100' }}
                >
                  {location}
                </p>
              </div>
            </div>
            <div
              className="content-stretch flex flex-wrap gap-[10px] items-center relative shrink-0 w-full"
              data-node-id="1:48"
            >
              {primarySpecs.map((spec, index) => (
                <p
                  key={spec.key}
                  className="[word-break:break-word] font-['IBM_Plex_Sans:Regular'] font-normal leading-[1.5] relative shrink-0 text-[#2b2b2b] text-[16px] whitespace-nowrap"
                  style={{ fontVariationSettings: '"wdth" 100' }}
                >
                  {index > 0 ? <span aria-hidden="true" style={{ marginRight: 10 }}>•</span> : null}
                  {spec.text}
                </p>
              ))}
              <AnimatedLinkButton variant="outline" className="listing-draft-preview-edit listing-draft-preview-edit--details" onClick={() => onEdit("details")}>Edit details</AnimatedLinkButton>
            </div>
            <div
              className="content-stretch flex items-end pr-[10px] relative shrink-0 w-full"
              data-node-id="1:54"
            >
              <div
                className="content-stretch flex items-center justify-center relative shrink-0"
                data-node-id="1:55"
              >
                <p
                  className="[word-break:break-word] font-['IBM_Plex_Sans:Medium'] font-medium leading-[normal] relative shrink-0 text-[#2b2b2b] text-[28px] whitespace-nowrap"
                  data-node-id="1:56"
                  style={{ fontVariationSettings: '"wdth" 100' }}
                >
                  {rent}
                </p>
              </div>
              <AnimatedLinkButton variant="outline" className="listing-draft-preview-edit" onClick={() => onEdit("price")}>Edit price</AnimatedLinkButton>
            </div>
            <div
              className="content-stretch flex items-start justify-center relative shrink-0 w-full"
              data-node-id="1:57"
            >
              <div
                className="content-stretch flex flex-col items-center relative shrink-0"
                data-node-id="1:58"
              >
                <div
                  className="content-stretch flex flex-col items-center justify-center relative shrink-0"
                  data-node-id="1:59"
                >
                  <div
                    className="content-stretch flex gap-[22px] items-end justify-center relative shrink-0"
                    data-node-id="1:60"
                  >
                    <AnimatedLinkButton
                      href={listing.whatsapp ? `tel:${listing.whatsapp}` : null}
                      icon={<img className="listing-handoff-call-icon" src={imgVector1} alt="" aria-hidden="true" />}
                      className="listing-handoff-action-button"
                      ariaLabel="Call the landlord"
                    >Call</AnimatedLinkButton>
                    <AnimatedLinkButton
                      href={whatsappHref}
                      icon={<img className="listing-handoff-message-icon" src={imgVector2} alt="" aria-hidden="true" />}
                      variant="outline"
                      target="_blank"
                      rel="noreferrer"
                      className="listing-handoff-action-button"
                      ariaLabel="Message the landlord"
                    >Message</AnimatedLinkButton>
                  </div>
                </div>
              </div>
            </div>
            <div
              className="content-stretch flex gap-[35px] h-[24px] items-center justify-center relative shrink-0 w-[531px]"
              data-node-id="1:67"
            >
              <div
                className="content-stretch flex gap-[6px] items-center relative shrink-0"
                data-node-id="1:68"
              >
                <div
                  className="relative shrink-0 size-[24px]"
                  data-node-id="1:69"
                  data-name="heroicons-outline:status-online"
                >
                  <img
                    alt=""
                    className="absolute block inset-0 max-w-none size-full"
                    src={imgHeroiconsOutlineStatusOnline}
                  />
                </div>
                <p
                  className="[word-break:break-word] font-['IBM_Plex_Sans:Regular'] font-normal leading-[normal] relative shrink-0 text-[#1f7418] text-[16px] whitespace-nowrap"
                  data-node-id="1:71"
                  style={{ fontVariationSettings: '"wdth" 100' }}
                >
                  Active
                </p>
              </div>
              <div className="relative shrink-0 size-[8px]" data-node-id="1:72">
                <img
                  alt=""
                  className="absolute block inset-0 max-w-none size-full"
                  src={imgEllipse4}
                />
              </div>
              <p
                className="[word-break:break-word] font-['IBM_Plex_Sans:Regular'] font-normal leading-[normal] relative shrink-0 text-[#1f7418] text-[16px] whitespace-nowrap"
                data-node-id="1:73"
                style={{ fontVariationSettings: '"wdth" 100' }}
              >
                {postedAge(listing.created_at)}
              </p>
            </div>
          </div>
        </div>
        <div
          className="content-stretch flex items-start justify-center relative shrink-0 w-full"
          data-node-id="1:74"
        >
          <div
            className="content-stretch flex flex-col gap-[10px] items-center relative shrink-0"
            data-node-id="1:75"
          >
            <p
              className="[word-break:break-word] font-['Arial'] font-semibold leading-[normal] not-italic relative shrink-0 text-[#908e8e] text-[14px] whitespace-nowrap"
              data-node-id="1:76"
            >
              Listed by
            </p>
            <div
              className="content-stretch flex items-center relative shrink-0"
              data-node-id="1:77"
            >
              <button
                type="button"
                className="listing-lister-card-trigger"
                aria-haspopup="dialog"
                aria-expanded={listerProfileOpen}
                aria-label={`View ${listing.display_name ?? "owner"}'s profile`}
                onClick={() => setListerProfileOpen(true)}
                data-node-id="1:78"
              >
                <div className="listing-lister-card bg-[#fafafa] content-stretch drop-shadow-[0px_2px_7.5px_rgba(104,104,104,0.08)] flex gap-[20px] items-center pl-[10px] pr-[25px] py-[10px] relative rounded-[30px] shrink-0">
                <div
                  className="relative flex items-center justify-center overflow-hidden rounded-[50px] shrink-0 size-[61px] bg-[#e8eef5] text-[#2275d8] font-semibold"
                  data-node-id="1:79"
                  data-name="photo-1731146375260-8880e7601280 1"
                >
                  <span aria-hidden="true">{listerInitials}</span>
                  {listing.avatar_url ? (
                    <img
                      alt={`${listing.display_name ?? "Lister"} profile photo`}
                      className="absolute inset-0 max-w-none object-cover pointer-events-none rounded-[50px] size-full"
                      src={listing.avatar_url}
                      referrerPolicy="no-referrer"
                      onError={(event) => event.currentTarget.remove()}
                    />
                  ) : null}
                </div>
                <div
                  className="content-stretch flex gap-[66px] items-center relative shrink-0"
                  data-node-id="1:80"
                >
                  <div
                    className="content-stretch flex flex-col items-start relative shrink-0"
                    data-node-id="1:81"
                  >
                    <p
                      className="[word-break:break-word] font-['Arial'] font-semibold leading-[normal] not-italic relative shrink-0 text-[16px] text-black whitespace-nowrap"
                      data-node-id="1:82"
                    >
                      {listing.display_name ?? "Owner"}
                    </p>
                  </div>
                  <div
                    className="content-stretch flex gap-[30px] items-center justify-center relative shrink-0 w-[95px]"
                    data-node-id="1:83"
                  >
                    <div
                      className="content-stretch flex items-center justify-center relative shrink-0"
                      data-node-id="1:84"
                    >
                      <p
                        className="[word-break:break-word] font-['Arial'] font-semibold leading-[normal] not-italic relative shrink-0 text-[#09a413] text-[14px] whitespace-nowrap"
                        data-node-id="1:85"
                      >
                        {listing.active_role === "tenant" ? "Tenant" : listing.active_role === "landlord" ? "Landlord" : "Member"}
                      </p>
                    </div>
                    <div
                      className="h-[36px] relative shrink-0 w-[18px]"
                      data-node-id="1:86"
                      data-name="weui:arrow-outlined"
                    >
                      <img
                        alt=""
                        className="absolute block inset-0 max-w-none size-full"
                        src={imgWeuiArrowOutlined}
                      />
                    </div>
                  </div>
                </div>
                </div>
              </button>
            </div>
          </div>
        </div>
        <ListingDraftReviewSections listing={listing} onEdit={onEdit} />
        <section className="listing-detail-location" data-node-id="1:299" aria-labelledby="listing-location-heading">
          <div className="listing-draft-preview-section-heading listing-draft-preview-section-heading--location"><h2 className="listing-detail-location__heading" id="listing-location-heading" data-node-id="1:301">Location</h2><AnimatedLinkButton variant="outline" className="listing-draft-preview-edit" onClick={() => onEdit("location")}>Edit location</AnimatedLinkButton></div>
          <div className="listing-detail-location__content" data-node-id="1:302">
            <div className="listing-detail-location__map" data-node-id="1:303" data-name="Basemap image">
              {mapSrc ? (
                <iframe title={`Map showing ${location || "listing location"}`} className="listing-detail-map" src={mapSrc} loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
              ) : listing.id.includes("preview") ? (
                <img alt="" className="listing-detail-map__preview" src={imgBasemapImage} />
              ) : <div className="listing-detail-map-empty">Map unavailable</div>}
            </div>
            <address className="listing-detail-location__address">
              {location.split(/,\s*/).filter(Boolean).map((part, index) => <span key={`${part}-${index}`}>{part}</span>)}
            </address>
          </div>
        </section>
        {/* Neighborhood section intentionally commented out until location data is designed.
<div
          className="content-stretch flex flex-col gap-[20px] items-center justify-center relative shrink-0 w-full"
          data-node-id="1:304"
        >
          <div
            className="content-stretch flex flex-col gap-[30px] items-start relative shrink-0 w-full"
            data-node-id="1:305"
          >
            <div
              className="content-stretch flex flex-col items-start relative rounded-[30px] shrink-0 w-full"
              data-node-id="1:306"
            >
              <div
                className="[word-break:break-word] content-stretch flex gap-[10px] items-center justify-center relative shrink-0 whitespace-nowrap"
                data-node-id="1:307"
              >
                <p
                  className="font-['IBM_Plex_Sans:Medium'] font-medium leading-[normal] relative shrink-0 text-[#2b2b2b] text-[22px]"
                  data-node-id="1:308"
                  style={{ fontVariationSettings: '"wdth" 100' }}
                >
                  Neighborhood
                </p>
                <p
                  className="font-['IBM_Plex_Sans:Regular'] font-normal leading-[1.5] relative shrink-0 text-[#908e8e] text-[16px]"
                  data-node-id="1:309"
                  style={{ fontVariationSettings: '"wdth" 100' }}
                >
                  within 300 meters
                </p>
              </div>
            </div>
            <div
              className="content-stretch flex items-start justify-center relative shrink-0 w-full"
              data-node-id="1:310"
            >
              <div
                className="content-stretch flex gap-[132px] items-center relative shrink-0"
                data-node-id="1:311"
              >
                <div
                  className="content-stretch flex flex-col gap-[75px] h-[287px] items-center relative shrink-0 w-[160px]"
                  data-node-id="1:312"
                >
                  <div
                    className="content-stretch flex flex-col gap-[7px] items-center relative shrink-0"
                    data-node-id="1:313"
                  >
                    <div
                      className="relative shrink-0 size-[37px]"
                      data-node-id="1:314"
                      data-name="material-symbols-light:school-outline"
                    >
                      <img
                        alt=""
                        className="absolute block inset-0 max-w-none size-full"
                        src={imgMaterialSymbolsLightSchoolOutline}
                      />
                    </div>
                    <p
                      className="[word-break:break-word] font-['IBM_Plex_Sans:Medium'] font-medium leading-[normal] min-w-full relative shrink-0 text-[20px] text-[rgba(153,153,153,0.6)] text-center w-[min-content]"
                      data-node-id="1:316"
                      style={{ fontVariationSettings: '"wdth" 100' }}
                    >
                      3
                    </p>
                    <p
                      className="[word-break:break-word] font-['IBM_Plex_Sans:Medium'] font-medium leading-[normal] relative shrink-0 text-[18px] text-[rgba(153,153,153,0.6)] text-center whitespace-nowrap"
                      data-node-id="1:317"
                      style={{ fontVariationSettings: '"wdth" 100' }}
                    >
                      Bathrooms
                    </p>
                  </div>
                  <div
                    className="content-stretch flex flex-col gap-[7px] items-center relative shrink-0"
                    data-node-id="1:318"
                  >
                    <div
                      className="relative shrink-0 size-[37px]"
                      data-node-id="1:319"
                      data-name="material-symbols-light:local-police-outline"
                    >
                      <img
                        alt=""
                        className="absolute block inset-0 max-w-none size-full"
                        src={imgMaterialSymbolsLightLocalPoliceOutline}
                      />
                    </div>
                    <p
                      className="[word-break:break-word] font-['IBM_Plex_Sans:Medium'] font-medium leading-[normal] min-w-full relative shrink-0 text-[20px] text-[rgba(153,153,153,0.6)] text-center w-[min-content]"
                      data-node-id="1:321"
                      style={{ fontVariationSettings: '"wdth" 100' }}
                    >
                      3
                    </p>
                    <p
                      className="[word-break:break-word] font-['IBM_Plex_Sans:Medium'] font-medium leading-[normal] relative shrink-0 text-[18px] text-[rgba(153,153,153,0.6)] text-center whitespace-nowrap"
                      data-node-id="1:322"
                      style={{ fontVariationSettings: '"wdth" 100' }}
                    >
                      Bathrooms
                    </p>
                  </div>
                </div>
                <div
                  className="content-stretch flex flex-col gap-[75px] h-[287px] items-center relative shrink-0 w-[160px]"
                  data-node-id="1:323"
                >
                  <div
                    className="content-stretch flex flex-col gap-[7px] items-center relative shrink-0"
                    data-node-id="1:324"
                  >
                    <div
                      className="relative shrink-0 size-[28px]"
                      data-node-id="1:325"
                      data-name="mage:hospital-plus"
                    >
                      <img
                        alt=""
                        className="absolute block inset-0 max-w-none size-full"
                        src={imgMageHospitalPlus}
                      />
                    </div>
                    <p
                      className="[word-break:break-word] font-['IBM_Plex_Sans:Medium'] font-medium leading-[normal] min-w-full relative shrink-0 text-[20px] text-[rgba(153,153,153,0.6)] text-center w-[min-content]"
                      data-node-id="1:327"
                      style={{ fontVariationSettings: '"wdth" 100' }}
                    >
                      3
                    </p>
                    <p
                      className="[word-break:break-word] font-['IBM_Plex_Sans:Medium'] font-medium leading-[normal] relative shrink-0 text-[18px] text-[rgba(153,153,153,0.6)] text-center whitespace-nowrap"
                      data-node-id="1:328"
                      style={{ fontVariationSettings: '"wdth" 100' }}
                    >
                      Bathrooms
                    </p>
                  </div>
                  <div
                    className="content-stretch flex flex-col gap-[7px] items-center relative shrink-0"
                    data-node-id="1:329"
                  >
                    <div
                      className="relative shrink-0 size-[37px]"
                      data-node-id="1:330"
                      data-name="material-symbols-light:train-outline-rounded"
                    >
                      <img
                        alt=""
                        className="absolute block inset-0 max-w-none size-full"
                        src={imgMaterialSymbolsLightTrainOutlineRounded}
                      />
                    </div>
                    <p
                      className="[word-break:break-word] font-['IBM_Plex_Sans:Medium'] font-medium leading-[normal] min-w-full relative shrink-0 text-[20px] text-[rgba(153,153,153,0.6)] text-center w-[min-content]"
                      data-node-id="1:332"
                      style={{ fontVariationSettings: '"wdth" 100' }}
                    >
                      3
                    </p>
                    <p
                      className="[word-break:break-word] font-['IBM_Plex_Sans:Medium'] font-medium leading-[normal] relative shrink-0 text-[18px] text-[rgba(153,153,153,0.6)] text-center whitespace-nowrap"
                      data-node-id="1:333"
                      style={{ fontVariationSettings: '"wdth" 100' }}
                    >
                      Bathrooms
                    </p>
                  </div>
                </div>
                <div
                  className="content-stretch flex flex-col h-[287px] items-center relative shrink-0 w-[160px]"
                  data-node-id="1:334"
                >
                  <div
                    className="content-stretch flex flex-col gap-[7px] items-center relative shrink-0"
                    data-node-id="1:335"
                  >
                    <div
                      className="relative shrink-0 size-[37px]"
                      data-node-id="1:336"
                      data-name="material-symbols-light:local-mall-outline-sharp"
                    >
                      <img
                        alt=""
                        className="absolute block inset-0 max-w-none size-full"
                        src={imgMaterialSymbolsLightLocalMallOutlineSharp}
                      />
                    </div>
                    <p
                      className="[word-break:break-word] font-['IBM_Plex_Sans:Medium'] font-medium leading-[normal] min-w-full relative shrink-0 text-[20px] text-[rgba(153,153,153,0.6)] text-center w-[min-content]"
                      data-node-id="1:338"
                      style={{ fontVariationSettings: '"wdth" 100' }}
                    >
                      3
                    </p>
                    <p
                      className="[word-break:break-word] font-['IBM_Plex_Sans:Medium'] font-medium leading-[normal] relative shrink-0 text-[18px] text-[rgba(153,153,153,0.6)] text-center whitespace-nowrap"
                      data-node-id="1:339"
                      style={{ fontVariationSettings: '"wdth" 100' }}
                    >
                      Bathrooms
                    </p>
                  </div>
                </div>
                <div
                  className="content-stretch flex flex-col h-[287px] items-center relative shrink-0 w-[160px]"
                  data-node-id="1:340"
                >
                  <div
                    className="content-stretch flex flex-col gap-[7px] items-center relative shrink-0"
                    data-node-id="1:341"
                  >
                    <div
                      className="relative shrink-0 size-[37px]"
                      data-node-id="1:342"
                      data-name="fluent-mdl2:cafe"
                    >
                      <img
                        alt=""
                        className="absolute block inset-0 max-w-none size-full"
                        src={imgFluentMdl2Cafe}
                      />
                    </div>
                    <p
                      className="[word-break:break-word] font-['IBM_Plex_Sans:Medium'] font-medium leading-[normal] min-w-full relative shrink-0 text-[20px] text-[rgba(153,153,153,0.6)] text-center w-[min-content]"
                      data-node-id="1:344"
                      style={{ fontVariationSettings: '"wdth" 100' }}
                    >
                      3
                    </p>
                    <p
                      className="[word-break:break-word] font-['IBM_Plex_Sans:Medium'] font-medium leading-[normal] relative shrink-0 text-[18px] text-[rgba(153,153,153,0.6)] text-center whitespace-nowrap"
                      data-node-id="1:345"
                      style={{ fontVariationSettings: '"wdth" 100' }}
                    >
                      Bathrooms
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div
            className="flex h-[20px] items-center justify-center relative shrink-0 w-[40px]"
            data-node-id="1:346"
          >
            <div className="flex-none rotate-90">
              <div className="h-[40px] relative w-[20px]" data-name="weui:arrow-outlined">
                <img
                  alt=""
                  className="absolute block inset-0 max-w-none size-full"
                  src={imgWeuiArrowOutlined1}
                />
              </div>
            </div>
          </div>
        </div>
*/}
        <div
          className="content-stretch flex flex-col gap-[40px] items-center justify-center relative shrink-0 w-full"
          data-node-id="1:348"
        >
          <div
              className="listing-detail-contact-copy content-stretch flex flex-col gap-[20px] items-start relative shrink-0 w-full"
            data-node-id="1:349"
          >
            <div
              className="listing-detail-contact-heading-wrap content-stretch flex items-center justify-center relative shrink-0"
              data-node-id="1:350"
            >
              <p
                className="listing-detail-contact-heading [word-break:break-word] font-['IBM_Plex_Sans:Medium'] font-medium leading-[normal] relative shrink-0 text-[#2b2b2b] text-[22px] whitespace-nowrap"
                data-node-id="1:351"
                style={{ fontVariationSettings: '"wdth" 100' }}
              >
                Looks Good?
              </p>
            </div>
            <div
              className="content-stretch flex items-center justify-center relative shrink-0 w-full"
              data-node-id="1:352"
            >
              <p
                className="listing-detail-contact-description [word-break:break-word] flex-[1_0_0] font-['IBM_Plex_Sans:Regular'] font-normal leading-[normal] min-w-px relative text-[#2b2b2b] text-[16px]"
                data-node-id="1:353"
                style={{ fontVariationSettings: '"wdth" 100' }}
              >
                If you’re interested in this property, please contact the owner for more details, to
                schedule a visit, or to discuss lease arrangements.
              </p>
            </div>
          </div>
          <ListingContactButtons callHref={listing.whatsapp ? `tel:${listing.whatsapp}` : null} messageHref={whatsappHref} className="listing-detail-contact-actions" />
          {saveError ? <p className="listing-detail-save-error" role="alert">{saveError}</p> : null}
        </div>
      </div>
      {null}

      <dialog
        ref={listerProfileDialogRef}
        className="lister-profile-dialog"
        aria-labelledby="lister-profile-title"
        onClose={() => setListerProfileOpen(false)}
        onClick={(event) => { if (event.target === event.currentTarget) setListerProfileOpen(false); }}
      >
        <button className="lister-profile-dialog__close" type="button" aria-label="Close landlord profile" onClick={() => setListerProfileOpen(false)}><X aria-hidden="true" /></button>
        <div className="lister-profile-dialog__content">
          <header className="lister-profile-dialog__topbar">
            <h2 id="lister-profile-title">Profile</h2>
            <button type="button" aria-label="Share landlord profile"><Share2 aria-hidden="true" /></button>
          </header>
          <section className="lister-profile-dialog__identity">
            {publicProfile?.avatar_url ?? listing.avatar_url ? <img src={publicProfile?.avatar_url ?? listing.avatar_url!} alt={`${profileName} profile`} /> : <div className="lister-profile-dialog__avatar-fallback" aria-label={`${profileName} profile photo unavailable`}>{profileInitials}</div>}
            <h3>{profileName}</h3>
            <p>{(publicProfile?.active_role ?? listing.active_role) === "tenant" ? "Tenant" : (publicProfile?.active_role ?? listing.active_role) === "landlord" ? "Landlord" : "Member"}</p>
            {publicProfile?.bio ? <p className="lister-profile-dialog__bio">{publicProfile.bio}</p> : profileLoading ? <p className="lister-profile-dialog__bio">Loading profile…</p> : null}
            <ListingContactButtons callHref={listing.whatsapp ? `tel:${listing.whatsapp}` : null} messageHref={whatsappHref} className="lister-profile-dialog__actions" labels={{ call: "Call landlord", message: "Message landlord" }} />
          </section>
          <div className="lister-profile-dialog__rows">
            <div className="lister-profile-dialog__row"><Building2 aria-hidden="true" /><span>Active Listings</span><strong>{publicProfile?.active_listings_count ?? (profileLoading ? "…" : "—")}</strong></div>
            <button className="lister-profile-dialog__row" type="button" aria-expanded={preferencesExpanded} onClick={() => setPreferencesExpanded((value) => !value)}><SlidersHorizontal aria-hidden="true" /><span>Preferences</span><ChevronDown className={preferencesExpanded ? "is-expanded" : ""} aria-hidden="true" /></button>
            {preferencesExpanded ? <div className="lister-profile-dialog__preferences">{profileLoading ? <p>Loading preferences…</p> : profilePreferenceItems.length ? <><div className="listing-detail-section__grid">{profilePreferenceItems.slice(0, 3).map((item) => <DetailTile item={item} key={item.id} />)}</div><Link href={publicProfile ? `/profile/${publicProfile.profile_id}#preferences` : "#"} onClick={() => setListerProfileOpen(false)}>View all</Link></> : <p>No preferences have been set.</p>}</div> : null}
            {publicProfile ? <Link className="lister-profile-dialog__view-profile" href={`/profile/${publicProfile.profile_id}`} onClick={() => setListerProfileOpen(false)}>View full profile</Link> : null}
          </div>
        </div>
      </dialog>

    </div>
  );
}
