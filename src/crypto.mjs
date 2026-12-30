// Key construction modelled on Bitwarden's documented scheme:
// PBKDF2-SHA256 -> HKDF-Expand("enc" / "mac") -> AES-256-CBC + HMAC-SHA256.
import { createCipheriv, createDecipheriv, createHmac, pbkdf2Sync, randomBytes, timingSafeEqual } from "node:crypto";

export const ITERATIONS = 600_000;
const expand = (key, info) => createHmac("sha256", key).update(info).update(Buffer.from([1])).digest();
export const stretch = (key) => Buffer.concat([expand(key, "enc"), expand(key, "mac")]);
export const derive = (passphrase, salt, iterations = ITERATIONS) => pbkdf2Sync(passphrase, salt, iterations, 32, "sha256");

// Second secret: 128 random bits kept only on the user's devices, mixed in after the slow step.
export const deriveWithDevice = (passphrase, salt, device, iterations = ITERATIONS) =>
  createHmac("sha256", device).update(derive(passphrase, salt, iterations)).digest();

const mac = (key, box) => createHmac("sha256", key.subarray(32)).update(box.iv).update(box.data).digest();
export function seal(key, plain) {
  const iv = randomBytes(16);
  const cipher = createCipheriv("aes-256-cbc", key.subarray(0, 32), iv);
  const box = { iv, data: Buffer.concat([cipher.update(plain), cipher.final()]) };
  return { ...box, tag: mac(key, box) };
}
export function open(key, box) {
  if (!timingSafeEqual(mac(key, box), box.tag)) return null;
  const decipher = createDecipheriv("aes-256-cbc", key.subarray(0, 32), box.iv);
  return Buffer.concat([decipher.update(box.data), decipher.final()]);
}
export const newKey = () => randomBytes(64);
