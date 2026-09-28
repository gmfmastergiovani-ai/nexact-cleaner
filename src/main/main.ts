import { app, BrowserWindow, dialog, ipcMain } from 'electron';
import { Worker } from 'node:worker_threads';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ScanProgress, ScanResult } from '../shared/contracts.js';
import { WindowsVolumeProvider } from '../storage/volumes/windows-volume-provider.js';

const currentDirectory = path.dirname(fileURLToPath(import.meta.url));
let mainWindow: BrowserWindow | null = null;
let activeScan: { worker: Worker; cancellationFlag: Int32Array } | null = null;
const volumeProvider = new WindowsVolumeProvider();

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
    title: 'NEXACT Cleaner',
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

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
