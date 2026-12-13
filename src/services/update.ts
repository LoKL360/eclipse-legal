import { APP_VERSION } from '../version';

/** Edit this file on GitHub to change the message, the version or the link. */
export const UPDATE_URL =
  'https://raw.githubusercontent.com/LoKL360/app-updates/main/eclipse-legal.json';

export interface UpdateInfo {
  version: string;
  versionName: string;
  url: string;
  message: string;
  notes: string[];
}

/** 1.2.1 vs 1.10.0, numeric, so 1.10 is newer than 1.9. */
function compare(a: string, b: string): number {
  const pa = a.split(/[.\-+ ]/).map((x) => parseInt(x, 10) || 0);
  const pb = b.split(/[.\-+ ]/).map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pa[i] || 0) - (pb[i] || 0);
    if (diff) return diff > 0 ? 1 : -1;
  }
  return 0;
}

/**
 * Reads the update file. Returns null when the app is current, when the file is
 * missing, or when the network is down. A failed check must never block the app.
 */
export async function checkForUpdate(): Promise<UpdateInfo | null> {
  try {
    const res = await fetch(`${UPDATE_URL}?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return null;
    const data: any = await res.json();
    const version = String(data?.version ?? data?.versionName ?? '').trim();
    if (!version || compare(version, APP_VERSION) <= 0) return null;

    const rawUrl = String(data?.url ?? data?.apkUrl ?? '').trim();
    // Only a normal web link is accepted, so the file cannot inject javascript:.
    const url = /^https:\/\/[^\s]+$/i.test(rawUrl) ? rawUrl : '';

    return {
      version,
      versionName: String(data?.versionName ?? version).slice(0, 24),
      url,
      message: String(data?.message ?? 'A new version of Eclipse is ready.').slice(0, 200),
      notes: Array.isArray(data?.notes)
        ? data.notes.slice(0, 6).map((n: any) => String(n).slice(0, 120))
        : [],
    };
  } catch {
    return null;
  }
}
