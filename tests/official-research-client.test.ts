import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import type { OfficialResearchRequest } from '../src/shared/contracts';
import { OfficialResearchClient, sanitizeResearchTerms, safeOfficialSourceUrl } from '../src/storage/official-knowledge/official-research-client';
import { officialKnowledgeLibrary } from '../src/storage/official-knowledge/official-knowledge-library';

const request: OfficialResearchRequest = { knowledgeId: 'CAPCUT_BYTEBENCH_CACHE', technicalTerms: ['CapCut', 'ByteBench cache'] };
const response = (body = '<html>official documentation</html>', init: { status?: number; headers?: Record<string, string> } = {}) => ({
  ok: (init.status ?? 200) >= 200 && (init.status ?? 200) < 300,
  status: init.status ?? 200,
  headers: new Headers({ 'content-type': 'text/html', ...(init.headers ?? {}) }),
  text: vi.fn().mockResolvedValue(body),
}) as unknown as Response;

describe('privacy-preserving official research', () => {
  it('builds terms without paths, usernames, URLs, e-mail addresses or encoded path fragments', () => {
    const entry = officialKnowledgeLibrary.get(request.knowledgeId)!;
    const terms = sanitizeResearchTerms({ ...request, technicalTerms: [
      'C:\\Users\\Giovana\\private.bin', '/home/giovana/file', 'giovana@example.com', 'https://evil.test?q=x', '%43%3A%5Csecret', 'ByteBench cache',
    ] }, entry);
    expect(terms).toContain('ByteBench cache');
    expect(terms.join(' ')).not.toMatch(/Giovana|\\|\/home|@|https?:|%43/i);
  });

  it('contacts only pre-curated URLs and never appends query terms', async () => {
    const fetchFn = vi.fn().mockResolvedValue(response());
    const result = await new OfficialResearchClient(officialKnowledgeLibrary, fetchFn).research(request);
    expect(result.status).toBe('COMPLETE');
    expect(result.libraryUpdated).toBe(false);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(String(fetchFn.mock.calls[0][0])).toBe('https://www.capcut.com/help/editing-not-match-displayed');
    expect(String(fetchFn.mock.calls[0][0])).not.toContain('ByteBench');
  });

  it('reports offline without discarding local knowledge', async () => {
    const fetchFn = vi.fn().mockRejectedValue(new TypeError('fetch failed'));
    const result = await new OfficialResearchClient(officialKnowledgeLibrary, fetchFn).research(request);
    expect(result.status).toBe('OFFLINE');
    expect(result.observations[0].status).toBe('UNAVAILABLE');
    expect(officialKnowledgeLibrary.get(request.knowledgeId)?.status).toBe('PARTIALLY_VERIFIED');
  });

  it('times out a stalled request', async () => {
    const fetchFn = vi.fn((_url, init?: RequestInit) => new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
    }));
    const result = await new OfficialResearchClient(officialKnowledgeLibrary, fetchFn, 5).research(request);
    expect(result.status).toBe('TIMEOUT');
  });

  it('supports explicit cancellation', async () => {
    const fetchFn = vi.fn((_url, init?: RequestInit) => new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
    }));
    const client = new OfficialResearchClient(officialKnowledgeLibrary, fetchFn, 1_000);
    const pending = client.research(request);
    expect(client.cancel()).toBe(true);
    expect((await pending).status).toBe('CANCELLED');
    expect(client.cancel()).toBe(false);
  });

  it('rejects a redirect to an untrusted domain', async () => {
    const fetchFn = vi.fn().mockResolvedValue(response('', { status: 302, headers: { location: 'https://evil.test/fake-doc' } }));
    const result = await new OfficialResearchClient(officialKnowledgeLibrary, fetchFn).research(request);
    expect(result.status).toBe('OFFLINE');
    expect(result.errors.join(' ')).toMatch(/UNTRUSTED_REDIRECT/);
  });

  it('follows a bounded redirect that remains on the official vendor domain', async () => {
    const fetchFn = vi.fn()
      .mockResolvedValueOnce(response('', { status: 302, headers: { location: '/help/editing-not-match-displayed?hl=en' } }))
      .mockResolvedValueOnce(response());
    expect((await new OfficialResearchClient(officialKnowledgeLibrary, fetchFn).research(request)).status).toBe('COMPLETE');
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['', { 'content-type': 'text/html' }, 'EMPTY_RESPONSE'],
    ['binary', { 'content-type': 'application/octet-stream' }, 'UNEXPECTED_CONTENT_TYPE'],
    ['oversize', { 'content-type': 'text/html', 'content-length': String(300 * 1024) }, 'RESPONSE_TOO_LARGE'],
  ])('rejects unexpected official responses', async (body, headers, expected) => {
    const result = await new OfficialResearchClient(officialKnowledgeLibrary, vi.fn().mockResolvedValue(response(body, { headers }))).research(request);
    expect(result.status).toBe('OFFLINE');
    expect(result.errors.join(' ')).toContain(expected);
  });

  it('returns unavailable for unknown knowledge without networking', async () => {
    const fetchFn = vi.fn();
    const result = await new OfficialResearchClient(officialKnowledgeLibrary, fetchFn).research({ knowledgeId: 'UNKNOWN', technicalTerms: [] });
    expect(result.status).toBe('UNAVAILABLE');
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('opens only a syntactically safe allowlisted HTTPS source', () => {
    expect(safeOfficialSourceUrl('https://learn.microsoft.com/en-us/windows/wsl/faq')).toBe('https://learn.microsoft.com/en-us/windows/wsl/faq');
    expect(safeOfficialSourceUrl('https://learn.microsoft.com.evil.test/fake')).toBeNull();
    expect(safeOfficialSourceUrl('javascript:alert(1)')).toBeNull();
  });

  it('keeps scan, inspection, recognition, therapy and cleanup free of research-client coupling', async () => {
    const files = [
      'src/disk/scanner/disk-scanner.ts', 'src/storage/inspection/file-inspector.ts',
      'src/storage/recognition/recognition-engine.ts', 'src/storage/therapy/prognosis-therapy-engine.ts',
      'src/storage/cleanup/safe-cleanup-executor.ts',
    ];
    const source = (await Promise.all(files.map((file) => readFile(path.join(process.cwd(), file), 'utf8')))).join('\n');
    expect(source).not.toMatch(/OfficialResearchClient|researchOfficialKnowledge|ncl:research-official-knowledge|\bfetch\s*\(/);
  });
});
