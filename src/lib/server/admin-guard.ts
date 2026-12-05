import "@tanstack/react-start/server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Supabase clients for the carrier modules, and the admin check.
 *
 * Two ways in, because a deployment may or may not carry the service-role key:
 * the store's own project holds it, a shop running on the publishable key alone
 * still has to send parcels. Orders and order lines are writable by an admin
 * through RLS, so the caller's own session is enough there. Tables whose writes
 * were revoked from `authenticated` (delivery zones) need the service role, and
 * the caller gets a plain message when it is missing.
 */

const supabaseUrl = () => process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL ?? "";
const serviceKey = () => process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const publicKey = () => process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? "";

/** Bypasses RLS. Null when the deployment has no service-role key. */
export function serviceClient() {
  const url = supabaseUrl();
  const key = serviceKey();
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

/** Acts as the signed-in admin, RLS included. */
export function userClient(accessToken: string) {
  const url = supabaseUrl();
  const key = publicKey();
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false },
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });
}

/** Service role when present, the caller's session otherwise. */
export function orderClient(accessToken: string) {
  return serviceClient() ?? userClient(accessToken);
}

/** Resolve the caller from their access token and confirm they are an admin. */
export async function assertAdmin(accessToken: string): Promise<string | null> {
  const client = userClient(accessToken);
  if (!client) return "Server is missing the Supabase URL or publishable key.";

  const { data: userData, error: userError } = await client.auth.getUser(accessToken);
  if (userError || !userData.user) return "Not signed in.";

  const { data: role } = await client
    .from("admin_users")
    .select("role")
    .eq("user_id", userData.user.id)
    .maybeSingle();

  if (!role) return "This account is not a shop administrator.";
  return null;
}
