import { afterEach, describe, expect, it, vi } from "vitest";
import { FalPhotoError, generateFalPhoto } from "./fal-photo.server";

const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
const success = () => Response.json({ images: [{ url: "https://v3.fal.media/files/meal.jpg" }], has_nsfw_concepts: [false] });
afterEach(() => vi.unstubAllGlobals());

describe("Fal.ai recipe photos", () => {
  it("generates exactly one square FLUX Schnell JPEG, then downloads without credentials", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(success())
      .mockResolvedValueOnce(new Response(jpeg, { headers: { "Content-Type": "image/jpeg" } }));
    vi.stubGlobal("fetch", fetchMock);
    const result = await generateFalPhoto("recipe prompt", "test-only-credential");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [endpoint, options] = fetchMock.mock.calls[0] ?? [];
    expect(endpoint).toBe("https://fal.run/fal-ai/flux/schnell");
    expect(JSON.parse(options.body)).toEqual({ prompt: "recipe prompt", image_size: "square_hd", num_images: 1,
      num_inference_steps: 4, output_format: "jpeg", enable_safety_checker: true });
    expect(fetchMock.mock.calls[1]?.[1]).not.toHaveProperty("headers");
    expect(result).toEqual({ bytes: jpeg, contentType: "image/jpeg", extension: "jpg" });
  });
  it("does not retry a network error with an uncertain paid outcome", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error("Network timeout"));
    vi.stubGlobal("fetch", fetchMock);
    await expect(generateFalPhoto("recipe", "test-only-credential")).rejects.toThrow("Network timeout");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it("reports missing Fal.ai funds as a definitive rejected request", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("private provider detail", { status: 402 })));
    await expect(generateFalPhoto("recipe", "test-only-credential")).rejects.toMatchObject({ uncertain: false, message: expect.stringContaining("chwilowo niedostępne") });
  });
  it("keeps provider server failures uncertain and never exposes their body", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("private provider detail", { status: 500 })));
    try {
      await generateFalPhoto("recipe", "test-only-credential");
      throw new Error("Expected provider failure");
    } catch (error) {
      expect(error).toBeInstanceOf(FalPhotoError);
      expect(error).toMatchObject({ uncertain: true });
      expect((error as Error).message).not.toContain("private provider detail");
    }
  });
  it("does not fetch an arbitrary provider-supplied URL", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ images: [{ url: "https://example.com/private" }] }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(generateFalPhoto("recipe", "test-only-credential")).rejects.toMatchObject({ uncertain: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it("does not save safety-filtered output as a meal photo", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ images: [{ url: "https://fal.media/blocked.jpg" }], has_nsfw_concepts: [true] }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(generateFalPhoto("recipe", "test-only-credential")).rejects.toMatchObject({ uncertain: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});