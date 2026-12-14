import { PublicLandlordProfilePage } from "@/components/profile-page";

export default async function PublicLandlordProfileRoute({ params }: { params: Promise<{ profileId: string }> }) {
  const { profileId } = await params;
  return <PublicLandlordProfilePage profileId={profileId} />;
}
