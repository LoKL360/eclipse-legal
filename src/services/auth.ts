import { supabase } from './supabase';

export interface AccountUser {
  id: string;
  email: string;
}

const NOT_SET_UP = 'Login is not set up yet. Add the Supabase URL and key, then rebuild.';

/** People log in with a name. Supabase needs an email shape, so the app adds
 *  a private suffix. No mail is sent and no inbox is involved. */
export const LOGIN_DOMAIN = '@eclipse.local';
export const USERNAME_PATTERN = /^[a-z][a-z0-9_-]{2,19}$/;

export function usernameToEmail(name: string): string {
  return `${name.trim().toLowerCase()}${LOGIN_DOMAIN}`;
}

export function emailToUsername(email: string): string {
  return (email || '').split('@')[0];
}

function accountFrom(session: { user: { id: string; email?: string | null } } | null): AccountUser | null {
  if (!session?.user) return null;
  return { id: session.user.id, email: session.user.email || '' };
}

/** True only when the server says the session itself is dead. */
function isSessionDead(error: any): boolean {
  if (!error) return false;
  const status = Number(error.status || error.code || 0);
  if (status === 401 || status === 403) return true;
  const msg = String(error.message || '').toLowerCase();
  if (/fetch|network|timeout|offline|failed to fetch/.test(msg)) return false;
  return /session.*(missing|not found)|invalid.*(token|claim)|jwt.*expired|user not found|refresh token/.test(
    msg
  );
}

export async function getCurrentAccount(): Promise<AccountUser | null> {
  if (!supabase) return null;
  const { data: sessionData } = await supabase.auth.getSession();
  const saved = accountFrom(sessionData.session as any);
  if (!saved) return null;
  // A saved session can point to an account that no longer exists (deleted by
  // an admin, or revoked). Ask the server once, and drop it when it is dead.
  const { data, error } = await supabase.auth.getUser();
  if (!error && data?.user) return accountFrom({ user: data.user } as any);
  // Offline or a server hiccup is not a sign-out. Keep the saved session.
  if (!isSessionDead(error)) return saved;
  await supabase.auth.signOut().catch(() => {});
  return null;
}

/** Calls back with the account, or null after sign out. */
export function watchAccount(callback: (user: AccountUser | null) => void): () => void {
  if (!supabase) return () => {};
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    callback(accountFrom(session as any));
  });
  return () => data.subscription.unsubscribe();
}

export async function signUpWithName(name: string, password: string): Promise<{ needsEmail: boolean }> {
  if (!supabase) throw new Error(NOT_SET_UP);
  const { data, error } = await supabase.auth.signUp({
    email: usernameToEmail(name),
    password,
  });
  if (error) throw new Error(error.message);
  // No session means the project wants the email confirmed first.
  return { needsEmail: !data.session };
}

export async function signInWithName(name: string, password: string): Promise<void> {
  if (!supabase) throw new Error(NOT_SET_UP);
  const { error } = await supabase.auth.signInWithPassword({
    email: usernameToEmail(name),
    password,
  });
  if (error) throw new Error(error.message);
}

export async function signOutAccount(): Promise<void> {
  if (!supabase) return;
  await supabase.auth.signOut();
}

