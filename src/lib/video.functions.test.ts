import { beforeEach, describe, expect, it, vi } from "vitest";

const backend = vi.hoisted(() => ({
  rpc: vi.fn(), insert: vi.fn(), row: vi.fn(), roles: vi.fn(), fetch: vi.fn(),
  owner: true,
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@lovable.dev/ai-gateway", () => ({ generateVideo: vi.fn(), GatewayError: class extends Error {} }));
vi.mock("./access", () => ({ requirePersonalTools: async () => { if (!backend.owner) throw new Error("private to the owner"); } }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  const chain = {
    middleware: () => chain, inputValidator: () => chain,
    handler: (fn: (input: unknown) => unknown) => (input: { data: unknown }) => fn({
      data: input.data, context: { userId: "user-id", supabase: { from: () => ({
        select: () => ({ eq: () => ({ maybeSingle: backend.row }) }),
      }) } },
    }),
  };
  return chain;
} }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {
  rpc: backend.rpc,
  from: () => ({ insert: backend.insert }),
} }));

import { startEdit, startVideo, syncVideo } from "./video.functions";
const edit = (seconds: number) => ({ video: { data: "A".repeat(200), mimeType: "video/mp4" as const }, seconds, prompt: "Make it snow", aspectRatio: "16:9" as const });

beforeEach(() => {
  vi.clearAllMocks();
  backend.owner = true;
  vi.stubEnv("LOVABLE_API_KEY", "test-key");
  vi.stubGlobal("fetch", backend.fetch);
  backend.rpc.mockResolvedValue({ data: 0, error: null });
  backend.fetch.mockResolvedValue(new Response(JSON.stringify({ id: "job-id", status: "queued" }), { status: 200 }));
  backend.insert.mockReturnValue({ select: () => ({ single: async () => ({ data: { id: "video-id" }, error: null }) }) });
});

describe("video edit billing boundary", () => {
  it("spends and records exactly 2 credits for 5 seconds", async () => {
    await startEdit({ data: edit(5) });
    expect(backend.rpc).toHaveBeenCalledWith("spend_credits", { _user_id: "user-id", _amount: 2 });
    expect(backend.insert).toHaveBeenCalledWith(expect.objectContaining({ charged_credits: 2, mode: "edit" }));
  });
  it("spends exactly 4 credits for 10 seconds", async () => {
    await startEdit({ data: edit(10) });
    expect(backend.rpc).toHaveBeenCalledWith("spend_credits", { _user_id: "user-id", _amount: 4 });
  });
  it("blocks an empty balance before any paid provider request", async () => {
    backend.rpc.mockResolvedValue({ data: null, error: null });
    expect(await startEdit({ data: edit(5) })).toMatchObject({ ok: false, code: "OUT_OF_CREDITS" });
    expect(backend.fetch).not.toHaveBeenCalled();
  });
  it("returns the exact charge when the provider rejects an edit", async () => {
    backend.fetch.mockResolvedValue(new Response(JSON.stringify({ message: "Blocked" }), { status: 400 }));
    await startEdit({ data: edit(10) });
    expect(backend.rpc).toHaveBeenCalledWith("add_credits", { _user_id: "user-id", _amount: 4 });
  });
  it("uses the atomic failure/refund transition for rejected jobs", async () => {
    backend.row.mockResolvedValue({ data: { id: "video-id", job_id: "job-id", status: "generating" }, error: null });
    backend.fetch.mockResolvedValue(new Response(JSON.stringify({ status: "failed", error: { code: "moderation_blocked", message: "Blocked" } }), { status: 200 }));
    backend.rpc.mockResolvedValue({ data: true, error: null });
    expect(await syncVideo({ data: { id: "video-id" } })).toMatchObject({ ok: true, status: "failed" });
    expect(backend.rpc).toHaveBeenCalledWith("fail_video_and_refund", { _video_id: "video-id", _message: expect.stringContaining("Blocked") });
    expect(backend.rpc).not.toHaveBeenCalledWith("add_credits", expect.anything());
  });
  it("rejects ordinary users calling photo-to-video directly", async () => {
    backend.owner = false;
    await expect(startVideo({ data: { mode: "single", duration: 5, aspectRatio: "16:9", prompt: "Move camera", images: [] } })).rejects.toThrow("private to the owner");
    expect(backend.rpc).not.toHaveBeenCalled();
    expect(backend.fetch).not.toHaveBeenCalled();
  });
});