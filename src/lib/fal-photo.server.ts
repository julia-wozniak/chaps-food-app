import { z } from "zod";

const FAL_ENDPOINT = "https://fal.run/fal-ai/flux/schnell";
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

export class FalPhotoError extends Error {
  constructor(message: string, public readonly uncertain: boolean) {
    super(message);
    this.name = "FalPhotoError";
  }
}

const resultSchema = z.object({
  images: z.array(z.object({ url: z.string().url() })).min(1),
  has_nsfw_concepts: z.array(z.boolean()).optional(),
});

export async function generateFalPhoto(prompt: string, key: string) {
  // One synchronous request, with no SDK retries or provider fallback.
  const response = await fetch(FAL_ENDPOINT, {
    method: "POST",
    headers: { Authorization: `Key ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      prompt, image_size: "square_hd", num_images: 1, num_inference_steps: 4,
      output_format: "jpeg", enable_safety_checker: true,
    }),
    signal: AbortSignal.timeout(120_000),
    redirect: "manual",
  });
  if (!response.ok) {
    // For the owner: 402 means no Fal.ai funds, 401 or 403 a rejected key.
    console.error("Fal.ai request failed", { status: response.status });
    // Do not echo provider bodies: they can contain credentials or private recipe text.
    const rejected = [400, 401, 402, 403, 404, 422, 429].includes(response.status);
    const message = response.status === 402
      ? "Generowanie zdjęć jest chwilowo niedostępne."
      : response.status === 401 || response.status === 403
        ? "Generowanie zdjęć jest chwilowo niedostępne."
        : response.status === 429
          ? "Fal.ai chwilowo nie przyjmuje kolejnych zdjęć. Spróbuj później."
          : rejected ? `Fal.ai odrzuciło generowanie zdjęcia (HTTP ${response.status}).`
            : "Wynik Fal.ai jest niepotwierdzony; operacja mogła zostać naliczona. Nie ponawiaj jej bez sprawdzenia.";
    throw new FalPhotoError(message, !rejected);
  }
  const result = resultSchema.parse(await response.json());
  if (result.has_nsfw_concepts?.some(Boolean)) {
    throw new FalPhotoError("Fal.ai zatrzymało zdjęcie przez filtr bezpieczeństwa. Operacja mogła zostać naliczona.", true);
  }
  const first = result.images[0];
  if (!first) throw new FalPhotoError("Fal.ai nie zwróciło zdjęcia. Operacja mogła zostać naliczona.", true);
  const url = new URL(first.url);
  // Provider output is untrusted: never fetch arbitrary URLs with app credentials.
  if (url.protocol !== "https:" || url.username || url.password || url.port ||
      !(url.hostname === "fal.media" || url.hostname.endsWith(".fal.media"))) {
    throw new FalPhotoError("Fal.ai zwróciło nieobsługiwany adres zdjęcia. Nie ponawiaj generowania bez sprawdzenia.", true);
  }
  const image = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(30_000) });
  if (!image.ok) throw new FalPhotoError("Zdjęcie powstało, ale nie udało się go pobrać. Nie ponawiaj generowania bez sprawdzenia.", true);
  const contentType = image.headers.get("content-type")?.split(";")[0]?.trim();
  if (contentType !== "image/jpeg") throw new FalPhotoError("Fal.ai zwróciło nieobsługiwany format zdjęcia.", true);
  if (Number(image.headers.get("content-length")) > MAX_IMAGE_BYTES || !image.body) {
    throw new FalPhotoError("Nie udało się pobrać zdjęcia w dozwolonym rozmiarze.", true);
  }
  const reader = image.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_IMAGE_BYTES) {
      await reader.cancel();
      throw new FalPhotoError("Zdjęcie przekracza dozwolony rozmiar. Nie ponawiaj generowania bez sprawdzenia.", true);
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) {
    throw new FalPhotoError("Fal.ai nie zwróciło poprawnego pliku JPEG.", true);
  }
  return { bytes, contentType, extension: "jpg" };
}