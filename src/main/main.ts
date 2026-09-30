import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron';
import { Worker } from 'node:worker_threads';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AdvisorAskRequest, FileInspectionRequest, OfficialResearchRequest, ScanProgress, ScanResult, SimulationPlan } from '../shared/contracts.js';
import { SafeCleanupExecutor } from '../storage/cleanup/safe-cleanup-executor.js';
import { WindowsVolumeProvider } from '../storage/volumes/windows-volume-provider.js';
import { FileInspector } from '../storage/inspection/file-inspector.js';
import { RecognitionEngine } from '../storage/recognition/recognition-engine.js';
import { PrognosisTherapyEngine } from '../storage/therapy/prognosis-therapy-engine.js';
import { officialKnowledgeLibrary } from '../storage/official-knowledge/official-knowledge-library.js';
import { OfficialResearchClient, safeOfficialSourceUrl } from '../storage/official-knowledge/official-research-client.js';
import { AIAdvisorService } from '../storage/advisor/ai-advisor-service.js';
import { LocalReferenceAdvisorProvider, UnavailableAdvisorProvider } from '../storage/advisor/ai-advisor-provider.js';

const currentDirectory = path.dirname(fileURLToPath(import.meta.url));
let mainWindow: BrowserWindow | null = null;
let activeScan: { worker: Worker; cancellationFlag: Int32Array } | null = null;
let cleanupExecutor: SafeCleanupExecutor | null = null;
const volumeProvider = new WindowsVolumeProvider();
const fileInspector = new FileInspector();
const recognitionEngine = new RecognitionEngine();
const prognosisTherapyEngine = new PrognosisTherapyEngine();
const officialResearchClient = new OfficialResearchClient();
const advisorProvider = process.env.NCL_ADVISOR_PROVIDER === 'disabled'
  ? new UnavailableAdvisorProvider()
  : new LocalReferenceAdvisorProvider();
const advisorService = new AIAdvisorService(advisorProvider);

// Deterministic smoke-test hooks for restricted CI/desktop sandboxes.
if (process.env.NCL_USER_DATA_PATH) app.setPath('userData', path.resolve(process.env.NCL_USER_DATA_PATH));
if (process.env.NCL_DISABLE_HARDWARE_ACCELERATION === '1') {
  app.disableHardwareAcceleration();
  app.commandLine.appendSwitch('disable-gpu');
  app.commandLine.appendSwitch('disable-software-rasterizer');
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1040,
    height: 720,
    minWidth: 760,
    minHeight: 560,
    backgroundColor: '#08111f',
    title: 'NEXACT Storage',
    webPreferences: {
      preload: path.join(currentDirectory, '../preload/preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  const developmentUrl = process.env.ELECTRON_RENDERER_URL;
  if (developmentUrl) void mainWindow.loadURL(developmentUrl);
  else void mainWindow.loadFile(path.join(currentDirectory, '../../dist/index.html'));
}

ipcMain.handle('ncl:select-folder', async () => {
  if (process.env.NCL_SMOKE_FOLDER) return path.resolve(process.env.NCL_SMOKE_FOLDER);
  if (!mainWindow) return null;
  const selection = await dialog.showOpenDialog(mainWindow, {
    title: 'Selecionar pasta para análise',
    properties: ['openDirectory'],
  });
  return selection.canceled ? null : selection.filePaths[0];
});

ipcMain.handle('ncl:list-volumes', () => volumeProvider.list());
ipcMain.handle('ncl:inspect-file', async (_event, request: FileInspectionRequest) => {
  const inspection = await fileInspector.inspect(request);
  const withRecognition = { ...inspection, recognition: recognitionEngine.recognize(inspection) };
  const officialKnowledge = withRecognition.recognition.knowledgeId === 'unknown'
    ? undefined
    : officialKnowledgeLibrary.get(withRecognition.recognition.knowledgeId);
  const withOfficialKnowledge = { ...withRecognition, officialKnowledge };
  return { ...withOfficialKnowledge, guidance: prognosisTherapyEngine.evaluate(withOfficialKnowledge) };
});

ipcMain.handle('ncl:research-official-knowledge', (_event, request: OfficialResearchRequest) => officialResearchClient.research(request));
ipcMain.handle('ncl:cancel-official-research', () => officialResearchClient.cancel());
ipcMain.handle('ncl:open-official-source', async (_event, value: string) => {
  const url = safeOfficialSourceUrl(value);
  const curated = url && officialKnowledgeLibrary.list().some((entry) => entry.sources.some((source) => source.url === url));
  if (!url || !curated) return false;
  await shell.openExternal(url);
  return true;
});
ipcMain.handle('ncl:ask-advisor', (_event, request: AdvisorAskRequest) => advisorService.ask(request));

ipcMain.handle('ncl:start-scan', async (_event, rootPath: string): Promise<ScanResult> => {
  if (activeScan) throw new Error('A scan is already running');

  return new Promise<ScanResult>((resolve, reject) => {
    const worker = new Worker(path.join(currentDirectory, 'scanner-worker.js'));
    const cancellationFlag = new Int32Array(new SharedArrayBuffer(Int32Array.BYTES_PER_ELEMENT));
    activeScan = { worker, cancellationFlag };

    const finish = () => {
      if (activeScan?.worker === worker) activeScan = null;
      void worker.terminate();
    };

    worker.on('message', (message: { type: string; value: ScanProgress | ScanResult | string }) => {
      if (message.type === 'progress') {
        mainWindow?.webContents.send('ncl:scan-progress', message.value);
      } else if (message.type === 'result') {
        finish();
        resolve(message.value as ScanResult);
      } else if (message.type === 'error') {
        finish();
        reject(new Error(String(message.value)));
      }
    });
    worker.once('error', (error) => {
      finish();
      reject(error);
    });
    worker.postMessage({ type: 'start', rootPath, cancellationBuffer: cancellationFlag.buffer });
  });
});

ipcMain.handle('ncl:cancel-scan', () => {
  if (!activeScan) return false;
  Atomics.store(activeScan.cancellationFlag, 0, 1);
  return true;
});

ipcMain.handle('ncl:prepare-cleanup', (_event, plan: SimulationPlan) => {
  if (!cleanupExecutor) throw new Error('Cleanup executor is not initialized');
  return cleanupExecutor.prepare(plan);
});

ipcMain.handle('ncl:execute-cleanup', (_event, confirmationId: string) => {
  if (!cleanupExecutor) throw new Error('Cleanup executor is not initialized');
  return cleanupExecutor.execute(confirmationId);
});

ipcMain.handle('ncl:cancel-cleanup', () => cleanupExecutor?.cancel() ?? false);

app.whenReady().then(() => {
  cleanupExecutor = new SafeCleanupExecutor({
    auditDirectory: path.join(app.getPath('userData'), 'cleanup-audit'),
    applicationRoot: path.dirname(process.execPath),
    repositoryRoot: process.cwd(),
    protectedRoots: (process.env.NCL_PROTECTED_ROOTS ?? '').split(path.delimiter).filter(Boolean),
    onProgress: (progress) => mainWindow?.webContents.send('ncl:cleanup-progress', progress),
  });
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
