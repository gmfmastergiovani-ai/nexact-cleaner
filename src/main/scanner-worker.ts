import { parentPort } from 'node:worker_threads';
import { DiskScanner } from '../disk/scanner/disk-scanner.js';

if (!parentPort) throw new Error('Scanner worker must run in a worker thread');

const controller = new AbortController();
parentPort.on('message', (message: { type: 'start' | 'cancel'; rootPath?: string }) => {
  if (message.type === 'cancel') {
    controller.abort();
    return;
  }

  if (message.type === 'start' && message.rootPath) {
    const scanner = new DiskScanner();
    void scanner
      .scan(message.rootPath, {
        signal: controller.signal,
        onProgress: (value) => parentPort?.postMessage({ type: 'progress', value }),
      })
      .then((value) => parentPort?.postMessage({ type: 'result', value }))
      .catch((error: unknown) =>
        parentPort?.postMessage({
          type: 'error',
          value: error instanceof Error ? error.message : String(error),
        }),
      );
  }
});
