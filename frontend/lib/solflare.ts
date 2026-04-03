const appUrl =
  process.env.NEXT_PUBLIC_SOLFLARE_APP_URL ?? "http://localhost:3000";
const refUrl =
  process.env.NEXT_PUBLIC_SOLFLARE_DEEPLINK_REF ?? appUrl;

export function buildSolflareBrowseUrl(targetUrl: string) {
  return `https://solflare.com/ul/v1/browse/${encodeURIComponent(
    targetUrl
  )}?ref=${encodeURIComponent(refUrl)}`;
}

export function isMobileDevice() {
  if (typeof window === "undefined") {
    return false;
  }

  return /Android|iPhone|iPad|iPod/i.test(window.navigator.userAgent);
}

export function getCurrentAppUrl(pathname = "/") {
  if (typeof window === "undefined") {
    return `${appUrl}${pathname}`;
  }

  return new URL(pathname, window.location.origin).toString();
}

