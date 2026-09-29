import { describe, expect, it } from 'vitest';
import type { OfficialKnowledgeEntry } from '../src/shared/contracts';
import { isOfficialUrlAllowed, officialDomainAllowlist, validateOfficialRedirect } from '../src/storage/official-knowledge/official-domain-policy';
import { OfficialKnowledgeLibrary, officialKnowledgeEntries } from '../src/storage/official-knowledge/official-knowledge-library';

const knowledgeIds = [
  'WSL_EXT4_VHDX', 'CHROME_ON_DEVICE_MODEL_WEIGHTS', 'ANDROID_SYSTEM_IMAGE', 'WINDOWS_RECYCLE_BIN_ITEM',
  'ANDROID_AVD_SNAPSHOT_RAM', 'ANDROID_AVD_USERDATA', 'INSTALLSHIELD_INSTALLATION_CACHE',
  'CAPCUT_BYTEBENCH_CACHE', 'ANDROID_NDK_ARCHIVE', 'DAVINCI_RESOLVE_INSTALLER',
] as const;

describe('versioned official knowledge library', () => {
  it('covers every initial recognized Knowledge ID exactly once', () => {
    expect(officialKnowledgeEntries.map((entry) => entry.knowledgeId)).toEqual(knowledgeIds);
    expect(new Set(officialKnowledgeEntries.map((entry) => entry.id)).size).toBe(10);
  });

  it.each(knowledgeIds)('%s has traceable claims and official sources', (knowledgeId) => {
    const entry = new OfficialKnowledgeLibrary().get(knowledgeId)!;
    expect(entry.version).toBeGreaterThan(0);
    expect(entry.claims.length).toBeGreaterThan(0);
    expect(entry.sources.length).toBeGreaterThan(0);
    expect(entry.verifiedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(entry.reviewAfter).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    for (const claim of entry.claims) expect(claim.sourceIds.every((id) => entry.sources.some((source) => source.id === id))).toBe(true);
    for (const source of entry.sources) {
      expect(isOfficialUrlAllowed(source.url, entry.vendor)).toBe(true);
      expect(source.supportedClaimIds.every((id) => entry.claims.some((claim) => claim.id === id))).toBe(true);
      expect(source.evidence.length).toBeGreaterThan(20);
    }
  });

  it('does not overstate gaps for products whose exact file is undocumented', () => {
    const library = new OfficialKnowledgeLibrary();
    for (const id of ['CHROME_ON_DEVICE_MODEL_WEIGHTS', 'INSTALLSHIELD_INSTALLATION_CACHE', 'CAPCUT_BYTEBENCH_CACHE', 'DAVINCI_RESOLVE_INSTALLER']) {
      const entry = library.get(id)!;
      expect(entry.status).toBe('PARTIALLY_VERIFIED');
      expect(entry.gaps.length).toBeGreaterThan(0);
      expect(entry.claims.some((claim) => claim.status === 'PARTIALLY_SUPPORTED')).toBe(true);
    }
  });

  it('marks an otherwise verified entry stale after its review date', () => {
    expect(new OfficialKnowledgeLibrary().get('ANDROID_NDK_ARCHIVE', new Date('2028-01-01'))?.status).toBe('STALE');
  });

  it('preserves a conflicted status instead of hiding it behind freshness logic', () => {
    const conflicted = { ...officialKnowledgeEntries[0], status: 'CONFLICTED' as const };
    expect(new OfficialKnowledgeLibrary([conflicted]).get(conflicted.knowledgeId, new Date('2028-01-01'))?.status).toBe('CONFLICTED');
  });

  it('preserves published versions and requires a monotonic update', () => {
    const initial = officialKnowledgeEntries[0];
    const library = new OfficialKnowledgeLibrary([initial]);
    expect(() => library.publish({ ...initial })).toThrow(/version must increase/i);
    library.publish({ ...initial, version: 2, topic: 'Updated locally' });
    expect(library.get(initial.knowledgeId)?.version).toBe(2);
  });

  it('returns copies so a caller cannot mutate the local registry', () => {
    const library = new OfficialKnowledgeLibrary();
    const copy = library.get('WSL_EXT4_VHDX')!;
    copy.claims[0].statement = 'mutated';
    expect(library.get('WSL_EXT4_VHDX')?.claims[0].statement).not.toBe('mutated');
  });

  it('can invalidate a local record without inventing new evidence', () => {
    const library = new OfficialKnowledgeLibrary();
    expect(library.invalidate('ANDROID_SYSTEM_IMAGE')).toBe(true);
    expect(library.get('ANDROID_SYSTEM_IMAGE')?.status).toBe('UNAVAILABLE');
    expect(library.invalidate('NOT_MAPPED')).toBe(false);
  });

  it('rejects sources outside the vendor allowlist', () => {
    const invalid: OfficialKnowledgeEntry = {
      ...officialKnowledgeEntries[0], knowledgeId: 'INVALID', id: 'invalid',
      sources: [{ ...officialKnowledgeEntries[0].sources[0], url: 'https://example.com/advice', domain: 'example.com' }],
      claims: [{ ...officialKnowledgeEntries[0].claims[0], sourceIds: [officialKnowledgeEntries[0].sources[0].id] }],
    };
    expect(() => new OfficialKnowledgeLibrary([invalid])).toThrow(/outside vendor allowlist/i);
  });
});

describe('official domain policy', () => {
  it('is vendor-scoped and rejects lookalikes, credentials and insecure schemes', () => {
    expect(officialDomainAllowlist.Microsoft).toContain('learn.microsoft.com');
    expect(isOfficialUrlAllowed('https://learn.microsoft.com/windows/wsl', 'Microsoft')).toBe(true);
    expect(isOfficialUrlAllowed('https://learn.microsoft.com.evil.test/windows/wsl', 'Microsoft')).toBe(false);
    expect(isOfficialUrlAllowed('http://learn.microsoft.com/windows/wsl', 'Microsoft')).toBe(false);
    expect(isOfficialUrlAllowed('https://user@learn.microsoft.com/windows/wsl', 'Microsoft')).toBe(false);
    expect(isOfficialUrlAllowed('https://developer.android.com/studio', 'Microsoft')).toBe(false);
  });

  it('allows redirects only while both ends remain official for the same vendor', () => {
    expect(validateOfficialRedirect('https://developer.android.com/ndk/downloads', 'https://developer.android.com/ndk/downloads?hl=en', 'Google')).toBe(true);
    expect(validateOfficialRedirect('https://developer.android.com/ndk/downloads', 'https://evil.test/copy', 'Google')).toBe(false);
  });
});
