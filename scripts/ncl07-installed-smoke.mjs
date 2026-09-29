import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const port = process.env.NCL_SMOKE_PORT ?? '9371';
const mode = process.argv[2] ?? 'full';
const outputDirectory = path.resolve('docs/evidence/ncl-07');
await mkdir(outputDirectory, { recursive: true });

const deadline = Date.now() + 30_000;
let pages = [];
while (Date.now() < deadline) {
  try {
    pages = await fetch(`http://127.0.0.1:${port}/json/list`).then((response) => response.json());
    if (pages.some((candidate) => candidate.type === 'page' && candidate.title === 'NEXACT Storage')) break;
  } catch {
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}
const page = pages.find((candidate) => candidate.type === 'page' && candidate.title === 'NEXACT Storage');
if (!page) throw new Error('Installed NEXACT Storage page was not found');

const socket = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  socket.addEventListener('open', resolve, { once: true });
  socket.addEventListener('error', reject, { once: true });
});
let commandId = 0;
const pending = new Map();
socket.addEventListener('message', (event) => {
  const message = JSON.parse(event.data);
  const callback = pending.get(message.id);
  if (callback) { pending.delete(message.id); callback(message); }
});
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const id = ++commandId;
  const timer = setTimeout(() => { pending.delete(id); reject(new Error(`${method} timed out`)); }, 60_000);
  pending.set(id, (message) => {
    clearTimeout(timer);
    if (message.error) reject(new Error(message.error.message)); else resolve(message.result);
  });
  socket.send(JSON.stringify({ id, method, params }));
});
const evaluate = async (expression) => {
  const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? 'Evaluation failed');
  return result.result.value;
};
const screenshot = async (name) => {
  await send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  const capture = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  const file = path.join(outputDirectory, `${name}.png`);
  await writeFile(file, Buffer.from(capture.data, 'base64'));
  return file;
};

await send('Page.enable');
const identity = await evaluate(`(async () => ({
  title: document.title,
  product: document.body.innerText.includes('NEXACT') && document.body.innerText.includes('Storage'),
  version: document.body.innerText.includes('0.1.0 · Early Access'),
  privacy: document.body.innerText.includes('Sem telemetria'),
  volumes: (await window.ncl.listVolumes()).length,
  api: typeof window.ncl?.startScan === 'function' && typeof window.ncl?.prepareCleanup === 'function',
}))()`);
if (!identity.product || !identity.version || !identity.privacy || !identity.api || identity.volumes < 1) {
  throw new Error(`Installed identity/volume gate failed: ${JSON.stringify(identity)}`);
}

if (mode === 'reopen') {
  const evidence = await screenshot('03-installed-reopen');
  socket.close();
  console.log(JSON.stringify({ mode, identity, evidence }, null, 2));
} else {
  await evaluate(`(() => {
    const button = [...document.querySelectorAll('button')].find((item) => item.textContent.trim() === 'Analisar uma pasta');
    if (!button) throw new Error('Analyze button missing');
    button.click();
  })()`);
  const scan = await evaluate(`(async () => {
    const started = performance.now();
    while (!document.body.innerText.toLocaleLowerCase().includes('análise concluída')) {
      if (performance.now() - started > 30_000) throw new Error('Installed scan timed out: ' + document.body.innerText.slice(0, 1_000));
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
    const hotspot = document.querySelector('.insight-card strong')?.textContent ?? null;
    const explore = [...document.querySelectorAll('button')].find((item) => item.textContent.trim() === 'Abrir');
    if (explore) {
      explore.click();
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
    return { hotspot, explored: Boolean(explore), text: document.querySelector('.result-status')?.textContent };
  })()`);
  const scanEvidence = await screenshot('01-installed-analysis');
  const flow = await evaluate(`(async () => {
    const click = async (label) => {
      const button = [...document.querySelectorAll('button')].find((item) => item.textContent.trim() === label);
      if (!button) throw new Error(label + ' button missing');
      button.click();
      await new Promise((resolve) => setTimeout(resolve, 100));
    };
    await click('Categorias');
    const categoriesVisible = Boolean(document.querySelector('.category-grid'));
    await click('Arquivos grandes');
    const largeFilesVisible = document.querySelector('.content-heading h2')?.textContent === 'Arquivos grandes';
    await click('Extensões');
    const extensionsVisible = Boolean(document.querySelector('.extension-columns'));
    await click('Ver otimizações');
    const optimizationVisible = document.body.innerText.includes('Otimização com contexto.');
    const checkbox = [...document.querySelectorAll('input[type=checkbox]')].find((item) => !item.disabled);
    if (!checkbox) throw new Error('No allowlisted LOW fixture was available: ' + document.body.innerText.slice(0, 1_000));
    checkbox.click();
    await click('Revisar limpeza');
    const simulationVisible = document.body.innerText.includes('Nenhuma alteração foi realizada.');
    await click('Simular e continuar');
    const started = performance.now();
    while (!document.querySelector('.confirmation-panel')) {
      if (performance.now() - started > 10_000) throw new Error('Kill-switch confirmation state was not rendered');
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
    return {
      categoriesVisible,
      largeFilesVisible,
      extensionsVisible,
      optimizationVisible,
      simulationVisible,
      killSwitchClosed: document.body.innerText.includes('Execução desabilitada') && Boolean([...document.querySelectorAll('button')].find((item) => item.textContent.trim() === 'Excluir arquivos')?.disabled),
      destructiveActionStarted: document.body.innerText.includes('Executando limpeza'),
    };
  })()`);
  if (Object.entries(flow).some(([key, value]) => key !== 'destructiveActionStarted' && !value) || flow.destructiveActionStarted) {
    throw new Error(`Installed flow gate failed: ${JSON.stringify(flow)}`);
  }
  const simulationEvidence = await screenshot('02-installed-simulation-kill-switch');
  socket.close();
  console.log(JSON.stringify({ mode, identity, scan, flow, evidence: [scanEvidence, simulationEvidence] }, null, 2));
}
