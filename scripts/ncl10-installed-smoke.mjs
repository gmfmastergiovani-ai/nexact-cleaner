import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const port = process.env.NCL_SMOKE_PORT ?? '9380';
const outputDirectory = path.resolve('docs/evidence/ncl-10');
const publicAssets = path.resolve('website/dist/assets');
await mkdir(outputDirectory, { recursive: true });
await mkdir(publicAssets, { recursive: true });

const deadline = Date.now() + 30_000;
let pages = [];
while (Date.now() < deadline) {
  try {
    pages = await fetch(`http://127.0.0.1:${port}/json/list`).then((response) => response.json());
    if (pages.some((candidate) => candidate.type === 'page' && candidate.title === 'NEXACT Storage')) break;
  } catch { /* application is still starting */ }
  await new Promise((resolve) => setTimeout(resolve, 100));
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
  const timer = setTimeout(() => { pending.delete(id); reject(new Error(`${method} timed out`)); }, 120_000);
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
const screenshot = async (evidenceName, publicName) => {
  /* eslint-disable no-useless-escape -- the browser receives these regexes after template parsing */
  await evaluate(`(() => {
    window.__nclRedactions = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      window.__nclRedactions.push([node, node.nodeValue]);
      node.nodeValue = node.nodeValue
        .replace(/C:\\\\Users\\\\[^\\\\\s]+/gi, 'C:\\\\Demo')
        .replace(/C:\\\\Users\\\\[^\\\\]+\\\\OneDrive\\\\Documentos\\\\ChatGPT\\\\NEXACT Cleaner - NCL\\\\\.tmp\\\\ncl10-fixture/gi, 'C:\\\\Demo\\\\Storage');
    }
  })()`);
  /* eslint-enable no-useless-escape */
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  const capture = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  const bytes = Buffer.from(capture.data, 'base64');
  const evidence = path.join(outputDirectory, `${evidenceName}.png`);
  await writeFile(evidence, bytes);
  if (publicName) await writeFile(path.join(publicAssets, publicName), bytes);
  await evaluate(`(() => {
    for (const [node, value] of window.__nclRedactions ?? []) node.nodeValue = value;
    delete window.__nclRedactions;
  })()`);
  return evidence;
};

await send('Page.enable');
await evaluate(`localStorage.removeItem('ncl.ai-advisor-consent.v1')`);
console.error('ncl10-smoke: identity');
const identity = await evaluate(`(async () => ({
  title: document.title,
  product: document.body.innerText.includes('NEXACT') && document.body.innerText.includes('Storage'),
  version: document.body.innerText.includes('0.2.0 · Early Access'),
  privacy: document.body.innerText.includes('Sem telemetria'),
  volumes: (await window.ncl.listVolumes()).length,
  api: ['startScan', 'inspectFile', 'askAdvisor', 'prepareCleanup'].every((name) => typeof window.ncl?.[name] === 'function'),
}))()`);
if (!identity.product || !identity.version || !identity.privacy || !identity.api || identity.volumes < 1) {
  throw new Error(`Installed identity/volume gate failed: ${JSON.stringify(identity)}`);
}
const dashboardEvidence = await screenshot('01-installed-dashboard', 'storage-dashboard.png');

console.error('ncl10-smoke: scan');
await evaluate(`(() => {
  const button = [...document.querySelectorAll('button')].find((item) => item.textContent.trim() === 'Analisar uma pasta');
  if (!button) throw new Error('Analyze button missing');
  button.click();
})()`);
await evaluate(`(async () => {
  const started = performance.now();
  while (!document.body.innerText.toLocaleLowerCase().includes('análise concluída')) {
    if (performance.now() - started > 30_000) throw new Error('Installed scan timed out');
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  const button = [...document.querySelectorAll('button')].find((item) => item.textContent.trim() === 'Arquivos grandes');
  if (!button) throw new Error('Large Files tab missing');
  button.click();
  await new Promise((resolve) => setTimeout(resolve, 100));
})()`);
const analyzer = await evaluate(`(() => ({
  visible: document.querySelector('.content-heading h2')?.textContent === 'Arquivos grandes',
  inspectable: Boolean([...document.querySelectorAll('button')].find((item) => item.textContent.trim() === 'Inspecionar')),
  systemImage: document.body.innerText.includes('system.img'),
}))()`);
if (!analyzer.visible || !analyzer.inspectable || !analyzer.systemImage) throw new Error(`Analyzer gate failed: ${JSON.stringify(analyzer)}`);
const analyzerEvidence = await screenshot('02-installed-analyzer', 'storage-analyzer.png');

console.error('ncl10-smoke: inspector');
await evaluate(`(() => {
  const button = [...document.querySelectorAll('button')].find((item) => item.textContent.trim() === 'Inspecionar');
  if (!button) throw new Error('Inspect button missing');
  button.click();
})()`);
const inspector = await evaluate(`(async () => {
  const started = performance.now();
  while (!document.querySelector('.inspector-panel')?.innerText.includes('Storage Advisor — modo local')) {
    if (performance.now() - started > 10_000) throw new Error('Inspector timed out');
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  const text = document.querySelector('.inspector-panel').innerText;
  return {
    diagnosis: text.includes('O QUE É'), prognosis: text.includes('O QUE ACONTECE SE MEXER'),
    therapy: text.includes('O QUE FAZER · TERAPIA NCL'), sources: text.includes('Fontes e evidências'),
    noExecution: text.includes('Nenhuma ação foi executada.'), advisor: text.includes('Storage Advisor — modo local'),
  };
})()`);
if (Object.values(inspector).some((value) => !value)) throw new Error(`Inspector gate failed: ${JSON.stringify(inspector)}`);

const advisor = await evaluate(`(async () => {
  const click = (label) => {
    const button = [...document.querySelectorAll('button')].find((item) => item.textContent.trim() === label);
    if (!button) throw new Error(label + ' button missing');
    button.click();
  };
  click('Conversar sobre este arquivo');
  await new Promise((resolve) => setTimeout(resolve, 50));
  const disclosure = document.body.innerText.includes('Privacidade do Storage Advisor');
  click('Continuar');
  await new Promise((resolve) => setTimeout(resolve, 50));
  click('O que acontece se remover?');
  const started = performance.now();
  while (!document.querySelector('.advisor-response')) {
    if (performance.now() - started > 10_000) throw new Error('Advisor response timed out');
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  document.querySelector('.advisor-card')?.scrollIntoView({ block: 'start' });
  const text = document.querySelector('.advisor-card').innerText;
  return { disclosure, local: text.includes('Modo local · resposta estruturada'), priority: text.includes('Therapy NCL tem prioridade'), noAction: text.includes('Nenhuma ação pode ser executada pelo Advisor.') };
})()`);
if (Object.values(advisor).some((value) => !value)) throw new Error(`Advisor gate failed: ${JSON.stringify(advisor)}`);
const inspectorEvidence = await screenshot('03-installed-inspector-advisor', 'storage-inspector.png');

console.error('ncl10-smoke: optimization');
const flow = await evaluate(`(async () => {
  [...document.querySelectorAll('button')].find((item) => item.getAttribute('aria-label') === 'Fechar File Inspector')?.click();
  await new Promise((resolve) => setTimeout(resolve, 100));
  const click = async (label) => {
    const button = [...document.querySelectorAll('button')].find((item) => item.textContent.trim() === label);
    if (!button) throw new Error(label + ' button missing');
    button.click(); await new Promise((resolve) => setTimeout(resolve, 100));
  };
  await click('Categorias'); const categoriesVisible = Boolean(document.querySelector('.category-grid'));
  await click('Extensões'); const extensionsVisible = Boolean(document.querySelector('.extension-columns'));
  await click('Ver otimizações'); const optimizationVisible = document.body.innerText.includes('Otimização com contexto.');
  const checkbox = [...document.querySelectorAll('input[type=checkbox]')].find((item) =>
    !item.disabled && item.closest('.recommendation-card')?.innerText.includes('nexact-smoke-cache.tmp'));
  if (!checkbox) throw new Error('No allowlisted LOW fixture was available');
  checkbox.click(); await click('Revisar limpeza');
  const simulationVisible = document.body.innerText.includes('Nenhuma alteração foi realizada.');
  await click('Simular e continuar');
  const started = performance.now();
  while (!document.querySelector('.confirmation-panel')) {
    if (performance.now() - started > 10_000) throw new Error('Kill-switch confirmation state was not rendered');
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  document.querySelector('.confirmation-panel')?.scrollIntoView({ block: 'start' });
  return { categoriesVisible, extensionsVisible, optimizationVisible, simulationVisible,
    killSwitchClosed: document.body.innerText.includes('Execução desabilitada') && Boolean([...document.querySelectorAll('button')].find((item) => item.textContent.trim() === 'Excluir arquivos')?.disabled),
    destructiveActionStarted: document.body.innerText.includes('Executando limpeza') };
})()`);
if (Object.entries(flow).some(([key, value]) => key !== 'destructiveActionStarted' && !value) || flow.destructiveActionStarted) {
  throw new Error(`Installed flow gate failed: ${JSON.stringify(flow)}`);
}
const optimizationEvidence = await screenshot('04-installed-optimization-simulation', 'storage-optimization.png');
socket.close();
console.log(JSON.stringify({ identity, analyzer, inspector, advisor, flow, evidence: [dashboardEvidence, analyzerEvidence, inspectorEvidence, optimizationEvidence] }, null, 2));
