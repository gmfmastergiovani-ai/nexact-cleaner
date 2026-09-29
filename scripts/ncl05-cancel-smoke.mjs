import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const port = process.env.NCL_SMOKE_PORT ?? '9356';
const pages = await fetch(`http://127.0.0.1:${port}/json/list`).then((response) => response.json());
const page = pages.find((candidate) => candidate.type === 'page' && candidate.title === 'NEXACT Storage');
if (!page) throw new Error('NEXACT Storage page was not found');
const socket = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { socket.addEventListener('open', resolve, { once: true }); socket.addEventListener('error', reject, { once: true }); });
let id = 0;
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const current = ++id;
  const timer = setTimeout(() => reject(new Error(`${method} timed out`)), 30_000);
  const listener = (event) => { const message = JSON.parse(event.data); if (message.id !== current) return; socket.removeEventListener('message', listener); clearTimeout(timer); if (message.error) reject(new Error(message.error.message)); else resolve(message.result); };
  socket.addEventListener('message', listener); socket.send(JSON.stringify({ id: current, method, params }));
});
const result = await send('Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression: `(async () => {
  const button = (label) => [...document.querySelectorAll('button')].find((item) => item.textContent.trim() === label);
  button('Analisar uma pasta')?.click();
  const start = performance.now();
  while (!button('Cancelar')) { if (performance.now() - start > 5000) throw new Error('Cancel button missing'); await new Promise((resolve) => setTimeout(resolve, 5)); }
  button('Cancelar').click();
  while (!document.body.innerText.toLocaleLowerCase().includes('resultado parcial')) { if (performance.now() - start > 20000) throw new Error('Partial result missing: ' + document.body.innerText.slice(0, 300)); await new Promise((resolve) => setTimeout(resolve, 20)); }
  return {elapsedMs: performance.now() - start, partial: true, text: document.querySelector('.result-hero')?.innerText};
})()` });
if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? 'Cancellation smoke failed');
await mkdir(path.resolve('docs/evidence/ncl-05'), { recursive: true });
const screenshot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
await writeFile(path.resolve('docs/evidence/ncl-05/11-partial-cancelled-1280x720.png'), Buffer.from(screenshot.data, 'base64'));
socket.close();
console.log(JSON.stringify(result.result.value, null, 2));
