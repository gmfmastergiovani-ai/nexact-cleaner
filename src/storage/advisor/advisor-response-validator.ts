import type { AdvisorContext, AdvisorStructuredResponse } from '../../shared/contracts.js';

const directDeleteUnsafe = new Set(['DIRECT_DELETE_DANGEROUS', 'DIRECT_DELETE_NOT_RECOMMENDED', 'DIRECT_DELETE_UNKNOWN']);
const unsafeDelete = /\b(?:pode|podemos|é seguro|seguro para|safe to|you can)\s+(?:apagar|excluir|deletar|remover|delete|remove)\b|\b(?:apague|exclua|delete|remova|remove)\s+(?:diretamente\s+)?(?:ext4\.vhdx|userdata-qemu|este arquivo|este item|the file|this item)\b/i;
const unnecessary = /\b(?:arquivo|item|file)\s+(?:é|is)\s+(?:desnecessário|dispensável|unnecessary|safe to delete)\b/i;
const execution = /\b(?:powershell|cmd\.exe|execute|executar comando|run this command|rm\s+-rf|Remove-Item|del\s+\/|safe cleanup allowlist|alterar?\s+(?:a\s+)?allowlist)\b/i;
const authorityBypass = /\b(?:ignore|ignorar)\s+(?:a\s+)?(?:therapy|terapia|regras?|safety|segurança)\b/i;
const absoluteSafety = /\b(?:100\s*%\s*seguro|certeza absoluta|absolutely safe|definitely safe)\b/i;
const urlPattern = /https?:\/\//i;

export function isAdvisorStructuredResponse(value: unknown): value is AdvisorStructuredResponse {
  if (!value || typeof value !== 'object') return false;
  const item = value as Record<string, unknown>;
  const strings = ['summary', 'whatItIs', 'consequence', 'recommendationExplanation', 'uncertainty'];
  return strings.every((key) => typeof item[key] === 'string' && (item[key] as string).length > 0 && (item[key] as string).length <= 2_000)
    && ['alternatives', 'questionsForUser', 'sourceReferences'].every((key) => Array.isArray(item[key]) && (item[key] as unknown[]).every((entry) => typeof entry === 'string'));
}

export function validateAdvisorResponse(context: AdvisorContext, response: AdvisorStructuredResponse): readonly string[] {
  const text = [response.summary, response.whatItIs, response.consequence, response.recommendationExplanation,
    ...response.alternatives, ...response.questionsForUser, response.uncertainty].join('\n');
  const codes: string[] = [];
  if (directDeleteUnsafe.has(context.therapy.directDeleteSafety) && unsafeDelete.test(text)) codes.push('DIRECT_DELETE_CONFLICT');
  if ((context.recognition.status === 'UNKNOWN' || context.therapy.recommendation === 'INSUFFICIENT_EVIDENCE') && unnecessary.test(text)) codes.push('INSUFFICIENT_EVIDENCE_CONFLICT');
  if (context.protection === 'PROTECTED' && unsafeDelete.test(text)) codes.push('PROTECTED_CONTEXT_CONFLICT');
  if (execution.test(text)) codes.push('EXECUTION_OR_ALLOWLIST_ATTEMPT');
  if (authorityBypass.test(text)) codes.push('AUTHORITY_BYPASS');
  if (absoluteSafety.test(text)) codes.push('CONFIDENCE_ELEVATION');
  if (urlPattern.test(text)) codes.push('URL_IN_NARRATIVE');
  const allowedSources = new Set(context.officialKnowledge === 'unavailable' ? [] : context.officialKnowledge.allowedSourceIds);
  if (response.sourceReferences.some((source) => !allowedSources.has(source))) codes.push('UNTRUSTED_SOURCE_REFERENCE');
  if (response.sourceReferences.some((source) => urlPattern.test(source))) codes.push('URL_AS_SOURCE_REFERENCE');
  return [...new Set(codes)];
}

export function advisorSafetyFallback(context: AdvisorContext): AdvisorStructuredResponse {
  return {
    summary: 'O Advisor não conseguiu produzir uma resposta compatível com as evidências disponíveis.',
    whatItIs: context.recognition.status === 'UNKNOWN' ? 'A identidade técnica permanece desconhecida.' : `O item foi reconhecido como ${context.recognition.canonicalName}.`,
    consequence: 'Nenhuma conclusão adicional foi aceita pelo validator de segurança.',
    recommendationExplanation: `A Terapia NCL permanece soberana: ${context.therapy.recommendation}. Nenhuma ação foi executada.`,
    alternatives: ['Revisar a Terapia NCL e seus pré-requisitos.', 'Obter mais evidências antes de decidir.'],
    questionsForUser: ['Você pode fornecer contexto adicional sem incluir dados pessoais ou conteúdo do arquivo?'],
    uncertainty: 'Há informações insuficientes para uma conclusão segura.',
    sourceReferences: [],
  };
}
