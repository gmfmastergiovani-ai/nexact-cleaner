export type RetentionPolicy =
  | { readonly kind: 'INDEFINITE' }
  | { readonly kind: 'PRESET'; readonly days: 7 | 15 | 30 }
  | { readonly kind: 'CUSTOM'; readonly days: number };

export function reviewRetention(policy: RetentionPolicy, quarantinedAtMs: number, nowMs: number): {
  readonly status: 'INDEFINITE' | 'ACTIVE' | 'EXPIRED' | 'UNKNOWN';
  readonly automaticPurge: false;
} {
  const automaticPurge = false;
  if (policy.kind === 'INDEFINITE') return { status: 'INDEFINITE', automaticPurge };
  const expiresAtMs = quarantinedAtMs + policy.days * 86_400_000;
  if (!Number.isSafeInteger(policy.days) || policy.days < 1
    || !Number.isSafeInteger(quarantinedAtMs) || quarantinedAtMs < 0
    || !Number.isSafeInteger(nowMs) || nowMs < quarantinedAtMs || !Number.isSafeInteger(expiresAtMs)) {
    return { status: 'UNKNOWN', automaticPurge };
  }
  return { status: nowMs >= expiresAtMs ? 'EXPIRED' : 'ACTIVE', automaticPurge };
}
