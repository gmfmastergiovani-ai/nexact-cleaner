import { useEffect, useMemo, useState } from 'react';
import { createDiagnosis } from '../disk/critical-point-finder';
import type { DirectoryAggregation, HotspotCriticality, ScanProgress, ScanResult, VolumeInfo } from '../shared/contracts';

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

export function App() {
  const [state, setState] = useState<ViewState>('idle');
  const [volumes, setVolumes] = useState<VolumeInfo[]>([]);
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [exploredPath, setExploredPath] = useState<string | null>(null);
  const [aggregations, setAggregations] = useState<DirectoryAggregation[]>([]);
  const [rescansAvoided, setRescansAvoided] = useState(0);
  const [progress, setProgress] = useState<ScanProgress | null>(null);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => window.ncl.onScanProgress(setProgress), []);
  useEffect(() => {
    void window.ncl.listVolumes().then(setVolumes).catch(() => setVolumes([]));
  }, []);

  const scan = async (rootPath: string, resetSession = true) => {
    setError(null);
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

  const explore = async (targetPath: string) => {
    if (aggregations.some((item) => samePath(item.path, targetPath))) {
      setRescansAvoided((count) => count + 1);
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
                  <h3>Pontos de maior consumo</h3>
                  <p>{diagnosis.targetPath}</p>
                </div>
                {diagnosis.completeness === 'PARTIAL' && <span className="warning">Análise parcial<small>Resultado parcial e incompleto</small></span>}
              </div>
              <nav className="breadcrumbs" aria-label="Caminho do diagnóstico">
                {diagnosis.breadcrumbs.map((crumb, index) => (
                  <span key={crumb.path}>{index > 0 && ' › '}<button type="button" onClick={() => void explore(crumb.path)}>{crumb.name}</button></span>
                ))}
              </nav>
              {diagnosis.breadcrumbs.length > 1 && (
                <div className="navigation-actions">
                  <button className="secondary compact" type="button" onClick={() => void explore(diagnosis.breadcrumbs.at(-2)?.path ?? selectedPath ?? '')}>Voltar</button>
                  <button className="secondary compact" type="button" onClick={() => selectedPath && void explore(selectedPath)}>Retornar ao target inicial</button>
                </div>
              )}
              {diagnosis.hotspots.length === 0 ? (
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
              )}
              {diagnosis.principal && diagnosis.completeness === 'COMPLETE' && (
                <aside className="principal-insight"><span>Principal concentração encontrada</span><strong>{diagnosis.principal.path}</strong><p>{formatBytes(diagnosis.principal.logicalBytes)}{diagnosis.principal.percentage === 'unknown' ? '' : ` · ${diagnosis.principal.percentage.toLocaleString('pt-BR')}% do armazenamento analisado neste nível.`}</p></aside>
              )}
              <p className="session-stats">Reanálises evitadas nesta sessão: {rescansAvoided.toLocaleString('pt-BR')}</p>
              <p className="safety-note">Somente análise. Nenhum arquivo foi alterado, movido, hidratado deliberadamente ou removido.</p>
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
