import "server-only";
import { createClient } from "@supabase/supabase-js";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export const isConfigured = () =>
  !!(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY && process.env.SUPABASE_SERVICE_ROLE_KEY);

/** Privileged client. Server-only; the service-role key never reaches the browser. */
export const serviceClient = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });

export const authClient = () => {
  const store = cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list: { name: string; value: string; options: CookieOptions }[]) => { try { list.forEach(({ name, value, options }) => store.set(name, value, options)); } catch {} },
    },
  });
};

/** Server-side admin gate. Every admin page and export calls this; hiding links is not security. */
export async function requireAdmin() {
  if (!isConfigured()) redirect("/admin/login");
  const { data: { user } } = await authClient().auth.getUser();
  if (!user) redirect("/admin/login");
  const { data } = await serviceClient().from("admin_users").select("id").eq("auth_user_id", user.id).maybeSingle();
  if (!data) redirect("/admin/login?denied=1");
  return user;
}
