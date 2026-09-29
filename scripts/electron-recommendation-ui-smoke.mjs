const port = process.env.NCL_SMOKE_PORT ?? '9339';
const pages = await fetch(`http://127.0.0.1:${port}/json/list`).then((response) => response.json());
const page = pages.find((candidate) => candidate.type === 'page' && candidate.title === 'NEXACT Cleaner');
if (!page) throw new Error('NEXACT Cleaner page was not found');
const socket = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { socket.addEventListener('open', resolve, { once: true }); socket.addEventListener('error', reject, { once: true }); });

const expression = `(async () => {
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const button = (label) => [...document.querySelectorAll('button')].find((item) => item.textContent.trim() === label);
  const waitFor = async (predicate, timeout = 90000) => { const started = Date.now(); while (!predicate()) { if (Date.now() - started > timeout) throw new Error('UI smoke timed out'); await sleep(200); } };
  await waitFor(() => button('Selecionar pasta para análise'));
  button('Selecionar pasta para análise').click();
  await waitFor(() => document.body.innerText.includes('Análise concluída'));
  button('Otimização').click();
  await waitFor(() => document.body.innerText.includes('Recomendações de otimização e limpeza'));
  const before = document.body.innerText;
  const checkbox = [...document.querySelectorAll('input[type=checkbox]')].find((item) => !item.disabled);
  if (checkbox) { checkbox.click(); button('Gerar simulação').click(); await waitFor(() => document.body.innerText.includes('Plano de simulação')); }
  const after = document.body.innerText;
  return {
    optimizationAvailable: before.includes('ANÁLISE → RECOMENDAÇÃO → SIMULAÇÃO'),
    conservativeExplanation: before.includes('evidência explícita') && before.includes('permanece desconhecido'),
    recommendationEvidence: before.includes('Por quê:') && before.includes('Evidência:') && before.includes('Consequência:') && before.includes('Pode ser recriado?'),
    noDestructiveButton: ![...document.querySelectorAll('button')].some((item) => /excluir|remover|limpar agora/i.test(item.textContent)),
    simulationCreated: checkbox ? after.includes('PREVIEW_ONLY') && after.includes('revalidação obrigatória') : true,
    safetyVisible: after.includes('Nenhuma ação foi realizada'),
    bodyText: after,
  };
})()`;

const response = await new Promise((resolve, reject) => {
  const timeout = setTimeout(() => reject(new Error('Recommendation UI smoke timed out')), 100000);
  socket.addEventListener('message', (event) => { const message = JSON.parse(event.data); if (message.id !== 1) return; clearTimeout(timeout); resolve(message); });
  socket.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } }));
});
socket.close();
if (response.result?.exceptionDetails) throw new Error(response.result.exceptionDetails.exception?.description ?? 'Recommendation UI smoke failed');
console.log(JSON.stringify(response.result.result.value, null, 2));
