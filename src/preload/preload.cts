import { contextBridge, ipcRenderer } from 'electron';
import type { CleanupProgress, FileInspectionRequest, NclApi, ScanProgress, ScanResult, SimulationPlan } from '../shared/contracts.js';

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
  prepareCleanup: (plan: SimulationPlan) => ipcRenderer.invoke('ncl:prepare-cleanup', plan) as ReturnType<NclApi['prepareCleanup']>,
  executeCleanup: (confirmationId: string) => ipcRenderer.invoke('ncl:execute-cleanup', confirmationId) as ReturnType<NclApi['executeCleanup']>,
  cancelCleanup: () => ipcRenderer.invoke('ncl:cancel-cleanup') as Promise<boolean>,
  onCleanupProgress: (listener: (progress: CleanupProgress) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, progress: CleanupProgress) => listener(progress);
    ipcRenderer.on('ncl:cleanup-progress', handler);
    return () => ipcRenderer.removeListener('ncl:cleanup-progress', handler);
  },
  inspectFile: (request: FileInspectionRequest) => ipcRenderer.invoke('ncl:inspect-file', request) as ReturnType<NclApi['inspectFile']>,
  researchOfficialKnowledge: (request) => ipcRenderer.invoke('ncl:research-official-knowledge', request) as ReturnType<NclApi['researchOfficialKnowledge']>,
  cancelOfficialResearch: () => ipcRenderer.invoke('ncl:cancel-official-research') as Promise<boolean>,
  openOfficialSource: (url) => ipcRenderer.invoke('ncl:open-official-source', url) as Promise<boolean>,
  askAdvisor: (request) => ipcRenderer.invoke('ncl:ask-advisor', request) as ReturnType<NclApi['askAdvisor']>,
};

contextBridge.exposeInMainWorld('ncl', api);
