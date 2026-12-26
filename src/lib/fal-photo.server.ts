import { z } from "zod";

/** Photos are ordered in Fal.ai's queue, so making them doesn't need an open page or connection. */
const FAL_MODEL = "https://queue.fal.run/google/nano-banana-2.1";
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const BILLED = "Operacja mogła zostać naliczona.";

/** The photo will not come: the order was refused, failed or got lost. */
export class FalPhotoError extends Error {
  constructor(
    message: string,
    /** The same refusal would meet every other photo, so don't order more. */
    public readonly stop = false,
  ) {
    super(message);
    this.name = "FalPhotoError";
  }
}

const requestId = z.string().regex(/^[\w-]{8,100}$/);
const statusSchema = z.object({ status: z.string() });
const resultSchema = z.object({ images: z.array(z.object({ url: z.string().url() })).min(1) });
const authorization = (key: string) => ({ Authorization: `Key ${key}` });

/** Orders one photo, without retries, and returns the order's id. */
export async function orderFalPhoto(prompt: string, key: string) {
  let response: Response;
  try {
    response = await fetch(FAL_MODEL, {
      method: "POST",
      headers: {
        ...authorization(key),
        "Content-Type": "application/json",
        "X-Fal-No-Retry": "1",
        // CHAPS keeps its own private copy, so Fal.ai's can go after a day.
        "X-Fal-Object-Lifecycle-Preference": JSON.stringify({ expiration_duration_seconds: 86_400 }),
      },
      body: JSON.stringify({ prompt, aspect_ratio: "1:1", resolution: "1K", output_format: "jpeg", num_images: 1 }),
      signal: AbortSignal.timeout(30_000),
      redirect: "manual",
    });
  } catch {
    throw new FalPhotoError(`Nie wiadomo, czy zamówienie zdjęcia dotarło do Fal.ai. ${BILLED}`, true);
  }
  if (!response.ok) {
    // For the owner: 402 means no Fal.ai funds, 401 or 403 a rejected key.
    // Never log or show the body: it can contain credentials or private recipe text.
    console.error("Fal.ai order failed", { status: response.status });
    if ([401, 402, 403].includes(response.status))
      throw new FalPhotoError("Robienie zdjęć jest chwilowo niedostępne.", true);
    if (response.status === 429)
      throw new FalPhotoError("Fal.ai chwilowo nie przyjmuje kolejnych zdjęć. Spróbuj później.", true);
    if (response.status < 500) throw new FalPhotoError("Fal.ai odrzuciło zamówienie zdjęcia.");
    throw new FalPhotoError(`Fal.ai nie potwierdziło zamówienia zdjęcia. ${BILLED}`, true);
  }
  const parsed = z.object({ request_id: requestId }).safeParse(await response.json().catch(() => null));
  if (!parsed.success) throw new FalPhotoError(`Fal.ai nie potwierdziło zamówienia zdjęcia. ${BILLED}`, true);
  return parsed.data.request_id;
}

/**
 * The finished JPEG, or null while it is still being made. Throws FalPhotoError when the photo
 * will not come, and any other error when it is worth asking again: asking is free.
 */
export async function collectFalPhoto(id: string, key: string): Promise<Uint8Array | null> {
  const url = `${FAL_MODEL}/requests/${requestId.parse(id)}`;
  const ask = (address: string) =>
    fetch(address, { headers: authorization(key), signal: AbortSignal.timeout(20_000), redirect: "manual" });
  const lost = () => new FalPhotoError(`Zdjęcie nie zostało odebrane na czas. ${BILLED}`);

  const status = await ask(`${url}/status`);
  if (status.status === 404) throw lost();
  if (!status.ok) throw new Error(`Fal.ai status ${status.status}`);
  if (statusSchema.parse(await status.json()).status !== "COMPLETED") return null;

  const response = await ask(url);
  if (response.status === 404) throw lost();
  if ([401, 403, 429].includes(response.status)) throw new Error(`Fal.ai result ${response.status}`);
  if (response.status === 422) throw new FalPhotoError("AI odmówiło zrobienia tego zdjęcia.");
  if (!response.ok) throw new FalPhotoError(`Fal.ai nie zrobiło zdjęcia. ${BILLED}`);
  const result = resultSchema.safeParse(await response.json());
  const address = result.success && result.data.images[0] ? new URL(result.data.images[0].url) : null;
  // Provider output is untrusted: never fetch arbitrary addresses from the server.
  if (!address || address.protocol !== "https:" || address.username || address.password || address.port ||
      !(address.hostname === "fal.media" || address.hostname.endsWith(".fal.media"))) {
    throw new FalPhotoError(`Fal.ai zwróciło nieobsługiwany adres zdjęcia. ${BILLED}`);
  }
  return download(address);
}

async function download(address: URL) {
  // No credentials here: the image server doesn't need the key.
  const image = await fetch(address, { redirect: "manual", signal: AbortSignal.timeout(30_000) });
  if (!image.ok || !image.body) throw new Error(`Fal.ai image ${image.status}`);
  const tooBig = () => new FalPhotoError(`Zdjęcie przekracza dozwolony rozmiar. ${BILLED}`);
  if (Number(image.headers.get("content-length")) > MAX_IMAGE_BYTES) throw tooBig();
  const reader = image.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_IMAGE_BYTES) {
      await reader.cancel();
      throw tooBig();
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff)
    throw new FalPhotoError(`Fal.ai nie zwróciło poprawnego pliku JPEG. ${BILLED}`);
  return bytes;
}
