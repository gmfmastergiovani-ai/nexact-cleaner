import { parentPort } from 'node:worker_threads';
import { DiskScanner } from '../disk/scanner/disk-scanner.js';

if (!parentPort) throw new Error('Scanner worker must run in a worker thread');

parentPort.on('message', (message: {
  type: 'start';
  rootPath?: string;
  cancellationBuffer?: SharedArrayBuffer;
}) => {
  if (message.type === 'start' && message.rootPath && message.cancellationBuffer) {
    const cancellationFlag = new Int32Array(message.cancellationBuffer);
    const scanner = new DiskScanner();
    void scanner
      .scan(message.rootPath, {
        isCancelled: () => Atomics.load(cancellationFlag, 0) === 1,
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
