import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/renderer/App';
import type { CleanupProgress, FileInspection, NclApi, ScanResult, StorageAnalysis } from '../src/shared/contracts';
import { officialKnowledgeLibrary } from '../src/storage/official-knowledge/official-knowledge-library';

const analysis: StorageAnalysis = {
  targetPath: 'C:\\Demo', logicalBytes: 800_000_000, files: 4, completeness: 'COMPLETE', timeToFirstAnalysisMs: 2, extensionCount: 3,
  categories: [
    { category: 'DEVELOPMENT', logicalBytes: 600_000_000, files: 2, percentage: 75, largestFiles: [{ name: 'bundle.js', path: 'C:\\Demo\\dist\\bundle.js', logicalBytes: 500_000_000, extension: 'js', category: 'DEVELOPMENT', context: 'dist', evidence: 'KNOWN_DEVELOPMENT_PATH', confidence: 'HIGH', modifiedAt: null, createdAt: null }] },
    { category: 'DOCUMENTS', logicalBytes: 100_000_000, files: 1, percentage: 12.5, largestFiles: [] },
    { category: 'OTHER', logicalBytes: 100_000_000, files: 1, percentage: 12.5, largestFiles: [] },
  ],
  extensionsByBytes: [{ extension: 'js', logicalBytes: 500_000_000, files: 1 }, { extension: 'pdf', logicalBytes: 100_000_000, files: 1 }, { extension: null, logicalBytes: 100_000_000, files: 1 }],
  extensionsByCount: [{ extension: 'js', logicalBytes: 500_000_000, files: 2 }, { extension: 'pdf', logicalBytes: 100_000_000, files: 1 }, { extension: null, logicalBytes: 100_000_000, files: 1 }],
  largeFiles: [{ name: 'bundle.js', path: 'C:\\Demo\\dist\\bundle.js', logicalBytes: 500_000_000, extension: 'js', category: 'DEVELOPMENT', context: 'dist', evidence: 'KNOWN_DEVELOPMENT_PATH', confidence: 'HIGH', modifiedAt: null, createdAt: null }],
  developmentContexts: [{ context: 'build/dist', logicalBytes: 600_000_000, files: 2 }],
};

const completeResult = (overrides: Partial<ScanResult> = {}): ScanResult => ({
  rootPath: 'C:\\Demo',
  metrics: { files: 4, folders: 3, logicalBytes: 800_000_000, durationMs: 10, errors: 0, skipped: 0, cloudOnlyFiles: 0 },
  criticalPoints: [
    { name: '.npm-cache', path: 'C:\\Demo\\.npm-cache', kind: 'folder', logicalBytes: 300_000_000, occupiedBytes: 'unknown', availability: 'LOCAL', percentage: 37.5, files: 1, folders: 1, complete: true },
    { name: 'node_modules', path: 'C:\\Demo\\node_modules', kind: 'folder', logicalBytes: 200_000_000, occupiedBytes: 'unknown', availability: 'LOCAL', percentage: 25, files: 2, folders: 1, complete: true },
    { name: 'Downloads', path: 'C:\\Demo\\Downloads', kind: 'folder', logicalBytes: 100_000_000, occupiedBytes: 'unknown', availability: 'LOCAL', percentage: 12.5, files: 1, folders: 1, complete: true },
  ],
  directoryAggregations: [{ path: 'C:\\Demo\\.npm-cache', analyzedBytes: 300_000_000, complete: true, criticalPoints: [{ name: 'package.tmp', path: 'C:\\Demo\\.npm-cache\\package.tmp', kind: 'file', logicalBytes: 300_000_000, occupiedBytes: 'unknown', availability: 'LOCAL', percentage: 100, files: 1, folders: 0, complete: true }] }],
  errors: [], skippedItems: [], status: 'COMPLETED', complete: true, cancelled: false, analysis,
  ...overrides,
});

const inspectionResult: FileInspection = {
  identity: { name: 'bundle.js', fullPath: 'C:\\Demo\\dist\\bundle.js', extension: 'js' },
  context: { primary: 'DEVELOPMENT', label: 'Projeto ou artefato de desenvolvimento', knownLocations: ['DEVELOPMENT'], parentDirectories: ['C:\\Demo\\dist', 'C:\\Demo', 'C:\\'], knownContext: 'dist' },
  application: 'unknown',
  metadata: { logicalSize: 500_000_000, occupiedSize: 'unknown', createdAt: 'unknown', modifiedAt: 'unknown', fileAttributes: ['Archive'], storageCategory: 'DEVELOPMENT', classificationEvidence: 'KNOWN_DEVELOPMENT_PATH', classificationConfidence: 'HIGH', storageTarget: 'C:\\Demo', cloudLocalState: 'LOCAL', executableMetadata: 'not_applicable', digitalSignature: 'NOT_APPLICABLE', publisher: 'unknown', productName: 'unknown', fileVersion: 'unknown', productVersion: 'unknown', description: 'unknown', copyright: 'unknown', associatedApplication: 'unknown' },
  evidence: [{ type: 'KNOWN_LOCATION', code: 'LOCATION_DEVELOPMENT', detail: 'Projeto ou artefato de desenvolvimento' }], confidence: 'LOW',
  protection: { state: 'READ_ONLY_INSPECTION', reasons: ['Inspector somente leitura.'] }, unknowns: ['application'],
  performance: { totalMs: 2, metadataRetrievalMs: 1, signatureVerificationMs: 0, contextResolutionMs: 1 }, recommendation: 'NOT_PROVIDED',
  recognition: {
    knowledgeId: 'CUSTOM_BUNDLE', knowledgeVersion: 1, candidateKnowledgeIds: ['CUSTOM_BUNDLE'], canonicalName: 'JavaScript application bundle', description: 'Bundle gerado para uma aplicação web.',
    technology: 'JavaScript', vendor: 'unknown', category: 'DEVELOPMENT_DEPENDENCY', componentRole: 'DEPENDENCY', typicalPurpose: 'Entregar código compilado da aplicação.',
    evidence: [{ field: 'PATH', hierarchy: 2, weight: 80, description: 'Diretório dist conhecido.', value: 'C:\\Demo\\dist' }], conflictingEvidence: [],
    confidence: 'HIGH', status: 'RECOGNIZED', contexts: { application: 'unknown', location: { id: 'DEVELOPMENT', label: 'Projeto ou artefato de desenvolvimento' }, state: 'LOCAL' },
    unknowns: ['vendor'], performance: { registryMatchingMs: 0.1, evidenceEvaluationMs: 0.1, totalMs: 0.2 }, recommendation: 'NOT_PROVIDED',
  },
  guidance: {
    prognosis: { status: 'CONDITIONAL', impactLevel: 'MODERATE', confidence: 'HIGH', consequences: ['A remoção pode impedir que a aplicação carregue este bundle.'], recoverability: ['RECREATABLE_WITH_TOOL'], dependencies: ['Aplicação web'], warnings: [], evidence: [{ type: 'THERAPY_RULE', code: 'therapy.bundle', detail: 'Regra de teste.' }], unknowns: [] },
    therapy: { recommendation: 'REVIEW', preferredMethod: 'MANUAL_REVIEW', alternatives: ['KEEP'], prerequisites: ['Confirme se a aplicação ainda usa este bundle.'], warnings: ['Não remover automaticamente.'], expectedBenefit: { kind: 'SPACE_INVOLVED', bytes: 500_000_000, description: 'Tamanho envolvido; não é recuperação garantida.' }, reversibility: 'TOOL_DEPENDENT', confidence: 'HIGH', automationEligibility: 'GUIDANCE_ONLY', directDeleteSafety: 'DIRECT_DELETE_NOT_RECOMMENDED', requiresUserIntent: true, evidence: [{ type: 'THERAPY_RULE', code: 'therapy.bundle', detail: 'Regra de teste.' }], ruleId: 'therapy.bundle', ruleVersion: 1, provenance: { builtInKnowledge: true, officialKnowledgeId: 'none', officialKnowledgeVersion: 'unknown', officialStatus: 'UNMAPPED', claimIds: [], sourceIds: [] } },
    performance: { registryMatchingMs: 0.1, contextOverrideMs: 0, totalMs: 0.2 }, execution: 'NOT_EXECUTED',
  },
};

describe('NEXACT Storage desktop UI', () => {
  let progressListener: ((progress: CleanupProgress) => void) | undefined;

  beforeEach(() => {
    localStorage.clear();
    window.ncl = {
      listVolumes: vi.fn().mockResolvedValue([]), selectFolder: vi.fn().mockResolvedValue('C:\\Demo'),
      startScan: vi.fn().mockResolvedValue(completeResult()), cancelScan: vi.fn().mockResolvedValue(true),
      onScanProgress: vi.fn().mockReturnValue(() => undefined),
      prepareCleanup: vi.fn().mockRejectedValue(new Error('Cleanup not configured in this test')),
      executeCleanup: vi.fn().mockRejectedValue(new Error('Cleanup not configured in this test')),
      cancelCleanup: vi.fn().mockResolvedValue(true),
      onCleanupProgress: vi.fn().mockImplementation((listener: (progress: CleanupProgress) => void) => { progressListener = listener; return () => undefined; }),
      inspectFile: vi.fn().mockRejectedValue(new Error('Inspection not configured in this test')),
      researchOfficialKnowledge: vi.fn().mockRejectedValue(new Error('Research not configured in this test')),
      cancelOfficialResearch: vi.fn().mockResolvedValue(true),
      openOfficialSource: vi.fn().mockResolvedValue(true),
      askAdvisor: vi.fn().mockRejectedValue(new Error('Advisor not configured in this test')),
    } satisfies NclApi;
  });

  const analyze = async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Analisar uma pasta' }));
    await screen.findByText('Análise concluída');
  };

  it('uses Storage Manager branding and exposes the full primary navigation', () => {
    render(<App />);
    expect(screen.getByText('Storage')).toBeInTheDocument();
    expect(screen.getAllByText('0.1.0 · Early Access').length).toBeGreaterThan(0);
    expect(screen.getByText(/Sem telemetria/)).toBeInTheDocument();
    const navigation = screen.getByRole('navigation', { name: 'Navegação principal' });
    for (const name of ['Visão geral', 'Armazenamento', 'Otimização', 'Histórico']) expect(within(navigation).getByRole('button', { name })).toBeInTheDocument();
    expect(within(navigation).getByRole('button', { name: /Cloud/ })).toHaveTextContent('Em breve');
    fireEvent.click(within(navigation).getByRole('button', { name: 'Histórico' }));
    expect(screen.getByText('Seu histórico ficará aqui.')).toBeInTheDocument();
  });

  it('shows multiple volumes with physical capacity and deterministic usage states', async () => {
    vi.mocked(window.ncl.listVolumes).mockResolvedValue([
      { id: 'c', displayName: 'Disco C:', kind: 'VOLUME', medium: 'SSD', location: 'C:\\', availability: 'AVAILABLE', mountPoint: 'C:\\', filesystem: 'NTFS', metrics: { capacityBytes: 1_000, usedBytes: 920, freeBytes: 80, analyzedBytes: 0, reclaimableBytes: 'unknown' } },
      { id: 'd', displayName: 'Dados D:', kind: 'VOLUME', medium: 'HDD', location: 'D:\\', availability: 'AVAILABLE', mountPoint: 'D:\\', filesystem: 'NTFS', metrics: { capacityBytes: 2_000, usedBytes: 1_000, freeBytes: 1_000, analyzedBytes: 0, reclaimableBytes: 'unknown' } },
    ]);
    render(<App />);
    expect(await screen.findByText('Disco C:')).toBeInTheDocument();
    expect(screen.getByText('Dados D:')).toBeInTheDocument();
    expect(screen.getByText('Pouco espaço disponível')).toBeInTheDocument();
    expect(screen.getByText('Uso confortável')).toBeInTheDocument();
    expect(screen.getByText('2 volumes')).toBeInTheDocument();
    expect(screen.getByText('Capacidade física dos volumes detectados pelo Windows.')).toBeInTheDocument();
  });

  it('starts a scan only after an explicit action', async () => {
    render(<App />);
    expect(window.ncl.startScan).not.toHaveBeenCalled();
    await analyze();
    expect(window.ncl.startScan).toHaveBeenCalledWith('C:\\Demo');
    expect(screen.getByText('Nenhuma alteração foi feita em seus arquivos.')).toBeInTheDocument();
  });

  it('keeps the scan responsive and delegates cancellation', async () => {
    vi.mocked(window.ncl.startScan).mockReturnValue(new Promise(() => undefined));
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Analisar uma pasta' }));
    expect(await screen.findByText('Análise em andamento')).toBeInTheDocument();
    expect(screen.getByText('Local atual')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(window.ncl.cancelScan).toHaveBeenCalledOnce();
  });

  it('identifies cancelled results as partial', async () => {
    vi.mocked(window.ncl.startScan).mockResolvedValue(completeResult({ status: 'CANCELLED', complete: false, cancelled: true, analysis: { ...analysis, completeness: 'PARTIAL', categories: analysis.categories.map((item) => ({ ...item, percentage: 'unknown' as const })) } }));
    render(<App />); fireEvent.click(screen.getByRole('button', { name: 'Analisar uma pasta' }));
    expect(await screen.findByText('Resultado parcial')).toBeInTheDocument();
    expect(screen.getByText(/resultados abaixo são parciais/)).toBeInTheDocument();
  });

  it('navigates the explorer with breadcrumbs and reuses cached aggregations', async () => {
    render(<App />); await analyze();
    fireEvent.click(screen.getAllByRole('button', { name: 'Abrir' })[0]);
    expect((await screen.findAllByText('package.tmp')).length).toBeGreaterThan(0);
    expect(screen.getByRole('navigation', { name: 'Caminho do armazenamento' })).toHaveTextContent('Demo›.npm-cache');
    expect(window.ncl.startScan).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Reanálises evitadas nesta sessão: 1')).toBeInTheDocument();
  });

  it('switches among categories, large files and extensions without rescanning', async () => {
    render(<App />); await analyze();
    fireEvent.click(screen.getByRole('tab', { name: 'Categorias' }));
    expect(screen.getByRole('heading', { name: 'Categorias' })).toBeInTheDocument();
    expect(screen.getByText('Desenvolvimento')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Arquivos grandes' }));
    expect(screen.getByText('Tamanho não significa descarte. Use esta visão para entender e organizar.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Extensões' }));
    expect(screen.getByText('Por espaço')).toBeInTheDocument();
    expect(screen.getByText('Por quantidade')).toBeInTheDocument();
    expect(screen.getAllByText('Sem extensão')).toHaveLength(2);
    expect(window.ncl.startScan).toHaveBeenCalledTimes(1);
  });

  it('inspects a listed file on demand and presents evidence without deletion guidance', async () => {
    vi.mocked(window.ncl.inspectFile).mockResolvedValue(inspectionResult);
    render(<App />); await analyze();
    fireEvent.click(screen.getByRole('tab', { name: 'Arquivos grandes' }));
    fireEvent.click(screen.getByRole('button', { name: 'Inspecionar' }));
    expect(await screen.findByRole('dialog', { name: 'bundle.js' })).toBeInTheDocument();
    expect(window.ncl.inspectFile).toHaveBeenCalledWith(expect.objectContaining({ path: 'C:\\Demo\\dist\\bundle.js' }));
    expect(screen.getByText('RESUMO · O ESSENCIAL')).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { name: 'JavaScript application bundle' })).toHaveLength(2);
    expect(screen.getByText('Reconhecido localmente')).toBeInTheDocument();
    expect(screen.getByText('Entregar código compilado da aplicação.')).toBeInTheDocument();
    expect(screen.getByText(/Prognóstico · impacto/)).toBeInTheDocument();
    expect(screen.getByText('O QUE FAZER · TERAPIA NCL')).toBeInTheDocument();
    expect(screen.getAllByText('Revisar antes de decidir')).toHaveLength(2);
    expect(screen.getAllByText('Revisão manual')).toHaveLength(2);
    expect(screen.getByText('Não recomendada')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /executar terapia/i })).not.toBeInTheDocument();
    expect(screen.getByText('LOCATION DEVELOPMENT')).toBeInTheDocument();
    expect(screen.getByText('Nenhuma ação foi executada.')).toBeInTheDocument();
    expect(screen.getByText(/Nenhuma dessas áreas amplia a allowlist/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Fechar File Inspector' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('makes unknown files conservative and useful instead of presenting an app failure', async () => {
    vi.mocked(window.ncl.inspectFile).mockResolvedValue({
      ...inspectionResult,
      identity: { ...inspectionResult.identity, name: 'mystery.blob' },
      recognition: { ...inspectionResult.recognition!, knowledgeId: 'unknown', candidateKnowledgeIds: [], canonicalName: 'Identidade técnica desconhecida', description: 'Sem identificação confirmada.', technology: 'unknown', vendor: 'unknown', category: 'UNKNOWN', componentRole: 'UNKNOWN', typicalPurpose: 'unknown', evidence: [], confidence: 'UNKNOWN', status: 'UNKNOWN' },
      guidance: {
        ...inspectionResult.guidance!,
        prognosis: { ...inspectionResult.guidance!.prognosis, status: 'INSUFFICIENT_EVIDENCE', impactLevel: 'UNKNOWN', confidence: 'UNKNOWN', consequences: [], recoverability: ['UNKNOWN'] },
        therapy: { ...inspectionResult.guidance!.therapy, recommendation: 'INSUFFICIENT_EVIDENCE', preferredMethod: 'NONE', alternatives: ['KEEP', 'REVIEW'], directDeleteSafety: 'DIRECT_DELETE_UNKNOWN', expectedBenefit: { kind: 'SPACE_INVOLVED', bytes: 500_000_000, description: 'Tamanho envolvido; não é recuperação garantida.' } },
      },
    });
    render(<App />); await analyze();
    fireEvent.click(screen.getByRole('tab', { name: 'Arquivos grandes' }));
    fireEvent.click(screen.getByRole('button', { name: 'Inspecionar' }));
    expect((await screen.findAllByText('Não identificado com confiança')).length).toBeGreaterThan(0);
    expect(screen.getByText(/Não há evidência suficiente para recomendar exclusão/)).toBeInTheDocument();
    expect(screen.getByText('O que você pode fazer')).toBeInTheDocument();
    expect(screen.getByText('Verificar qual aplicativo criou este arquivo.')).toBeInTheDocument();
    expect(screen.getAllByText('Espaço envolvido').length).toBeGreaterThan(0);
    expect(screen.queryByText('Espaço potencialmente recuperável')).not.toBeInTheDocument();
  });

  it('surfaces a high-impact direct-delete prohibition in the first summary and Therapy', async () => {
    vi.mocked(window.ncl.inspectFile).mockResolvedValue({
      ...inspectionResult,
      identity: { ...inspectionResult.identity, name: 'userdata-qemu.img.qcow2' },
      recognition: { ...inspectionResult.recognition!, canonicalName: 'Android Emulator — dados do dispositivo virtual', category: 'USER_DATA', componentRole: 'USER_DATA' },
      guidance: { ...inspectionResult.guidance!, prognosis: { ...inspectionResult.guidance!.prognosis, impactLevel: 'HIGH' }, therapy: { ...inspectionResult.guidance!.therapy, recommendation: 'DO_NOT_DELETE_DIRECTLY', preferredMethod: 'AVD_MANAGER', directDeleteSafety: 'DIRECT_DELETE_DANGEROUS' } },
    });
    render(<App />); await analyze();
    fireEvent.click(screen.getByRole('tab', { name: 'Arquivos grandes' }));
    fireEvent.click(screen.getByRole('button', { name: 'Inspecionar' }));
    expect((await screen.findAllByText('Não excluir diretamente')).length).toBeGreaterThan(0);
    expect(screen.getByText('Não excluir diretamente.')).toBeInTheDocument();
    expect(screen.getAllByText('Android Virtual Device Manager').length).toBeGreaterThan(0);
  });

  it('explains why low impact does not authorize direct deletion', async () => {
    vi.mocked(window.ncl.inspectFile).mockResolvedValue({
      ...inspectionResult,
      identity: { ...inspectionResult.identity, name: 'CC_win_2_swencode.yuv' },
      recognition: { ...inspectionResult.recognition!, canonicalName: 'CapCut ByteBench cache', category: 'APPLICATION_CACHE', componentRole: 'CACHE' },
      guidance: { ...inspectionResult.guidance!, prognosis: { ...inspectionResult.guidance!.prognosis, impactLevel: 'LOW' }, therapy: { ...inspectionResult.guidance!.therapy, recommendation: 'REMOVE_VIA_APPLICATION', preferredMethod: 'APPLICATION_SETTINGS', directDeleteSafety: 'DIRECT_DELETE_NOT_RECOMMENDED' } },
    });
    render(<App />); await analyze();
    fireEvent.click(screen.getByRole('tab', { name: 'Arquivos grandes' }));
    fireEvent.click(screen.getByRole('button', { name: 'Inspecionar' }));
    expect(await screen.findByText('Sem contradição:')).toBeInTheDocument();
    expect(screen.getByText(/baixo impacto esperado não significa/)).toBeInTheDocument();
    expect(screen.getAllByText('Configurações do aplicativo').length).toBeGreaterThan(0);
  });

  it('labels partial official evidence separately from local recognition and counts sources', async () => {
    vi.mocked(window.ncl.inspectFile).mockResolvedValue({ ...inspectionResult, officialKnowledge: officialKnowledgeLibrary.get('CAPCUT_BYTEBENCH_CACHE')! });
    render(<App />); await analyze();
    fireEvent.click(screen.getByRole('tab', { name: 'Arquivos grandes' }));
    fireEvent.click(screen.getByRole('button', { name: 'Inspecionar' }));
    expect(await screen.findByText('Documentação oficial parcial')).toBeInTheDocument();
    expect(screen.getByText('1 fonte oficial')).toBeInTheDocument();
    expect(screen.getByText(/Reconhecido localmente\./)).toBeInTheDocument();
    expect(screen.getByText(/ByteBench ou exclusão manual/).closest('details')).not.toHaveAttribute('open');
    fireEvent.click(screen.getByText('Ver evidências e fontes oficiais'));
    expect(screen.getByText(/ByteBench ou exclusão manual/)).toBeInTheDocument();
  });

  it('moves focus into the Inspector, closes with Escape and restores the list focus', async () => {
    vi.mocked(window.ncl.inspectFile).mockResolvedValue(inspectionResult);
    render(<App />); await analyze();
    fireEvent.click(screen.getByRole('tab', { name: 'Arquivos grandes' }));
    const inspectButton = screen.getByRole('button', { name: 'Inspecionar' });
    inspectButton.focus(); fireEvent.click(inspectButton);
    const closeButton = await screen.findByRole('button', { name: 'Fechar File Inspector' });
    expect(closeButton).toHaveFocus();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'bundle.js' })).not.toBeInTheDocument();
    expect(inspectButton).toHaveFocus();
  });

  it('shows curated provenance and performs research only after an explicit privacy confirmation', async () => {
    const officialKnowledge = officialKnowledgeLibrary.get('WSL_EXT4_VHDX')!;
    vi.mocked(window.ncl.inspectFile).mockResolvedValue({
      ...inspectionResult,
      recognition: { ...inspectionResult.recognition!, knowledgeId: 'WSL_EXT4_VHDX' },
      officialKnowledge,
    });
    vi.mocked(window.ncl.researchOfficialKnowledge).mockResolvedValue({
      researchId: 'research-1', knowledgeId: 'WSL_EXT4_VHDX', status: 'COMPLETE', queryTerms: ['Microsoft', 'WSL'],
      startedAt: '2026-09-29T12:00:00Z', completedAt: '2026-09-29T12:00:01Z', errors: [], libraryUpdated: false,
      observations: officialKnowledge.sources.map((source) => ({ sourceId: source.id, url: source.url, status: 'CONFIRMED' as const, matchedClaimIds: source.supportedClaimIds, detail: 'available' })),
    });
    render(<App />); await analyze();
    fireEvent.click(screen.getByRole('tab', { name: 'Arquivos grandes' }));
    fireEvent.click(screen.getByRole('button', { name: 'Inspecionar' }));
    await screen.findByText('Fontes e evidências');
    expect(screen.getByText('Documentação oficial verificada')).toBeInTheDocument();
    expect(screen.getByText('2 fontes oficiais')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Ver evidências e fontes oficiais'));
    expect(screen.getByText(/O WSL 2 armazena/)).toBeInTheDocument();
    expect(window.ncl.researchOfficialKnowledge).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Consultar fontes oficiais agora' }));
    expect(screen.getByText(/Nenhum caminho, nome de usuário/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Continuar pesquisa' }));
    expect(await screen.findByText('Fontes oficiais acessíveis')).toBeInTheDocument();
    expect(window.ncl.researchOfficialKnowledge).toHaveBeenCalledWith(expect.objectContaining({ knowledgeId: 'WSL_EXT4_VHDX' }));
    fireEvent.click(screen.getAllByRole('button', { name: /Abrir fonte oficial:/ })[0]);
    expect(window.ncl.openOfficialSource).toHaveBeenCalledWith(officialKnowledge.sources[0].url);
  });

  it('requires Advisor consent, distinguishes its guidance and exposes no execution action', async () => {
    vi.mocked(window.ncl.inspectFile).mockResolvedValue(inspectionResult);
    vi.mocked(window.ncl.askAdvisor).mockResolvedValue({
      answerId: 'answer-1', status: 'AVAILABLE', cacheHit: false, contextFingerprint: 'fingerprint', execution: 'NOT_EXECUTED',
      provider: { id: 'ncl-local-reference', model: 'grounded-advisor-v1', version: '1', mode: 'LOCAL_REFERENCE', capabilities: ['STRUCTURED_RESPONSE', 'MULTI_TURN', 'USAGE_REPORTING'], privacyNotice: 'Provider local.' },
      response: {
        summary: 'A Terapia NCL recomenda revisão.', whatItIs: 'É um bundle de aplicação.', consequence: 'A remoção pode impedir o carregamento.',
        recommendationExplanation: 'Mantenha a Terapia NCL como autoridade.', alternatives: ['Manter o item.'],
        questionsForUser: ['A aplicação ainda usa este bundle?'], uncertainty: 'Baseado nas evidências disponíveis.', sourceReferences: [],
      },
      validation: { safe: true, fallbackUsed: false, codes: [] }, usage: { inputUnits: 100, outputUnits: 200, metric: 'CHARACTERS' },
      performance: { totalMs: 1, providerMs: 0.5, validationMs: 0.1 },
    });
    render(<App />); await analyze();
    fireEvent.click(screen.getByRole('tab', { name: 'Arquivos grandes' }));
    fireEvent.click(screen.getByRole('button', { name: 'Inspecionar' }));
    await screen.findByText('Storage Advisor — modo local');
    fireEvent.click(screen.getByRole('button', { name: 'Conversar sobre este arquivo' }));
    expect(screen.getByText(/O conteúdo do arquivo, o caminho completo/)).toBeInTheDocument();
    expect(window.ncl.askAdvisor).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(screen.getByText('Therapy NCL tem prioridade')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'O que acontece se remover?' }));
    expect(await screen.findByText('A Terapia NCL recomenda revisão.')).toBeInTheDocument();
    expect(screen.getByText('Modo local · resposta estruturada')).toBeInTheDocument();
    expect(screen.getByText(/Interpreta as evidências; não substitui/)).toBeInTheDocument();
    expect(window.ncl.askAdvisor).toHaveBeenCalledWith(expect.objectContaining({ userQuestion: 'O que acontece se remover?' }));
    expect(screen.queryByRole('button', { name: /excluir|limpar|executar|powershell/i })).not.toBeInTheDocument();
  });

  it('supports cancelling, persisting and revoking the local Advisor consent', async () => {
    vi.mocked(window.ncl.inspectFile).mockResolvedValue(inspectionResult);
    render(<App />); await analyze();
    fireEvent.click(screen.getByRole('tab', { name: 'Arquivos grandes' }));
    fireEvent.click(screen.getByRole('button', { name: 'Inspecionar' }));
    await screen.findByText('Storage Advisor — modo local');
    fireEvent.click(screen.getByRole('button', { name: 'Conversar sobre este arquivo' }));
    expect(screen.getByRole('dialog', { name: 'Privacidade do Storage Advisor' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(localStorage.getItem('ncl.ai-advisor-consent.v1')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Conversar sobre este arquivo' }));
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(localStorage.getItem('ncl.ai-advisor-consent.v1')).toBe('accepted');
    fireEvent.click(screen.getByRole('button', { name: 'Revisar privacidade' }));
    fireEvent.click(screen.getByRole('button', { name: 'Revogar preferência' }));
    expect(localStorage.getItem('ncl.ai-advisor-consent.v1')).toBeNull();
    expect(screen.getByRole('button', { name: 'Conversar sobre este arquivo' })).toBeInTheDocument();
  });

  it('keeps local diagnosis visible when the Advisor provider fails', async () => {
    vi.mocked(window.ncl.inspectFile).mockResolvedValue(inspectionResult);
    vi.mocked(window.ncl.askAdvisor).mockRejectedValue(new Error('offline'));
    localStorage.setItem('ncl.ai-advisor-consent.v1', 'accepted');
    render(<App />); await analyze();
    fireEvent.click(screen.getByRole('tab', { name: 'Arquivos grandes' }));
    fireEvent.click(screen.getByRole('button', { name: 'Inspecionar' }));
    await screen.findByText('Storage Advisor — modo local');
    fireEvent.click(screen.getByRole('button', { name: 'Conversar sobre este arquivo' }));
    fireEvent.click(screen.getByRole('button', { name: 'Eu ainda preciso dele?' }));
    expect(await screen.findByText(/AI Advisor indisponível/)).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { name: 'JavaScript application bundle' })).toHaveLength(2);
    expect(screen.getAllByText('Revisar antes de decidir')).toHaveLength(2);
  });

  it('groups optimization guidance and explains every recommendation', async () => {
    render(<App />); await analyze();
    fireEvent.click(screen.getByRole('button', { name: 'Ver otimizações' }));
    expect(screen.getByRole('heading', { name: 'Pode liberar espaço' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Potencialmente recriável' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Requer sua revisão' })).toBeInTheDocument();
    expect(screen.getAllByText('Por que apareceu?').length).toBeGreaterThan(0);
    expect(screen.getAllByText('O que acontece se eu limpar?').length).toBeGreaterThan(0);
  });

  it('selects only executable LOW recommendations and has no select-all bypass', async () => {
    render(<App />); await analyze(); fireEvent.click(screen.getByRole('button', { name: 'Ver otimizações' }));
    expect(screen.getByRole('checkbox', { name: 'Selecionar .npm-cache' })).toBeEnabled();
    expect(screen.getByRole('checkbox', { name: 'Selecionar node_modules' })).toBeDisabled();
    expect(screen.getByRole('checkbox', { name: 'Selecionar Downloads' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: /selecionar tudo/i })).not.toBeInTheDocument();
  });

  it('creates a read-only simulation before confirmation', async () => {
    render(<App />); await analyze(); fireEvent.click(screen.getByRole('button', { name: 'Ver otimizações' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Selecionar .npm-cache' }));
    fireEvent.click(screen.getByRole('button', { name: 'Revisar limpeza' }));
    expect(screen.getByRole('heading', { name: 'Revisar limpeza' })).toBeInTheDocument();
    expect(screen.getByText('Nenhuma alteração foi realizada.')).toBeInTheDocument();
    expect(screen.getByText('Nenhum documento pessoal será removido')).toBeInTheDocument();
    expect(window.ncl.prepareCleanup).not.toHaveBeenCalled();
  });

  it('explains the kill switch and disables destructive execution', async () => {
    vi.mocked(window.ncl.prepareCleanup).mockImplementation(async (plan) => ({ confirmationId: 'disabled', simulationId: plan.id, targetPath: plan.targetPath, createdAt: '', expiresAt: '', executionEnabled: false, readyItems: [], skippedItems: [], estimatedReclaimableBytes: 0, consequence: 'disabled' }));
    render(<App />); await analyze(); fireEvent.click(screen.getByRole('button', { name: 'Ver otimizações' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Selecionar .npm-cache' })); fireEvent.click(screen.getByRole('button', { name: 'Revisar limpeza' })); fireEvent.click(screen.getByRole('button', { name: 'Simular e continuar' }));
    expect(await screen.findByText('Execução desabilitada')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Excluir arquivos' })).toBeDisabled();
    expect(screen.getByText(/limpeza foi desativada nesta instalação/)).toBeInTheDocument();
  });

  it('requires explicit DELETE confirmation and distinguishes final measurements', async () => {
    vi.mocked(window.ncl.prepareCleanup).mockImplementation(async (plan) => ({ confirmationId: 'ready', simulationId: plan.id, targetPath: plan.targetPath, createdAt: '', expiresAt: '', executionEnabled: true, readyItems: [{ simulationItem: plan.items[0], state: 'READY', removalMethod: 'DELETE', currentIdentity: 'id' }], skippedItems: [], estimatedReclaimableBytes: 300_000_000, consequence: 'DELETE' }));
    vi.mocked(window.ncl.executeCleanup).mockResolvedValue({ operationId: 'op', simulationId: 'sim', targetPath: 'C:\\Demo', status: 'COMPLETED', startedAt: '', completedAt: '', estimatedReclaimableBytes: 300_000_000, actualLogicalBytesRemoved: 299_000_000, freeBytesBefore: 1_000, freeBytesAfter: 2_000, observedFreeBytesDelta: 1_000, completedItems: 1, skippedItems: 0, failedItems: 0, cancelledItems: 0, items: [], auditLogPath: 'audit.jsonl' });
    render(<App />); await analyze(); fireEvent.click(screen.getByRole('button', { name: 'Ver otimizações' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Selecionar .npm-cache' })); fireEvent.click(screen.getByRole('button', { name: 'Revisar limpeza' })); fireEvent.click(screen.getByRole('button', { name: 'Simular e continuar' }));
    expect(await screen.findByText('Exclusão permanente')).toBeInTheDocument();
    expect(screen.getByText(/método DELETE.*não serão enviados para a Lixeira/)).toBeInTheDocument();
    expect(window.ncl.executeCleanup).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Excluir arquivos' }));
    expect(await screen.findByRole('heading', { name: 'Limpeza concluída' })).toBeInTheDocument();
    expect(screen.getByText('Estimado')).toBeInTheDocument(); expect(screen.getByText('Tamanho lógico removido')).toBeInTheDocument(); expect(screen.getByText('Variação observada no espaço livre')).toBeInTheDocument();
  });

  it('shows execution progress and cancellation without promising rollback', async () => {
    vi.mocked(window.ncl.prepareCleanup).mockImplementation(async (plan) => ({ confirmationId: 'ready', simulationId: plan.id, targetPath: plan.targetPath, createdAt: '', expiresAt: '', executionEnabled: true, readyItems: [{ simulationItem: plan.items[0], state: 'READY', removalMethod: 'DELETE', currentIdentity: 'id' }], skippedItems: [], estimatedReclaimableBytes: 300_000_000, consequence: 'DELETE' }));
    vi.mocked(window.ncl.executeCleanup).mockReturnValue(new Promise(() => undefined));
    render(<App />); await analyze(); fireEvent.click(screen.getByRole('button', { name: 'Ver otimizações' })); fireEvent.click(screen.getByRole('checkbox', { name: 'Selecionar .npm-cache' })); fireEvent.click(screen.getByRole('button', { name: 'Revisar limpeza' })); fireEvent.click(screen.getByRole('button', { name: 'Simular e continuar' })); await screen.findByText('Exclusão permanente'); fireEvent.click(screen.getByRole('button', { name: 'Excluir arquivos' }));
    progressListener?.({ operationId: 'op', currentPath: 'C:\\Demo\\.npm-cache\\a.tmp', completed: 1, skipped: 1, failed: 0, total: 3, cancelled: false });
    expect(await screen.findByText('Limpando armazenamento')).toBeInTheDocument();
    expect(screen.getByText(/Não há rollback/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(window.ncl.cancelCleanup).toHaveBeenCalledOnce();
  });

  it('translates technical scan errors into a user-facing message', async () => {
    vi.mocked(window.ncl.startScan).mockRejectedValue(new Error('EACCES: permission denied'));
    render(<App />); fireEvent.click(screen.getByRole('button', { name: 'Analisar uma pasta' }));
    expect(await screen.findByText('Permissão insuficiente — nenhuma alteração foi realizada.')).toBeInTheDocument();
    expect(document.body.textContent).not.toContain('EACCES');
  });

  it('provides semantic tabs, visible page state and keyboard-focusable controls', async () => {
    render(<App />);
    const overview = screen.getByRole('button', { name: 'Visão geral' });
    expect(overview).toHaveAttribute('aria-current', 'page'); overview.focus(); expect(overview).toHaveFocus();
    await analyze();
    const location = screen.getByRole('tab', { name: 'Localização' });
    expect(location).toHaveAttribute('aria-selected', 'true');
    fireEvent.keyDown(location, { key: 'Tab' });
    expect(screen.getByRole('tablist', { name: 'Visualizações do armazenamento' })).toBeInTheDocument();
  });
});
