export type ActiveRole = "tenant" | "landlord";

export type Profile = {
  id: string;
  display_name: string | null;
  whatsapp: string | null;
  active_role: ActiveRole | null;
  avatar_url: string | null;
  bio: string | null;
  created_at: string;
};

export type PublicProfile = Pick<Profile, "display_name" | "whatsapp" | "active_role" | "avatar_url" | "bio"> & {
  profile_id: string;
  preferences: LandlordPreferences;
  preference_match_status: Record<string, "Match" | "Conflict">;
  active_listings_count: number;
  other_listings_count: number;
};

export type TenantPreferenceCategory =
  | "tenant_type"
  | "pets"
  | "dietary"
  | "parties"
  | "smoking"
  | "alcohol"
  | "curfew"
  | "visitors"
  | "terrace_access"
  | "religious_events";

export type TenantAmenityCategory =
  | "pooja_room" | "private_rooftop_terrace" | "bike_parking" | "car_parking"
  | "ev_charging" | "water_supply" | "hot_water" | "backup_power"
  | "internet_fiber" | "cooling" | "security";

export type PreferencePriority = "must" | "nice";

export type TenantPreferenceSelections = {
  tenant_type: ("bachelors" | "family" | "all_allowed")[];
  pets: ("yes" | "no")[];
  dietary: ("non_veg_allowed" | "pure_veg_only")[];
  parties: ("parties_allowed" | "small_gatherings_only" | "quiet_hours")[];
  smoking: ("inside_allowed" | "balcony_outdoor_only" | "strictly_non_smoking")[];
  alcohol: ("allowed" | "not_allowed")[];
  curfew: ("no_curfew" | "strict_curfew" | "negotiable_curfew")[];
  visitors: ("anytime" | "daytime_only_no_overnight" | "family_only_friends_restricted")[];
  terrace_access: ("open_rooftop" | "fixed_hours_drying_only")[];
  religious_events: ("small_pujas_allowed" | "fire_havan_restricted")[];
};

export type TenantAmenitySelections = {
  pooja_room: ("yes" | "no")[];
  private_rooftop_terrace: ("yes" | "no")[];
  bike_parking: ("yes" | "no")[];
  car_parking: ("yes" | "no")[];
  ev_charging: ("yes" | "no")[];
  water_supply: ("yes" | "no")[];
  hot_water: ("yes" | "no")[];
  backup_power: ("yes" | "no")[];
  internet_fiber: ("yes" | "no")[];
  cooling: ("ac_installed" | "ceiling_fans" | "none")[];
  security: ("gate_guard" | "cctv" | "none")[];
};

export type TenantPreferences = {
  selections: TenantPreferenceSelections;
  priorities: Partial<Record<TenantPreferenceCategory, PreferencePriority>>;
  amenity_selections: TenantAmenitySelections;
  amenity_priorities: Partial<Record<TenantAmenityCategory, PreferencePriority>>;
};

export type LandlordPreferences = {
  selections: TenantPreferenceSelections;
};

export type OwnerListing = {
  id: string;
  title: string;
  rent_amount: string;
  point: { lat: number; lng: number } | null;
  location_label?: string | null;
  status: "draft" | "active" | "rented" | "sold_out" | "unavailable" | "archived";
  version: number;
  created_at: string;
  updated_at: string;
  answers: Record<string, string[]>;
  numeric: Record<string, string>;
  floor_positions: number[];
  extras_text?: string | null;
  description?: string | null;
  rooftop_access?: { mode: "open" | "restricted"; conditions: string | null } | null;
  photos?: ListingPhoto[];
};

export type ListingPhoto = { id: string; position: number; width: number; height: number; original_url: string; thumb_url: string | null };

export type ListingRegistryAttribute = {
  id: string;
  key: string;
  type: "yes_no" | "single" | "multi";
  pick_rule: "yes_no" | "single" | "multi";
  is_active: boolean;
  required_at_publish: boolean;
  options: { id: string; label: string; sort_order: number; is_exclusive: boolean; is_active: boolean }[];
};

export type ListingRegistry = {
  attributes: ListingRegistryAttribute[];
  numeric_fields: { key: string; unit: string; is_active: boolean }[];
};

export type OwnerListingPatch = {
  version: number;
  title?: string;
  rent_amount?: string;
  point?: { lat: number; lng: number };
  answers?: Record<string, string[]>;
  numeric?: Record<string, number>;
  floor_positions?: number[];
  extras_text?: string | null;
  description?: string | null;
  location_label?: string | null;
  rooftop_access?: { mode: "open" | "restricted"; conditions: string | null } | null;
};

export function emptyTenantPreferences(): TenantPreferences {
  return {
    selections: {
      tenant_type: [],
      pets: [],
      dietary: [],
      parties: [],
      smoking: [],
      alcohol: [],
      curfew: [],
      visitors: [],
      terrace_access: [],
      religious_events: [],
    },
    priorities: {},
    amenity_selections: {
      pooja_room: [], private_rooftop_terrace: [], bike_parking: [], car_parking: [],
      ev_charging: [], water_supply: [], hot_water: [], backup_power: [], internet_fiber: [],
      cooling: [], security: [],
    },
    amenity_priorities: {},
  };
}

export function emptyLandlordPreferences(): LandlordPreferences {
  return { selections: emptyTenantPreferences().selections };
}

export async function getListingRegistry(): Promise<ListingRegistry> {
  const response = await fetch(apiUrl("/registry"), { cache: "no-store" });
  if (!response.ok) throw new ApiError(await parseApiError(response), response.status);
  return (await response.json()) as ListingRegistry;
}

export class ApiError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = "ApiError";
  }
}

function apiUrl(path: string): string {
  const baseUrl = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (!baseUrl) throw new Error("Set NEXT_PUBLIC_API_URL in apps/web/.env.");
  return `${baseUrl.replace(/\/$/, "")}${path}`;
}

async function parseApiError(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as {
      detail?: { message?: string; missing?: string[] } | string;
      message?: string;
    };
    if (typeof body.detail === "object" && body.detail?.message) {
      const missing = body.detail.missing?.map((key) => key.replace(/^attribute:|^numeric:/, "").replaceAll("_", " "));
      return missing?.length ? `${body.detail.message}: ${missing.join(", ")}.` : body.detail.message;
    }
    if (typeof body.detail === "string") return body.detail;
    if (body.message) return body.message;
  } catch {
    // Use the status-based message when the API response is not JSON.
  }
  return `The API request failed (${response.status}).`;
}

export async function getMyProfile(accessToken: string): Promise<Profile> {
  const response = await fetch(apiUrl("/me"), {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (!response.ok) throw new ApiError(await parseApiError(response), response.status);
  return (await response.json()) as Profile;
}

export async function getPublicProfile(profileId: string, accessToken?: string): Promise<PublicProfile> {
  const response = await fetch(apiUrl(`/profiles/${encodeURIComponent(profileId)}`), {
    headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
    cache: "no-store",
  });
  if (!response.ok) throw new ApiError(await parseApiError(response), response.status);
  return (await response.json()) as PublicProfile;
}

export async function getPublicProfileListings(profileId: string): Promise<OwnerListing[]> {
  const response = await fetch(apiUrl(`/profiles/${encodeURIComponent(profileId)}/listings`), { cache: "no-store" });
  if (!response.ok) throw new ApiError(await parseApiError(response), response.status);
  return ((await response.json()) as { listings: OwnerListing[] }).listings;
}

export async function getMyTenantPreferences(accessToken: string): Promise<TenantPreferences> {
  const response = await fetch(apiUrl("/me/preferences"), {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (!response.ok) throw new ApiError(await parseApiError(response), response.status);
  return (await response.json()) as TenantPreferences;
}

export async function saveMyTenantPreferences(
  accessToken: string,
  preferences: TenantPreferences,
): Promise<TenantPreferences> {
  const response = await fetch(apiUrl("/me/preferences"), {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(preferences),
    cache: "no-store",
  });
  if (!response.ok) throw new ApiError(await parseApiError(response), response.status);
  return (await response.json()) as TenantPreferences;
}

export async function getMyLandlordPreferences(accessToken: string): Promise<LandlordPreferences> {
  const response = await fetch(apiUrl("/me/landlord-preferences"), {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (!response.ok) throw new ApiError(await parseApiError(response), response.status);
  return (await response.json()) as LandlordPreferences;
}

export async function saveMyLandlordPreferences(
  accessToken: string,
  preferences: LandlordPreferences,
): Promise<LandlordPreferences> {
  const response = await fetch(apiUrl("/me/landlord-preferences"), {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(preferences),
    cache: "no-store",
  });
  if (!response.ok) throw new ApiError(await parseApiError(response), response.status);
  return (await response.json()) as LandlordPreferences;
}

export async function getMyListings(accessToken: string): Promise<OwnerListing[]> {
  const response = await fetch(apiUrl("/me/listings"), {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (!response.ok) throw new ApiError(await parseApiError(response), response.status);
  const data = (await response.json()) as { listings: OwnerListing[] };
  return data.listings;
}

export async function getMyListing(accessToken: string, id: string): Promise<OwnerListing> {
  const response = await fetch(apiUrl(`/me/listings/${encodeURIComponent(id)}`), {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (!response.ok) throw new ApiError(await parseApiError(response), response.status);
  return (await response.json()) as OwnerListing;
}

export async function createMyListing(
  accessToken: string,
  listing: { title?: string; rent_amount?: string; point?: { lat: number; lng: number }; description?: string; location_label?: string },
): Promise<OwnerListing> {
  const response = await fetch(apiUrl("/listings"), {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify(listing),
    cache: "no-store",
  });
  if (!response.ok) throw new ApiError(await parseApiError(response), response.status);
  return (await response.json()) as OwnerListing;
}

export async function updateMyListing(
  accessToken: string,
  id: string,
  patch: OwnerListingPatch,
): Promise<OwnerListing> {
  const response = await fetch(apiUrl(`/listings/${encodeURIComponent(id)}`), {
    method: "PATCH",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify(patch),
    cache: "no-store",
  });
  if (!response.ok) throw new ApiError(await parseApiError(response), response.status);
  return (await response.json()) as OwnerListing;
}

export async function publishMyListing(accessToken: string, id: string): Promise<OwnerListing> {
  const response = await fetch(apiUrl(`/listings/${encodeURIComponent(id)}/publish`), {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (!response.ok) throw new ApiError(await parseApiError(response), response.status);
  return (await response.json()) as OwnerListing;
}

export async function uploadMyListingPhoto(accessToken: string, id: string, file: File): Promise<ListingPhoto> {
  const form = new FormData();
  form.append("file", file);
  const response = await fetch(apiUrl(`/listings/${encodeURIComponent(id)}/photos`), {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}` },
    body: form,
  });
  if (!response.ok) throw new ApiError(await parseApiError(response), response.status);
  return (await response.json()) as ListingPhoto;
}

export async function deleteMyListingPhoto(accessToken: string, id: string, photoId: string): Promise<void> {
  const response = await fetch(apiUrl(`/listings/${encodeURIComponent(id)}/photos/${encodeURIComponent(photoId)}`), {
    method: "DELETE",
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!response.ok) throw new ApiError(await parseApiError(response), response.status);
}

export async function reorderMyListingPhotos(accessToken: string, id: string, photoIds: string[]): Promise<ListingPhoto[]> {
  const response = await fetch(apiUrl(`/listings/${encodeURIComponent(id)}/photos/reorder`), {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ photo_ids: photoIds }),
    cache: "no-store",
  });
  if (!response.ok) throw new ApiError(await parseApiError(response), response.status);
  return ((await response.json()) as { photos: ListingPhoto[] }).photos;
}

export function displayNameFromMetadata(metadata: Record<string, unknown> | null | undefined, email?: string | null): string | undefined {
  for (const key of ["full_name", "name", "display_name", "preferred_username"]) {
    const value = metadata?.[key];
    if (typeof value === "string" && value.trim()) return value.trim().slice(0, 120);
  }
  const emailName = email?.split("@")[0]?.trim();
  return emailName ? emailName.slice(0, 120) : undefined;
}

export function googleAvatarFromMetadata(metadata: Record<string, unknown> | null | undefined): string | undefined {
  for (const key of ["picture", "avatar_url"]) {
    const value = metadata?.[key];
    if (typeof value !== "string") continue;
    try {
      const url = new URL(value);
      if (
        url.protocol === "https:" &&
        (url.hostname === "googleusercontent.com" || url.hostname.endsWith(".googleusercontent.com"))
      ) return url.toString();
    } catch {
      // Ignore malformed provider metadata and use the initials fallback.
    }
  }
}

export async function updateMyProfile(
  accessToken: string,
  updates: Partial<Pick<Profile, "display_name" | "whatsapp" | "active_role" | "avatar_url" | "bio">> & { confirm?: boolean },
): Promise<Profile> {
  const response = await fetch(apiUrl("/me"), {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(updates),
    cache: "no-store",
  });
  if (!response.ok) throw new ApiError(await parseApiError(response), response.status);
  return (await response.json()) as Profile;
}

export async function uploadMyAvatar(accessToken: string, file: File): Promise<Profile> {
  const form = new FormData();
  form.append("file", file);
  const response = await fetch(apiUrl("/me/avatar"), {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}` },
    body: form,
    cache: "no-store",
  });
  if (!response.ok) throw new ApiError(await parseApiError(response), response.status);
  return (await response.json()) as Profile;
}

export async function deleteMyProfile(accessToken: string): Promise<{ deleted?: boolean; status?: string }> {
  const response = await fetch(apiUrl("/me"), {
    method: "DELETE",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ confirm: true }),
    cache: "no-store",
  });
  if (!response.ok) throw new ApiError(await parseApiError(response), response.status);
  return (await response.json()) as { deleted?: boolean; status?: string };
}

export async function updateActiveRole(
  accessToken: string,
  activeRole: ActiveRole,
  displayName?: string,
): Promise<Profile> {
  return updateMyProfile(accessToken, {
    active_role: activeRole,
    ...(displayName ? { display_name: displayName } : {}),
  });
}
