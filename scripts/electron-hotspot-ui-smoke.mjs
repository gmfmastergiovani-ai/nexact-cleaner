const port = process.env.NCL_SMOKE_PORT ?? '9337';
const pages = await fetch(`http://127.0.0.1:${port}/json/list`).then((response) => response.json());
const page = pages.find((candidate) => candidate.type === 'page' && candidate.title === 'NEXACT Cleaner');
if (!page) throw new Error('NEXACT Cleaner page was not found');

const socket = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  socket.addEventListener('open', resolve, { once: true });
  socket.addEventListener('error', reject, { once: true });
});

const expression = `(async () => {
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const button = (label) => [...document.querySelectorAll('button')].find((item) => item.textContent.trim() === label);
  const waitFor = async (predicate, timeout = 30000) => {
    const started = Date.now();
    while (!predicate()) {
      if (Date.now() - started > timeout) throw new Error('UI smoke timed out');
      await sleep(100);
    }
  };
  await waitFor(() => button('Selecionar pasta para análise'));
  button('Selecionar pasta para análise').click();
  await waitFor(() => document.body.innerText.includes('Análise concluída'));
  const rootText = document.body.innerText;
  const explore = button('Explorar');
  if (!explore) throw new Error('Explore button missing');
  explore.click();
  await waitFor(() => document.querySelector('.breadcrumbs')?.innerText.includes('node_modules'));
  const drillText = document.body.innerText;
  const back = button('Voltar');
  if (!back) throw new Error('Back button missing');
  back.click();
  await waitFor(() => !document.querySelector('.breadcrumbs')?.innerText.includes('node_modules'));
  return {
    title: document.title,
    rootHasPrincipalInsight: rootText.includes('Principal concentração encontrada'),
    rootHasExplanation: rootText.includes('Por que aparece:'),
    rootHasNoWasteLanguage: !/lixo|desperdício|excluir/i.test(rootText),
    drillHasBreadcrumb: drillText.includes('Demo') || drillText.includes('NEXACT Cleaner - NCL'),
    drillHasNodeModules: drillText.includes('node_modules'),
    reusedAggregation: drillText.includes('Reanálises evitadas nesta sessão: 1'),
    returnedToRoot: !document.querySelector('.breadcrumbs')?.innerText.includes('node_modules'),
    finalBodyText: document.body.innerText
  };
})()`;

const response = await new Promise((resolve, reject) => {
  const timeout = setTimeout(() => reject(new Error('Smoke evaluation timed out')), 45000);
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.id !== 1) return;
    clearTimeout(timeout);
    resolve(message);
  });
  socket.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } }));
});

socket.close();
if (response.result?.exceptionDetails) throw new Error(response.result.exceptionDetails.exception?.description ?? 'UI smoke failed');
console.log(JSON.stringify(response.result.result.value, null, 2));
