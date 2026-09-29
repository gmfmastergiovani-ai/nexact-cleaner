import { useEffect, useMemo, useState } from 'react';
import { createDiagnosis } from '../disk/critical-point-finder';
import {
  buildOptimizationRecommendations,
  createSimulationPlan,
  extractOptimizationFindings,
  summarizeOptimization,
} from '../storage/optimization/recommendation-engine';
import type { CleanupConfirmationSummary, CleanupProgress, CleanupReport, DirectoryAggregation, HotspotCriticality, ScanProgress, ScanResult, SimulationPlan, StorageCategory, VolumeInfo } from '../shared/contracts';

type ViewState = 'idle' | 'scanning' | 'complete' | 'cancelled' | 'error';

const formatBytes = (bytes: number) => {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** index).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} ${units[index]}`;
};

const formatKnownBytes = (bytes: number | 'unknown') => bytes === 'unknown' ? 'Desconhecido' : formatBytes(bytes);
const formatDuration = (milliseconds: number) =>
  milliseconds < 1000 ? `${milliseconds} ms` : `${(milliseconds / 1000).toFixed(1)} s`;

const criticalityLabels: Record<HotspotCriticality, string> = {
  NORMAL: 'Normal', RELEVANT: 'Relevante', HIGH_CONSUMPTION: 'Alto consumo',
  DOMINANT: 'Dominante', UNDETERMINED: 'Análise parcial',
};

const samePath = (left: string, right: string) => left.replace(/[\\/]$/, '').toLocaleLowerCase() === right.replace(/[\\/]$/, '').toLocaleLowerCase();
const categoryLabels: Record<StorageCategory, string> = {
  DOCUMENTS: 'Documentos', IMAGES: 'Imagens', VIDEOS: 'Vídeos', AUDIO: 'Áudio',
  ARCHIVES: 'Compactados', INSTALLERS: 'Instaladores', TEMPORARY: 'Temporários',
  CACHE: 'Cache', DEVELOPMENT: 'Desenvolvimento', EXECUTABLES: 'Executáveis',
  DISK_IMAGES: 'Imagens de disco / discos virtuais', DATABASES: 'Bancos de dados', OTHER: 'Outros',
};
const recommendationLabels = {
  REVIEW: 'Revisar', CLEAN_CANDIDATE: 'Candidato à limpeza', OPTIMIZATION_CANDIDATE: 'Candidato à otimização',
  RECREATABLE_CANDIDATE: 'Recriável', PROTECTED: 'Protegido', INSUFFICIENT_EVIDENCE: 'Evidência insuficiente',
} as const;
const riskLabels = { LOW: 'Baixo', REVIEW: 'Revisão', HIGH: 'Alto', UNKNOWN: 'Desconhecido' } as const;
const reversibilityLabels = {
  RECREATABLE: 'Recriável após reinstalação/recomputação', REVERSIBLE_WITH_BACKUP: 'Reversível somente com cópia ou movimentação controlada',
  NOT_GUARANTEED: 'Não garantida', NOT_APPLICABLE: 'Não aplicável nesta recomendação',
} as const;

export function App() {
  const [state, setState] = useState<ViewState>('idle');
  const [volumes, setVolumes] = useState<VolumeInfo[]>([]);
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [exploredPath, setExploredPath] = useState<string | null>(null);
  const [aggregations, setAggregations] = useState<DirectoryAggregation[]>([]);
  const [rescansAvoided, setRescansAvoided] = useState(0);
  const [viewMode, setViewMode] = useState<'location' | 'content' | 'optimization'>('location');
  const [selectedCategory, setSelectedCategory] = useState<StorageCategory | null>(null);
  const [largeThreshold, setLargeThreshold] = useState(100 * 1024 ** 2);
  const [progress, setProgress] = useState<ScanProgress | null>(null);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedRecommendations, setSelectedRecommendations] = useState<string[]>([]);
  const [simulation, setSimulation] = useState<SimulationPlan | null>(null);
  const [cleanupConfirmation, setCleanupConfirmation] = useState<CleanupConfirmationSummary | null>(null);
  const [cleanupProgress, setCleanupProgress] = useState<CleanupProgress | null>(null);
  const [cleanupReport, setCleanupReport] = useState<CleanupReport | null>(null);
  const [cleanupError, setCleanupError] = useState<string | null>(null);
  const [cleaning, setCleaning] = useState(false);

  useEffect(() => window.ncl.onScanProgress(setProgress), []);
  useEffect(() => window.ncl.onCleanupProgress(setCleanupProgress), []);
  useEffect(() => {
    void window.ncl.listVolumes().then(setVolumes).catch(() => setVolumes([]));
  }, []);

  const scan = async (rootPath: string, resetSession = true) => {
    setError(null);
    setSelectedRecommendations([]);
    setSimulation(null);
    setCleanupConfirmation(null);
    setCleanupReport(null);
    setCleanupProgress(null);
    if (resetSession) {
      setSelectedPath(rootPath);
      setAggregations([]);
      setRescansAvoided(0);
    }
    setExploredPath(rootPath);
    setResult(null);
    setProgress({
      rootPath,
      phase: 'scanning',
      progressPercent: 'unknown',
      files: 0,
      folders: 0,
      logicalBytes: 0,
      errors: 0,
      skipped: 0,
      cloudOnlyFiles: 0,
      durationMs: 0,
    });
    setState('scanning');
    try {
      const scanResult = await window.ncl.startScan(rootPath);
      setResult(scanResult);
      const rootAggregation: DirectoryAggregation = {
        path: scanResult.rootPath,
        analyzedBytes: scanResult.metrics.logicalBytes,
        criticalPoints: scanResult.criticalPoints,
        complete: scanResult.complete,
        ...(scanResult.analysis ? { analysis: scanResult.analysis } : {}),
      };
      setAggregations((current) => {
        const merged = [...current];
        for (const next of [rootAggregation, ...scanResult.directoryAggregations]) {
          const existing = merged.findIndex((item) => samePath(item.path, next.path));
          if (existing >= 0) merged[existing] = next;
          else merged.push(next);
        }
        return merged;
      });
      setState(scanResult.status === 'CANCELLED' ? 'cancelled' : 'complete');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
      setState('error');
    }
  };

  const chooseAndScan = async () => {
    const rootPath = await window.ncl.selectFolder();
    if (rootPath) await scan(rootPath, true);
  };

  const cancel = async () => {
    await window.ncl.cancelScan();
  };

  const metrics = result?.metrics ?? progress;
  const aggregation = useMemo(() => {
    const cached = aggregations.find((item) => exploredPath && samePath(item.path, exploredPath));
    if (cached) return cached;
    if (progress?.insight && exploredPath && samePath(progress.insight.path, exploredPath)) return progress.insight;
    return undefined;
  }, [aggregations, exploredPath, progress]);
  const diagnosis = useMemo(
    () => createDiagnosis(selectedPath ?? exploredPath ?? '', aggregation, state === 'cancelled' ? 'CANCELLED' : 'COMPLETED'),
    [selectedPath, exploredPath, aggregation, state],
  );
  const analysis = aggregation?.analysis;
  const activeCategory = analysis?.categories.find((item) => item.category === selectedCategory)
    ?? analysis?.categories.find((item) => item.logicalBytes > 0)
    ?? null;
  const visibleLargeFiles = analysis?.largeFiles.filter((file) => file.logicalBytes >= largeThreshold) ?? [];
  const optimizationFindings = useMemo(
    () => extractOptimizationFindings(analysis, aggregation ? [aggregation] : []),
    [analysis, aggregation],
  );
  const optimizationRecommendations = useMemo(
    () => buildOptimizationRecommendations(optimizationFindings),
    [optimizationFindings],
  );
  const optimizationSummary = useMemo(
    () => summarizeOptimization(optimizationFindings, optimizationRecommendations),
    [optimizationFindings, optimizationRecommendations],
  );
  const findingsById = useMemo(() => new Map(optimizationFindings.map((finding) => [finding.id, finding])), [optimizationFindings]);

  const toggleRecommendation = (recommendationId: string) => {
    setSimulation(null);
    setCleanupConfirmation(null);
    setCleanupReport(null);
    setSelectedRecommendations((current) => current.includes(recommendationId)
      ? current.filter((id) => id !== recommendationId)
      : [...current, recommendationId]);
  };

  const simulate = () => {
    setCleanupConfirmation(null);
    setCleanupReport(null);
    setCleanupError(null);
    setSimulation(createSimulationPlan(
      optimizationFindings,
      optimizationRecommendations,
      selectedRecommendations,
      analysis?.targetPath ?? aggregation?.path ?? selectedPath ?? '',
    ));
  };

  const prepareCleanup = async () => {
    if (!simulation) return;
    setCleanupError(null);
    try { setCleanupConfirmation(await window.ncl.prepareCleanup(simulation)); }
    catch (caught) { setCleanupError(caught instanceof Error ? caught.message : String(caught)); }
  };

  const confirmCleanup = async () => {
    if (!cleanupConfirmation) return;
    setCleaning(true);
    setCleanupError(null);
    try { setCleanupReport(await window.ncl.executeCleanup(cleanupConfirmation.confirmationId)); }
    catch (caught) { setCleanupError(caught instanceof Error ? caught.message : String(caught)); }
    finally { setCleaning(false); setCleanupConfirmation(null); }
  };

  const explore = async (targetPath: string) => {
    if (aggregations.some((item) => samePath(item.path, targetPath))) {
      setRescansAvoided((count) => count + 1);
      setSelectedRecommendations([]);
      setSimulation(null);
      setCleanupConfirmation(null);
      setCleanupReport(null);
      setExploredPath(targetPath);
      return;
    }
    await scan(targetPath, false);
  };

  return (
    <main className="shell">
      <header className="brand">
        <div className="brand-mark" aria-hidden="true">N</div>
        <div><p className="eyebrow">NEXACT</p><h1>Cleaner</h1></div>
        <span className="local-badge">Processamento local</span>
      </header>

      {state === 'idle' && (
        <section className="hero">
          <p className="eyebrow">ARMAZENAMENTO</p>
          <h2>Entenda o que ocupa seu disco.</h2>
          <p className="subtitle">Analise um volume ou pasta escolhida por você. Nada é removido e nenhum caminho sai do seu computador.</p>

          {volumes.length > 0 && (
            <div className="volume-list" aria-label="Volumes locais">
              {volumes.map((volume) => (
                <article className="volume-card" key={volume.id}>
                  <div>
                    <span className="volume-name">{volume.displayName}</span>
                    <small>{volume.filesystem} · {volume.medium === 'UNKNOWN' ? 'Meio não identificado' : volume.medium}</small>
                  </div>
                  <p><strong>{formatKnownBytes(volume.metrics.usedBytes)}</strong> usados de {formatKnownBytes(volume.metrics.capacityBytes)}<br />{formatKnownBytes(volume.metrics.freeBytes)} livres</p>
                  <button type="button" onClick={() => void scan(volume.mountPoint, true)}>Analisar</button>
                </article>
              ))}
            </div>
          )}

          <div className="module-grid">
            <article className="module-card active">
              <span className="module-icon">◫</span>
              <div><h3>Disk</h3><p>Análise de armazenamento local</p></div>
              <button type="button" onClick={() => void chooseAndScan()}>Selecionar pasta para análise</button>
            </article>
            <article className="module-card disabled" aria-disabled="true">
              <span className="module-icon">☁</span>
              <div><h3>Cloud</h3><p>Análise de armazenamento em nuvem</p></div>
              <span className="coming-soon">Em breve</span>
            </article>
          </div>
        </section>
      )}

      {state !== 'idle' && (
        <section className="analysis" aria-live="polite">
          <p className="eyebrow">STORAGE · ANÁLISE LOCAL</p>
          <h2>{state === 'scanning' ? 'Analisando…' : state === 'complete' ? 'Análise concluída' : state === 'cancelled' ? 'Análise cancelada' : 'Não foi possível concluir'}</h2>
          <p className="path" title={selectedPath ?? ''}>{selectedPath}</p>

          {metrics && (
            <div className="metrics">
              <div><span>Arquivos</span><strong>{metrics.files.toLocaleString('pt-BR')}</strong></div>
              <div><span>Pastas</span><strong>{metrics.folders.toLocaleString('pt-BR')}</strong></div>
              <div><span>Analisado</span><strong>{formatBytes(metrics.logicalBytes)}</strong></div>
              <div><span>Ignorados</span><strong>{metrics.skipped.toLocaleString('pt-BR')}</strong></div>
              <div><span>Erros</span><strong>{metrics.errors.toLocaleString('pt-BR')}</strong></div>
              <div><span>Tempo</span><strong>{formatDuration(metrics.durationMs)}</strong></div>
            </div>
          )}

          {state === 'scanning' && (
            <div className="scan-status">
              <div className="scan-line"><span /><span /><span /></div>
              <p>Leitura incremental em processo dedicado. A interface continua disponível.</p>
              {progress?.timeToFirstInsightMs !== undefined && <p>Primeiro resultado útil em {formatDuration(progress.timeToFirstInsightMs)}.</p>}
              <button className="secondary" type="button" onClick={() => void cancel()}>Cancelar análise</button>
            </div>
          )}

          {((state === 'complete' || state === 'cancelled') || diagnosis.hotspots.length > 0) && (
            <div className="results">
              <div className="results-heading">
                <div>
                  <h3>{viewMode === 'location' ? 'Pontos de maior consumo' : viewMode === 'content' ? 'Análise de armazenamento' : 'Recomendações de otimização e limpeza'}</h3>
                  <p>{diagnosis.targetPath}</p>
                </div>
                {diagnosis.completeness === 'PARTIAL' && <span className="warning">Análise parcial<small>Resultado parcial e incompleto</small></span>}
              </div>
              <nav className="breadcrumbs" aria-label="Caminho do diagnóstico">
                {diagnosis.breadcrumbs.map((crumb, index) => (
                  <span key={crumb.path}>{index > 0 && ' › '}<button type="button" onClick={() => void explore(crumb.path)}>{crumb.name}</button></span>
                ))}
              </nav>
              <div className="view-toggle" aria-label="Modo de análise">
                <button className={viewMode === 'location' ? 'active' : ''} type="button" onClick={() => setViewMode('location')}>Localização</button>
                <button className={viewMode === 'content' ? 'active' : ''} type="button" onClick={() => setViewMode('content')}>Conteúdo</button>
                <button className={viewMode === 'optimization' ? 'active' : ''} type="button" onClick={() => setViewMode('optimization')}>Otimização</button>
              </div>
              {diagnosis.breadcrumbs.length > 1 && (
                <div className="navigation-actions">
                  <button className="secondary compact" type="button" onClick={() => void explore(diagnosis.breadcrumbs.at(-2)?.path ?? selectedPath ?? '')}>Voltar</button>
                  <button className="secondary compact" type="button" onClick={() => selectedPath && void explore(selectedPath)}>Retornar ao target inicial</button>
                </div>
              )}
              {viewMode === 'location' && (diagnosis.hotspots.length === 0 ? (
                <p className="empty">Nenhum item analisado neste nível.</p>
              ) : (
                <ol className="points">
                  {diagnosis.hotspots.map((point, index) => {
                    return (
                      <li key={point.path}>
                        <span className="rank">{index + 1}</span>
                        <span className="point-name" title={point.path}>{point.name}<small>{point.kind === 'folder' ? 'Pasta' : 'Arquivo'} · {criticalityLabels[point.criticality]}{point.systemContext !== 'NONE' ? ' · Pasta do sistema — alterações futuras exigirão cuidado' : ''}</small><small>Por que aparece: {point.evidence[0]}</small></span>
                        <strong>{formatBytes(point.logicalBytes)}{point.percentage === 'unknown' ? '' : ` · ${point.percentage.toLocaleString('pt-BR')}%`}</strong>
                        {point.kind === 'folder' && <button className="link-button" type="button" onClick={() => void explore(point.path)}>Explorar</button>}
                      </li>
                    );
                  })}
                </ol>
              ))}
              {viewMode === 'location' && diagnosis.principal && diagnosis.completeness === 'COMPLETE' && (
                <aside className="principal-insight"><span>Principal concentração encontrada</span><strong>{diagnosis.principal.path}</strong><p>{formatBytes(diagnosis.principal.logicalBytes)}{diagnosis.principal.percentage === 'unknown' ? '' : ` · ${diagnosis.principal.percentage.toLocaleString('pt-BR')}% do armazenamento analisado neste nível.`}</p></aside>
              )}
              {viewMode === 'content' && !analysis && <p className="empty">A análise de conteúdo ainda não está disponível para este nível.</p>}
              {viewMode === 'content' && analysis && (
                <div className="content-analysis">
                  <p className="analysis-summary"><strong>{formatBytes(analysis.logicalBytes)}</strong> analisados · {analysis.files.toLocaleString('pt-BR')} arquivos</p>
                  {analysis.completeness === 'PARTIAL' && <p className="warning">Análise de conteúdo parcial — percentuais omitidos.</p>}
                  <h4>Por conteúdo</h4>
                  <div className="category-list">
                    {analysis.categories.filter((category) => category.logicalBytes > 0 || category.category === 'OTHER').map((category) => (
                      <button type="button" className={activeCategory?.category === category.category ? 'selected' : ''} key={category.category} onClick={() => setSelectedCategory(category.category)}>
                        <span>{categoryLabels[category.category]}<small>{category.files.toLocaleString('pt-BR')} arquivos</small></span>
                        <strong>{formatBytes(category.logicalBytes)}{category.percentage === 'unknown' ? '' : ` · ${category.percentage.toLocaleString('pt-BR')}%`}</strong>
                      </button>
                    ))}
                  </div>
                  {activeCategory && (
                    <section className="category-detail">
                      <h4>{categoryLabels[activeCategory.category]} — {formatBytes(activeCategory.logicalBytes)}</h4>
                      {activeCategory.category === 'DEVELOPMENT' && analysis.developmentContexts.length > 0 && (
                        <ul>{analysis.developmentContexts.map((context) => <li key={context.context}><span>{context.context}</span><strong>{formatBytes(context.logicalBytes)} · {context.files.toLocaleString('pt-BR')} arquivos</strong></li>)}</ul>
                      )}
                      <p>Maiores arquivos nesta categoria</p>
                      <ul>{activeCategory.largestFiles.map((file) => <li key={file.path}><span title={file.path}>{file.name}</span><strong>{formatBytes(file.logicalBytes)}</strong></li>)}</ul>
                    </section>
                  )}
                  <section className="large-files">
                    <h4>Arquivos grandes</h4>
                    <div className="thresholds">
                      {[100, 500, 1024, 5120].map((megabytes) => <button className={largeThreshold === megabytes * 1024 ** 2 ? 'active' : ''} type="button" key={megabytes} onClick={() => setLargeThreshold(megabytes * 1024 ** 2)}>{megabytes >= 1024 ? `${megabytes / 1024} GB` : `${megabytes} MB`}</button>)}
                      <label>Personalizado (MB)<input type="number" min="100" onChange={(event) => setLargeThreshold(Math.max(100, Number(event.target.value) || 100) * 1024 ** 2)} /></label>
                    </div>
                    {visibleLargeFiles.length === 0 ? <p className="empty">Nenhum arquivo acima deste limite.</p> : <ul>{visibleLargeFiles.map((file) => <li key={file.path}><span title={file.path}>{file.name}<small>{categoryLabels[file.category]}{file.context ? ` · ${file.context}` : ''}</small></span><strong>{formatBytes(file.logicalBytes)}</strong></li>)}</ul>}
                  </section>
                  <section className="extensions">
                    <h4>Extensões</h4>
                    <div><h5>Por espaço</h5><ol>{analysis.extensionsByBytes.slice(0, 10).map((extension) => <li key={extension.extension ?? '<none>'}><span>{extension.extension ? `.${extension.extension}` : 'Sem extensão'}</span><strong>{formatBytes(extension.logicalBytes)}</strong></li>)}</ol></div>
                    <div><h5>Por quantidade</h5><ol>{analysis.extensionsByCount.slice(0, 10).map((extension) => <li key={extension.extension ?? '<none>'}><span>{extension.extension ? `.${extension.extension}` : 'Sem extensão'}</span><strong>{extension.files.toLocaleString('pt-BR')}</strong></li>)}</ol></div>
                  </section>
                  <p className="safety-note">Classificação informativa. Grande, temporário, cache ou desenvolvimento não significa descartável. Nenhuma ação será realizada.</p>
                </div>
              )}
              {viewMode === 'optimization' && (
                <div className="optimization-analysis">
                  <div className="recommendation-intro">
                    <p className="eyebrow">ANÁLISE → RECOMENDAÇÃO → SIMULAÇÃO</p>
                    <h4>Entenda o ganho possível antes de decidir.</h4>
                    <p>As recomendações usam somente os dados já analisados. Espaço recuperável aparece apenas quando há evidência explícita; caso contrário, permanece desconhecido.</p>
                  </div>
                  <div className="optimization-summary" aria-label="Resumo das recomendações">
                    <div><span>Baixo risco estimado</span><strong>{formatKnownBytes(optimizationSummary.lowRiskBytes)}</strong></div>
                    <div><span>Revisão manual</span><strong>{formatBytes(optimizationSummary.reviewBytes)}</strong></div>
                    <div><span>Recriável estimado</span><strong>{formatKnownBytes(optimizationSummary.recreatableBytes)}</strong></div>
                    <div><span>Otimização / mover</span><strong>{formatBytes(optimizationSummary.organizationBytes)}</strong></div>
                    <div><span>Protegido</span><strong>{formatBytes(optimizationSummary.protectedBytes)}</strong></div>
                  </div>
                  {optimizationRecommendations.length === 0 ? <p className="empty">Nenhuma recomendação foi produzida neste nível.</p> : (
                    <div className="recommendations">
                      {optimizationRecommendations.map((recommendation) => {
                        const finding = findingsById.get(recommendation.findingId);
                        if (!finding) return null;
                        const selectable = recommendation.type !== 'PROTECTED' && recommendation.type !== 'INSUFFICIENT_EVIDENCE';
                        return (
                          <article className={`recommendation-card risk-${recommendation.risk.toLocaleLowerCase()}`} key={recommendation.id}>
                            <label>
                              <input type="checkbox" aria-label={`Selecionar ${finding.name}`} checked={selectedRecommendations.includes(recommendation.id)} disabled={!selectable} onChange={() => toggleRecommendation(recommendation.id)} />
                              <span><strong>{finding.name}</strong><small title={finding.path}>{finding.path}</small></span>
                            </label>
                            <div className="recommendation-tags"><span>{categoryLabels[finding.category]}</span><span>{recommendationLabels[recommendation.type]}</span><span>Risco: {riskLabels[recommendation.risk]}</span><span>Confiança: {recommendation.confidence}</span><span>{formatBytes(recommendation.affectedBytes)}</span></div>
                            <p><strong>Por quê:</strong> {recommendation.reason}</p>
                            <p><strong>Evidência:</strong> {recommendation.evidence.join(' · ')}</p>
                            <p><strong>Consequência:</strong> {recommendation.consequence}</p>
                            <p><strong>Pode ser recriado?</strong> {reversibilityLabels[recommendation.futureReversibility]}</p>
                            <p><strong>Espaço recuperável:</strong> {formatKnownBytes(recommendation.reclaimableBytes)} · regra {recommendation.ruleId} v{recommendation.ruleVersion}</p>
                          </article>
                        );
                      })}
                    </div>
                  )}
                  <div className="simulation-actions">
                    <button type="button" disabled={selectedRecommendations.length === 0} onClick={simulate}>Gerar simulação</button>
                    <p>Nenhuma ação foi realizada. A simulação não move nem remove arquivos.</p>
                  </div>
                  {simulation && (
                    <section className="simulation-plan" aria-label="Plano de simulação">
                      <span className="preview-badge">PREVIEW_ONLY</span>
                      <h4>Plano de simulação</h4>
                      <p>{simulation.items.length.toLocaleString('pt-BR')} itens · {formatBytes(simulation.affectedBytes)} afetados · {formatKnownBytes(simulation.potentialReclaimableBytes)} potencialmente recuperáveis.</p>
                      {simulation.items.length > 0 && <ol>{simulation.items.map((item) => <li key={item.recommendationId}><span title={item.path}>{item.path}<small>{item.intendedAction} · revalidação obrigatória · {item.ruleId} v{item.ruleVersion}</small></span><strong>{formatKnownBytes(item.reclaimableBytes)}</strong></li>)}</ol>}
                      {simulation.warnings.map((warning) => <p className="warning" key={warning}>{warning}</p>)}
                      {(simulation.protectedItems.length > 0 || simulation.skippedItems.length > 0) && <p className="safety-note">Protegidos: {simulation.protectedItems.length} · não incluídos por evidência insuficiente: {simulation.skippedItems.length}.</p>}
                      {!cleanupConfirmation && !cleanupReport && <button type="button" onClick={() => void prepareCleanup()}>Revalidar para limpeza</button>}
                    </section>
                  )}
                  {cleanupConfirmation && (
                    <section className="cleanup-confirmation" aria-label="Confirmação de limpeza">
                      <span className="preview-badge">CONFIRMAÇÃO ÚNICA</span>
                      <h4>Pronto para limpar</h4>
                      <p><strong>{cleanupConfirmation.readyItems.length.toLocaleString('pt-BR')} arquivos</strong> · {formatBytes(cleanupConfirmation.estimatedReclaimableBytes)} estimados.</p>
                      <p>{cleanupConfirmation.consequence}</p>
                      <p>Alterados desde a análise: {cleanupConfirmation.skippedItems.filter((item) => item.state === 'STALE').length} · outros ignorados: {cleanupConfirmation.skippedItems.filter((item) => item.state !== 'STALE').length}.</p>
                      {!cleanupConfirmation.executionEnabled && <p className="warning">Execução desabilitada pelo kill switch global. A simulação permanece disponível.</p>}
                      <div className="confirmation-actions">
                        <button className="secondary" type="button" onClick={() => setCleanupConfirmation(null)}>Cancelar</button>
                        <button className="danger" type="button" disabled={!cleanupConfirmation.executionEnabled || cleanupConfirmation.readyItems.length === 0} onClick={() => void confirmCleanup()}>Confirmar limpeza permanente</button>
                      </div>
                    </section>
                  )}
                  {cleaning && cleanupProgress && (
                    <section className="cleanup-progress" aria-live="assertive">
                      <h4>Limpando…</h4>
                      <p>Concluídos {cleanupProgress.completed} · Ignorados {cleanupProgress.skipped} · Falharam {cleanupProgress.failed} de {cleanupProgress.total}.</p>
                      <button className="secondary" type="button" onClick={() => void window.ncl.cancelCleanup()}>Cancelar limpeza</button>
                    </section>
                  )}
                  {cleanupReport && (
                    <section className="cleanup-report" aria-label="Resultado da limpeza">
                      <h4>{cleanupReport.status === 'COMPLETED' ? 'Limpeza concluída' : cleanupReport.status === 'CANCELLED' ? 'Limpeza cancelada' : 'Limpeza concluída parcialmente'}</h4>
                      <p>{cleanupReport.completedItems} concluídos · {cleanupReport.skippedItems} ignorados · {cleanupReport.failedItems} falharam.</p>
                      <p>Tamanho lógico estimado: {formatBytes(cleanupReport.estimatedReclaimableBytes)} · removido e verificado: {formatBytes(cleanupReport.actualLogicalBytesRemoved)}.</p>
                      <p>Espaço livre antes: {formatKnownBytes(cleanupReport.freeBytesBefore)} · depois: {formatKnownBytes(cleanupReport.freeBytesAfter)} · variação observada: {formatKnownBytes(cleanupReport.observedFreeBytesDelta)}.</p>
                      <p className="safety-note" title={cleanupReport.auditLogPath}>Relatório de auditoria local registrado.</p>
                    </section>
                  )}
                  {cleanupError && <p className="error">{cleanupError}</p>}
                </div>
              )}
              <p className="session-stats">Reanálises evitadas nesta sessão: {rescansAvoided.toLocaleString('pt-BR')}</p>
              <p className="safety-note">Análise e simulação são read-only. Limpeza só ocorre após revalidação, allowlist, kill switch e confirmação explícita.</p>
              {state !== 'scanning' && <><button type="button" onClick={() => selectedPath && void scan(selectedPath, true)}>Analisar novamente</button>{' '}</>}
              <button className="secondary" type="button" onClick={() => void chooseAndScan()}>Analisar outra pasta</button>
            </div>
          )}

          {state === 'error' && (
            <div className="error"><p>{error}</p><button type="button" onClick={() => void chooseAndScan()}>Tentar outra pasta</button></div>
          )}
        </section>
      )}
    </main>
  );
}
