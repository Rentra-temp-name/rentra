import { TenantHome } from "@/components/tenant-home";
import { LandlordHome } from "@/components/landlord-home";
import { requireProfile } from "@/lib/server-auth";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function AppHomePage() {
  const { profile } = await requireProfile();
  if (!profile.active_role) redirect("/onboarding/role");

  return profile.active_role === "tenant" ? (
    <TenantHome firstName={profile.display_name?.trim().split(/\s+/)[0] || "there"} />
  ) : <LandlordHome firstName={profile.display_name?.trim().split(/\s+/)[0] || "there"} />;
}
