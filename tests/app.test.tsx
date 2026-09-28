import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/renderer/App';

describe('NCL shell', () => {
  beforeEach(() => {
    window.ncl = {
      selectFolder: vi.fn().mockResolvedValue('C:\\Demo'),
      startScan: vi.fn().mockResolvedValue({
        rootPath: 'C:\\Demo',
        metrics: { files: 1, folders: 1, logicalBytes: 42, durationMs: 10, errors: 0 },
        criticalPoints: [{ name: 'Data', path: 'C:\\Demo\\Data', kind: 'folder', logicalBytes: 42, occupiedBytes: 'unknown' }],
        errors: [], cancelled: false,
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
    expect(screen.getByText('Somente análise. Nenhum arquivo foi alterado ou removido.')).toBeInTheDocument();
  });
});
