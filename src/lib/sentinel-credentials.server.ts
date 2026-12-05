// Import this module only inside authenticated server handlers.
function encode(bytes: Uint8Array) { return btoa(String.fromCharCode(...bytes)); }
function decode(value: string) { return Uint8Array.from(atob(value), (char) => char.charCodeAt(0)); }
async function encryptionKey() {
  const secret = process.env['SENTINEL_KEY_ENCRYPTION_SECRET'];
  if (!secret) throw new Error("Secure key storage is not configured yet.");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  return crypto.subtle.importKey("raw", digest, "AES-GCM", false, ["encrypt", "decrypt"]);
}
export async function encryptCredential(value: string, userId: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: new TextEncoder().encode(userId) }, await encryptionKey(), new TextEncoder().encode(value));
  return `${encode(iv)}.${encode(new Uint8Array(ciphertext))}`;
}
export async function decryptCredential(value: string, userId: string) {
  const [iv, ciphertext] = value.split(".");
  if (!iv || !ciphertext) throw new Error("Saved credential is invalid. Save your key again.");
  const plaintext = await crypto.subtle.decrypt({ name: "AES-GCM", iv: decode(iv), additionalData: new TextEncoder().encode(userId) }, await encryptionKey(), decode(ciphertext));
  return new TextDecoder().decode(plaintext);
}
export async function hashToken(token: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
export function newWebhookToken() { return encode(crypto.getRandomValues(new Uint8Array(32))).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", ""); }
