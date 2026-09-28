import { useEffect, useState } from 'react';
import type { ScanProgress, ScanResult } from '../shared/contracts';

type ViewState = 'idle' | 'scanning' | 'complete' | 'error';

const formatBytes = (bytes: number) => {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** index).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} ${units[index]}`;
};

const formatDuration = (milliseconds: number) =>
  milliseconds < 1000 ? `${milliseconds} ms` : `${(milliseconds / 1000).toFixed(1)} s`;

export function App() {
  const [state, setState] = useState<ViewState>('idle');
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [progress, setProgress] = useState<ScanProgress | null>(null);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => window.ncl.onScanProgress(setProgress), []);

  const chooseAndScan = async () => {
    setError(null);
    const rootPath = await window.ncl.selectFolder();
    if (!rootPath) return;
    setSelectedPath(rootPath);
    setResult(null);
    setProgress({
      rootPath,
      phase: 'scanning',
      files: 0,
      folders: 0,
      logicalBytes: 0,
      errors: 0,
      durationMs: 0,
    });
    setState('scanning');
    try {
      const scanResult = await window.ncl.startScan(rootPath);
      setResult(scanResult);
      setState('complete');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
      setState('error');
    }
  };

  const cancel = async () => {
    await window.ncl.cancelScan();
  };

  const metrics = result?.metrics ?? progress;

  return (
    <main className="shell">
      <header className="brand">
        <div className="brand-mark" aria-hidden="true">N</div>
        <div>
          <p className="eyebrow">NEXACT</p>
          <h1>Cleaner</h1>
        </div>
        <span className="local-badge">Processamento local</span>
      </header>

      {state === 'idle' && (
        <section className="hero">
          <p className="eyebrow">ARMAZENAMENTO</p>
          <h2>Entenda o que ocupa seu disco.</h2>
          <p className="subtitle">Analise uma pasta escolhida por você. Nada é removido e nenhum caminho sai do seu computador.</p>
          <div className="module-grid">
            <article className="module-card active">
              <span className="module-icon">◫</span>
              <div><h3>Disk</h3><p>Análise de armazenamento local</p></div>
              <button type="button" onClick={chooseAndScan}>Selecionar pasta para análise</button>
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
          <p className="eyebrow">DISK · ANÁLISE LOCAL</p>
          <h2>{state === 'scanning' ? 'Analisando…' : state === 'complete' ? 'Análise concluída' : 'Não foi possível concluir'}</h2>
          <p className="path" title={selectedPath ?? ''}>{selectedPath}</p>

          {metrics && (
            <div className="metrics">
              <div><span>Arquivos</span><strong>{metrics.files.toLocaleString('pt-BR')}</strong></div>
              <div><span>Pastas</span><strong>{metrics.folders.toLocaleString('pt-BR')}</strong></div>
              <div><span>Espaço analisado</span><strong>{formatBytes(metrics.logicalBytes)}</strong></div>
              <div><span>Tempo</span><strong>{formatDuration(metrics.durationMs)}</strong></div>
            </div>
          )}

          {state === 'scanning' && (
            <div className="scan-status">
              <div className="scan-line"><span /><span /><span /></div>
              <p>Leitura incremental em processo dedicado. A interface continua disponível.</p>
              <button className="secondary" type="button" onClick={cancel}>Cancelar análise</button>
            </div>
          )}

          {state === 'complete' && result && (
            <div className="results">
              <div className="results-heading">
                <div><h3>Principais pontos de consumo</h3><p>Filhos imediatos ordenados por tamanho lógico</p></div>
                {result.metrics.errors > 0 && <span className="warning">{result.metrics.errors} item(ns) inacessível(is)</span>}
              </div>
              {result.criticalPoints.length === 0 ? (
                <p className="empty">Esta pasta está vazia.</p>
              ) : (
                <ol className="points">
                  {result.criticalPoints.map((point, index) => (
                    <li key={point.path}>
                      <span className="rank">{index + 1}</span>
                      <span className="point-name" title={point.path}>{point.name}<small>{point.kind === 'folder' ? 'Pasta' : 'Arquivo'}</small></span>
                      <strong>{formatBytes(point.logicalBytes)}</strong>
                    </li>
                  ))}
                </ol>
              )}
              <p className="safety-note">Somente análise. Nenhum arquivo foi alterado ou removido.</p>
              <button type="button" onClick={chooseAndScan}>Analisar outra pasta</button>
            </div>
          )}

          {state === 'error' && (
            <div className="error"><p>{error}</p><button type="button" onClick={chooseAndScan}>Tentar outra pasta</button></div>
          )}
        </section>
      )}
    </main>
  );
}
