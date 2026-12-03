import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

/** Read only the caller's protected role row; account metadata never grants access. */
export async function hasPersonalTools(client: SupabaseClient<Database>, userId: string) {
  const { data, error } = await client.from("user_roles").select("role")
    .eq("user_id", userId).eq("role", "owner").maybeSingle();
  if (error) throw new Error("Could not check your access. Please try again.");
  return data?.role === "owner";
}

export async function requirePersonalTools(client: SupabaseClient<Database>, userId: string) {
  if (!(await hasPersonalTools(client, userId))) throw new Error("This tool is private to the owner.");
}