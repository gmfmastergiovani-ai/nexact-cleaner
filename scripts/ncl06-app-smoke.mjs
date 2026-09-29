const port = process.env.NCL_SMOKE_PORT ?? '9361';
const scanPath = process.env.NCL_SMOKE_PATH;
if (!scanPath) throw new Error('NCL_SMOKE_PATH is required');

const deadline = Date.now() + 20_000;
let pages;
while (Date.now() < deadline) {
  try {
    pages = await fetch(`http://127.0.0.1:${port}/json/list`).then((response) => response.json());
    if (pages.some((candidate) => candidate.type === 'page' && candidate.title === 'NEXACT Storage')) break;
  } catch {
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}
const page = pages?.find((candidate) => candidate.type === 'page' && candidate.title === 'NEXACT Storage');
if (!page) throw new Error('NEXACT Storage page was not found');

const socket = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  socket.addEventListener('open', resolve, { once: true });
  socket.addEventListener('error', reject, { once: true });
});
const expression = `(async () => {
  const volumes = await window.ncl.listVolumes();
  const result = await window.ncl.startScan(${JSON.stringify(scanPath)});
  return {
    title: document.title,
    appLabelVisible: document.body.innerText.includes('NEXACT Storage'),
    apiAvailable: typeof window.ncl?.startScan === 'function' && typeof window.ncl?.cancelScan === 'function',
    volumes: volumes.map((volume) => ({ mountPoint: volume.mountPoint, metrics: volume.metrics })),
    scan: { status: result.status, complete: result.complete, metrics: result.metrics },
  };
})()`;
const response = await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('Packaged app smoke timed out')), 60_000);
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.id !== 1) return;
    clearTimeout(timer);
    resolve(message);
  });
  socket.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } }));
});
socket.close();
if (response.result?.exceptionDetails) throw new Error(response.result.exceptionDetails.exception?.description ?? 'Packaged app smoke failed');
console.log(JSON.stringify(response.result.result.value, null, 2));
