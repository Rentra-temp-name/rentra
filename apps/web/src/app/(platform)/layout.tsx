import { AppShell } from "@/components/app-shell";
import { getOptionalProfile } from "@/lib/server-auth";

export default async function PlatformLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  let signedIn = false;
  let activeRole: "tenant" | "landlord" = "tenant";
  try {
    const current = await getOptionalProfile();
    signedIn = Boolean(current);
    if (current?.profile.active_role === "landlord") activeRole = "landlord";
  } catch { signedIn = false; }

  return <AppShell signedIn={signedIn} activeRole={activeRole}>{children}</AppShell>;
}
