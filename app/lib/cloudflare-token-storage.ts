export const CLOUDFLARE_TOKEN_STORAGE_KEY =
  "cloudflare-dns-console.api-token.v1";

function getBrowserStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readStoredCloudflareToken(): string {
  const storage = getBrowserStorage();
  if (storage === null) {
    return "";
  }

  try {
    return storage.getItem(CLOUDFLARE_TOKEN_STORAGE_KEY)?.trim() ?? "";
  } catch {
    return "";
  }
}

export function storeCloudflareToken(token: string): boolean {
  const storage = getBrowserStorage();
  const normalizedToken = token.trim();
  if (storage === null || normalizedToken === "") {
    return false;
  }

  try {
    storage.setItem(CLOUDFLARE_TOKEN_STORAGE_KEY, normalizedToken);
    return true;
  } catch {
    return false;
  }
}

export function clearStoredCloudflareToken(): boolean {
  const storage = getBrowserStorage();
  if (storage === null) {
    return false;
  }

  try {
    storage.removeItem(CLOUDFLARE_TOKEN_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
