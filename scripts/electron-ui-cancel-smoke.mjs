const port = process.env.NCL_SMOKE_PORT ?? '9336';
const pages = await fetch(`http://127.0.0.1:${port}/json/list`).then((response) => response.json());
const page = pages.find((candidate) => candidate.type === 'page' && candidate.title === 'NEXACT Cleaner');
if (!page) throw new Error('NEXACT Cleaner page was not found');

const socket = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  socket.addEventListener('open', resolve, { once: true });
  socket.addEventListener('error', reject, { once: true });
});

await new Promise((resolve) => {
  const handler = (event) => {
    const message = JSON.parse(event.data);
    if (message.id !== 0) return;
    socket.removeEventListener('message', handler);
    resolve();
  };
  socket.addEventListener('message', handler);
  socket.send(JSON.stringify({ id: 0, method: 'Page.reload' }));
});
await new Promise((resolve) => setTimeout(resolve, 750));

const expression = `(async () => {
  const waitForText = async (text, timeoutMs = 30000) => {
    const startedAt = Date.now();
    while (!document.body.innerText.includes(text)) {
      if (Date.now() - startedAt > timeoutMs) throw new Error('Timed out waiting for: ' + text);
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  };
  let analyze;
  const analyzeStartedAt = Date.now();
  while (!analyze && Date.now() - analyzeStartedAt < 10000) {
    analyze = [...document.querySelectorAll('button')].find((button) => button.textContent?.trim() === 'Analisar');
    if (!analyze) await new Promise((resolve) => setTimeout(resolve, 100));
  }
  if (!analyze) throw new Error('Volume Analyze button was not found');
  analyze.click();
  await waitForText('Analisando');
  const responsiveWhileScanning = document.body.innerText.includes('Cancelar análise');
  const cancel = [...document.querySelectorAll('button')].find((button) => button.textContent?.trim() === 'Cancelar análise');
  if (!cancel) throw new Error('Cancel button was not found');
  await new Promise((resolve) => setTimeout(resolve, 750));
  cancel.click();
  await waitForText('Análise cancelada');
  const content = [...document.querySelectorAll('button')].find((button) => button.textContent?.trim() === 'Conteúdo');
  content?.click();
  await new Promise((resolve) => setTimeout(resolve, 100));
  return {
    responsiveWhileScanning,
    cancelledVisible: document.body.innerText.includes('Resultado parcial e incompleto'),
    contentPartialVisible: document.body.innerText.includes('Análise de conteúdo parcial') && !document.body.innerText.includes('%'),
    bodyText: document.body.innerText,
  };
})()`;

const response = await new Promise((resolve, reject) => {
  const timeout = setTimeout(() => reject(new Error('UI cancellation smoke timed out')), 40_000);
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.id !== 1) return;
    clearTimeout(timeout);
    resolve(message);
  });
  socket.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } }));
});

socket.close();
if (response.result?.exceptionDetails) {
  throw new Error(response.result.exceptionDetails.exception?.description ?? 'UI cancellation smoke failed');
}
console.log(JSON.stringify(response.result.result.value, null, 2));
