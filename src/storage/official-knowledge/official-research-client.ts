import { randomUUID } from 'node:crypto';
import type {
  OfficialKnowledgeEntry, OfficialResearchObservation, OfficialResearchRequest, OfficialResearchResult,
} from '../../shared/contracts.js';
import { isOfficialUrlAllowed, normalizeOfficialUrl, validateOfficialRedirect } from './official-domain-policy.js';
import { OfficialKnowledgeLibrary, officialKnowledgeLibrary } from './official-knowledge-library.js';

type FetchLike = (input: string | URL, init?: RequestInit) => Promise<Response>;

const MAX_RESPONSE_BYTES = 256 * 1024;
const MAX_REDIRECTS = 3;

export function sanitizeResearchTerms(request: OfficialResearchRequest, entry: OfficialKnowledgeEntry): readonly string[] {
  const trusted = [entry.vendor, entry.product, entry.topic, entry.knowledgeId.replaceAll('_', ' ')];
  const candidate = [...trusted, ...request.technicalTerms];
  const result: string[] = [];
  for (const raw of candidate) {
    const term = raw.trim().replace(/\s+/g, ' ');
    if (!term || term.length > 80) continue;
    if (/[/\\]|https?:|file:|%[A-Fa-f\d]{2}|@[A-Za-z\d.-]+|\bUsers?\b|\bhome\b/i.test(term)) continue;
    if (!/^[\p{L}\p{N} ._+()-]+$/u.test(term)) continue;
    if (!result.some((item) => item.toLocaleLowerCase() === term.toLocaleLowerCase())) result.push(term);
    if (result.length === 8) break;
  }
  return result;
}

async function fetchOfficialSource(fetchFn: FetchLike, sourceUrl: string, vendor: string, signal: AbortSignal): Promise<Response> {
  let current = sourceUrl;
  for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects += 1) {
    if (!isOfficialUrlAllowed(current, vendor)) throw new Error('UNTRUSTED_DOMAIN');
    const response = await fetchFn(current, {
      method: 'GET', redirect: 'manual', signal,
      headers: { Accept: 'text/html,application/xhtml+xml,text/plain,application/pdf;q=0.5' },
    });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location || redirects === MAX_REDIRECTS) throw new Error('INVALID_REDIRECT');
      const resolved = new URL(location, current).href;
      if (!validateOfficialRedirect(current, resolved, vendor)) throw new Error('UNTRUSTED_REDIRECT');
      current = resolved;
      continue;
    }
    return response;
  }
  throw new Error('TOO_MANY_REDIRECTS');
}

export class OfficialResearchClient {
  private activeController: AbortController | null = null;

  constructor(
    private readonly library: OfficialKnowledgeLibrary = officialKnowledgeLibrary,
    private readonly fetchFn: FetchLike = fetch,
    private readonly timeoutMs = 8_000,
  ) {}

  cancel(): boolean {
    if (!this.activeController) return false;
    this.activeController.abort('USER_CANCELLED');
    return true;
  }

  async research(request: OfficialResearchRequest): Promise<OfficialResearchResult> {
    const startedAt = new Date().toISOString();
    const researchId = randomUUID();
    const entry = this.library.get(request.knowledgeId);
    if (!entry) return this.result(researchId, request.knowledgeId, 'UNAVAILABLE', [], startedAt, [], ['No local official source mapping exists.']);
    const queryTerms = sanitizeResearchTerms(request, entry);
    this.activeController?.abort('REPLACED');
    const controller = new AbortController();
    this.activeController = controller;
    const timeout = setTimeout(() => controller.abort('TIMEOUT'), this.timeoutMs);
    const observations: OfficialResearchObservation[] = [];
    const errors: string[] = [];

    try {
      for (const source of entry.sources) {
        try {
          const response = await fetchOfficialSource(this.fetchFn, source.url, entry.vendor, controller.signal);
          const contentLength = Number(response.headers.get('content-length') ?? 0);
          const contentType = response.headers.get('content-type') ?? '';
          if (!response.ok) throw new Error(`HTTP_${response.status}`);
          if (contentLength > MAX_RESPONSE_BYTES) throw new Error('RESPONSE_TOO_LARGE');
          if (contentType && !/text\/(?:html|plain)|application\/(?:xhtml\+xml|pdf)/i.test(contentType)) throw new Error('UNEXPECTED_CONTENT_TYPE');
          const body = await response.text();
          if (!body.trim()) throw new Error('EMPTY_RESPONSE');
          if (new TextEncoder().encode(body).byteLength > MAX_RESPONSE_BYTES) throw new Error('RESPONSE_TOO_LARGE');
          observations.push({
            sourceId: source.id, url: source.url, status: 'CONFIRMED', matchedClaimIds: source.supportedClaimIds,
            detail: 'A fonte oficial respondeu; a resposta não altera automaticamente a biblioteca curada nem a terapia.',
          });
        } catch (error) {
          if (controller.signal.aborted) throw error;
          const detail = error instanceof Error ? error.message : String(error);
          observations.push({ sourceId: source.id, url: source.url, status: 'UNAVAILABLE', matchedClaimIds: [], detail });
          errors.push(`${source.id}: ${detail}`);
        }
      }
      const confirmed = observations.filter((item) => item.status === 'CONFIRMED').length;
      const status = confirmed === entry.sources.length ? 'COMPLETE' : confirmed > 0 ? 'PARTIAL' : 'OFFLINE';
      return this.result(researchId, entry.knowledgeId, status, queryTerms, startedAt, observations, errors);
    } catch (error) {
      const reason = controller.signal.reason;
      const status = reason === 'USER_CANCELLED' || reason === 'REPLACED' ? 'CANCELLED' : reason === 'TIMEOUT' ? 'TIMEOUT' : 'FAILED';
      errors.push(error instanceof Error ? error.message : String(error));
      return this.result(researchId, entry.knowledgeId, status, queryTerms, startedAt, observations, errors);
    } finally {
      clearTimeout(timeout);
      if (this.activeController === controller) this.activeController = null;
    }
  }

  private result(
    researchId: string, knowledgeId: string, status: OfficialResearchResult['status'], queryTerms: readonly string[],
    startedAt: string, observations: readonly OfficialResearchObservation[], errors: readonly string[],
  ): OfficialResearchResult {
    return { researchId, knowledgeId, status, queryTerms, startedAt, completedAt: new Date().toISOString(), observations, errors, libraryUpdated: false };
  }
}

export function safeOfficialSourceUrl(value: string): string | null {
  const url = normalizeOfficialUrl(value);
  return url && isOfficialUrlAllowed(url.href) ? url.href : null;
}
