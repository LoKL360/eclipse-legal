/**
 * The vault: the library on this phone, sealed with a key from the passphrase.
 *
 * Shape on disk:
 *   salt          random, one per vault
 *   dataKeyPass   the data key, wrapped with the passphrase key
 *   dataKeyCode   the same data key, wrapped with the recovery code
 *   data          the library, sealed with the data key
 *
 * So the passphrase and the recovery code open the same data, and a save only
 * needs the data key, not the passphrase.
 */

import { WatchlistItem } from '../types/media';
import {
  Box,
  deriveVaultKey,
  importDataKey,
  makeDataKey,
  open,
  randomSalt,
  recoveryCode,
  seal,
} from './crypto';

const VAULT_KEY = 'eclipse_vault_v1';
const PLAIN_KEY = 'eclipse_watchlist_v3';

interface VaultFile {
  v: 1;
  salt: string;
  dataKeyPass: Box;
  dataKeyCode: Box;
  data: Box;
}

let dataKey: CryptoKey | null = null;
let rawKey = '';
let queue: Promise<void> = Promise.resolve();
let lastShownCode = '';

function read(): VaultFile | null {
  try {
    const raw = localStorage.getItem(VAULT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.v === 1 && parsed.data ? (parsed as VaultFile) : null;
  } catch {
    return null;
  }
}

function write(file: VaultFile): void {
  localStorage.setItem(VAULT_KEY, JSON.stringify(file));
}

export function hasVault(): boolean {
  return Boolean(read());
}

export function vaultActive(): boolean {
  return hasVault();
}

export function vaultUnlocked(): boolean {
  return Boolean(dataKey);
}

/** Starts the lock. The recovery code is returned once, to show and save. */
export async function enableVault(
  passphrase: string,
  list: WatchlistItem[]
): Promise<{ code: string }> {
  const salt = randomSalt();
  const code = recoveryCode();
  const passKey = await deriveVaultKey(passphrase, salt);
  const codeKey = await deriveVaultKey(code, salt);
  const made = await makeDataKey();

  write({
    v: 1,
    salt,
    dataKeyPass: await seal(passKey, { k: made.rawB64 }),
    dataKeyCode: await seal(codeKey, { k: made.rawB64 }),
    data: await seal(made.key, list),
  });
  localStorage.removeItem(PLAIN_KEY);

  dataKey = made.key;
  rawKey = made.rawB64;
  lastShownCode = code;
  return { code };
}

export async function unlockWithPassphrase(passphrase: string): Promise<WatchlistItem[]> {
  const file = read();
  if (!file) throw new Error('No vault on this phone.');
  const passKey = await deriveVaultKey(passphrase, file.salt);
  // Throws on a wrong passphrase, before any data is read.
  const wrapped = await open<{ k: string }>(passKey, file.dataKeyPass);
  const key = await importDataKey(wrapped.k);
  const list = await open<WatchlistItem[]>(key, file.data);
  dataKey = key;
  rawKey = wrapped.k;
  return list;
}

export async function unlockWithCode(code: string): Promise<WatchlistItem[]> {
  const file = read();
  if (!file) throw new Error('No vault on this phone.');
  const clean = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  const codeKey = await deriveVaultKey(clean, file.salt);
  const wrapped = await open<{ k: string }>(codeKey, file.dataKeyCode);
  const key = await importDataKey(wrapped.k);
  const list = await open<WatchlistItem[]>(key, file.data);
  dataKey = key;
  rawKey = wrapped.k;
  lastShownCode = clean;
  return list;
}

/** After a recovery: a new passphrase and a new recovery code. */
export async function resetPassphrase(passphrase: string): Promise<{ code: string }> {
  const file = read();
  if (!file || !dataKey || !rawKey) throw new Error('Unlock first.');
  const list = await open<WatchlistItem[]>(dataKey, file.data);

  const salt = randomSalt();
  const code = recoveryCode();
  const passKey = await deriveVaultKey(passphrase, salt);
  const codeKey = await deriveVaultKey(code, salt);

  write({
    v: 1,
    salt,
    dataKeyPass: await seal(passKey, { k: rawKey }),
    dataKeyCode: await seal(codeKey, { k: rawKey }),
    data: await seal(dataKey, list),
  });
  lastShownCode = code;
  return { code };
}

/** Saves to the vault. Calls are queued, so two quick saves cannot cross. */
export function saveVault(list: WatchlistItem[]): void {
  if (!dataKey) return;
  const snapshot = list;
  queue = queue
    .then(async () => {
      const file = read();
      if (!file || !dataKey) return;
      file.data = await seal(dataKey, snapshot);
      write(file);
      localStorage.removeItem(PLAIN_KEY);
    })
    .catch(() => {});
}

/** Waits for queued saves. Call before the tab closes. */
export function flushVault(): Promise<void> {
  return queue.catch(() => {});
}

/** Removes the lock and writes the list back as plain text. */
export function disableVault(list: WatchlistItem[]): void {
  try {
    localStorage.setItem(PLAIN_KEY, JSON.stringify(list));
    localStorage.removeItem(VAULT_KEY);
  } catch {}
  dataKey = null;
  rawKey = '';
  lastShownCode = '';
}

/** The code from this session, to show again after enabling. */
export function lastCode(): string {
  return lastShownCode;
}
