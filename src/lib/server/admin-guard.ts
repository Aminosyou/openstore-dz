import "@tanstack/react-start/server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * The service-role Supabase client and the admin check, shared by the carrier
 * modules. Server-only: the service-role key bypasses every RLS policy.
 */

export function adminClient() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

/** Resolve the caller from their access token and confirm they are an admin. */
export async function assertAdmin(accessToken: string): Promise<string | null> {
  const admin = adminClient();
  if (!admin) return "Server is missing SUPABASE_SERVICE_ROLE_KEY.";

  const { data: userData, error: userError } = await admin.auth.getUser(accessToken);
  if (userError || !userData.user) return "Not signed in.";

  const { data: role } = await admin
    .from("admin_users")
    .select("role")
    .eq("user_id", userData.user.id)
    .maybeSingle();

  if (!role) return "This account is not a shop administrator.";
  return null;
}
