import { readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const rootFile = (relativePath: string) => path.resolve(process.cwd(), relativePath);

describe('NCL-10 public release identity', () => {
  it('pins the Windows x64 Early Access installer metadata', () => {
    const manifest = JSON.parse(readFileSync(rootFile('package.json'), 'utf8'));
    expect(manifest.version).toBe('0.2.0');
    expect(manifest.author).toBe('NEXACT');
    expect(manifest.build).toMatchObject({
      appId: 'com.nexact.storage',
      productName: 'NEXACT Storage',
      win: { icon: 'build/icon.ico', requestedExecutionLevel: 'asInvoker' },
      nsis: {
        oneClick: false,
        perMachine: false,
        allowElevation: false,
        createDesktopShortcut: 'always',
        createStartMenuShortcut: true,
        artifactName: 'NEXACT-Storage-0.2.0-Early-Access-Windows-x64.${ext}',
      },
    });
  });

  it('ships non-empty PNG and multi-resolution ICO branding assets', () => {
    expect(statSync(rootFile('build/icon.png')).size).toBeGreaterThan(10_000);
    const ico = readFileSync(rootFile('build/icon.ico'));
    expect([...ico.subarray(0, 4)]).toEqual([0, 0, 1, 0]);
    expect(ico.length).toBeGreaterThan(10_000);
  });

  it('publishes the required safety, privacy, and product wording', () => {
    const publicSurface = [
      readFileSync(rootFile('README.md'), 'utf8'),
      readFileSync(rootFile('docs/NCL-10-RELEASE-NOTES.md'), 'utf8'),
      readFileSync(rootFile('docs/NCL-PRIVACY.md'), 'utf8'),
      readFileSync(rootFile('website/dist/index.html'), 'utf8'),
    ].join('\n');
    expect(publicSurface).toContain('NEXACT Storage');
    expect(publicSurface).toMatch(/nenhuma limpeza automática/i);
    expect(publicSurface).toContain('não altera rede');
    expect(publicSurface).toContain('Cloud ainda não foi implementado');
    expect(publicSurface).toContain('Storage Advisor');
    expect(publicSurface).toContain('processamento local');
    expect(publicSurface).toContain('Diagnóstico → Prognóstico → Terapia → Método');
    expect(publicSurface).not.toContain('NEXACT Cleaner');
    expect(publicSurface).not.toMatch(/Registry Cleaner (?:incluído|disponível)|otimizador de RAM (?:incluído|disponível)/i);
  });
});
