import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const port = process.env.NCL_SMOKE_PORT ?? '9354';
const pages = await fetch(`http://127.0.0.1:${port}/json/list`).then((response) => response.json());
const page = pages.find((candidate) => candidate.type === 'page' && candidate.title === 'NEXACT Storage');
if (!page) throw new Error('NEXACT Storage page was not found');
const socket = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { socket.addEventListener('open', resolve, { once: true }); socket.addEventListener('error', reject, { once: true }); });
let id = 0;
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const current = ++id;
  const timeout = setTimeout(() => reject(new Error(`${method} timed out`)), 30_000);
  const listener = (event) => {
    const message = JSON.parse(event.data);
    if (message.id !== current) return;
    socket.removeEventListener('message', listener); clearTimeout(timeout);
    if (message.error) reject(new Error(message.error.message)); else resolve(message.result);
  };
  socket.addEventListener('message', listener);
  socket.send(JSON.stringify({ id: current, method, params }));
});
const evaluate = async (expression) => {
  const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? 'Evaluation failed');
  return result.result.value;
};

const result = await evaluate(`(async () => {
  const body = document.body.innerText;
  const confirm = [...document.querySelectorAll('button')].find((item) => item.textContent.trim() === 'Excluir arquivos');
  if (!confirm || confirm.disabled) throw new Error('Destructive confirmation is not explicitly available');
  if (!body.includes('ui-smoke.tmp') || !body.includes('6 KB') || !body.toLocaleLowerCase().includes('exclusão permanente') || !body.includes('método DELETE')) throw new Error('Controlled fixture confirmation mismatch');
  confirm.click();
  const started = performance.now();
  while (!document.body.innerText.toLocaleLowerCase().includes('limpeza concluída')) {
    if (performance.now() - started > 20000) throw new Error('Cleanup report timeout');
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  document.querySelector('.result-panel')?.scrollIntoView({block: 'start'});
  await new Promise((resolve) => setTimeout(resolve, 200));
  return {elapsedMs: performance.now() - started, text: document.querySelector('.result-panel')?.innerText};
})()`);
await mkdir(path.resolve('docs/evidence/ncl-05'), { recursive: true });
const screenshot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
await writeFile(path.resolve('docs/evidence/ncl-05/10-cleanup-result-1366x768.png'), Buffer.from(screenshot.data, 'base64'));
socket.close();
console.log(JSON.stringify(result, null, 2));
