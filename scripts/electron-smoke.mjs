const port = process.env.NCL_SMOKE_PORT ?? '9335';
const scanPath = process.env.NCL_SMOKE_PATH;
if (!scanPath) throw new Error('NCL_SMOKE_PATH is required');

const pages = await fetch(`http://127.0.0.1:${port}/json/list`).then((response) => response.json());
const page = pages.find((candidate) => candidate.type === 'page' && candidate.title === 'NEXACT Cleaner');
if (!page) throw new Error('NEXACT Cleaner page was not found');

const socket = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  socket.addEventListener('open', resolve, { once: true });
  socket.addEventListener('error', reject, { once: true });
});

const expression = `(async () => {
  const apiAvailable = typeof window.ncl?.startScan === 'function' && typeof window.ncl?.selectFolder === 'function' && typeof window.ncl?.listVolumes === 'function';
  const volumes = await window.ncl.listVolumes();
  if (await window.ncl.cancelScan()) {
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  const result = await window.ncl.startScan(${JSON.stringify(scanPath)});
  return {
    title: document.title,
    bodyText: document.body.innerText,
    apiAvailable,
    volumes,
    result
  };
})()`;

const response = await new Promise((resolve, reject) => {
  const timeout = setTimeout(() => reject(new Error('Smoke evaluation timed out')), 30_000);
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.id !== 1) return;
    clearTimeout(timeout);
    resolve(message);
  });
  socket.send(JSON.stringify({
    id: 1,
    method: 'Runtime.evaluate',
    params: { expression, awaitPromise: true, returnByValue: true },
  }));
});

socket.close();
if (response.result?.exceptionDetails) {
  throw new Error(response.result.exceptionDetails.exception?.description ?? 'Smoke evaluation failed');
}
console.log(JSON.stringify(response.result.result.value, null, 2));
