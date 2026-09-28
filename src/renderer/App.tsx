import { useEffect, useMemo, useState } from 'react';
import type { ScanProgress, ScanResult, VolumeInfo } from '../shared/contracts';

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

export function App() {
  const [state, setState] = useState<ViewState>('idle');
  const [volumes, setVolumes] = useState<VolumeInfo[]>([]);
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [exploredPath, setExploredPath] = useState<string | null>(null);
  const [progress, setProgress] = useState<ScanProgress | null>(null);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => window.ncl.onScanProgress(setProgress), []);
  useEffect(() => {
    void window.ncl.listVolumes().then(setVolumes).catch(() => setVolumes([]));
  }, []);

  const scan = async (rootPath: string) => {
    setError(null);
    setSelectedPath(rootPath);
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
      setState(scanResult.status === 'CANCELLED' ? 'cancelled' : 'complete');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
      setState('error');
    }
  };

  const chooseAndScan = async () => {
    const rootPath = await window.ncl.selectFolder();
    if (rootPath) await scan(rootPath);
  };

  const cancel = async () => {
    await window.ncl.cancelScan();
  };

  const metrics = result?.metrics ?? progress;
  const aggregation = useMemo(
    () => result?.directoryAggregations.find((item) => item.path === exploredPath),
    [result, exploredPath],
  );
  const visiblePoints = aggregation?.criticalPoints ?? result?.criticalPoints ?? [];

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
                  <button type="button" onClick={() => void scan(volume.mountPoint)}>Analisar</button>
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
              <button className="secondary" type="button" onClick={() => void cancel()}>Cancelar análise</button>
            </div>
          )}

          {(state === 'complete' || state === 'cancelled') && result && (
            <div className="results">
              <div className="results-heading">
                <div>
                  <h3>Principais pontos de consumo</h3>
                  <p>{exploredPath} · percentual dos bytes lógicos analisados neste nível</p>
                </div>
                {state === 'cancelled' && <span className="warning">Resultado parcial e incompleto</span>}
              </div>
              {exploredPath !== result.rootPath && (
                <button className="secondary compact" type="button" onClick={() => setExploredPath(result.rootPath)}>Voltar ao início</button>
              )}
              {visiblePoints.length === 0 ? (
                <p className="empty">Nenhum item analisado neste nível.</p>
              ) : (
                <ol className="points">
                  {visiblePoints.map((point, index) => {
                    const canExplore = point.kind === 'folder' && result.directoryAggregations.some((item) => item.path === point.path);
                    return (
                      <li key={point.path}>
                        <span className="rank">{index + 1}</span>
                        <span className="point-name" title={point.path}>{point.name}<small>{point.kind === 'folder' ? 'Pasta' : point.availability === 'CLOUD_ONLY' ? 'Arquivo cloud-only' : 'Arquivo'}</small></span>
                        <strong>{formatBytes(point.logicalBytes)}{point.percentage === 'unknown' ? '' : ` · ${point.percentage.toLocaleString('pt-BR')}%`}</strong>
                        {canExplore && <button className="link-button" type="button" onClick={() => setExploredPath(point.path)}>Explorar</button>}
                      </li>
                    );
                  })}
                </ol>
              )}
              <p className="safety-note">Somente análise. Nenhum arquivo foi alterado, movido, hidratado deliberadamente ou removido.</p>
              <button type="button" onClick={() => selectedPath && void scan(selectedPath)}>Analisar novamente</button>{' '}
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
