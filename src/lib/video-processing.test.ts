import { Blob as NodeBlob } from "node:buffer";
import { describe, expect, it, vi } from "vitest";

const engine = vi.hoisted(() => ({
  load: vi.fn().mockResolvedValue(undefined), writeFile: vi.fn().mockResolvedValue(undefined),
  exec: vi.fn().mockResolvedValue(0), readFile: vi.fn().mockResolvedValue(new Uint8Array([1, 2, 3])),
  deleteFile: vi.fn().mockResolvedValue(undefined), on: vi.fn(), off: vi.fn(), terminate: vi.fn(),
}));
vi.mock("@ffmpeg/ffmpeg", () => ({ FFmpeg: class { constructor() { return engine; } } }));
vi.mock("@ffmpeg/core?url", () => ({ default: "/test-core.js" }));
vi.mock("@ffmpeg/core/wasm?url", () => ({ default: "/test-core.wasm" }));
import { createVideoProcessor } from "./video-processing";

describe("iPhone-safe trimming", () => {
  it("cuts the exact selected interval to MP4 without captureStream", async () => {
    const processor = await createVideoProcessor();
    const file = new NodeBlob(["video"]) as unknown as Blob;
    const result = await processor.trim(file, 2, 5, vi.fn());
    expect(engine.exec).toHaveBeenCalledWith(expect.arrayContaining(["-ss", "2", "-t", "5", "-c:v", "libx264"]));
    expect(result.type).toBe("video/mp4");
    expect(result.size).toBe(3);
    processor.close();
    expect(engine.terminate).toHaveBeenCalled();
  });
});