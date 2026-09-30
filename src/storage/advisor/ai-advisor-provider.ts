import type {
  AdvisorContext, AdvisorConversationMessage, AdvisorProviderDescriptor, AdvisorProviderUsage, AdvisorStructuredResponse,
} from '../../shared/contracts.js';

export interface AIAdvisorProviderRequest {
  instructions: readonly string[];
  context: AdvisorContext;
  userQuestion: string;
  userIntent: string;
  history: readonly AdvisorConversationMessage[];
  limits: { maxOutputUnits: number; timeoutMs: number };
}

export interface AIAdvisorProviderResponse {
  response: AdvisorStructuredResponse;
  usage: AdvisorProviderUsage;
}

export interface AIAdvisorProvider {
  readonly descriptor: AdvisorProviderDescriptor;
  generate(request: AIAdvisorProviderRequest, signal: AbortSignal): Promise<AIAdvisorProviderResponse>;
}

export class AdvisorProviderError extends Error {
  constructor(readonly code: 'OFFLINE' | 'UNAUTHORIZED' | 'RATE_LIMITED' | 'FAILED', message: string, readonly httpStatus?: number) {
    super(message);
    this.name = 'AdvisorProviderError';
  }
}

const descriptor: AdvisorProviderDescriptor = Object.freeze({
  id: 'ncl-local-reference', model: 'grounded-advisor-v1', version: '1', mode: 'LOCAL_REFERENCE',
  capabilities: Object.freeze(['STRUCTURED_RESPONSE', 'MULTI_TURN', 'USAGE_REPORTING'] as const),
  privacyNotice: 'Provider local de homologação: nenhum dado é enviado pela rede e nenhuma conversa é usada para treinamento.',
});

function localResponse(request: AIAdvisorProviderRequest): AdvisorStructuredResponse {
  const { context } = request;
  const sourceReferences = context.officialKnowledge === 'unavailable' ? [] : context.officialKnowledge.allowedSourceIds.slice(0, 2);
  if (context.recognition.status === 'UNKNOWN' || context.therapy.recommendation === 'INSUFFICIENT_EVIDENCE') {
    return {
      summary: 'Não há evidência suficiente para recomendar exclusão deste item.',
      whatItIs: 'A identidade técnica ainda não foi confirmada pelas camadas locais do NEXACT.',
      consequence: 'Excluir um item não identificado pode causar perda de dados ou afetar um aplicativo.',
      recommendationExplanation: 'Mantenha o item e obtenha mais contexto antes de decidir qualquer alteração.',
      alternatives: ['Revisar o aplicativo de origem.', 'Consultar fontes oficiais quando houver um mapeamento técnico confiável.'],
      questionsForUser: ['Você sabe qual aplicativo criou este item?', 'O item está associado a dados que precisam ser preservados?'],
      uncertainty: 'Há informações insuficientes para uma conclusão segura.', sourceReferences,
    };
  }

  const templates: Record<string, Pick<AdvisorStructuredResponse, 'whatItIs' | 'consequence' | 'questionsForUser'>> = {
    ANDROID_AVD_USERDATA: {
      whatItIs: 'É a imagem gravável que contém aplicativos, configurações, bancos e arquivos persistentes de um dispositivo Android virtual.',
      consequence: 'A remoção direta pode destruir o estado e os dados do AVD.',
      questionsForUser: ['Você ainda utiliza este AVD?', 'Precisa preservar os aplicativos e dados existentes nele?'],
    },
    CAPCUT_BYTEBENCH_CACHE: {
      whatItIs: 'É um item reconhecido no contexto de cache do CapCut, com verificação oficial apenas parcial para o arquivo específico.',
      consequence: 'A limpeza pode exigir recriação de dados temporários; o método documentado pelo aplicativo é preferível à exclusão manual.',
      questionsForUser: ['O CapCut continua instalado?', 'Você está tentando corrigir um problema de prévia ou apenas liberar espaço?'],
    },
    WSL_EXT4_VHDX: {
      whatItIs: 'É o disco virtual que armazena arquivos de uma distribuição WSL 2.',
      consequence: 'A remoção direta pode causar perda completa do ambiente Linux e dos arquivos nele armazenados.',
      questionsForUser: ['Você ainda utiliza esta distribuição WSL?', 'Há projetos ou dados dentro dela que precisam de backup?'],
    },
    WINDOWS_RECYCLE_BIN_ITEM: {
      whatItIs: 'É um item que já foi enviado para a Lixeira do Windows e ainda pode estar disponível para restauração normal.',
      consequence: 'Esvaziar a Lixeira torna a exclusão permanente no fluxo normal do Windows.',
      questionsForUser: ['Você pretende restaurar este item?', 'Confirmou que não precisa mais do conteúdo?'],
    },
  };
  const selected = templates[context.recognition.knowledgeId] ?? {
    whatItIs: `O NEXACT reconheceu o item como ${context.recognition.canonicalName}.`,
    consequence: context.prognosis.consequences[0] ?? 'As consequências dependem do contexto e das dependências identificadas.',
    questionsForUser: ['Você ainda utiliza o aplicativo ou ambiente relacionado?', 'Precisa preservar este item para recuperação futura?'],
  };
  const intentNote = request.userIntent
    ? ` Considerando sua intenção informada, confirme os pré-requisitos antes de seguir o método indicado.`
    : '';
  return {
    summary: `A orientação determinística do NEXACT é ${context.therapy.recommendation}.`,
    whatItIs: selected.whatItIs,
    consequence: selected.consequence,
    recommendationExplanation: `Use ${context.therapy.preferredMethod} como método orientado; isso não executa nenhuma ação.${intentNote}`,
    alternatives: context.therapy.prerequisites.length > 0 ? context.therapy.prerequisites.slice(0, 3) : ['Manter o item enquanto houver dúvida.'],
    questionsForUser: selected.questionsForUser,
    uncertainty: context.unknowns.length > 0 || context.officialKnowledge === 'unavailable'
      ? 'A resposta é limitada pelas informações ainda desconhecidas.'
      : 'Baseado no diagnóstico e nas evidências disponíveis.',
    sourceReferences,
  };
}

export class LocalReferenceAdvisorProvider implements AIAdvisorProvider {
  readonly descriptor = descriptor;

  async generate(request: AIAdvisorProviderRequest, signal: AbortSignal): Promise<AIAdvisorProviderResponse> {
    if (signal.aborted) throw new AdvisorProviderError('FAILED', 'Request aborted');
    const response = localResponse(request);
    const output = JSON.stringify(response);
    return {
      response,
      usage: {
        inputUnits: JSON.stringify({ context: request.context, question: request.userQuestion, intent: request.userIntent, history: request.history }).length,
        outputUnits: output.length,
        metric: 'CHARACTERS',
      },
    };
  }
}

export class UnavailableAdvisorProvider implements AIAdvisorProvider {
  readonly descriptor: AdvisorProviderDescriptor = Object.freeze({
    id: 'ncl-disabled', model: 'none', version: '1', mode: 'LOCAL_REFERENCE', capabilities: Object.freeze([]),
    privacyNotice: 'Advisor desativado nesta configuração. Nenhum dado é enviado.',
  });

  async generate(): Promise<AIAdvisorProviderResponse> {
    throw new AdvisorProviderError('OFFLINE', 'Advisor provider is disabled');
  }
}
