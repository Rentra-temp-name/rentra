import { LoginForm } from "@/components/login-form";
import { hasSupabaseConfig } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";

export default function LandlordLoginPage() {
  return <LoginForm requestedRole="landlord" supabaseConfigured={hasSupabaseConfig()} />;
}
