const GOOGLE_CLIENT_ID_KEY = 'cognistudy_v2_google_client_id';

export function getGoogleClientId(): string {
  const envId = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim();
  if (envId) return envId;
  try {
    return (localStorage.getItem(GOOGLE_CLIENT_ID_KEY) || '').trim();
  } catch {
    return '';
  }
}

export function saveGoogleClientId(clientId: string): void {
  const trimmed = clientId.trim();
  try {
    if (trimmed) localStorage.setItem(GOOGLE_CLIENT_ID_KEY, trimmed);
    else localStorage.removeItem(GOOGLE_CLIENT_ID_KEY);
  } catch {
    // ignore
  }
}

export interface DecodedGoogleUser {
  sub: string;
  email: string;
  name: string;
}

export function decodeGoogleCredentialJwt(credential: string): DecodedGoogleUser | null {
  try {
    const payload = credential.split('.')[1];
    if (!payload) return null;
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => `%${`00${c.charCodeAt(0).toString(16)}`.slice(-2)}`)
        .join('')
    );
    const data = JSON.parse(json) as { sub?: string; email?: string; name?: string };
    if (!data.sub || !data.email) return null;
    return {
      sub: data.sub,
      email: data.email.toLowerCase(),
      name: data.name || data.email.split('@')[0],
    };
  } catch {
    return null;
  }
}

let gsiScriptPromise: Promise<void> | null = null;

export function loadGoogleIdentityScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.reject(new Error('No window'));
  if ((window as unknown as { google?: { accounts?: { id?: unknown } } }).google?.accounts?.id) {
    return Promise.resolve();
  }
  if (!gsiScriptPromise) {
    gsiScriptPromise = new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Failed to load Google Identity Services script.'));
      document.head.appendChild(script);
    });
  }
  return gsiScriptPromise;
}
