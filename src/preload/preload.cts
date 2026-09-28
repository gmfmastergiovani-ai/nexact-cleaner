import { contextBridge, ipcRenderer } from 'electron';
import type { NclApi, ScanProgress, ScanResult } from '../shared/contracts.js';

const api: NclApi = {
  listVolumes: () => ipcRenderer.invoke('ncl:list-volumes') as ReturnType<NclApi['listVolumes']>,
  selectFolder: () => ipcRenderer.invoke('ncl:select-folder') as Promise<string | null>,
  startScan: (rootPath: string) => ipcRenderer.invoke('ncl:start-scan', rootPath) as Promise<ScanResult>,
  cancelScan: () => ipcRenderer.invoke('ncl:cancel-scan') as Promise<boolean>,
  onScanProgress: (listener: (progress: ScanProgress) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, progress: ScanProgress) => listener(progress);
    ipcRenderer.on('ncl:scan-progress', handler);
    return () => ipcRenderer.removeListener('ncl:scan-progress', handler);
  },
};

contextBridge.exposeInMainWorld('ncl', api);
