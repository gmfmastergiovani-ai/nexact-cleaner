import { useEffect, useState } from 'react';
import type { FileInspection } from '../shared/contracts';

const confidenceLabels = { HIGH: 'Alta', MEDIUM: 'Média', LOW: 'Baixa', UNKNOWN: 'Desconhecida' } as const;
const signatureLabels = {
  VALID_SIGNED: 'Assinado · válido', SIGNED_INVALID_OR_UNTRUSTED: 'Assinado · inválido ou não confiável',
  UNSIGNED: 'Não assinado', UNKNOWN: 'Desconhecida', NOT_APPLICABLE: 'Não aplicável',
} as const;
const recognitionStatusLabels = { RECOGNIZED: 'Reconhecido', PROBABLE: 'Provável', AMBIGUOUS: 'Ambíguo', UNKNOWN: 'Desconhecido' } as const;
const roleLabels = { REQUIRED_RUNTIME: 'Runtime necessário', USER_DATA: 'Dados do usuário', CACHE: 'Cache', INSTALLER: 'Instalador', DEPENDENCY: 'Dependência', SNAPSHOT: 'Snapshot', SYSTEM_IMAGE: 'Imagem de sistema', VIRTUAL_DISK: 'Disco virtual', MODEL_DATA: 'Dados de modelo', PACKAGE: 'Pacote', UNKNOWN: 'Desconhecida' } as const;
const formatBytes = (value: number | 'unknown') => {
  if (value === 'unknown') return 'Desconhecido';
  if (value === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const index = Math.min(Math.floor(Math.log(Math.max(value, 1)) / Math.log(1024)), units.length - 1);
  return `${(value / 1024 ** index).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} ${units[index]}`;
};
const known = (value: string | number) => value === 'unknown' || value === 'UNKNOWN' ? 'Desconhecido' : String(value);

export function FileInspectorPanel({ inspection, loading, error, openedAt, onClose }: { inspection: FileInspection | null; loading: boolean; error: string | null; openedAt: number; onClose: () => void }) {
  const [panelOpenMs] = useState(() => Math.max(0, Math.round(performance.now() - openedAt)));
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);
  return <div className="inspector-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <aside className="inspector-panel" role="dialog" aria-modal="true" aria-labelledby="inspector-title">
      <header><div><p className="eyebrow">FILE INSPECTOR · SOMENTE LEITURA</p><h2 id="inspector-title">{inspection?.identity.name ?? 'Inspecionando arquivo…'}</h2>{inspection && <strong>{formatBytes(inspection.metadata.logicalSize)}</strong>}</div><button className="secondary compact" type="button" onClick={onClose}>Fechar</button></header>
      {loading && <div className="inspector-loading"><span /><p>Consultando metadados locais sob demanda…</p></div>}
      {error && <div className="message-panel error-panel" role="alert"><h3>Não foi possível concluir a inspeção</h3><p>{error}</p></div>}
      {inspection && <div className="inspector-body">
        <section className="recognition-card"><p className="eyebrow">O QUE É ESTE ARQUIVO?</p><h3>{inspection.recognition?.canonicalName ?? 'Identidade técnica ainda desconhecida'}</h3>{inspection.recognition && <><dl><div><dt>Status</dt><dd>{recognitionStatusLabels[inspection.recognition.status]}</dd></div><div><dt>Confiança</dt><dd><span className={`confidence confidence-${inspection.recognition.confidence.toLowerCase()}`}>{confidenceLabels[inspection.recognition.confidence]}</span></dd></div><div><dt>Tecnologia</dt><dd>{known(inspection.recognition.technology)}</dd></div><div><dt>Categoria conceitual</dt><dd>{inspection.recognition.category}</dd></div><div><dt>Função</dt><dd>{roleLabels[inspection.recognition.componentRole]}</dd></div>{inspection.recognition.status === 'AMBIGUOUS' && inspection.recognition.candidateKnowledgeIds.length > 0 && <div><dt>Possibilidades não confirmadas</dt><dd>{inspection.recognition.candidateKnowledgeIds.join(', ')}</dd></div>}</dl><p>{inspection.recognition.description}</p><p className="recognition-purpose"><strong>Função técnica usual:</strong> {known(inspection.recognition.typicalPurpose)}</p>{inspection.recognition.evidence.length > 0 && <><h4>Evidências de reconhecimento</h4><ul className="evidence-list">{inspection.recognition.evidence.map((item, index) => <li key={`${item.field}-${index}`}><strong>Nível {item.hierarchy} · peso {item.weight}</strong><span>{item.description}</span></li>)}</ul></>}{inspection.recognition.conflictingEvidence.length > 0 && <><h4>Evidências conflitantes</h4><ul className="evidence-list conflicts">{inspection.recognition.conflictingEvidence.map((item, index) => <li key={`${item.field}-${index}`}><strong>{item.value}</strong><span>{item.description}</span></li>)}</ul></>}</>}</section>
        <section><h3>Identidade e localização</h3><dl><div><dt>Localização</dt><dd title={inspection.identity.fullPath}>{inspection.identity.fullPath}</dd></div><div><dt>Extensão</dt><dd>{known(inspection.identity.extension)}</dd></div><div><dt>Categoria</dt><dd>{known(inspection.metadata.storageCategory)}</dd></div><div><dt>Contexto</dt><dd>{inspection.context.label}</dd></div><div><dt>Estado local/cloud</dt><dd>{inspection.metadata.cloudLocalState}</dd></div></dl></section>
        <section><h3>Identificação</h3><dl><div><dt>Aplicativo</dt><dd>{inspection.application === 'unknown' ? 'Desconhecido' : inspection.application.name}</dd></div><div><dt>Publicador</dt><dd>{known(inspection.metadata.publisher)}</dd></div><div><dt>Produto</dt><dd>{known(inspection.metadata.productName)}</dd></div><div><dt>Descrição</dt><dd>{known(inspection.metadata.description)}</dd></div><div><dt>Versão</dt><dd>{known(inspection.metadata.fileVersion)}</dd></div><div><dt>Assinatura digital</dt><dd>{signatureLabels[inspection.metadata.digitalSignature]}</dd></div><div><dt>Confiança</dt><dd><span className={`confidence confidence-${inspection.confidence.toLowerCase()}`}>{confidenceLabels[inspection.confidence]}</span></dd></div></dl></section>
        <section><h3>Metadados</h3><dl><div><dt>Tamanho lógico</dt><dd>{formatBytes(inspection.metadata.logicalSize)}</dd></div><div><dt>Espaço ocupado</dt><dd>{formatBytes(inspection.metadata.occupiedSize)}</dd></div><div><dt>Criado em</dt><dd>{known(inspection.metadata.createdAt)}</dd></div><div><dt>Modificado em</dt><dd>{known(inspection.metadata.modifiedAt)}</dd></div><div><dt>Atributos</dt><dd>{inspection.metadata.fileAttributes === 'unknown' ? 'Desconhecido' : inspection.metadata.fileAttributes.join(', ') || 'Nenhum informado'}</dd></div></dl></section>
        <section><h3>Evidências</h3>{inspection.evidence.length === 0 ? <p>Nenhuma evidência suficiente foi encontrada.</p> : <ul className="evidence-list">{inspection.evidence.map((item, index) => <li key={`${item.code}-${index}`}><strong>{item.code.replaceAll('_', ' ')}</strong><span>{item.detail}</span></li>)}</ul>}</section>
        <section><h3>Informações desconhecidas</h3>{inspection.unknowns.length === 0 ? <p>Nenhum campo básico permaneceu desconhecido.</p> : <p>{inspection.unknowns.map((item) => item.replaceAll(/([A-Z])/g, ' $1').toLowerCase()).join(' · ')}</p>}</section>
        <section className="inspector-safety"><strong>Ainda não há recomendação de exclusão.</strong><p>O reconhecimento descreve identidade e função técnica; não produz prognóstico, terapia ou ação. Toda a inspeção permaneceu local.</p></section>
        <footer>Painel: {panelOpenMs} ms · inspeção: {inspection.performance.totalMs} ms · metadados: {inspection.performance.metadataRetrievalMs} ms · assinatura: {inspection.performance.signatureVerificationMs} ms · contexto: {inspection.performance.contextResolutionMs} ms{inspection.recognition ? ` · reconhecimento: ${inspection.recognition.performance.totalMs} ms` : ''}</footer>
      </div>}
    </aside>
  </div>;
}
