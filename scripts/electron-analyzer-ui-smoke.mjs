const port = process.env.NCL_SMOKE_PORT ?? '9338';
const pages = await fetch(`http://127.0.0.1:${port}/json/list`).then((response) => response.json());
const page = pages.find((candidate) => candidate.type === 'page' && candidate.title === 'NEXACT Cleaner');
if (!page) throw new Error('NEXACT Cleaner page was not found');
const socket = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { socket.addEventListener('open', resolve, { once: true }); socket.addEventListener('error', reject, { once: true }); });

const expression = `(async () => {
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const button = (label) => [...document.querySelectorAll('button')].find((item) => item.textContent.trim() === label);
  const waitFor = async (predicate, timeout = 30000) => { const started = Date.now(); while (!predicate()) { if (Date.now() - started > timeout) throw new Error('UI smoke timed out'); await sleep(100); } };
  await waitFor(() => button('Selecionar pasta para análise'));
  button('Selecionar pasta para análise').click();
  await waitFor(() => document.body.innerText.includes('Análise concluída'));
  const locationText = document.body.innerText;
  button('Conteúdo').click();
  await waitFor(() => document.body.innerText.includes('Por conteúdo'));
  const contentText = document.body.innerText;
  button('500 MB').click();
  await sleep(100);
  const filteredText = document.body.innerText;
  button('Localização').click();
  await waitFor(() => document.body.innerText.includes('Pontos de maior consumo'));
  return {
    locationAvailable: locationText.includes('Pontos de maior consumo'),
    contentAvailable: contentText.includes('Análise de armazenamento') && contentText.includes('Por conteúdo'),
    categoriesVisible: ['Compactados', 'Executáveis', 'Outros', 'Documentos', 'Vídeos', 'Imagens'].every((label) => contentText.includes(label)),
    largeFilesVisible: contentText.includes('Arquivos grandes') && contentText.includes('OneDrive_2026-03-11.zip'),
    thresholdChanged: filteredText.includes('500 MB'),
    extensionsVisible: contentText.includes('Por espaço') && contentText.includes('Por quantidade') && contentText.includes('.zip'),
    safetyVisible: contentText.includes('não significa descartável') && contentText.includes('Nenhuma ação será realizada'),
    returnedToLocation: document.body.innerText.includes('Pontos de maior consumo'),
    bodyText: contentText,
  };
})()`;

const response = await new Promise((resolve, reject) => {
  const timeout = setTimeout(() => reject(new Error('Analyzer UI smoke timed out')), 45000);
  socket.addEventListener('message', (event) => { const message = JSON.parse(event.data); if (message.id !== 1) return; clearTimeout(timeout); resolve(message); });
  socket.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } }));
});
socket.close();
if (response.result?.exceptionDetails) throw new Error(response.result.exceptionDetails.exception?.description ?? 'Analyzer UI smoke failed');
console.log(JSON.stringify(response.result.result.value, null, 2));

