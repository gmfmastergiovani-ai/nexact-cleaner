import { useState } from 'react';
import type { AdvisorAnswer, AdvisorConversationMessage, FileInspection } from '../shared/contracts';

const CONSENT_KEY = 'ncl.ai-advisor-consent.v1';
const suggestions = ['Eu ainda preciso dele?', 'Como liberar esse espaço?', 'O que acontece se remover?'] as const;

type DisplayMessage = AdvisorConversationMessage & { answer?: AdvisorAnswer };

export function AIAdvisorPanel({ inspection }: { inspection: FileInspection }) {
  const [consented, setConsented] = useState(() => localStorage.getItem(CONSENT_KEY) === 'accepted');
  const [disclosureOpen, setDisclosureOpen] = useState(false);
  const [active, setActive] = useState(false);
  const [question, setQuestion] = useState('');
  const [intent, setIntent] = useState('');
  const [messages, setMessages] = useState<DisplayMessage[]>([]);
  const [loading, setLoading] = useState(false);

  const openAdvisor = () => {
    if (consented) setActive(true);
    else setDisclosureOpen(true);
  };

  const acceptConsent = () => {
    localStorage.setItem(CONSENT_KEY, 'accepted');
    setConsented(true);
    setDisclosureOpen(false);
    setActive(true);
  };

  const revokeConsent = () => {
    localStorage.removeItem(CONSENT_KEY);
    setConsented(false);
    setDisclosureOpen(false);
    setActive(false);
    setMessages([]);
    setIntent('');
    setQuestion('');
  };

  const ask = async (selectedQuestion = question) => {
    const trimmed = selectedQuestion.trim();
    if (!trimmed || loading) return;
    const history = messages.map(({ role, text }) => ({ role, text })).slice(-6);
    setQuestion('');
    setMessages((current) => [...current, { role: 'USER', text: trimmed }]);
    setLoading(true);
    try {
      const answer = await window.ncl.askAdvisor({ inspection, userQuestion: trimmed, userIntent: intent, history });
      setMessages((current) => [...current, { role: 'ADVISOR', text: answer.response.summary, answer }]);
    } catch {
      setMessages((current) => [...current, {
        role: 'ADVISOR', text: 'AI Advisor indisponível. O diagnóstico e a terapia local continuam disponíveis.',
      }]);
    } finally {
      setLoading(false);
    }
  };

  return <section className="advisor-card" aria-labelledby="advisor-heading">
    <div className="advisor-heading"><div><p className="eyebrow">AJUDA CONTEXTUAL · OPCIONAL</p><h3 id="advisor-heading">Storage Advisor — modo local</h3><p>Respostas guiadas pelo conhecimento já validado no NEXACT; não é um assistente externo plenamente generativo.</p></div><span>Therapy NCL tem prioridade</span></div>
    {consented && !disclosureOpen && <button className="text-button advisor-privacy-review" type="button" onClick={() => setDisclosureOpen(true)}>Revisar privacidade</button>}
    {!active && !disclosureOpen && <><p>Receba uma explicação contextual baseada no diagnóstico, nas fontes oficiais e na terapia local.</p><button type="button" onClick={openAdvisor}>Conversar sobre este arquivo</button></>}
    {disclosureOpen && <div className="advisor-consent" role="dialog" aria-modal="false" aria-labelledby="advisor-consent-title"><strong id="advisor-consent-title">Privacidade do Storage Advisor</strong><p>O NEXACT prepara somente informações técnicas sanitizadas, como tipo, tamanho, aplicativo relacionado e diagnóstico.</p><p>O conteúdo do arquivo, o caminho completo e o nome de usuário não saem do computador. Nesta versão, o provider é local e não usa rede.</p><div>{consented ? <><button className="secondary" type="button" onClick={revokeConsent}>Revogar preferência</button><button type="button" onClick={() => setDisclosureOpen(false)}>Manter preferência</button></> : <><button className="secondary" type="button" onClick={() => setDisclosureOpen(false)}>Cancelar</button><button type="button" onClick={acceptConsent}>Continuar</button></>}</div></div>}
    {active && !disclosureOpen && <div className="advisor-conversation">
      <div className="advisor-authority"><strong>Orientação do Advisor</strong><span>Interpreta as evidências; não substitui nem altera a Terapia NCL.</span></div>
      {messages.length === 0 && <><p>O que você gostaria de entender?</p><div className="advisor-suggestions">{suggestions.map((suggestion) => <button className="secondary" type="button" key={suggestion} onClick={() => void ask(suggestion)}>{suggestion}</button>)}</div></>}
      <div className="advisor-messages" aria-live="polite">{messages.map((message, index) => message.role === 'USER'
        ? <article className="advisor-message advisor-user" key={`${message.role}-${index}`}><strong>Você</strong><p>{message.text}</p></article>
        : <AdvisorResponseCard key={`${message.role}-${index}`} message={message} />)}</div>
      {loading && <p className="advisor-loading" role="status">Preparando uma explicação compatível com a Terapia NCL…</p>}
      <label className="advisor-intent"><span>Seu contexto — opcional</span><input value={intent} maxLength={300} onChange={(event) => setIntent(event.target.value)} placeholder="Ex.: Não uso mais este ambiente, mas preciso preservar meus dados." /></label>
      <form className="advisor-form" onSubmit={(event) => { event.preventDefault(); void ask(); }}><label htmlFor="advisor-question">Sua pergunta</label><div><input id="advisor-question" value={question} maxLength={600} onChange={(event) => setQuestion(event.target.value)} placeholder="Digite uma pergunta sobre este item…" /><button type="submit" disabled={loading || !question.trim()}>Perguntar</button></div></form>
      <div className="advisor-footer"><button className="secondary compact" type="button" onClick={() => document.getElementById('ncl-therapy')?.scrollIntoView({ behavior: 'smooth' })}>Ver Terapia NCL</button><button className="secondary compact" type="button" onClick={() => { setMessages([]); setIntent(''); setQuestion(''); }}>Descartar conversa</button></div>
      <p className="advisor-privacy">Histórico mantido somente neste painel e descartado ao fechá-lo. Nenhuma ação pode ser executada pelo Advisor.</p>
    </div>}
  </section>;
}

function AdvisorResponseCard({ message }: { message: DisplayMessage }) {
  const answer = message.answer;
  if (!answer) return <article className="advisor-message advisor-response"><strong>Orientação do Advisor</strong><p>{message.text}</p></article>;
  const response = answer.response;
  return <article className={`advisor-message advisor-response advisor-status-${answer.status.toLowerCase()}`}>
    <header><strong>Orientação do Advisor</strong><span>{answer.provider.mode === 'LOCAL_REFERENCE' ? 'Modo local · resposta estruturada' : answer.provider.id}</span></header>
    <h4>{response.summary}</h4><p>{response.whatItIs}</p>
    <dl><div><dt>Consequência</dt><dd>{response.consequence}</dd></div><div><dt>Como interpretar a terapia</dt><dd>{response.recommendationExplanation}</dd></div><div><dt>Incerteza</dt><dd>{response.uncertainty}</dd></div></dl>
    {response.alternatives.length > 0 && <><h5>Alternativas e pré-requisitos</h5><ul>{response.alternatives.map((item) => <li key={item}>{item}</li>)}</ul></>}
    {response.questionsForUser.length > 0 && <><h5>Perguntas relevantes</h5><ul>{response.questionsForUser.map((item) => <li key={item}>{item}</li>)}</ul></>}
    {response.sourceReferences.length > 0 && <p className="advisor-sources">Fontes oficiais referenciadas: {response.sourceReferences.join(' · ')}</p>}
    <footer><span>Baseado no diagnóstico e nas evidências disponíveis.</span>{answer.validation.fallbackUsed && <strong>Resposta original bloqueada pelo validator.</strong>}</footer>
  </article>;
}
