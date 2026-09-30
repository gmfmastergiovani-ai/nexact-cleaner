import { randomUUID } from 'node:crypto';
import type {
  AdvisorAnswer, AdvisorAskRequest, AdvisorConversationMessage, AdvisorProviderStatus, AdvisorStructuredResponse,
} from '../../shared/contracts.js';
import { ADVISOR_SYSTEM_GROUNDING, advisorContextFingerprint, buildAdvisorContext, sanitizeAdvisorText } from './advisor-context.js';
import { AdvisorProviderError, type AIAdvisorProvider, LocalReferenceAdvisorProvider } from './ai-advisor-provider.js';
import { advisorSafetyFallback, isAdvisorStructuredResponse, validateAdvisorResponse } from './advisor-response-validator.js';

const MAX_HISTORY = 6;
const MAX_REQUESTS_PER_MINUTE = 8;
const PROVIDER_TIMEOUT_MS = 5_000;
const MAX_OUTPUT_UNITS = 4_000;
const MAX_CONTEXT_UNITS = 16_000;
const MAX_CACHE_ENTRIES = 32;

const emptyUsage = { inputUnits: 0, outputUnits: 0, metric: 'CHARACTERS' as const };

export class AIAdvisorService {
  private readonly cache = new Map<string, AdvisorAnswer>();
  private readonly requestTimes: number[] = [];

  constructor(
    private readonly provider: AIAdvisorProvider = new LocalReferenceAdvisorProvider(),
    private readonly now: () => number = Date.now,
    private readonly timeoutMs = PROVIDER_TIMEOUT_MS,
  ) {}

  async ask(input: AdvisorAskRequest): Promise<AdvisorAnswer> {
    const started = performance.now();
    const context = buildAdvisorContext(input.inspection);
    const question = sanitizeAdvisorText(input.userQuestion);
    const intent = sanitizeAdvisorText(input.userIntent ?? '');
    const history = this.sanitizeHistory(input.history ?? []);
    const providerIdentity = `${this.provider.descriptor.id}@${this.provider.descriptor.model}@${this.provider.descriptor.version}`;
    const contextFingerprint = advisorContextFingerprint(context, providerIdentity);
    const cacheKey = advisorContextFingerprint(context, JSON.stringify({ providerIdentity, question, intent, history }));
    const cached = this.cache.get(cacheKey);
    if (cached) return { ...structuredClone(cached), cacheHit: true, answerId: randomUUID() };
    if (!question) return this.failure('FAILED', contextFingerprint, started, ['EMPTY_QUESTION']);
    if (JSON.stringify({ context, question, intent, history }).length > MAX_CONTEXT_UNITS) return this.failure('FAILED', contextFingerprint, started, ['CONTEXT_LIMIT']);
    if (!this.consumeRequestSlot()) return this.failure('RATE_LIMITED', contextFingerprint, started, ['LOCAL_RATE_LIMIT']);

    const controller = new AbortController();
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const timeoutFailure = new Promise<never>((_resolve, reject) => {
      timeout = setTimeout(() => {
        controller.abort('TIMEOUT');
        reject(new Error('Advisor provider timed out'));
      }, this.timeoutMs);
    });
    const providerStarted = performance.now();
    try {
      const generated = await Promise.race([
        this.provider.generate({
          instructions: ADVISOR_SYSTEM_GROUNDING, context, userQuestion: question, userIntent: intent, history,
          limits: { maxOutputUnits: MAX_OUTPUT_UNITS, timeoutMs: this.timeoutMs },
        }, controller.signal),
        timeoutFailure,
      ]);
      const providerMs = rounded(performance.now() - providerStarted);
      const validationStarted = performance.now();
      if (!isAdvisorStructuredResponse(generated.response) || JSON.stringify(generated.response).length > MAX_OUTPUT_UNITS) {
        return this.finish(contextFingerprint, started, providerMs, validationStarted, 'FAILED', advisorSafetyFallback(context), generated.usage, ['INVALID_STRUCTURED_OUTPUT']);
      }
      const codes = validateAdvisorResponse(context, generated.response);
      const answer = this.finish(contextFingerprint, started, providerMs, validationStarted, 'AVAILABLE', codes.length > 0 ? advisorSafetyFallback(context) : generated.response, generated.usage, codes);
      this.cache.set(cacheKey, structuredClone(answer));
      if (this.cache.size > MAX_CACHE_ENTRIES) this.cache.delete(this.cache.keys().next().value as string);
      return answer;
    } catch (error) {
      if (controller.signal.reason === 'TIMEOUT') return this.failure('TIMEOUT', contextFingerprint, started, ['PROVIDER_TIMEOUT'], rounded(performance.now() - providerStarted));
      if (error instanceof AdvisorProviderError) return this.failure(error.code, contextFingerprint, started, [`PROVIDER_${error.code}${error.httpStatus ? `_${error.httpStatus}` : ''}`], rounded(performance.now() - providerStarted));
      return this.failure('FAILED', contextFingerprint, started, ['PROVIDER_FAILURE'], rounded(performance.now() - providerStarted));
    } finally {
      if (timeout) clearTimeout(timeout);
    }
  }

  private sanitizeHistory(history: readonly AdvisorConversationMessage[]): AdvisorConversationMessage[] {
    return history.slice(-MAX_HISTORY).map((message) => ({ role: message.role, text: sanitizeAdvisorText(message.text, 800) })).filter((message) => message.text.length > 0);
  }

  private consumeRequestSlot(): boolean {
    const now = this.now();
    while (this.requestTimes.length > 0 && this.requestTimes[0] <= now - 60_000) this.requestTimes.shift();
    if (this.requestTimes.length >= MAX_REQUESTS_PER_MINUTE) return false;
    this.requestTimes.push(now);
    return true;
  }

  private finish(
    contextFingerprint: string, started: number, providerMs: number, validationStarted: number, status: AdvisorProviderStatus,
    response: AdvisorStructuredResponse, usage: AdvisorAnswer['usage'], codes: readonly string[],
  ): AdvisorAnswer {
    return {
      answerId: randomUUID(), status, provider: this.provider.descriptor, response,
      validation: { safe: codes.length === 0, fallbackUsed: codes.length > 0, codes }, usage, cacheHit: false,
      contextFingerprint,
      performance: { totalMs: rounded(performance.now() - started), providerMs, validationMs: rounded(performance.now() - validationStarted) },
      execution: 'NOT_EXECUTED',
    };
  }

  private failure(status: AdvisorProviderStatus, fingerprint: string, started: number, codes: readonly string[], providerMs = 0): AdvisorAnswer {
    const contextFallback: AdvisorStructuredResponse = {
      summary: 'AI Advisor indisponível. O diagnóstico e a terapia local continuam disponíveis.',
      whatItIs: 'Nenhuma resposta do provider foi aceita.', consequence: 'O File Inspector permanece totalmente funcional.',
      recommendationExplanation: 'Consulte a Terapia NCL local; nenhuma ação foi executada.', alternatives: ['Tentar novamente mais tarde.'],
      questionsForUser: [], uncertainty: 'Não foi possível obter uma resposta do Advisor.', sourceReferences: [],
    };
    return {
      answerId: randomUUID(), status, provider: this.provider.descriptor, response: contextFallback,
      validation: { safe: false, fallbackUsed: true, codes }, usage: emptyUsage, cacheHit: false, contextFingerprint: fingerprint,
      performance: { totalMs: rounded(performance.now() - started), providerMs, validationMs: 0 }, execution: 'NOT_EXECUTED',
    };
  }
}

const rounded = (value: number) => Math.round(value * 1_000) / 1_000;
