const port = process.env.NCL_SMOKE_PORT ?? '9360';
const deadline = Date.now() + 20_000;
let page;
while (Date.now() < deadline && !page) {
  try {
    const pages = await fetch(`http://127.0.0.1:${port}/json/list`).then((response) => response.json());
    page = pages.find((candidate) => candidate.type === 'page' && candidate.title === 'NEXACT Storage');
  } catch {
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}
if (!page) throw new Error('NEXACT Storage page was not found');
const socket = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  socket.addEventListener('open', resolve, { once: true });
  socket.addEventListener('error', reject, { once: true });
});
await new Promise((resolve) => {
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.id === 1) resolve();
  });
  socket.send(JSON.stringify({
    id: 1,
    method: 'Runtime.evaluate',
    params: { expression: `window.ncl.startScan('C:\\\\'); 'started'`, returnByValue: true },
  }));
});
socket.close();
console.log(JSON.stringify({ started: true, target: 'C:\\' }));
