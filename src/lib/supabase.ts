// Timo-Jire Supabase client (hand-rolled REST, publishable key only).
// The publishable key is safe in browser code; RLS is the security boundary.
// NEVER put a secret / service_role key here or in any VITE_ env var.

const FALLBACK_URL = "https://plnoojfevjfepxovijlx.supabase.co";
const FALLBACK_KEY = "sb_publishable_6dv0tm7ZEN6URHK9Flhh7g_5AIKLx7j";

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined) || FALLBACK_URL;
const SUPABASE_KEY =
  (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined) || FALLBACK_KEY;
const STORAGE_KEY = "timo-jire-auth";

export type AuthUser = {
  id: string;
  email?: string;
  user_metadata?: { full_name?: string };
};
export type AuthSession = {
  access_token: string;
  refresh_token: string;
  expires_at?: number;
  user: AuthUser;
};

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status = 0, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function getSession(): AuthSession | null {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") as AuthSession | null;
  } catch {
    return null;
  }
}

function saveSession(session: AuthSession | null) {
  if (session) localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  else localStorage.removeItem(STORAGE_KEY);
}

async function authRequest(path: string, body: unknown) {
  const response = await fetch(`${SUPABASE_URL}/auth/v1/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: SUPABASE_KEY },
    body: JSON.stringify(body),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(
      payload.msg || payload.message || payload.error_description || "Authentication failed.",
      response.status,
      payload.error_code || payload.code,
    );
  }
  return payload;
}

function toSession(payload: Record<string, unknown>): AuthSession {
  return {
    ...(payload as unknown as AuthSession),
    expires_at: Math.floor(Date.now() / 1000) + ((payload.expires_in as number) || 3600),
  };
}

export async function signIn(email: string, password: string): Promise<AuthSession> {
  const payload = await authRequest("token?grant_type=password", { email, password });
  const session = toSession(payload);
  saveSession(session);
  return session;
}

export async function signUp(
  email: string,
  password: string,
  fullName: string,
): Promise<{ session: AuthSession | null; needsEmailConfirmation: boolean }> {
  const payload = await authRequest("signup", {
    email,
    password,
    data: { full_name: fullName },
  });
  if (payload.access_token) {
    const session = toSession(payload);
    saveSession(session);
    return { session, needsEmailConfirmation: false };
  }
  return { session: null, needsEmailConfirmation: true };
}

/** Resend the sign-up confirmation email. */
export async function resendConfirmation(email: string): Promise<void> {
  await authRequest("resend", { type: "signup", email });
}

export async function signOut() {
  const session = getSession();
  if (session?.access_token) {
    await fetch(`${SUPABASE_URL}/auth/v1/logout`, {
      method: "POST",
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${session.access_token}` },
    }).catch(() => undefined);
  }
  saveSession(null);
}

export async function refreshSession(): Promise<AuthSession | null> {
  const session = getSession();
  if (!session) return null;
  if (!session.expires_at || session.expires_at > Math.floor(Date.now() / 1000) + 60) return session;
  try {
    const payload = await authRequest("token?grant_type=refresh_token", {
      refresh_token: session.refresh_token,
    });
    const updated = toSession(payload);
    saveSession(updated);
    return updated;
  } catch {
    saveSession(null);
    return null;
  }
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const session = await refreshSession();
  if (!session) return null;
  const response = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${session.access_token}` },
  });
  if (!response.ok) {
    saveSession(null);
    return null;
  }
  return (await response.json()) as AuthUser;
}

export type DbOptions = {
  method?: string;
  query?: string;
  body?: unknown;
  prefer?: string;
  /** Allow the request without a session (publishable key only). Default false. */
  anon?: boolean;
};

/**
 * PostgREST request. With a session it sends the user JWT (RLS applies as that user).
 * With `anon: true` and no session it sends only the publishable key.
 */
export async function dbRequest<T>(table: string, options: DbOptions = {}): Promise<T> {
  const session = await refreshSession();
  if (!session && !options.anon) throw new ApiError("Fadlan marka hore gal akoonkaaga.", 401);
  const response = await fetch(
    `${SUPABASE_URL}/rest/v1/${table}${options.query ? `?${options.query}` : ""}`,
    {
      method: options.method || "GET",
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${session?.access_token || SUPABASE_KEY}`,
        "Content-Type": "application/json",
        ...(options.prefer ? { Prefer: options.prefer } : {}),
      },
      ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
    },
  );
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(
      payload?.message || payload?.hint || `Database request failed (${response.status}).`,
      response.status,
      payload?.code,
    );
  }
  return payload as T;
}

/** Call a Postgres function via PostgREST RPC. Throws ApiError if it does not exist. */
export async function rpcRequest<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  return dbRequest<T>(`rpc/${fn}`, { method: "POST", body: args });
}

export const supabaseConfig = { url: SUPABASE_URL };
