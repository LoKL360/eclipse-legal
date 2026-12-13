/**
 * Keys and boxes for Eclipse.
 *
 * Three separate jobs, three separate keys:
 *   1. Vault key  - from the passphrase, locks the library on this phone.
 *   2. Identity   - a signing key pair, proves "this is really me".
 *   3. Locked box - encrypts a backup to one friend's public key, so the friend
 *                   can carry it but cannot read it.
 *
 * Nothing here talks to a server. All of it is WebCrypto, which browsers and
 * Android WebView both have.
 */

const enc = new TextEncoder();
const dec = new TextDecoder();

export const PBKDF2_ROUNDS = 210_000;

function toB64(bytes: ArrayBuffer | Uint8Array): string {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let out = '';
  for (let i = 0; i < view.length; i++) out += String.fromCharCode(view[i]);
  return btoa(out);
}

function fromB64(value: string): Uint8Array<ArrayBuffer> {
  const raw = atob(value);
  const buffer = new ArrayBuffer(raw.length);
  const out = new Uint8Array(buffer);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export function bytesToB64(bytes: ArrayBuffer | Uint8Array): string {
  return toB64(bytes);
}

export function b64ToBytes(value: string): Uint8Array<ArrayBuffer> {
  return fromB64(value);
}

/** A random key for the data itself, so the passphrase is only a wrapper. */
export async function makeDataKey(): Promise<{ key: CryptoKey; rawB64: string }> {
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, [
    'encrypt',
    'decrypt',
  ]);
  const raw = await crypto.subtle.exportKey('raw', key);
  return { key, rawB64: toB64(raw) };
}

export async function importDataKey(rawB64: string): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', fromB64(rawB64), 'AES-GCM', false, ['encrypt', 'decrypt']);
}

/** 16 random bytes, safe to store next to the ciphertext. */
export function randomSalt(): string {
  return toB64(crypto.getRandomValues(new Uint8Array(16)));
}

/** A code a person can write down: 16 letters and digits, no look-alikes. */
export function recoveryCode(): string {
  const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}

// ---------------------------------------------------------------------------
// 1. Vault key from the passphrase
// ---------------------------------------------------------------------------

export async function deriveVaultKey(passphrase: string, saltB64: string): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', enc.encode(passphrase), 'PBKDF2', false, [
    'deriveKey',
  ]);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: fromB64(saltB64), iterations: PBKDF2_ROUNDS, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export interface Box {
  /** Base64 of the 12-byte IV followed by the ciphertext. */
  data: string;
}

export async function seal(key: CryptoKey, value: unknown): Promise<Box> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const body = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    enc.encode(JSON.stringify(value))
  );
  const out = new Uint8Array(iv.length + body.byteLength);
  out.set(iv, 0);
  out.set(new Uint8Array(body), iv.length);
  return { data: toB64(out) };
}

/** Throws when the key is wrong. A wrong passphrase never returns half data. */
export async function open<T>(key: CryptoKey, box: Box): Promise<T> {
  const all = fromB64(box.data);
  const iv = all.slice(0, 12);
  const body = all.slice(12);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, body);
  return JSON.parse(dec.decode(plain)) as T;
}

// ---------------------------------------------------------------------------
// 2. Identity: a signing key pair
// ---------------------------------------------------------------------------

export interface Identity {
  publicKey: JsonWebKey;
  privateKey: JsonWebKey;
}

export async function makeIdentity(): Promise<Identity> {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
    'sign',
    'verify',
  ]);
  return {
    publicKey: await crypto.subtle.exportKey('jwk', pair.publicKey),
    privateKey: await crypto.subtle.exportKey('jwk', pair.privateKey),
  };
}

export async function sign(identity: Identity, value: unknown): Promise<string> {
  const key = await crypto.subtle.importKey(
    'jwk',
    identity.privateKey,
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    key,
    enc.encode(JSON.stringify(value))
  );
  return toB64(sig);
}

export async function verify(publicKey: JsonWebKey, value: unknown, signature: string): Promise<boolean> {
  try {
    const key = await crypto.subtle.importKey(
      'jwk',
      publicKey,
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify']
    );
    return await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      key,
      fromB64(signature),
      enc.encode(JSON.stringify(value))
    );
  } catch {
    return false;
  }
}

/** Short, stable name for a public key, safe to show and to compare. */
export async function fingerprint(publicKey: JsonWebKey): Promise<string> {
  const text = `${publicKey.crv}|${publicKey.x}|${publicKey.y}`;
  const digest = await crypto.subtle.digest('SHA-256', enc.encode(text));
  return toB64(digest).replace(/[+/=]/g, '').slice(0, 10).toUpperCase();
}

// ---------------------------------------------------------------------------
// 3. Locked box: a backup only one friend can open
// ---------------------------------------------------------------------------

export interface LockedBox {
  /** The throwaway public key used for this one box. */
  epk: JsonWebKey;
  salt: string;
  data: string;
}

/** Encrypts to someone's public key. The sender needs no key of their own. */
export async function lockFor(theirPublicKey: JsonWebKey, value: unknown): Promise<LockedBox> {
  const mine = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, [
    'deriveBits',
  ]);
  const theirs = await crypto.subtle.importKey(
    'jwk',
    theirPublicKey,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );
  const shared = await crypto.subtle.deriveBits({ name: 'ECDH', public: theirs }, mine.privateKey, 256);
  const salt = randomSalt();
  const aes = await aesFromShared(shared, salt);

  const iv = crypto.getRandomValues(new Uint8Array(12));
  const body = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    aes,
    enc.encode(JSON.stringify(value))
  );
  const out = new Uint8Array(iv.length + body.byteLength);
  out.set(iv, 0);
  out.set(new Uint8Array(body), iv.length);

  return {
    epk: await crypto.subtle.exportKey('jwk', mine.publicKey),
    salt,
    data: toB64(out),
  };
}

/** The owner opens his own box with his private key. */
export async function openLocked<T>(
  myPrivateKey: JsonWebKey,
  box: LockedBox
): Promise<T> {
  const mine = await crypto.subtle.importKey(
    'jwk',
    myPrivateKey,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    ['deriveBits']
  );
  const theirs = await crypto.subtle.importKey(
    'jwk',
    box.epk,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );
  const shared = await crypto.subtle.deriveBits({ name: 'ECDH', public: theirs }, mine, 256);
  const aes = await aesFromShared(shared, box.salt);

  const all = fromB64(box.data);
  const iv = all.slice(0, 12);
  const body = all.slice(12);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, aes, body);
  return JSON.parse(dec.decode(plain)) as T;
}

async function aesFromShared(shared: ArrayBuffer, saltB64: string): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', shared, 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: fromB64(saltB64), info: enc.encode('eclipse-box') },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/** An ECDH key pair for locked boxes, separate from the signing identity. */
export async function makeBoxKeys(): Promise<{ publicKey: JsonWebKey; privateKey: JsonWebKey }> {
  const pair = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, [
    'deriveBits',
  ]);
  return {
    publicKey: await crypto.subtle.exportKey('jwk', pair.publicKey),
    privateKey: await crypto.subtle.exportKey('jwk', pair.privateKey),
  };
}
