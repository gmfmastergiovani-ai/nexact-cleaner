import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const port = process.env.NCL_SMOKE_PORT ?? '9351';
const outputDirectory = path.resolve('docs/evidence/ncl-05');
await mkdir(outputDirectory, { recursive: true });
const pages = await fetch(`http://127.0.0.1:${port}/json/list`).then((response) => response.json());
const page = pages.find((candidate) => candidate.type === 'page' && candidate.title === 'NEXACT Storage');
if (!page) throw new Error('NEXACT Storage page was not found');
const socket = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { socket.addEventListener('open', resolve, { once: true }); socket.addEventListener('error', reject, { once: true }); });

let commandId = 0;
const pending = new Map();
socket.addEventListener('message', (event) => {
  const message = JSON.parse(event.data);
  const callback = pending.get(message.id);
  if (callback) { pending.delete(message.id); callback(message); }
});
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const id = ++commandId;
  const timeout = setTimeout(() => { pending.delete(id); reject(new Error(`${method} timed out`)); }, 60_000);
  pending.set(id, (message) => { clearTimeout(timeout); if (message.error) reject(new Error(message.error.message)); else resolve(message.result); });
  socket.send(JSON.stringify({ id, method, params }));
});
const evaluate = async (expression) => {
  const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? 'Evaluation failed');
  return result.result.value;
};
const resize = (width, height, deviceScaleFactor = 1) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor, mobile: false });
const capture = async (name, width, height, scale = 1) => {
  await resize(width, height, scale);
  await new Promise((resolve) => setTimeout(resolve, 250));
  const { data } = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  const file = path.join(outputDirectory, `${name}.png`);
  await writeFile(file, Buffer.from(data, 'base64'));
  const dimensions = await evaluate('({width: document.documentElement.clientWidth, height: document.documentElement.clientHeight, scrollWidth: document.documentElement.scrollWidth, scrollHeight: document.documentElement.scrollHeight})');
  return { name, requested: `${width}x${height}@${scale}`, file, dimensions };
};
const step = async (label, expression) => {
  const started = performance.now();
  const value = await evaluate(expression);
  return { label, elapsedMs: Number((performance.now() - started).toFixed(2)), value };
};

await send('Page.enable');
const evidence = [];
evidence.push(await capture('01-overview-1280x720', 1280, 720));
evidence.push(await capture('02-overview-1366x768-scale125', 1366, 768, 1.25));
evidence.push(await capture('03-overview-1920x1080', 1920, 1080));

const timings = [];
timings.push(await step('app-ready-and-volumes', `(() => ({ready: document.readyState, volumes: document.querySelectorAll('.volume-card').length, navigationMs: performance.getEntriesByType('navigation')[0]?.duration ?? null}))()`));
timings.push(await step('scan-start', `(() => { const button = [...document.querySelectorAll('button')].find((item) => item.textContent.trim() === 'Analisar uma pasta'); if (!button) throw new Error('Analyze button missing'); button.click(); return true; })()`));
timings.push(await step('first-insight-and-completion', `(async () => { const started = performance.now(); while (!document.body.innerText.toLocaleLowerCase().includes('análise concluída')) { if (performance.now() - started > 15000) throw new Error('Scan timeout: ' + document.body.innerText.slice(0, 600)); await new Promise((resolve) => setTimeout(resolve, 25)); } return {elapsedMs: performance.now() - started, text: document.querySelector('.result-status')?.textContent}; })()`));
evidence.push(await capture('04-storage-location-1366x768', 1366, 768));
timings.push(await step('switch-categories', `(() => { [...document.querySelectorAll('button')].find((item) => item.textContent.trim() === 'Categorias')?.click(); return true; })()`));
evidence.push(await capture('05-content-categories-1366x768', 1366, 768));
timings.push(await step('switch-large-files', `(() => { [...document.querySelectorAll('button')].find((item) => item.textContent.trim() === 'Arquivos grandes')?.click(); return true; })()`));
evidence.push(await capture('06-large-files-1280x720', 1280, 720));
timings.push(await step('open-optimization', `(() => { [...document.querySelectorAll('button')].find((item) => item.textContent.trim() === 'Ver otimizações')?.click(); return true; })()`));
evidence.push(await capture('07-optimization-1366x768', 1366, 768));
timings.push(await step('generate-simulation', `(() => { const checkbox = [...document.querySelectorAll('input[type=checkbox]')].find((item) => !item.disabled); if (!checkbox) throw new Error('Executable recommendation missing'); checkbox.click(); [...document.querySelectorAll('button')].find((item) => item.textContent.trim() === 'Revisar limpeza')?.click(); return true; })()`));
await evaluate(`document.querySelector('.simulation-panel')?.scrollIntoView({block: 'start'})`);
evidence.push(await capture('08-simulation-1366x768', 1366, 768));
timings.push(await step('prepare-confirmation', `(async () => { [...document.querySelectorAll('button')].find((item) => item.textContent.trim() === 'Simular e continuar')?.click(); const started = performance.now(); while (!document.body.innerText.toLocaleLowerCase().includes('exclusão permanente')) { if (performance.now() - started > 30000) throw new Error('Confirmation timeout'); await new Promise((resolve) => setTimeout(resolve, 25)); } return performance.now() - started; })()`));
await evaluate(`document.querySelector('.confirmation-panel')?.scrollIntoView({block: 'start'})`);
evidence.push(await capture('09-delete-confirmation-1366x768', 1366, 768));

const safety = await evaluate(`(() => ({
  branding: document.body.innerText.includes('NEXACT') && document.body.innerText.includes('Storage'),
  permanentDeleteVisible: document.body.innerText.includes('método DELETE') && document.body.innerText.includes('não serão enviados para a Lixeira'),
  changedFilesVisible: document.body.innerText.includes('Arquivos que mudaram desde a análise serão ignorados'),
  destructiveButtonEnabled: ![...document.querySelectorAll('button')].find((item) => item.textContent.trim() === 'Excluir arquivos')?.disabled,
  horizontalOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
  focusedTag: document.activeElement?.tagName,
}))()`);
socket.close();
console.log(JSON.stringify({ evidence, timings, safety }, null, 2));
