const vendorDomains: Readonly<Record<string, readonly string[]>> = Object.freeze({
  Microsoft: Object.freeze(['learn.microsoft.com', 'support.microsoft.com']),
  Google: Object.freeze(['developer.android.com', 'developer.chrome.com', 'chromium.org', 'source.chromium.org']),
  Revenera: Object.freeze(['docs.revenera.com', 'revenera.com']),
  CapCut: Object.freeze(['capcut.com']),
  BlackmagicDesign: Object.freeze(['blackmagicdesign.com', 'documents.blackmagicdesign.com']),
});

export function officialDomainsFor(vendor: string): readonly string[] {
  return vendorDomains[vendor] ?? [];
}

export function normalizeOfficialUrl(value: string): URL | null {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password) return null;
    return url;
  } catch {
    return null;
  }
}

export function isOfficialUrlAllowed(value: string, vendor?: string): boolean {
  const url = normalizeOfficialUrl(value);
  if (!url) return false;
  const allowed = vendor ? officialDomainsFor(vendor) : Object.values(vendorDomains).flat();
  return allowed.some((domain) => url.hostname === domain || url.hostname.endsWith(`.${domain}`));
}

export function validateOfficialRedirect(from: string, to: string, vendor: string): boolean {
  const source = normalizeOfficialUrl(from);
  const target = normalizeOfficialUrl(to);
  return Boolean(source && target && isOfficialUrlAllowed(source.href, vendor) && isOfficialUrlAllowed(target.href, vendor));
}

export const officialDomainAllowlist = vendorDomains;
