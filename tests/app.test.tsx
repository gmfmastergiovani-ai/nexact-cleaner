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
      prepareCleanup: vi.fn().mockRejectedValue(new Error('Cleanup not configured in this test')),
      executeCleanup: vi.fn().mockRejectedValue(new Error('Cleanup not configured in this test')),
      cancelCleanup: vi.fn().mockResolvedValue(false),
      onCleanupProgress: vi.fn().mockReturnValue(() => undefined),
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
    expect(screen.getByText(/Análise e simulação são read-only/)).toBeInTheDocument();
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

  it('switches from location to content without rescanning and shows analyzer views', async () => {
    vi.mocked(window.ncl.startScan).mockResolvedValue({
      rootPath: 'C:\\Demo',
      metrics: { files: 3, folders: 1, logicalBytes: 800_000_000, durationMs: 10, errors: 0, skipped: 0, cloudOnlyFiles: 0 },
      criticalPoints: [], directoryAggregations: [], errors: [], skippedItems: [],
      status: 'COMPLETED', complete: true, cancelled: false,
      analysis: {
        targetPath: 'C:\\Demo', logicalBytes: 800_000_000, files: 3, completeness: 'COMPLETE', timeToFirstAnalysisMs: 2, extensionCount: 3,
        categories: [
          { category: 'DEVELOPMENT', logicalBytes: 600_000_000, files: 1, percentage: 75, largestFiles: [{ name: 'bundle.js', path: 'C:\\Demo\\dist\\bundle.js', logicalBytes: 600_000_000, extension: 'js', category: 'DEVELOPMENT', context: 'dist', evidence: 'KNOWN_DEVELOPMENT_PATH', confidence: 'HIGH', modifiedAt: null, createdAt: null }] },
          { category: 'DOCUMENTS', logicalBytes: 100_000_000, files: 1, percentage: 12.5, largestFiles: [] },
          { category: 'OTHER', logicalBytes: 100_000_000, files: 1, percentage: 12.5, largestFiles: [] },
        ],
        extensionsByBytes: [{ extension: 'js', logicalBytes: 600_000_000, files: 1 }, { extension: 'pdf', logicalBytes: 100_000_000, files: 1 }, { extension: null, logicalBytes: 100_000_000, files: 1 }],
        extensionsByCount: [{ extension: 'js', logicalBytes: 600_000_000, files: 1 }, { extension: 'pdf', logicalBytes: 100_000_000, files: 1 }, { extension: null, logicalBytes: 100_000_000, files: 1 }],
        largeFiles: [{ name: 'bundle.js', path: 'C:\\Demo\\dist\\bundle.js', logicalBytes: 600_000_000, extension: 'js', category: 'DEVELOPMENT', context: 'dist', evidence: 'KNOWN_DEVELOPMENT_PATH', confidence: 'HIGH', modifiedAt: null, createdAt: null }],
        developmentContexts: [{ context: 'build/dist', logicalBytes: 600_000_000, files: 1 }],
      },
    });
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Selecionar pasta para análise' }));
    await screen.findByText('Análise concluída');
    fireEvent.click(screen.getByRole('button', { name: 'Conteúdo' }));
    expect(screen.getByText('Por conteúdo')).toBeInTheDocument();
    expect(screen.getByText('Desenvolvimento')).toBeInTheDocument();
    expect(screen.getByText('Arquivos grandes')).toBeInTheDocument();
    expect(screen.getByText('Por espaço')).toBeInTheDocument();
    expect(screen.getByText('Por quantidade')).toBeInTheDocument();
    expect(screen.getAllByText('Sem extensão')).toHaveLength(2);
    expect(screen.getByText(/Grande, temporário, cache ou desenvolvimento não significa descartável/)).toBeInTheDocument();
    expect(window.ncl.startScan).toHaveBeenCalledTimes(1);
  });

  it('shows conservative recommendations and creates only a preview simulation', async () => {
    vi.mocked(window.ncl.selectFolder).mockResolvedValue('C:\\Work');
    vi.mocked(window.ncl.startScan).mockResolvedValue({
      rootPath: 'C:\\Work',
      metrics: { files: 10, folders: 2, logicalBytes: 1_000, durationMs: 10, errors: 0, skipped: 0, cloudOnlyFiles: 0 },
      criticalPoints: [
        { name: 'node_modules', path: 'C:\\Work\\node_modules', kind: 'folder', logicalBytes: 800, occupiedBytes: 'unknown', availability: 'LOCAL', percentage: 80, files: 9, folders: 1, complete: true },
        { name: 'dist', path: 'C:\\Work\\dist', kind: 'folder', logicalBytes: 200, occupiedBytes: 'unknown', availability: 'LOCAL', percentage: 20, files: 1, folders: 1, complete: true },
      ],
      directoryAggregations: [], errors: [], skippedItems: [], status: 'COMPLETED', complete: true, cancelled: false,
    });
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Selecionar pasta para análise' }));
    await screen.findByText('Análise concluída');
    fireEvent.click(screen.getByRole('button', { name: 'Otimização' }));
    expect(screen.getByText('Recriável')).toBeInTheDocument();
    expect(screen.getByText('Evidência insuficiente')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /excluir|remover|limpar agora/i })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Selecionar node_modules' }));
    fireEvent.click(screen.getByRole('button', { name: 'Gerar simulação' }));
    expect(screen.getByText('Plano de simulação')).toBeInTheDocument();
    expect(screen.getByText('PREVIEW_ONLY')).toBeInTheDocument();
    expect(screen.getByText(/Nenhuma ação foi realizada/)).toBeInTheDocument();
    vi.mocked(window.ncl.prepareCleanup).mockImplementation(async (plan) => ({
      confirmationId: 'confirmation-disabled', simulationId: plan.id, targetPath: plan.targetPath,
      createdAt: '2026-09-28T00:00:00.000Z', expiresAt: '2026-09-28T00:05:00.000Z', executionEnabled: false,
      readyItems: [], skippedItems: [], estimatedReclaimableBytes: 0,
      consequence: 'DELETE permanente somente para allowlist.',
    }));
    fireEvent.click(screen.getByRole('button', { name: 'Revalidar para limpeza' }));
    expect(await screen.findByText('Pronto para limpar')).toBeInTheDocument();
    expect(screen.getByText(/kill switch global/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Confirmar limpeza permanente' })).toBeDisabled();
    expect(window.ncl.startScan).toHaveBeenCalledTimes(1);
  });

  it('requires explicit confirmation and renders the verified cleanup report', async () => {
    vi.mocked(window.ncl.selectFolder).mockResolvedValue('C:\\Work');
    vi.mocked(window.ncl.startScan).mockResolvedValue({
      rootPath: 'C:\\Work', metrics: { files: 1, folders: 1, logicalBytes: 100, durationMs: 1, errors: 0, skipped: 0, cloudOnlyFiles: 0 },
      criticalPoints: [{ name: '.npm-cache', path: 'C:\\Work\\.npm-cache', kind: 'folder', logicalBytes: 100, occupiedBytes: 'unknown', availability: 'LOCAL', percentage: 100, files: 1, folders: 1, complete: true }],
      directoryAggregations: [], errors: [], skippedItems: [], status: 'COMPLETED', complete: true, cancelled: false,
    });
    vi.mocked(window.ncl.prepareCleanup).mockImplementation(async (plan) => ({
      confirmationId: 'confirmation-ready', simulationId: plan.id, targetPath: plan.targetPath,
      createdAt: '2026-09-28T00:00:00.000Z', expiresAt: '2026-09-28T00:05:00.000Z', executionEnabled: true,
      readyItems: [{ simulationItem: plan.items[0], state: 'READY', removalMethod: 'DELETE', currentIdentity: 'identity' }],
      skippedItems: [], estimatedReclaimableBytes: 100, consequence: 'DELETE permanente somente para allowlist.',
    }));
    vi.mocked(window.ncl.executeCleanup).mockResolvedValue({
      operationId: 'operation', simulationId: 'simulation', targetPath: 'C:\\Work', status: 'COMPLETED',
      startedAt: '2026-09-28T00:00:00.000Z', completedAt: '2026-09-28T00:00:01.000Z',
      estimatedReclaimableBytes: 100, actualLogicalBytesRemoved: 100,
      freeBytesBefore: 1_000, freeBytesAfter: 1_100, observedFreeBytesDelta: 100,
      completedItems: 1, skippedItems: 0, failedItems: 0, cancelledItems: 0, items: [], auditLogPath: 'audit.jsonl',
    });
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Selecionar pasta para análise' }));
    await screen.findByText('Análise concluída');
    fireEvent.click(screen.getByRole('button', { name: 'Otimização' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Selecionar .npm-cache' }));
    fireEvent.click(screen.getByRole('button', { name: 'Gerar simulação' }));
    expect(window.ncl.executeCleanup).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Revalidar para limpeza' }));
    await screen.findByText('Pronto para limpar');
    expect(window.ncl.executeCleanup).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar limpeza permanente' }));
    expect(await screen.findByText('Limpeza concluída')).toBeInTheDocument();
    expect(screen.getByText(/removido e verificado/)).toBeInTheDocument();
    expect(window.ncl.executeCleanup).toHaveBeenCalledWith('confirmation-ready');
  });
});
