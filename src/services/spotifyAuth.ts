import { SPOTIFY_CONFIG } from '../config/tracks';

const STORAGE_KEYS = {
  VERIFIER: 'outstation_spotify_pkce_verifier',
  ACCESS_TOKEN: 'outstation_spotify_access_token',
  REFRESH_TOKEN: 'outstation_spotify_refresh_token',
  EXPIRES_AT: 'outstation_spotify_expires_at',
  CLIENT_ID: 'outstation_spotify_client_id',
};

function generateRandomString(length: number): string {
  const possible = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const values = crypto.getRandomValues(new Uint8Array(length));
  return values.reduce((acc, x) => acc + possible[x % possible.length], '');
}

async function sha256(plain: string): Promise<ArrayBuffer> {
  const encoder = new TextEncoder();
  const data = encoder.encode(plain);
  return window.crypto.subtle.digest('SHA-256', data);
}

function base64urlEncode(buffer: ArrayBuffer): string {
  return btoa(String.fromCharCode(...new Uint8Array(buffer)))
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

export function getConfiguredSpotifyClientId(): string {
  return (
    localStorage.getItem(STORAGE_KEYS.CLIENT_ID) ||
    SPOTIFY_CONFIG.defaultClientId ||
    ''
  ).trim();
}

export function setConfiguredSpotifyClientId(clientId: string) {
  localStorage.setItem(STORAGE_KEYS.CLIENT_ID, clientId.trim());
}

/**
 * Initiates Spotify OAuth 2.0 PKCE Authorization Redirect
 */
export async function startSpotifyPKCELogin(customClientId?: string): Promise<void> {
  const clientId = (customClientId || getConfiguredSpotifyClientId()).trim();
  if (!clientId) {
    throw new Error('MISSING_CLIENT_ID');
  }
  setConfiguredSpotifyClientId(clientId);

  const codeVerifier = generateRandomString(64);
  const hashed = await sha256(codeVerifier);
  const codeChallenge = base64urlEncode(hashed);

  localStorage.setItem(STORAGE_KEYS.VERIFIER, codeVerifier);

  const params = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    scope: SPOTIFY_CONFIG.scopes.join(' '),
    code_challenge_method: 'S256',
    code_challenge: codeChallenge,
    redirect_uri: SPOTIFY_CONFIG.redirectUri,
  });

  window.location.href = `https://accounts.spotify.com/authorize?${params.toString()}`;
}

/**
 * Handles the OAuth 2.0 PKCE callback if `?code=...` is present in the URL
 */
export async function handleSpotifyRedirectCallback(): Promise<string | null> {
  if (typeof window === 'undefined') return null;
  const urlParams = new URLSearchParams(window.location.search);
  const code = urlParams.get('code');
  if (!code) {
    return getValidSpotifyToken();
  }

  const codeVerifier = localStorage.getItem(STORAGE_KEYS.VERIFIER);
  const clientId = getConfiguredSpotifyClientId();
  if (!codeVerifier || !clientId) return null;

  try {
    const response = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        client_id: clientId,
        grant_type: 'authorization_code',
        code,
        redirect_uri: SPOTIFY_CONFIG.redirectUri,
        code_verifier: codeVerifier,
      }),
    });

    if (!response.ok) {
      throw new Error(`Token exchange failed: ${response.status}`);
    }

    const data = await response.json();
    const expiresAt = Date.now() + (data.expires_in || 3600) * 1000;
    localStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, data.access_token);
    if (data.refresh_token) {
      localStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, data.refresh_token);
    }
    localStorage.setItem(STORAGE_KEYS.EXPIRES_AT, String(expiresAt));

    // Clean the ?code=... query param from the address bar
    const cleanUrl = window.location.origin + window.location.pathname;
    window.history.replaceState({}, document.title, cleanUrl);

    return data.access_token as string;
  } catch (err) {
    console.warn('Spotify PKCE callback error:', err);
    return null;
  }
}

export function getValidSpotifyToken(): string | null {
  const token = localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
  const expiresAt = Number(localStorage.getItem(STORAGE_KEYS.EXPIRES_AT) || '0');
  if (!token || Date.now() > expiresAt - 60_000) {
    return null;
  }
  return token;
}

/**
 * Automatically refreshes the Spotify PKCE access token using the stored refresh_token
 * so deployed sessions can stream continuously for hours beyond the 60-minute token expiry.
 */
export async function refreshSpotifyAccessToken(): Promise<string | null> {
  const valid = getValidSpotifyToken();
  if (valid) return valid;

  const refreshToken = localStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN);
  const clientId = getConfiguredSpotifyClientId();
  if (!refreshToken || !clientId) return null;

  try {
    const response = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        client_id: clientId,
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
      }),
    });

    if (!response.ok) return null;
    const data = await response.json();
    const expiresAt = Date.now() + (data.expires_in || 3600) * 1000;
    localStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, data.access_token);
    if (data.refresh_token) {
      localStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, data.refresh_token);
    }
    localStorage.setItem(STORAGE_KEYS.EXPIRES_AT, String(expiresAt));
    return data.access_token as string;
  } catch {
    return null;
  }
}

export interface SpotifyUserProfile {
  id: string;
  displayName: string;
  product: 'premium' | 'free' | 'open' | string;
}

export async function fetchSpotifyUserProfile(
  accessToken: string
): Promise<SpotifyUserProfile | null> {
  if (!accessToken) return null;
  try {
    const res = await fetch('https://api.spotify.com/v1/me', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      id?: string;
      display_name?: string;
      product?: string;
    };
    return {
      id: data.id || 'spotify_user',
      displayName: data.display_name || 'Spotify Listener',
      product: data.product || 'free',
    };
  } catch {
    return null;
  }
}

export function logoutSpotify() {
  localStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN);
  localStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
  localStorage.removeItem(STORAGE_KEYS.EXPIRES_AT);
}
