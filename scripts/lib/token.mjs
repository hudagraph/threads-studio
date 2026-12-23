import { upsertEnv } from './env.mjs';
import { fetchGraphJson } from './http.mjs';

const GRAPH_BASE = 'https://graph.threads.net';
const DAY_MS = 24 * 60 * 60 * 1000;
const REFRESH_WINDOW_DAYS = 30;

export function saveTokenResponse(data) {
  const token = String(data?.access_token || '').trim();
  if (!token) {
    throw new Error('Respons Meta tidak berisi access_token. Token lama di .env tidak diubah.');
  }
  const expiresInSec = Number(data.expires_in) || 60 * 24 * 60 * 60;
  const expiresAt = new Date(Date.now() + expiresInSec * 1000).toISOString();
  upsertEnv({ THREADS_ACCESS_TOKEN: token, THREADS_TOKEN_EXPIRES_AT: expiresAt });
  return { token, expiresAt };
}

export async function refreshToken(token) {
  const params = new URLSearchParams({ grant_type: 'th_refresh_token', access_token: token });
  return saveTokenResponse(
    await fetchGraphJson(`${GRAPH_BASE}/refresh_access_token?${params.toString()}`)
  );
}

/** True when a known expiry is near. Expired tokens cannot be refreshed, so they return false. */
export function shouldRefreshToken(expiresAt, nowMs = Date.now()) {
  const remaining = new Date(expiresAt || '').getTime() - nowMs;
  // Short-lived tokens (~1 hour) are not refreshable and never have an expiry saved to .env.
  return Number.isFinite(remaining) && remaining > 0 && remaining <= REFRESH_WINDOW_DAYS * DAY_MS;
}
