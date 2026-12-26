import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { collectFalPhoto, FalPhotoError, orderFalPhoto } from "./fal-photo.server";

const ID = "764cabcf-b745-4b3e-ae38-1200304cf45b";
const BASE = "https://queue.fal.run/google/nano-banana-2.1";
const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
const image = (body: BodyInit = jpeg, headers = {}) => new Response(body, { headers });
const photo = (url = "https://v3b.fal.media/files/meal.jpg") => Response.json({ images: [{ url }] });
const done = () => Response.json({ status: "COMPLETED" });
const answer = (...responses: (Response | Error)[]) => {
  const mock = vi.fn();
  for (const r of responses) if (r instanceof Error) mock.mockRejectedValueOnce(r); else mock.mockResolvedValueOnce(r);
  vi.stubGlobal("fetch", mock);
  return mock;
};
beforeEach(() => void vi.spyOn(console, "error").mockImplementation(() => {}));
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("ordering a photo", () => {
  it("sends one square photo order without automatic retries", async () => {
    const mock = answer(Response.json({ request_id: ID }));
    expect(await orderFalPhoto("prompt", "test-only")).toBe(ID);
    expect(mock).toHaveBeenCalledTimes(1);
    const [url, options] = mock.mock.calls[0]!;
    expect(url).toBe(BASE);
    expect(options.headers).toMatchObject({ Authorization: "Key test-only", "X-Fal-No-Retry": "1" });
    expect(JSON.parse(options.body)).toEqual({ prompt: "prompt", aspect_ratio: "1:1", resolution: "1K", output_format: "jpeg", num_images: 1 });
  });
  it.each([[401, true], [402, true], [429, true], [500, true], [422, false]])(
    "on HTTP %s reports a failure (stop ordering: %s) without the provider's text", async (status, stop) => {
      answer(new Response("private provider detail", { status }));
      const error = await orderFalPhoto("prompt", "test-only").catch((e: unknown) => e);
      expect(error).toBeInstanceOf(FalPhotoError);
      expect(error).toMatchObject({ stop });
      expect((error as Error).message).not.toContain("private");
    },
  );
  it("says the order may have been charged when the connection breaks, and does not repeat it", async () => {
    const mock = answer(new Error("timeout"));
    await expect(orderFalPhoto("prompt", "test-only")).rejects.toMatchObject({ stop: true, message: expect.stringContaining("naliczona") });
    expect(mock).toHaveBeenCalledTimes(1);
  });
});

describe("collecting a photo", () => {
  it("waits while the photo is being made", async () => {
    answer(Response.json({ status: "IN_PROGRESS" }));
    expect(await collectFalPhoto(ID, "test-only")).toBeNull();
  });
  it("downloads the finished JPEG without credentials", async () => {
    const mock = answer(done(), photo(), image());
    expect(await collectFalPhoto(ID, "test-only")).toEqual(jpeg);
    expect(mock.mock.calls.map((call) => String(call[0]))).toEqual([
      `${BASE}/requests/${ID}/status`, `${BASE}/requests/${ID}`, "https://v3b.fal.media/files/meal.jpg"]);
    expect(mock.mock.calls[2]![1]).not.toHaveProperty("headers");
  });
  it.each([["an expired order", [new Response("", { status: 404 })]], ["a refused photo", [done(), new Response("", { status: 422 })]],
    ["a failed model", [done(), new Response("", { status: 500 })]], ["another address", [done(), photo("https://example.com/a.jpg")]],
    ["a lookalike address", [done(), photo("https://evilfal.media/a.jpg")]], ["a file that is not a JPEG", [done(), photo(), image("<html>")]],
    ["a file over 10 MB", [done(), photo(), image(jpeg, { "content-length": "20000000" })]],
  ])("gives up on %s", async (_, responses) => {
    const mock = answer(...(responses as Response[]));
    await expect(collectFalPhoto(ID, "test-only")).rejects.toBeInstanceOf(FalPhotoError);
    expect(mock).toHaveBeenCalledTimes((responses as Response[]).length);
  });
  it.each([["a server error", [new Response("", { status: 503 })]], ["a broken connection", [new Error("network")]],
    ["a failed download", [done(), photo(), new Response("", { status: 500 })]],
  ])("can be asked again after %s", async (_, responses) => {
    answer(...(responses as Response[]));
    const error = await collectFalPhoto(ID, "test-only").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(FalPhotoError);
  });
  it("never puts an unexpected id into an address", async () => {
    const mock = answer();
    await expect(collectFalPhoto("../../other", "test-only")).rejects.toThrow();
    expect(mock).not.toHaveBeenCalled();
  });
});
