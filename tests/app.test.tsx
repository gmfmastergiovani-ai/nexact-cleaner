import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/renderer/App';

describe('NCL shell', () => {
  beforeEach(() => {
    window.ncl = {
      listVolumes: vi.fn().mockResolvedValue([]),
      selectFolder: vi.fn().mockResolvedValue('C:\\Demo'),
      startScan: vi.fn().mockResolvedValue({
        rootPath: 'C:\\Demo',
        metrics: { files: 1, folders: 1, logicalBytes: 42, durationMs: 10, errors: 0, skipped: 0, cloudOnlyFiles: 0 },
        criticalPoints: [{ name: 'Data', path: 'C:\\Demo\\Data', kind: 'folder', logicalBytes: 42, occupiedBytes: 'unknown', availability: 'LOCAL', percentage: 100 }],
        directoryAggregations: [], errors: [], skippedItems: [],
        status: 'COMPLETED', complete: true, cancelled: false,
      }),
      cancelScan: vi.fn().mockResolvedValue(true),
      onScanProgress: vi.fn().mockReturnValue(() => undefined),
    };
  });

  it('shows Disk and keeps Cloud as a placeholder', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'Disk' })).toBeInTheDocument();
    expect(screen.getByText('Em breve')).toBeInTheDocument();
  });

  it('only scans after explicit folder selection', async () => {
    render(<App />);
    expect(window.ncl.startScan).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Selecionar pasta para análise' }));
    await waitFor(() => expect(screen.getByText('Análise concluída')).toBeInTheDocument());
    expect(window.ncl.startScan).toHaveBeenCalledWith('C:\\Demo');
    expect(screen.getByText('Somente análise. Nenhum arquivo foi alterado, movido, hidratado deliberadamente ou removido.')).toBeInTheDocument();
  });

  it('lists local volumes and scans one only after the user chooses Analyze', async () => {
    vi.mocked(window.ncl.listVolumes).mockResolvedValue([{
      id: 'windows-volume:C:', displayName: 'C: System', kind: 'VOLUME', medium: 'UNKNOWN',
      location: 'C:\\', availability: 'AVAILABLE', mountPoint: 'C:\\', filesystem: 'NTFS',
      metrics: {
        capacityBytes: 1_000, usedBytes: 750, freeBytes: 250,
        analyzedBytes: 0, reclaimableBytes: 'unknown',
      },
    }]);
    render(<App />);
    expect(await screen.findByText('C: System')).toBeInTheDocument();
    expect(window.ncl.startScan).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Analisar' }));
    await waitFor(() => expect(window.ncl.startScan).toHaveBeenCalledWith('C:\\'));
  });

  it('labels cancelled scans as partial and incomplete', async () => {
    vi.mocked(window.ncl.startScan).mockResolvedValue({
      rootPath: 'C:\\Demo',
      metrics: { files: 50, folders: 5, logicalBytes: 500, durationMs: 20, errors: 0, skipped: 0, cloudOnlyFiles: 0 },
      criticalPoints: [], directoryAggregations: [], errors: [], skippedItems: [],
      status: 'CANCELLED', complete: false, cancelled: true,
    });
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Selecionar pasta para análise' }));
    expect(await screen.findByText('Análise cancelada')).toBeInTheDocument();
    expect(screen.getByText('Resultado parcial e incompleto')).toBeInTheDocument();
  });

  it('drills down with breadcrumbs and reuses a known aggregation', async () => {
    vi.mocked(window.ncl.startScan).mockResolvedValue({
      rootPath: 'C:\\Demo',
      metrics: { files: 2, folders: 2, logicalBytes: 100, durationMs: 10, errors: 0, skipped: 0, cloudOnlyFiles: 0 },
      criticalPoints: [{ name: 'Data', path: 'C:\\Demo\\Data', kind: 'folder', logicalBytes: 100, occupiedBytes: 'unknown', availability: 'LOCAL', percentage: 100, files: 2, folders: 1, complete: true }],
      directoryAggregations: [{
        path: 'C:\\Demo\\Data', analyzedBytes: 100, complete: true,
        criticalPoints: [{ name: 'archive.vhdx', path: 'C:\\Demo\\Data\\archive.vhdx', kind: 'file', logicalBytes: 75, occupiedBytes: 'unknown', availability: 'LOCAL', percentage: 75, files: 1, folders: 0, complete: true }],
      }],
      errors: [], skippedItems: [], status: 'COMPLETED', complete: true, cancelled: false,
    });
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Selecionar pasta para análise' }));
    await screen.findByText('Análise concluída');
    fireEvent.click(screen.getByRole('button', { name: 'Explorar' }));
    expect(await screen.findByText('archive.vhdx')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Caminho do diagnóstico' })).toHaveTextContent('Demo › Data');
    expect(window.ncl.startScan).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Reanálises evitadas nesta sessão: 1/)).toBeInTheDocument();
  });

  it('scans a drill-down target only when its aggregation is not known', async () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Selecionar pasta para análise' }));
    await screen.findByText('Análise concluída');
    fireEvent.click(screen.getByRole('button', { name: 'Explorar' }));
    await waitFor(() => expect(window.ncl.startScan).toHaveBeenNthCalledWith(2, 'C:\\Demo\\Data'));
  });
});
