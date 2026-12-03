import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { hasPersonalTools, requirePersonalTools } from "./access";

function clientFor(role: "owner" | null, error: object | null = null) {
  const query = {
    select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({ data: role ? { role } : null, error }),
  };
  const client = { from: vi.fn(() => query) } as unknown as SupabaseClient<Database>;
  return { client, query };
}

describe("personal creative tools", () => {
  it("allows the protected owner role", async () => {
    const { client, query } = clientFor("owner");
    expect(await hasPersonalTools(client, "owner-id")).toBe(true);
    expect(query.eq).toHaveBeenCalledWith("user_id", "owner-id");
    expect(query.eq).toHaveBeenCalledWith("role", "owner");
  });
  it("blocks ordinary users from personal tools", async () => {
    await expect(requirePersonalTools(clientFor(null).client, "user-id")).rejects.toThrow("private to the owner");
  });
  it("fails closed if role lookup fails", async () => {
    await expect(requirePersonalTools(clientFor("owner", { message: "offline" }).client, "owner-id")).rejects.toThrow("Could not check your access");
  });
});