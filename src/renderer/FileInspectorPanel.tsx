import { useEffect, useRef, useState } from 'react';
import type { FileInspection, OfficialResearchResult, TherapyRecommendation } from '../shared/contracts';
import { AIAdvisorPanel } from './AIAdvisorPanel';

const confidenceLabels = { HIGH: 'Alta', MEDIUM: 'Média', LOW: 'Baixa', UNKNOWN: 'Desconhecida' } as const;
const signatureLabels = { VALID_SIGNED: 'Assinado · válido', SIGNED_INVALID_OR_UNTRUSTED: 'Assinado · inválido ou não confiável', UNSIGNED: 'Não assinado', UNKNOWN: 'Desconhecida', NOT_APPLICABLE: 'Não aplicável' } as const;
const recognitionStatusLabels = { RECOGNIZED: 'Reconhecido localmente', PROBABLE: 'Provável', AMBIGUOUS: 'Ambíguo', UNKNOWN: 'Não identificado com confiança' } as const;
const roleLabels = { REQUIRED_RUNTIME: 'Runtime necessário', USER_DATA: 'Dados do usuário', CACHE: 'Cache', INSTALLER: 'Instalador', DEPENDENCY: 'Dependência', SNAPSHOT: 'Snapshot', SYSTEM_IMAGE: 'Imagem de sistema', VIRTUAL_DISK: 'Disco virtual', MODEL_DATA: 'Dados de modelo', PACKAGE: 'Pacote', UNKNOWN: 'Desconhecida' } as const;
const impactLabels = { LOW: 'Baixo', MODERATE: 'Moderado', HIGH: 'Alto', CRITICAL: 'Crítico', UNKNOWN: 'Desconhecido' } as const;
const recommendationLabels: Record<TherapyRecommendation, string> = { KEEP: 'Manter', CLEAN: 'Pode liberar espaço', REVIEW: 'Revisar antes de decidir', REMOVE_VIA_APPLICATION: 'Remover pelo aplicativo', REMOVE_VIA_SYSTEM_TOOL: 'Remover pela ferramenta do sistema', UNINSTALL: 'Desinstalar', MOVE: 'Mover', ARCHIVE: 'Arquivar', COMPACT: 'Compactar', EMPTY_RECYCLE_BIN: 'Esvaziar a Lixeira após revisão', RECREATE: 'Recriar pela ferramenta apropriada', DO_NOT_DELETE_DIRECTLY: 'Não excluir diretamente', INSUFFICIENT_EVIDENCE: 'Evidência insuficiente' };
const methodLabels = { DELETE_FILE: 'Exclusão direta', RECYCLE_BIN: 'Lixeira do Windows', APPLICATION_SETTINGS: 'Configurações do aplicativo', WINDOWS_SETTINGS: 'Configurações do Windows', PACKAGE_MANAGER: 'Gerenciador de pacotes', SDK_MANAGER: 'Android SDK Manager', AVD_MANAGER: 'Android Virtual Device Manager', WSL_MANAGEMENT: 'Gerenciamento do WSL', UNINSTALLER: 'Desinstalador do aplicativo', MOVE_FILE: 'Mover arquivo', ARCHIVE_FILE: 'Arquivar arquivo', COMPACTION: 'Compactação apropriada', MANUAL_REVIEW: 'Revisão manual', NONE: 'Nenhum método seguro definido' } as const;
const directDeleteLabels = { DIRECT_DELETE_ACCEPTABLE: 'Aceitável somente no contexto indicado', DIRECT_DELETE_NOT_RECOMMENDED: 'Não recomendada', DIRECT_DELETE_DANGEROUS: 'Perigosa', DIRECT_DELETE_UNKNOWN: 'Desconhecida' } as const;
const automationLabels = { NOT_AUTOMATABLE: 'Não automatizável', GUIDANCE_ONLY: 'Somente orientação', ELIGIBLE_FOR_FUTURE_AUTOMATION: 'Elegível para automação futura', ALREADY_ALLOWLISTED: 'Já autorizada' } as const;
const recoverabilityLabels = { EASILY_RECREATABLE: 'Facilmente recriável', RECREATABLE_WITH_TOOL: 'Recriável pela ferramenta apropriada', RECOVERABLE_FROM_RECYCLE_BIN: 'Restaurável pela Lixeira', REINSTALLABLE: 'Pode exigir reinstalação ou novo download', USER_DATA_LOSS_POSSIBLE: 'Possível perda de dados', ENVIRONMENT_LOSS_POSSIBLE: 'Possível perda do ambiente', UNKNOWN: 'Desconhecida' } as const;
const knowledgeCategoryLabels = { SYSTEM_COMPONENT: 'Componente do sistema', APPLICATION_COMPONENT: 'Componente de aplicativo', APPLICATION_CACHE: 'Cache de aplicativo', INSTALLER: 'Instalador', DEVELOPMENT_DEPENDENCY: 'Dependência de desenvolvimento', VIRTUAL_DISK: 'Disco virtual', EMULATOR_COMPONENT: 'Componente de emulador', SNAPSHOT: 'Snapshot', USER_DATA: 'Dados do usuário', RECYCLE_BIN_ITEM: 'Item da Lixeira', DOWNLOAD_PACKAGE: 'Pacote baixado', UNKNOWN: 'Desconhecida' } as const;
const officialStatusLabels = { VERIFIED: 'Documentação oficial verificada', PARTIALLY_VERIFIED: 'Documentação oficial parcial', STALE: 'Revisão oficial vencida', CONFLICTED: 'Fontes oficiais conflitantes', UNAVAILABLE: 'Fonte oficial indisponível' } as const;
const researchStatusLabels = { COMPLETE: 'Fontes oficiais acessíveis', PARTIAL: 'Pesquisa parcial', OFFLINE: 'Sem conexão com as fontes', TIMEOUT: 'Tempo de pesquisa esgotado', CANCELLED: 'Pesquisa cancelada', FAILED: 'Pesquisa não concluída', UNAVAILABLE: 'Sem mapeamento oficial' } as const;

const formatBytes = (value: number | 'unknown') => {
  if (value === 'unknown') return 'Desconhecido';
  if (value === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const index = Math.min(Math.floor(Math.log(Math.max(value, 1)) / Math.log(1024)), units.length - 1);
  return `${(value / 1024 ** index).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} ${units[index]}`;
};
const known = (value: string | number) => value === 'unknown' || value === 'UNKNOWN' ? 'Desconhecido' : String(value);

function actionTone(inspection: FileInspection): string {
  const therapy = inspection.guidance?.therapy;
  if (!therapy || therapy.recommendation === 'INSUFFICIENT_EVIDENCE') return 'unknown';
  if (therapy.recommendation === 'DO_NOT_DELETE_DIRECTLY' || therapy.directDeleteSafety === 'DIRECT_DELETE_DANGEROUS') return 'danger';
  if (therapy.recommendation === 'KEEP' || therapy.directDeleteSafety === 'DIRECT_DELETE_NOT_RECOMMENDED') return 'caution';
  if (therapy.recommendation === 'CLEAN' || therapy.directDeleteSafety === 'DIRECT_DELETE_ACCEPTABLE') return 'positive';
  return 'review';
}

function summaryGuidance(inspection: FileInspection): string {
  const recognition = inspection.recognition;
  const therapy = inspection.guidance?.therapy;
  if (!recognition || recognition.status === 'UNKNOWN' || recognition.status === 'AMBIGUOUS' || !therapy || therapy.recommendation === 'INSUFFICIENT_EVIDENCE') return 'Não há evidência suficiente para recomendar exclusão. Mantenha o arquivo até obter identificação e contexto confiáveis.';
  if (therapy.recommendation === 'DO_NOT_DELETE_DIRECTLY') return `Não exclua este arquivo diretamente. Use ${methodLabels[therapy.preferredMethod]} depois de confirmar os pré-requisitos.`;
  if (therapy.recommendation === 'REMOVE_VIA_APPLICATION' || therapy.recommendation === 'REMOVE_VIA_SYSTEM_TOOL') return `Se quiser liberar espaço, use ${methodLabels[therapy.preferredMethod]}; a exclusão manual não é o método recomendado.`;
  return therapy.prerequisites[0] ?? therapy.warnings[0] ?? `Use ${methodLabels[therapy.preferredMethod]} antes de tomar uma decisão.`;
}

export function FileInspectorPanel({ inspection, loading, error, openedAt, onClose }: { inspection: FileInspection | null; loading: boolean; error: string | null; openedAt: number; onClose: () => void }) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [panelOpenMs] = useState(() => Math.max(0, Math.round(performance.now() - openedAt)));
  const [showResearchDisclosure, setShowResearchDisclosure] = useState(false);
  const [researching, setResearching] = useState(false);
  const [research, setResearch] = useState<OfficialResearchResult | null>(null);
  const [researchError, setResearchError] = useState<string | null>(null);

  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); onClose(); return; }
      if (event.key !== 'Tab' || !panelRef.current) return;
      const focusable = [...panelRef.current.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), summary, [tabindex]:not([tabindex="-1"])')];
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable.at(-1) as HTMLElement;
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => { window.removeEventListener('keydown', handleKeyDown); previousFocus?.focus(); };
  }, [onClose]);

  const runOfficialResearch = async () => {
    if (!inspection?.recognition || inspection.recognition.knowledgeId === 'unknown') return;
    setShowResearchDisclosure(false); setResearching(true); setResearchError(null);
    try {
      setResearch(await window.ncl.researchOfficialKnowledge({ knowledgeId: inspection.recognition.knowledgeId, technicalTerms: [inspection.recognition.canonicalName, String(inspection.recognition.technology), String(inspection.recognition.vendor)] }));
    } catch {
      setResearchError('A pesquisa oficial não pôde ser concluída. O diagnóstico local permanece disponível.');
    } finally { setResearching(false); }
  };

  const guidance = inspection?.guidance;
  const recognition = inspection?.recognition;
  const unknown = !recognition || recognition.status === 'UNKNOWN' || recognition.status === 'AMBIGUOUS' || guidance?.therapy.recommendation === 'INSUFFICIENT_EVIDENCE';
  const spaceLabel = guidance?.therapy.expectedBenefit.kind === 'POTENTIAL_SPACE_RECOVERY' ? 'Espaço potencialmente recuperável' : 'Espaço envolvido';

  return <div className="inspector-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <div ref={panelRef} className="inspector-panel" role="dialog" aria-modal="true" aria-labelledby="inspector-title" aria-describedby="inspector-purpose">
      <header><div><p className="eyebrow">FILE INSPECTOR · SOMENTE LEITURA</p><h2 id="inspector-title">{inspection?.identity.name ?? 'Inspecionando arquivo…'}</h2>{inspection && <strong>{formatBytes(inspection.metadata.logicalSize)}</strong>}<span id="inspector-purpose" className="sr-only">Diagnóstico e orientação sem execução automática.</span></div><button ref={closeRef} className="secondary compact" type="button" onClick={onClose} aria-label="Fechar File Inspector">Fechar</button></header>
      {loading && <div className="inspector-loading" role="status"><span aria-hidden="true" /><p>Consultando metadados locais sob demanda…</p></div>}
      {error && <div className="message-panel error-panel" role="alert"><h3>Não foi possível concluir a inspeção</h3><p>{error}</p></div>}
      {inspection && <div className="inspector-body">
        <section className={`inspection-summary summary-${actionTone(inspection)}`} aria-labelledby="executive-summary-title"><p className="eyebrow">RESUMO · O ESSENCIAL</p><h3 id="executive-summary-title">{unknown ? 'Não identificado com confiança' : recognition?.canonicalName}</h3><p className="summary-function">{unknown ? 'A função técnica deste arquivo ainda não foi confirmada.' : recognition?.description}</p><div className="action-guidance" role="status"><span aria-hidden="true">{actionTone(inspection) === 'danger' ? '!' : '•'}</span><strong>{guidance ? recommendationLabels[guidance.therapy.recommendation] : 'Aguardando orientação'}</strong></div><p className="summary-decision">{summaryGuidance(inspection)}</p>{guidance && <dl className="summary-grid"><div><dt>Impacto</dt><dd>{impactLabels[guidance.prognosis.impactLevel]}</dd></div><div><dt>Método correto</dt><dd>{methodLabels[guidance.therapy.preferredMethod]}</dd></div><div><dt>{spaceLabel}</dt><dd>{formatBytes(guidance.therapy.expectedBenefit.bytes)}</dd></div><div><dt>Decisão humana</dt><dd>{guidance.therapy.requiresUserIntent ? 'Necessária' : 'Não indicada'}</dd></div></dl>}</section>

        <section className="recognition-card"><p className="eyebrow">O QUE É</p><h3>{unknown ? 'Não identificado com confiança' : recognition?.canonicalName}</h3>{recognition && <><dl><div><dt>Status</dt><dd>{recognitionStatusLabels[recognition.status]}</dd></div><div><dt>Confiança</dt><dd><span className={`confidence confidence-${recognition.confidence.toLowerCase()}`}>{confidenceLabels[recognition.confidence]}</span></dd></div><div><dt>Categoria</dt><dd>{knowledgeCategoryLabels[recognition.category]}</dd></div><div><dt>Função</dt><dd>{roleLabels[recognition.componentRole]}</dd></div></dl><p className="recognition-purpose"><strong>Função técnica usual:</strong> {known(recognition.typicalPurpose)}</p><details className="advanced-evidence"><summary>Evidências técnicas do diagnóstico</summary>{recognition.evidence.length > 0 && <ul className="evidence-list">{recognition.evidence.map((item, index) => <li key={`${item.field}-${index}`}><strong>Nível {item.hierarchy} · peso {item.weight}</strong><span>{item.description}</span></li>)}</ul>}{recognition.conflictingEvidence.length > 0 && <><h4>Evidências conflitantes</h4><ul className="evidence-list conflicts">{recognition.conflictingEvidence.map((item, index) => <li key={`${item.field}-${index}`}><strong>{item.value}</strong><span>{item.description}</span></li>)}</ul></>}</details></>}</section>

        {guidance && <><section className="guidance-card prognosis-card"><p className="eyebrow">O QUE ACONTECE SE MEXER</p><h3>Prognóstico · impacto {impactLabels[guidance.prognosis.impactLevel].toLowerCase()}</h3>{guidance.prognosis.consequences.length > 0 ? <ul className="plain-guidance-list">{guidance.prognosis.consequences.map((item) => <li key={item}>{item}</li>)}</ul> : <p>As consequências ainda são desconhecidas.</p>}<dl><div><dt>Recuperabilidade</dt><dd>{guidance.prognosis.recoverability.map((item) => recoverabilityLabels[item]).join(' · ')}</dd></div>{guidance.prognosis.dependencies.length > 0 && <div><dt>Dependências</dt><dd>{guidance.prognosis.dependencies.join(' · ')}</dd></div>}</dl>{guidance.prognosis.warnings.map((item) => <p className="guidance-warning" key={item}>{item}</p>)}</section>
          <section className={`guidance-card therapy-card therapy-${actionTone(inspection)}`} id="ncl-therapy"><p className="eyebrow">O QUE FAZER · TERAPIA NCL</p><h3>{recommendationLabels[guidance.therapy.recommendation]}</h3>{guidance.therapy.recommendation === 'DO_NOT_DELETE_DIRECTLY' && <p className="critical-message">Não excluir diretamente.</p>}<dl><div><dt>Como fazer</dt><dd><strong>{methodLabels[guidance.therapy.preferredMethod]}</strong></dd></div><div><dt>Exclusão direta</dt><dd>{directDeleteLabels[guidance.therapy.directDeleteSafety]}</dd></div><div><dt>{spaceLabel}</dt><dd>{formatBytes(guidance.therapy.expectedBenefit.bytes)}</dd></div><div><dt>Automação</dt><dd>{automationLabels[guidance.therapy.automationEligibility]}</dd></div></dl><p className="benefit-note">{guidance.therapy.expectedBenefit.description}</p>{guidance.prognosis.impactLevel === 'LOW' && guidance.therapy.directDeleteSafety !== 'DIRECT_DELETE_ACCEPTABLE' && <p className="low-impact-note"><strong>Sem contradição:</strong> baixo impacto esperado não significa que a exclusão manual seja o método correto. Prefira {methodLabels[guidance.therapy.preferredMethod]}.</p>}{unknown ? <div className="unknown-next-steps"><strong>O que você pode fazer</strong><ul><li>Verificar qual aplicativo criou este arquivo.</li><li>Consultar fontes oficiais quando disponíveis.</li><li>Manter o arquivo até obter evidência suficiente.</li></ul></div> : <><h4 className="section-subtitle">Antes de decidir</h4><ul className="plain-guidance-list">{guidance.therapy.prerequisites.map((item) => <li key={item}>{item}</li>)}</ul></>}{guidance.therapy.warnings.map((item) => <p className="guidance-warning" key={item}>{item}</p>)}<details className="advanced-evidence"><summary>Auditoria da orientação</summary><ul className="evidence-list">{guidance.therapy.evidence.map((item, index) => <li key={`${item.code}-${index}`}><strong>{item.code}</strong><span>{item.detail}</span></li>)}</ul></details></section></>}

        <section className="official-knowledge-card"><div className="official-heading"><div><p className="eyebrow">POR QUE CONFIAR</p><h3>Fontes e evidências</h3></div>{inspection.officialKnowledge && <span className={`official-status official-${inspection.officialKnowledge.status.toLowerCase()}`}>{officialStatusLabels[inspection.officialKnowledge.status]}</span>}</div>{inspection.officialKnowledge ? <><p className="source-count"><strong>{inspection.officialKnowledge.sources.length} {inspection.officialKnowledge.sources.length === 1 ? 'fonte oficial' : 'fontes oficiais'}</strong> · {inspection.officialKnowledge.vendor} · base local v{inspection.officialKnowledge.version}</p>{inspection.officialKnowledge.status === 'PARTIALLY_VERIFIED' && <p className="partial-verification"><strong>Reconhecido localmente.</strong> A documentação oficial sustenta apenas parte da orientação; a lacuna está descrita abaixo sem alterar a terapia.</p>}<details className="advanced-evidence"><summary>Ver evidências e fontes oficiais</summary><ul className="official-claims">{inspection.officialKnowledge.claims.map((claim) => <li key={claim.id}><strong>{claim.status === 'SUPPORTED' ? 'Sustentado' : claim.status === 'PARTIALLY_SUPPORTED' ? 'Parcial' : claim.status}</strong><span>{claim.statement}</span></li>)}</ul>{inspection.officialKnowledge.gaps.length > 0 && <div className="official-gaps"><strong>Limites da evidência</strong>{inspection.officialKnowledge.gaps.map((gap) => <p key={gap}>{gap}</p>)}</div>}<ul className="source-list">{inspection.officialKnowledge.sources.map((source) => <li key={source.id}><div><strong>{source.title}</strong><span>{source.domain} · consultada em {source.consultedAt}</span><p>{source.evidence}</p></div><button className="secondary compact" type="button" onClick={() => void window.ncl.openOfficialSource(source.url)} aria-label={`Abrir fonte oficial: ${source.title}`}>Abrir fonte</button></li>)}</ul></details>{!showResearchDisclosure && !researching && <button className="secondary official-research-button" type="button" onClick={() => setShowResearchDisclosure(true)}>Consultar fontes oficiais agora</button>}{showResearchDisclosure && <div className="research-disclosure" role="group" aria-labelledby="research-disclosure-title"><strong id="research-disclosure-title">Pesquisa externa explícita</strong><p>O NEXACT enviará somente termos técnicos genéricos e acessará URLs oficiais já autorizadas. Nenhum caminho, nome de usuário, conteúdo ou metadado pessoal será enviado.</p><div><button type="button" onClick={() => void runOfficialResearch()}>Continuar pesquisa</button><button className="secondary" type="button" onClick={() => setShowResearchDisclosure(false)}>Cancelar</button></div></div>}{researching && <div className="research-progress" role="status"><span>Consultando fontes oficiais…</span><button className="secondary compact" type="button" onClick={() => void window.ncl.cancelOfficialResearch()}>Cancelar pesquisa</button></div>}{research && <div className={`research-result research-${research.status.toLowerCase()}`}><strong>{researchStatusLabels[research.status]}</strong><p>{research.observations.filter((item) => item.status === 'CONFIRMED').length} de {inspection.officialKnowledge.sources.length} fontes responderam. O resultado não alterou automaticamente o catálogo nem a terapia.</p>{research.errors.length > 0 && <details><summary>Detalhes técnicos</summary><p>{research.errors.join(' · ')}</p></details>}</div>}{researchError && <p className="guidance-warning">{researchError}</p>}</> : <><p>Não há mapeamento oficial local para esta identidade. O diagnóstico permanece baseado em evidências locais e a orientação é conservadora.</p><span className="official-status official-unavailable">Base local · sem fonte oficial mapeada</span></>}</section>

        <AIAdvisorPanel inspection={inspection} />

        <details className="technical-details"><summary>Detalhes técnicos avançados</summary><div className="technical-details-body"><h3>Identidade e localização</h3><dl><div><dt>Localização</dt><dd title={inspection.identity.fullPath}>{inspection.identity.fullPath}</dd></div><div><dt>Extensão</dt><dd>{known(inspection.identity.extension)}</dd></div><div><dt>Categoria</dt><dd>{known(inspection.metadata.storageCategory)}</dd></div><div><dt>Contexto</dt><dd>{inspection.context.label}</dd></div><div><dt>Estado local/cloud</dt><dd>{inspection.metadata.cloudLocalState}</dd></div></dl><h3>Metadados</h3><dl><div><dt>Aplicativo</dt><dd>{inspection.application === 'unknown' ? 'Desconhecido' : inspection.application.name}</dd></div><div><dt>Publicador</dt><dd>{known(inspection.metadata.publisher)}</dd></div><div><dt>Produto</dt><dd>{known(inspection.metadata.productName)}</dd></div><div><dt>Assinatura digital</dt><dd>{signatureLabels[inspection.metadata.digitalSignature]}</dd></div><div><dt>Espaço ocupado</dt><dd>{formatBytes(inspection.metadata.occupiedSize)}</dd></div><div><dt>Modificado em</dt><dd>{known(inspection.metadata.modifiedAt)}</dd></div></dl><h3>Evidências locais</h3>{inspection.evidence.length === 0 ? <p>Nenhuma evidência suficiente foi encontrada.</p> : <ul className="evidence-list">{inspection.evidence.map((item, index) => <li key={`${item.code}-${index}`}><strong>{item.code.replaceAll('_', ' ')}</strong><span>{item.detail}</span></li>)}</ul>}</div></details>
        <section className="inspector-safety"><strong>Nenhuma ação foi executada.</strong><p>Inspector, Knowledge, fontes, Therapy e Advisor são explicativos. Nenhuma dessas áreas amplia a allowlist ou aciona limpeza.</p></section>
        <footer>Painel: {panelOpenMs} ms · inspeção: {inspection.performance.totalMs} ms · reconhecimento: {recognition?.performance.totalMs ?? 0} ms · terapia: {guidance?.performance.totalMs ?? 0} ms</footer>
      </div>}
    </div>
  </div>;
}
