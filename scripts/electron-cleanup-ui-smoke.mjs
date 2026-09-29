const port = process.env.NCL_SMOKE_PORT ?? '9341';
const pages = await fetch(`http://127.0.0.1:${port}/json/list`).then((response) => response.json());
const page = pages.find((candidate) => candidate.type === 'page' && candidate.title === 'NEXACT Storage');
if (!page) throw new Error('NEXACT Storage page was not found');
const socket = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { socket.addEventListener('open', resolve, { once: true }); socket.addEventListener('error', reject, { once: true }); });

const expression = `(async () => {
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const button = (label) => [...document.querySelectorAll('button')].find((item) => item.textContent.trim() === label);
  const waitFor = async (predicate, timeout = 60000) => { const started = Date.now(); while (!predicate()) { if (Date.now() - started > timeout) throw new Error('Cleanup UI smoke timed out'); await sleep(100); } };
  await waitFor(() => button('Analisar uma pasta'));
  button('Analisar uma pasta').click();
  await waitFor(() => document.body.innerText.includes('Análise concluída'));
  button('Ver otimizações').click();
  await waitFor(() => document.body.innerText.includes('ui-smoke.tmp'));
  const checkbox = [...document.querySelectorAll('input[type=checkbox]')].find((item) => !item.disabled);
  if (!checkbox) throw new Error('No executable recommendation checkbox found');
  checkbox.click();
  button('Revisar limpeza').click();
  await waitFor(() => button('Simular e continuar'));
  button('Simular e continuar').click();
  await waitFor(() => document.body.innerText.includes('Exclusão permanente'));
  const confirmationText = document.body.innerText;
  const confirm = button('Excluir arquivos');
  if (!confirm || confirm.disabled) throw new Error('Explicit confirmation was not enabled');
  confirm.click();
  await waitFor(() => document.body.innerText.includes('Limpeza concluída'));
  const resultText = document.body.innerText;
  return {
    explicitConfirmation: confirmationText.includes('Exclusão permanente') && confirmationText.includes('método DELETE') && confirmationText.includes('Lixeira'),
    completed: resultText.includes('Limpeza concluída'),
    actualReported: resultText.includes('Tamanho lógico removido'),
    auditReported: resultText.includes('Ver detalhes'),
    bodyText: resultText,
  };
})()`;

const response = await new Promise((resolve, reject) => {
  const timeout = setTimeout(() => reject(new Error('Cleanup UI smoke timed out')), 70000);
  socket.addEventListener('message', (event) => { const message = JSON.parse(event.data); if (message.id !== 1) return; clearTimeout(timeout); resolve(message); });
  socket.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } }));
});
socket.close();
if (response.result?.exceptionDetails) throw new Error(response.result.exceptionDetails.exception?.description ?? 'Cleanup UI smoke failed');
console.log(JSON.stringify(response.result.result.value, null, 2));
