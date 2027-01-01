// Only the supplied, unmodified scenario archive is supported. Authenticate
// it locally before reading any ZIP headers or decompressing image data.
const templateDigest =
  "25c469ec82c2371590f9e1034dbe2fbda34c4d10a9eb9e403dd6fe6884223b6a";
const names = [
  "boden",
  "huegel",
  "gesteinBlau",
  "gesteinRot",
  "marke",
  "rover",
  "nachricht",
] as const;
export type Textures = Record<(typeof names)[number], ImageBitmap>;

export async function readTextures(file: File): Promise<Textures> {
  const invalid = new Error(
    "Bitte die unveränderte ZIP-Vorlage des Planetenszenarios auswählen.",
  );
  if (file.size !== 296529) throw invalid;
  const bytes = await file.arrayBuffer();
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  const digest = Array.from(new Uint8Array(hash), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
  if (digest !== templateDigest) throw invalid;

  // This known ZIP has local sizes, no encryption and only Store / Deflate.
  const view = new DataView(bytes);
  const decoder = new TextDecoder();
  const images = new Map<string, Blob>();
  let offset = 0;
  while (view.getUint32(offset, true) === 0x04034b50) {
    const method = view.getUint16(offset + 8, true);
    const size = view.getUint32(offset + 18, true);
    const nameSize = view.getUint16(offset + 26, true);
    const extraSize = view.getUint16(offset + 28, true);
    const name = decoder.decode(new Uint8Array(bytes, offset + 30, nameSize));
    const start = offset + 30 + nameSize + extraSize;
    offset = start + size;
    const key = names.find((key) => name.endsWith("/images/" + key + ".png"));
    if (!key) continue;
    let data = file.slice(start, offset, "image/png");
    if (method === 8) {
      const inflated = data
        .stream()
        .pipeThrough(new DecompressionStream("deflate-raw"));
      data = await new Response(inflated, {
        headers: { "Content-Type": "image/png" },
      }).blob();
    }
    images.set(key, data);
  }
  const textures = {} as Textures;
  try {
    for (const name of names)
      textures[name] = await createImageBitmap(images.get(name)!);
    return textures;
  } catch (error) {
    closeTextures(textures);
    throw error;
  }
}
export function closeTextures(textures: Textures) {
  for (const image of Object.values(textures)) image.close();
}
