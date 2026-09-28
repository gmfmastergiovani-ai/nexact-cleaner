import path from 'node:path';
import { Worker } from 'node:worker_threads';

const target = path.resolve(process.argv[2] ?? '.');
const worker = new Worker(new URL('../dist-electron/main/scanner-worker.js', import.meta.url));
const cancellationFlag = new Int32Array(new SharedArrayBuffer(Int32Array.BYTES_PER_ELEMENT));
const result = await new Promise((resolve, reject) => {
  const timeout = setTimeout(() => reject(new Error('Worker cancellation timed out')), 30_000);
  let cancellationSent = false;
  worker.on('message', (message) => {
    if (message.type === 'progress' && !cancellationSent) {
      cancellationSent = true;
      Atomics.store(cancellationFlag, 0, 1);
    }
    if (message.type === 'result') {
      clearTimeout(timeout);
      resolve(message.value);
    }
    if (message.type === 'error') {
      clearTimeout(timeout);
      reject(new Error(message.value));
    }
  });
  worker.on('error', reject);
  worker.postMessage({ type: 'start', rootPath: target, cancellationBuffer: cancellationFlag.buffer });
});
await worker.terminate();
if (result.status !== 'CANCELLED' || result.complete !== false) {
  throw new Error(`Expected a partial CANCELLED result, received ${result.status}`);
}
console.log(JSON.stringify({
  target,
  status: result.status,
  complete: result.complete,
  metrics: result.metrics,
}, null, 2));
