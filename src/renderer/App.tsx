import { useEffect, useMemo, useState } from 'react';
import productIcon from './assets/nexact-storage-icon.png';
import { FileInspectorPanel } from './FileInspectorPanel';
import { createDiagnosis } from '../disk/critical-point-finder';
import {
  buildOptimizationRecommendations,
  createSimulationPlan,
  extractOptimizationFindings,
  summarizeOptimization,
} from '../storage/optimization/recommendation-engine';
import type {
  CleanupConfirmationSummary,
  CleanupItemReport,
  CleanupProgress,
  CleanupReport,
  FileInspection,
  FileInspectionRequest,
  DirectoryAggregation,
  OptimizationRecommendation,
  RecommendationType,
  RiskLevel,
  ScanProgress,
  ScanResult,
  SimulationPlan,
  StorageCategory,
  VolumeInfo,
} from '../shared/contracts';

type ScanState = 'idle' | 'scanning' | 'complete' | 'cancelled' | 'error';
type Page = 'overview' | 'storage' | 'optimization' | 'history' | 'cloud';
type StorageView = 'location' | 'categories' | 'large-files' | 'extensions';

const EXECUTABLE_RULES = new Set(['cleanup.known-user-temp@1', 'cleanup.known-package-cache@1']);
const RELEASE_LABEL = '0.1.0 · Early Access';
const categoryLabels: Record<StorageCategory, string> = {
  DOCUMENTS: 'Documentos', IMAGES: 'Imagens', VIDEOS: 'Vídeos', AUDIO: 'Áudio',
  ARCHIVES: 'Compactados', INSTALLERS: 'Instaladores', TEMPORARY: 'Temporários', CACHE: 'Cache',
  DEVELOPMENT: 'Desenvolvimento', EXECUTABLES: 'Executáveis', DISK_IMAGES: 'Imagens de disco',
  DATABASES: 'Bancos de dados', OTHER: 'Outros',
};
const riskLabels: Record<RiskLevel, string> = { LOW: 'Baixo risco', REVIEW: 'Requer revisão', HIGH: 'Alto risco', UNKNOWN: 'Não determinado' };
const groupLabels: Record<RecommendationType, string> = {
  CLEAN_CANDIDATE: 'Pode liberar espaço', REVIEW: 'Requer sua revisão',
  RECREATABLE_CANDIDATE: 'Potencialmente recriável', OPTIMIZATION_CANDIDATE: 'Organização',
  PROTECTED: 'Protegido', INSUFFICIENT_EVIDENCE: 'Protegido',
};
const groupOrder: RecommendationType[] = ['CLEAN_CANDIDATE', 'REVIEW', 'RECREATABLE_CANDIDATE', 'OPTIMIZATION_CANDIDATE', 'PROTECTED', 'INSUFFICIENT_EVIDENCE'];

const formatBytes = (bytes: number) => {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const index = Math.min(Math.floor(Math.log(Math.max(bytes, 1)) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** index).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} ${units[index]}`;
};
const formatKnownBytes = (bytes: number | 'unknown') => bytes === 'unknown' ? 'Não disponível' : formatBytes(bytes);
const formatDuration = (milliseconds: number) => milliseconds < 1000 ? `${Math.round(milliseconds)} ms` : `${(milliseconds / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} s`;
const samePath = (left: string, right: string) => left.replace(/[\\/]$/, '').toLocaleLowerCase() === right.replace(/[\\/]$/, '').toLocaleLowerCase();
const percent = (used: number | 'unknown', capacity: number | 'unknown') => used === 'unknown' || capacity === 'unknown' || capacity <= 0 ? null : Math.min(100, used / capacity * 100);
const volumeState = (value: number | null) => value === null || value < 75
  ? { label: 'Uso confortável', tone: 'normal' }
  : value < 90 ? { label: 'Atenção ao espaço', tone: 'attention' } : { label: 'Pouco espaço disponível', tone: 'low' };

const friendlyError = (error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  if (/EACCES|EPERM|permission/i.test(message)) return 'Permissão insuficiente — nenhuma alteração foi realizada.';
  if (/EBUSY|busy|used by another/i.test(message)) return 'Arquivo em uso — ignorado.';
  if (/stale|changed|modified/i.test(message)) return 'O arquivo mudou desde a análise — ignorado por segurança.';
  return 'Não foi possível concluir esta etapa. Tente novamente; nenhuma ação adicional foi iniciada.';
};

function Icon({ name }: { name: 'overview' | 'storage' | 'spark' | 'history' | 'cloud' | 'check' | 'folder' }) {
  const paths = {
    overview: <><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></>,
    storage: <><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v7c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 12v7c0 1.7 3.6 3 8 3s8-1.3 8-3v-7"/></>,
    spark: <path d="m12 3 1.5 5.5L19 10l-5.5 1.5L12 17l-1.5-5.5L5 10l5.5-1.5L12 3Zm7 13 .7 2.3L22 19l-2.3.7L19 22l-.7-2.3L16 19l2.3-.7L19 16Z"/>,
    history: <><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/></>,
    cloud: <path d="M7 18h11a4 4 0 0 0 .7-7.9A7 7 0 0 0 5.4 8.7 4.7 4.7 0 0 0 7 18Z"/>,
    check: <path d="m5 12 4 4L19 6"/>,
    folder: <path d="M3 6a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6Z"/>,
  };
  return <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">{paths[name]}</svg>;
}

function VolumeCard({ volume, onAnalyze }: { volume: VolumeInfo; onAnalyze: () => void }) {
  const usage = percent(volume.metrics.usedBytes, volume.metrics.capacityBytes);
  const state = volumeState(usage);
  return (
    <article className="volume-card">
      <div className="volume-card__top">
        <div className="drive-icon" aria-hidden="true"><Icon name="storage" /></div>
        <div><h3>{volume.displayName}</h3><p>{volume.filesystem === 'unknown' ? 'Sistema de arquivos não identificado' : volume.filesystem} · {volume.mountPoint}</p></div>
        <span className={`status-badge status-${state.tone}`}>{state.label}</span>
      </div>
      <div className="usage-row"><strong>{formatKnownBytes(volume.metrics.usedBytes)}</strong><span>usados de {formatKnownBytes(volume.metrics.capacityBytes)}</span><b>{usage === null ? '—' : `${usage.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`}</b></div>
      <div className="usage-track" role="progressbar" aria-label={`Utilização de ${volume.displayName}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={usage === null ? undefined : Math.round(usage)}><span className={state.tone} style={{ width: `${usage ?? 0}%` }} /></div>
      <div className="volume-card__bottom"><span><i className="legend-dot" />{formatKnownBytes(volume.metrics.freeBytes)} livres</span><button type="button" onClick={onAnalyze}>Analisar armazenamento</button></div>
    </article>
  );
}

export function App() {
  const [page, setPage] = useState<Page>('overview');
  const [scanState, setScanState] = useState<ScanState>('idle');
  const [volumes, setVolumes] = useState<VolumeInfo[]>([]);
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [exploredPath, setExploredPath] = useState<string | null>(null);
  const [aggregations, setAggregations] = useState<DirectoryAggregation[]>([]);
  const [rescansAvoided, setRescansAvoided] = useState(0);
  const [storageView, setStorageView] = useState<StorageView>('location');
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
  const [showReportDetails, setShowReportDetails] = useState(false);
  const [inspection, setInspection] = useState<FileInspection | null>(null);
  const [inspecting, setInspecting] = useState(false);
  const [inspectionError, setInspectionError] = useState<string | null>(null);
  const [inspectionController, setInspectionController] = useState<AbortController | null>(null);
  const [inspectionStartedAt, setInspectionStartedAt] = useState(0);

  useEffect(() => window.ncl.onScanProgress(setProgress), []);
  useEffect(() => window.ncl.onCleanupProgress(setCleanupProgress), []);
  useEffect(() => { void window.ncl.listVolumes().then(setVolumes).catch(() => setVolumes([])); }, []);

  const resetCleanupFlow = () => {
    setSelectedRecommendations([]); setSimulation(null); setCleanupConfirmation(null);
    setCleanupProgress(null); setCleanupReport(null); setCleanupError(null); setShowReportDetails(false);
  };
  const scan = async (rootPath: string, resetSession = true) => {
    setPage('storage'); setError(null); resetCleanupFlow();
    if (resetSession) { setSelectedPath(rootPath); setAggregations([]); setRescansAvoided(0); }
    setExploredPath(rootPath); setResult(null);
    setProgress({ rootPath, phase: 'scanning', progressPercent: 'unknown', files: 0, folders: 0, logicalBytes: 0, errors: 0, skipped: 0, cloudOnlyFiles: 0, durationMs: 0 });
    setScanState('scanning');
    try {
      const scanResult = await window.ncl.startScan(rootPath);
      setResult(scanResult);
      const rootAggregation: DirectoryAggregation = { path: scanResult.rootPath, analyzedBytes: scanResult.metrics.logicalBytes, criticalPoints: scanResult.criticalPoints, complete: scanResult.complete, ...(scanResult.analysis ? { analysis: scanResult.analysis } : {}) };
      setAggregations((current) => {
        const merged = [...current];
        for (const next of [rootAggregation, ...scanResult.directoryAggregations]) {
          const index = merged.findIndex((item) => samePath(item.path, next.path));
          if (index >= 0) merged[index] = next; else merged.push(next);
        }
        return merged;
      });
      setScanState(scanResult.status === 'CANCELLED' ? 'cancelled' : 'complete');
    } catch (caught) { setError(friendlyError(caught)); setScanState('error'); }
  };
  const chooseAndScan = async () => { const rootPath = await window.ncl.selectFolder(); if (rootPath) await scan(rootPath); };
  const inspectFile = async (request: FileInspectionRequest) => {
    inspectionController?.abort();
    const controller = new AbortController();
    setInspectionController(controller);
    setInspectionStartedAt(performance.now());
    setInspection(null); setInspectionError(null); setInspecting(true);
    try { const next = await window.ncl.inspectFile(request); if (!controller.signal.aborted) setInspection(next); }
    catch (caught) { if (!controller.signal.aborted) setInspectionError(friendlyError(caught)); }
    finally { if (!controller.signal.aborted) setInspecting(false); }
  };
  const aggregation = useMemo(() => {
    const cached = aggregations.find((item) => exploredPath && samePath(item.path, exploredPath));
    if (cached) return cached;
    return progress?.insight && exploredPath && samePath(progress.insight.path, exploredPath) ? progress.insight : undefined;
  }, [aggregations, exploredPath, progress]);
  const diagnosis = useMemo(() => createDiagnosis(selectedPath ?? exploredPath ?? '', aggregation, scanState === 'cancelled' ? 'CANCELLED' : 'COMPLETED'), [selectedPath, exploredPath, aggregation, scanState]);
  const analysis = aggregation?.analysis;
  const activeCategory = analysis?.categories.find((item) => item.category === selectedCategory) ?? analysis?.categories.find((item) => item.logicalBytes > 0) ?? null;
  const findings = useMemo(() => extractOptimizationFindings(analysis, aggregation ? [aggregation] : []), [analysis, aggregation]);
  const recommendations = useMemo(() => buildOptimizationRecommendations(findings), [findings]);
  const optimizationSummary = useMemo(() => summarizeOptimization(findings, recommendations), [findings, recommendations]);
  const findingsById = useMemo(() => new Map(findings.map((finding) => [finding.id, finding])), [findings]);
  const groupedRecommendations = useMemo(() => {
    const groups = new Map<string, OptimizationRecommendation[]>();
    for (const type of groupOrder) {
      const label = groupLabels[type]; const items = recommendations.filter((item) => item.type === type);
      if (items.length > 0) groups.set(label, [...(groups.get(label) ?? []), ...items]);
    }
    return [...groups.entries()];
  }, [recommendations]);

  const explore = async (targetPath: string) => {
    if (aggregations.some((item) => samePath(item.path, targetPath))) {
      setRescansAvoided((count) => count + 1); setExploredPath(targetPath); resetCleanupFlow(); return;
    }
    await scan(targetPath, false);
  };
  const toggleRecommendation = (recommendation: OptimizationRecommendation) => {
    const executable = recommendation.type === 'CLEAN_CANDIDATE' && recommendation.risk === 'LOW' && EXECUTABLE_RULES.has(`${recommendation.ruleId}@${recommendation.ruleVersion}`);
    if (!executable) return;
    setSimulation(null); setCleanupConfirmation(null); setCleanupReport(null);
    setSelectedRecommendations((current) => current.includes(recommendation.id) ? current.filter((id) => id !== recommendation.id) : [...current, recommendation.id]);
  };
  const simulate = () => {
    setCleanupConfirmation(null); setCleanupReport(null); setCleanupError(null);
    setSimulation(createSimulationPlan(findings, recommendations, selectedRecommendations, analysis?.targetPath ?? aggregation?.path ?? selectedPath ?? ''));
  };
  const prepareCleanup = async () => {
    if (!simulation) return;
    setCleanupError(null);
    try { setCleanupConfirmation(await window.ncl.prepareCleanup(simulation)); }
    catch (caught) { setCleanupError(friendlyError(caught)); }
  };
  const confirmCleanup = async () => {
    if (!cleanupConfirmation) return;
    const confirmationId = cleanupConfirmation.confirmationId;
    setCleanupConfirmation(null); setCleaning(true); setCleanupError(null);
    try { setCleanupReport(await window.ncl.executeCleanup(confirmationId)); }
    catch (caught) { setCleanupError(friendlyError(caught)); }
    finally { setCleaning(false); }
  };
  const switchPage = (next: Page) => {
    if ((next === 'storage' || next === 'optimization') && scanState === 'idle') setPage('overview'); else setPage(next);
  };
  const metrics = result?.metrics ?? progress;
  const largestCategory = analysis?.categories.filter((item) => item.logicalBytes > 0).sort((a, b) => b.logicalBytes - a.logicalBytes)[0];

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand"><img className="brand-mark" src={productIcon} alt="" aria-hidden="true" /><div><strong>NEXACT</strong><span>Storage</span><small>{RELEASE_LABEL}</small></div></div>
        <nav aria-label="Navegação principal">
          {([
            ['overview', 'overview', 'Visão geral'], ['storage', 'storage', 'Armazenamento'], ['optimization', 'spark', 'Otimização'],
            ['history', 'history', 'Histórico'], ['cloud', 'cloud', 'Cloud'],
          ] as const).map(([id, icon, label]) => (
            <button key={id} type="button" className={page === id ? 'active' : ''} aria-current={page === id ? 'page' : undefined} onClick={() => switchPage(id)}>
              <Icon name={icon} /><span>{label}</span>{id === 'cloud' && <small>Em breve</small>}
            </button>
          ))}
        </nav>
        <div className="privacy-note"><span className="privacy-dot" />Processamento local<p>Seus caminhos não saem deste computador.</p><small>Sem telemetria · {RELEASE_LABEL}</small></div>
      </aside>

      <main className="workspace">
        {page === 'overview' && (
          <section className="page overview-page">
            <header className="page-header"><div><p className="eyebrow">VISÃO GERAL</p><h1>Seu armazenamento, com clareza.</h1><p>Entenda onde o espaço está sendo usado antes de decidir qualquer ação.</p></div><button className="secondary" type="button" onClick={() => void chooseAndScan()}><Icon name="folder" />Analisar uma pasta</button></header>
            <div className="section-heading"><div><h2>Seu armazenamento</h2><p>Capacidade física dos volumes detectados pelo Windows.</p></div><span>{volumes.length} {volumes.length === 1 ? 'volume' : 'volumes'}</span></div>
            <div className="volume-grid" aria-label="Volumes detectados">
              {volumes.length === 0 ? <div className="empty-card"><Icon name="storage" /><h3>Nenhum volume disponível</h3><p>A enumeração pode estar indisponível neste ambiente. Você ainda pode analisar uma pasta.</p></div> : volumes.map((volume) => <VolumeCard key={volume.id} volume={volume} onAnalyze={() => void scan(volume.mountPoint)} />)}
            </div>
            <aside className="threshold-note"><strong>Como interpretamos o uso</strong><span><i className="dot normal" />Abaixo de 75%: confortável</span><span><i className="dot attention" />De 75% a 89,9%: atenção</span><span><i className="dot low" />A partir de 90%: pouco espaço</span></aside>
          </section>
        )}

        {page === 'storage' && (
          <section className="page storage-page" aria-live="polite">
            <header className="page-header compact-header"><div><p className="eyebrow">ARMAZENAMENTO</p><h1>{scanState === 'scanning' ? 'Analisando armazenamento…' : scanState === 'cancelled' ? 'Análise interrompida' : scanState === 'error' ? 'Não foi possível concluir' : 'Análise do armazenamento'}</h1><p className="path" title={selectedPath ?? ''}>{selectedPath}</p></div>{scanState !== 'scanning' && <button className="secondary" type="button" onClick={() => void chooseAndScan()}>Analisar outra pasta</button>}</header>
            {metrics && <div className="metric-grid"><div><span>Arquivos analisados</span><strong>{metrics.files.toLocaleString('pt-BR')}</strong></div><div><span>Pastas</span><strong>{metrics.folders.toLocaleString('pt-BR')}</strong></div><div><span>Dados analisados</span><strong>{formatBytes(metrics.logicalBytes)}</strong></div><div><span>Tempo</span><strong>{formatDuration(metrics.durationMs)}</strong></div></div>}
            {scanState === 'scanning' && <div className="scan-panel"><div className="scan-orbit" aria-hidden="true"><span /></div><div><h2>Análise em andamento</h2><p>Local atual</p><strong className="current-path" title={progress?.rootPath}>{progress?.rootPath}</strong>{progress?.timeToFirstInsightMs !== undefined && <small>Primeiro insight em {formatDuration(progress.timeToFirstInsightMs)}</small>}</div><button className="secondary" type="button" onClick={() => void window.ncl.cancelScan()}>Cancelar</button></div>}
            {scanState === 'error' && <div className="message-panel error-panel" role="alert"><h2>Não foi possível analisar este local</h2><p>{error}</p><button type="button" onClick={() => void chooseAndScan()}>Escolher outro local</button></div>}
            {(scanState === 'complete' || scanState === 'cancelled') && (
              <>
                <section className="result-hero"><div><span className={`result-status ${scanState}`}>{scanState === 'complete' ? <><Icon name="check" />Análise concluída</> : 'Resultado parcial'}</span><h2>{formatBytes(result?.metrics.logicalBytes ?? 0)} analisados</h2><p>{scanState === 'cancelled' ? 'A análise foi cancelada. Os resultados abaixo são parciais e os percentuais incompletos foram omitidos.' : 'Nenhuma alteração foi feita em seus arquivos.'}</p></div>{diagnosis.principal && <div className="insight-card"><span>Maior concentração</span><strong>{diagnosis.principal.name}</strong><b>{formatBytes(diagnosis.principal.logicalBytes)}{diagnosis.principal.percentage === 'unknown' ? '' : ` · ${diagnosis.principal.percentage.toLocaleString('pt-BR')}%`}</b></div>}</section>
                <div className="tab-bar" role="tablist" aria-label="Visualizações do armazenamento">
                  {([['location', 'Localização'], ['categories', 'Categorias'], ['large-files', 'Arquivos grandes'], ['extensions', 'Extensões']] as const).map(([id, label]) => <button role="tab" aria-selected={storageView === id} className={storageView === id ? 'active' : ''} key={id} type="button" onClick={() => setStorageView(id)}>{label}</button>)}
                </div>
                <section className="content-card">
                  {storageView === 'location' && <LocationView diagnosis={diagnosis} selectedPath={selectedPath} onExplore={explore} onInspect={inspectFile} />}
                  {storageView === 'categories' && <CategoryView analysis={analysis} activeCategory={activeCategory} onSelect={setSelectedCategory} onInspect={inspectFile} storageTarget={selectedPath} />}
                  {storageView === 'large-files' && <LargeFilesView analysis={analysis} threshold={largeThreshold} onThreshold={setLargeThreshold} onInspect={inspectFile} storageTarget={selectedPath} />}
                  {storageView === 'extensions' && <ExtensionsView analysis={analysis} />}
                </section>
                <div className="footer-actions"><span>Reanálises evitadas nesta sessão: {rescansAvoided}</span><button className="secondary" type="button" onClick={() => selectedPath && void scan(selectedPath)}>Analisar novamente</button><button type="button" onClick={() => setPage('optimization')}>Ver otimizações</button></div>
              </>
            )}
          </section>
        )}

        {page === 'optimization' && (
          <section className="page optimization-page">
            <header className="page-header"><div><p className="eyebrow">OTIMIZAÇÃO</p><h1>Otimização com contexto.</h1><p>Você decide. O NEXACT explica a evidência, o risco e o resultado esperado.</p></div><button className="secondary" type="button" onClick={() => setPage('storage')}>Voltar à análise</button></header>
            <div className="optimization-stats"><div><span>Pode liberar</span><strong>{formatKnownBytes(optimizationSummary.lowRiskBytes)}</strong></div><div><span>Requer revisão</span><strong>{formatBytes(optimizationSummary.reviewBytes)}</strong></div><div><span>Recriável</span><strong>{formatKnownBytes(optimizationSummary.recreatableBytes)}</strong></div><div><span>Protegido</span><strong>{formatBytes(optimizationSummary.protectedBytes)}</strong></div></div>
            {largestCategory && <p className="context-line">A maior categoria analisada foi <strong>{categoryLabels[largestCategory.category]}</strong>, com {formatBytes(largestCategory.logicalBytes)}. Categoria não significa problema.</p>}
            {recommendations.length === 0 ? <div className="empty-card"><Icon name="spark" /><h2>Nenhuma recomendação neste nível</h2><p>Explore outro local ou execute uma análise completa para obter mais contexto.</p></div> : groupedRecommendations.map(([label, items]) => (
              <section className="recommendation-group" key={label}><div className="group-heading"><h2>{label}</h2><span>{items.length} {items.length === 1 ? 'item' : 'itens'}</span></div>
                <div className="recommendation-list">{items.map((recommendation) => {
                  const finding = findingsById.get(recommendation.findingId); if (!finding) return null;
                  const executable = recommendation.type === 'CLEAN_CANDIDATE' && recommendation.risk === 'LOW' && EXECUTABLE_RULES.has(`${recommendation.ruleId}@${recommendation.ruleVersion}`);
                  return <article className="recommendation-card" key={recommendation.id}>
                    <label className="recommendation-select"><input type="checkbox" checked={selectedRecommendations.includes(recommendation.id)} disabled={!executable} onChange={() => toggleRecommendation(recommendation)} aria-label={`Selecionar ${finding.name}`} /><span className={`risk-pill risk-${recommendation.risk.toLowerCase()}`}>{riskLabels[recommendation.risk]}</span></label>
                    <div className="recommendation-main"><div><h3>{finding.name}</h3><p className="item-path" title={finding.path}>{finding.path}</p></div><strong>{formatBytes(recommendation.affectedBytes)}</strong></div>
                    <div className="explanation-grid"><details><summary>Por que apareceu?</summary><p>{recommendation.reason}</p></details><details><summary>O que acontece se eu limpar?</summary><p>{executable ? 'Os arquivos selecionados serão removidos permanentemente após uma nova validação. Eles não irão para a Lixeira.' : recommendation.consequence}</p></details></div>
                    {finding.kind === 'file' && <button className="secondary inspect-button" type="button" onClick={() => void inspectFile({ path: finding.path, known: { name: finding.name, logicalBytes: finding.logicalBytes, category: finding.category, classificationEvidence: finding.classificationEvidence, classificationConfidence: finding.confidence, modifiedAt: finding.modifiedAt, storageTarget: selectedPath ?? undefined } })}>Inspecionar</button>}
                    {!executable && <p className="protected-note">Somente informativo — este item não pode entrar na limpeza.</p>}
                  </article>;
                })}</div>
              </section>
            ))}
            {!cleanupConfirmation && !cleaning && !cleanupReport && <section className="selection-dock" aria-label="Seleção para limpeza"><div><strong>{selectedRecommendations.length} selecionado{selectedRecommendations.length === 1 ? '' : 's'}</strong><span>Somente itens reconhecidos de baixo risco podem ser selecionados.</span></div><button type="button" disabled={selectedRecommendations.length === 0} onClick={simulate}>Revisar limpeza</button></section>}
            {simulation && !cleanupConfirmation && !cleaning && !cleanupReport && <SimulationPanel plan={simulation} onBack={() => setSimulation(null)} onContinue={() => void prepareCleanup()} />}
            {cleanupConfirmation && <ConfirmationPanel confirmation={cleanupConfirmation} onCancel={() => setCleanupConfirmation(null)} onConfirm={() => void confirmCleanup()} />}
            {cleaning && cleanupProgress && <ExecutionPanel progress={cleanupProgress} onCancel={() => void window.ncl.cancelCleanup()} />}
            {cleanupReport && <CleanupResult report={cleanupReport} showDetails={showReportDetails} onToggleDetails={() => setShowReportDetails((value) => !value)} onFinish={() => { resetCleanupFlow(); setPage('overview'); }} />}
            {cleanupError && <p className="inline-error" role="alert">{cleanupError}</p>}
          </section>
        )}

        {page === 'history' && <Placeholder eyebrow="HISTÓRICO" title="Seu histórico ficará aqui." text="Este marco prepara a experiência, sem criar armazenamento persistente complexo. Relatórios da sessão atual continuam disponíveis até você concluir o fluxo." icon="history" />}
        {page === 'cloud' && <Placeholder eyebrow="CLOUD · EM BREVE" title="Armazenamento em nuvem, no futuro." text="Nenhuma conexão, sincronização ou migração foi implementada. O NEXACT Storage permanece local neste marco." icon="cloud" />}
      </main>
      {(inspecting || inspection || inspectionError) && <FileInspectorPanel inspection={inspection} loading={inspecting} error={inspectionError} openedAt={inspectionStartedAt} onClose={() => { inspectionController?.abort(); setInspectionController(null); setInspection(null); setInspectionError(null); setInspecting(false); }} />}
    </div>
  );
}

function LocationView({ diagnosis, selectedPath, onExplore, onInspect }: { diagnosis: ReturnType<typeof createDiagnosis>; selectedPath: string | null; onExplore: (path: string) => Promise<void>; onInspect: (request: FileInspectionRequest) => Promise<void> }) {
  return <div><div className="content-heading"><div><p className="eyebrow">EXPLORADOR</p><h2>Por localização</h2></div>{diagnosis.breadcrumbs.length > 1 && <button className="secondary compact" type="button" onClick={() => void onExplore(diagnosis.breadcrumbs.at(-2)?.path ?? selectedPath ?? '')}>Voltar</button>}</div>
    <nav className="breadcrumbs" aria-label="Caminho do armazenamento">{diagnosis.breadcrumbs.map((crumb, index) => <span key={crumb.path}>{index > 0 && <b>›</b>}<button type="button" onClick={() => void onExplore(crumb.path)}>{crumb.name}</button></span>)}</nav>
    {diagnosis.hotspots.length === 0 ? <p className="empty-state">Nenhum item analisado neste nível.</p> : <ol className="storage-list">{diagnosis.hotspots.map((point, index) => <li key={point.path}><span className="rank">{String(index + 1).padStart(2, '0')}</span><div className="storage-item"><strong>{point.name}</strong><small>{point.kind === 'folder' ? 'Pasta' : 'Arquivo'} · {point.files.toLocaleString('pt-BR')} arquivos</small></div><span className="mini-track" aria-hidden="true"><i style={{ width: `${point.percentage === 'unknown' ? 0 : point.percentage}%` }} /></span><b>{formatBytes(point.logicalBytes)}{point.percentage === 'unknown' ? '' : <small>{point.percentage.toLocaleString('pt-BR')}%</small>}</b>{point.kind === 'folder' ? <button className="text-button" type="button" onClick={() => void onExplore(point.path)}>Abrir</button> : <button className="text-button" type="button" onClick={() => void onInspect({ path: point.path, known: { name: point.name, logicalBytes: point.logicalBytes, occupiedBytes: point.occupiedBytes, availability: point.availability, storageTarget: selectedPath ?? undefined } })}>Inspecionar</button>}</li>)}</ol>}
  </div>;
}

function CategoryView({ analysis, activeCategory, onSelect, onInspect, storageTarget }: { analysis: DirectoryAggregation['analysis']; activeCategory: NonNullable<DirectoryAggregation['analysis']>['categories'][number] | null; onSelect: (category: StorageCategory) => void; onInspect: (request: FileInspectionRequest) => Promise<void>; storageTarget: string | null }) {
  if (!analysis) return <p className="empty-state">A análise de conteúdo ainda não está disponível para este nível.</p>;
  return <div><div className="content-heading"><div><p className="eyebrow">CONTEÚDO</p><h2>Categorias</h2><p>{formatBytes(analysis.logicalBytes)} em {analysis.files.toLocaleString('pt-BR')} arquivos</p></div></div>
    {analysis.completeness === 'PARTIAL' && <p className="partial-note">Resultado parcial: percentuais incompletos foram omitidos.</p>}
    <div className="category-grid">{analysis.categories.filter((item) => item.logicalBytes > 0 || item.category === 'OTHER').map((item) => <button key={item.category} className={activeCategory?.category === item.category ? 'selected' : ''} type="button" onClick={() => onSelect(item.category)}><span>{categoryLabels[item.category]}<small>{item.files.toLocaleString('pt-BR')} arquivos</small></span><strong>{formatBytes(item.logicalBytes)}<small>{item.percentage === 'unknown' ? 'Parcial' : `${item.percentage.toLocaleString('pt-BR')}%`}</small></strong></button>)}</div>
    {activeCategory && <section className="detail-list"><h3>Maiores itens em {categoryLabels[activeCategory.category]}</h3>{activeCategory.largestFiles.length === 0 ? <p>Nenhum item individual disponível.</p> : <ul>{activeCategory.largestFiles.map((file) => <li key={file.path}><span title={file.path}>{file.name}</span><strong>{formatBytes(file.logicalBytes)}</strong><button className="text-button" type="button" onClick={() => void onInspect({ path: file.path, known: { name: file.name, logicalBytes: file.logicalBytes, category: file.category, classificationEvidence: file.evidence, classificationConfidence: file.confidence, modifiedAt: file.modifiedAt, createdAt: file.createdAt, storageTarget: storageTarget ?? undefined } })}>Inspecionar</button></li>)}</ul>}</section>}
  </div>;
}

function LargeFilesView({ analysis, threshold, onThreshold, onInspect, storageTarget }: { analysis: DirectoryAggregation['analysis']; threshold: number; onThreshold: (value: number) => void; onInspect: (request: FileInspectionRequest) => Promise<void>; storageTarget: string | null }) {
  if (!analysis) return <p className="empty-state">Arquivos grandes ainda não estão disponíveis para este nível.</p>;
  const visible = analysis.largeFiles.filter((file) => file.logicalBytes >= threshold);
  return <div><div className="content-heading"><div><p className="eyebrow">CONTEÚDO</p><h2>Arquivos grandes</h2><p>Tamanho não significa descarte. Use esta visão para entender e organizar.</p></div></div><div className="filter-row" role="group" aria-label="Tamanho mínimo">{[100, 500, 1024, 5120].map((mb) => <button key={mb} type="button" className={threshold === mb * 1024 ** 2 ? 'active' : ''} onClick={() => onThreshold(mb * 1024 ** 2)}>Acima de {mb >= 1024 ? `${mb / 1024} GB` : `${mb} MB`}</button>)}</div><ul className="simple-list">{visible.map((file) => <li key={file.path}><span><strong>{file.name}</strong><small title={file.path}>{file.path}</small></span><b>{formatBytes(file.logicalBytes)}</b><button className="secondary compact" type="button" onClick={() => void onInspect({ path: file.path, known: { name: file.name, logicalBytes: file.logicalBytes, category: file.category, classificationEvidence: file.evidence, classificationConfidence: file.confidence, modifiedAt: file.modifiedAt, createdAt: file.createdAt, storageTarget: storageTarget ?? undefined } })}>Inspecionar</button></li>)}</ul>{visible.length === 0 && <p className="empty-state">Nenhum arquivo acima deste limite.</p>}</div>;
}

function ExtensionsView({ analysis }: { analysis: DirectoryAggregation['analysis'] }) {
  if (!analysis) return <p className="empty-state">Extensões ainda não estão disponíveis para este nível.</p>;
  return <div><div className="content-heading"><div><p className="eyebrow">CONTEÚDO</p><h2>Extensões</h2><p>{analysis.extensionCount.toLocaleString('pt-BR')} extensões identificadas.</p></div></div><div className="extension-columns"><section><h3>Por espaço</h3><ol>{analysis.extensionsByBytes.slice(0, 12).map((item) => <li key={item.extension ?? 'none'}><span>{item.extension ? `.${item.extension}` : 'Sem extensão'}</span><strong>{formatBytes(item.logicalBytes)}</strong></li>)}</ol></section><section><h3>Por quantidade</h3><ol>{analysis.extensionsByCount.slice(0, 12).map((item) => <li key={item.extension ?? 'none'}><span>{item.extension ? `.${item.extension}` : 'Sem extensão'}</span><strong>{item.files.toLocaleString('pt-BR')}</strong></li>)}</ol></section></div></div>;
}

function SimulationPanel({ plan, onBack, onContinue }: { plan: SimulationPlan; onBack: () => void; onContinue: () => void }) {
  return <section className="flow-panel simulation-panel" aria-label="Revisar limpeza"><span className="step-label">ETAPA 1 DE 2</span><h2>Revisar limpeza</h2><div className="flow-summary"><strong>{plan.items.length.toLocaleString('pt-BR')} itens</strong><b>{formatKnownBytes(plan.potentialReclaimableBytes)} estimados</b></div><ul className="check-list"><li><Icon name="check" />Somente temporários e caches conhecidos de baixo risco</li><li><Icon name="check" />Nenhum documento pessoal será removido</li><li><Icon name="check" />Arquivos alterados serão ignorados na revalidação</li></ul><div className="notice neutral"><strong>Nenhuma alteração foi realizada.</strong><span>A simulação apenas prepara a revisão.</span></div>{(plan.protectedItems.length > 0 || plan.skippedItems.length > 0) && <p>{plan.protectedItems.length} protegidos · {plan.skippedItems.length} ignorados.</p>}<div className="flow-actions"><button className="secondary" type="button" onClick={onBack}>Voltar</button><button type="button" onClick={onContinue}>Simular e continuar</button></div></section>;
}

function ConfirmationPanel({ confirmation, onCancel, onConfirm }: { confirmation: CleanupConfirmationSummary; onCancel: () => void; onConfirm: () => void }) {
  return <section className="flow-panel confirmation-panel" aria-label="Confirmar limpeza"><span className="step-label">ETAPA 2 DE 2</span><h2>Confirmar limpeza</h2><div className="flow-summary"><strong>{confirmation.readyItems.length.toLocaleString('pt-BR')} arquivos</strong><b>Até {formatBytes(confirmation.estimatedReclaimableBytes)} estimados</b></div><div className="notice destructive"><strong>Exclusão permanente</strong><span>Esses arquivos serão removidos com o método DELETE e não serão enviados para a Lixeira.</span></div><p>Arquivos que mudaram desde a análise serão ignorados. Alterados: {confirmation.skippedItems.filter((item) => item.state === 'STALE').length}; outros ignorados: {confirmation.skippedItems.filter((item) => item.state !== 'STALE').length}.</p>{!confirmation.executionEnabled && <div className="notice disabled"><strong>Execução desabilitada</strong><span>A análise, as recomendações e a simulação continuam disponíveis. A limpeza foi desativada nesta instalação.</span></div>}<div className="flow-actions"><button className="secondary" type="button" onClick={onCancel}>Cancelar</button><button className="danger" type="button" disabled={!confirmation.executionEnabled || confirmation.readyItems.length === 0} onClick={onConfirm}>Excluir arquivos</button></div></section>;
}

function ExecutionPanel({ progress, onCancel }: { progress: CleanupProgress; onCancel: () => void }) {
  const processed = progress.completed + progress.skipped + progress.failed;
  return <section className="flow-panel execution-panel" aria-live="assertive"><span className="step-label">EM ANDAMENTO</span><h2>Limpando armazenamento</h2><div className="progress-track" role="progressbar" aria-valuemin={0} aria-valuemax={progress.total} aria-valuenow={processed}><span style={{ width: `${progress.total ? processed / progress.total * 100 : 0}%` }} /></div><div className="execution-stats"><span><strong>{progress.completed}</strong> concluídos</span><span><strong>{progress.skipped}</strong> ignorados</span><span><strong>{progress.failed}</strong> falharam</span></div><p className="current-path" title={progress.currentPath ?? ''}>{progress.currentPath ?? 'Preparando próximo item…'}</p><button className="secondary" type="button" onClick={onCancel}>Cancelar</button><p className="caption">O cancelamento impede o início de novos itens. Não há rollback dos já concluídos.</p></section>;
}

const itemReason = (item: CleanupItemReport) => item.errorCode === 'EBUSY' ? 'Arquivo em uso — ignorado.' : item.errorCode === 'EACCES' || item.errorCode === 'EPERM' ? 'Permissão insuficiente — nenhuma alteração realizada.' : item.state === 'STALE' ? 'O arquivo mudou desde a análise — ignorado por segurança.' : item.reason;
function CleanupResult({ report, showDetails, onToggleDetails, onFinish }: { report: CleanupReport; showDetails: boolean; onToggleDetails: () => void; onFinish: () => void }) {
  const title = report.status === 'CANCELLED' ? 'Limpeza cancelada' : report.status === 'PARTIAL' ? 'Limpeza concluída parcialmente' : 'Limpeza concluída';
  return <section className="flow-panel result-panel" aria-label="Resultado da limpeza"><div className="success-icon"><Icon name="check" /></div><h2>{title}</h2><p>{report.completedItems.toLocaleString('pt-BR')} arquivos removidos</p><div className="result-grid"><div><span>Estimado</span><strong>{formatBytes(report.estimatedReclaimableBytes)}</strong></div><div><span>Tamanho lógico removido</span><strong>{formatBytes(report.actualLogicalBytesRemoved)}</strong></div><div><span>Variação observada no espaço livre</span><strong>{formatKnownBytes(report.observedFreeBytesDelta)}</strong></div><div><span>Ignorados / falhas</span><strong>{report.skippedItems} / {report.failedItems}</strong></div></div><p className="caption">A variação física pode diferir do tamanho lógico por atividade do sistema e características do volume.</p><div className="flow-actions"><button className="secondary" type="button" onClick={onToggleDetails}>{showDetails ? 'Ocultar detalhes' : 'Ver detalhes'}</button><button type="button" onClick={onFinish}>Concluir</button></div>{showDetails && <div className="report-details"><p>Auditoria local registrada em <span title={report.auditLogPath}>arquivo protegido da aplicação</span>.</p><ul>{report.items.map((item) => <li key={`${item.path}-${item.state}`}><span title={item.path}>{item.path}</span><strong>{itemReason(item)}</strong></li>)}</ul></div>}</section>;
}

function Placeholder({ eyebrow, title, text, icon }: { eyebrow: string; title: string; text: string; icon: 'history' | 'cloud' }) {
  return <section className="page placeholder-page"><div className="placeholder-icon"><Icon name={icon} /></div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p>{text}</p></section>;
}
