import path from 'node:path';
import type { ApplicationContext, FileContextId, InspectionConfidence, InspectionEvidence } from '../../shared/contracts.js';

interface LocationRule {
  id: FileContextId;
  label: string;
  pattern: RegExp;
  priority: number;
}

interface ApplicationRule {
  id: string;
  name: string;
  publisher: string | 'unknown';
  patterns: readonly RegExp[];
  confidence: InspectionConfidence;
}

const locationRules: readonly LocationRule[] = [
  { id: 'RECYCLE_BIN', label: 'Lixeira do Windows', pattern: /(?:^|\\)\$recycle\.bin(?:\\|$)/i, priority: 100 },
  { id: 'SYSTEM32', label: 'Pasta de sistema System32', pattern: /(?:^|\\)windows\\system32(?:\\|$)/i, priority: 98 },
  { id: 'ANDROID_AVD', label: 'Dispositivo virtual do Android', pattern: /(?:^|\\)\.android\\avd(?:\\|$)/i, priority: 96 },
  { id: 'ANDROID_SDK', label: 'Android SDK', pattern: /(?:^|\\)(?:android\\sdk|android-sdk|sdk\\(?:system-images|platforms|build-tools|ndk))(?:\\|$)/i, priority: 95 },
  { id: 'WSL', label: 'Ambiente relacionado ao WSL', pattern: /(?:\\wsl(?:\\|$)|\\packages\\[^\\]+(?:ubuntu|debian|kali|suse|canonical)[^\\]*\\localstate(?:\\|$)|\\localstate\\ext4\.vhdx$)/i, priority: 94 },
  { id: 'NODE_DEPENDENCY', label: 'Dependência Node.js', pattern: /(?:^|\\)node_modules(?:\\|$)/i, priority: 93 },
  { id: 'PACKAGE_CACHE', label: 'Cache de gerenciador de pacotes', pattern: /(?:^|\\)(?:\.npm|\.npm-cache|\.pnpm-store|\.yarn|nuget\\packages|\.gradle\\caches)(?:\\|$)/i, priority: 92 },
  { id: 'USER_TEMP', label: 'Arquivos temporários do usuário', pattern: /\\appdata\\local\\temp(?:\\|$)/i, priority: 90 },
  { id: 'APPLICATION_DATA', label: 'Dados de aplicativo', pattern: /\\appdata\\(?:local|roaming)\\(?:google\\chrome|microsoft\\edge|mozilla\\firefox|capcut|blackmagic design|sketchup)(?:\\|$)/i, priority: 89 },
  { id: 'DESKTOP', label: 'Área de Trabalho do usuário', pattern: /\\users\\[^\\]+\\(?:desktop|onedrive\\desktop)(?:\\|$)/i, priority: 82 },
  { id: 'DOCUMENTS', label: 'Documentos do usuário', pattern: /\\users\\[^\\]+\\(?:documents|documentos|onedrive\\(?:documents|documentos))(?:\\|$)/i, priority: 81 },
  { id: 'DOWNLOADS', label: 'Downloads do usuário', pattern: /\\users\\[^\\]+\\downloads(?:\\|$)/i, priority: 80 },
  { id: 'APPDATA_LOCAL', label: 'AppData Local', pattern: /\\users\\[^\\]+\\appdata\\local(?:\\|$)/i, priority: 75 },
  { id: 'APPDATA_ROAMING', label: 'AppData Roaming', pattern: /\\users\\[^\\]+\\appdata\\roaming(?:\\|$)/i, priority: 74 },
  { id: 'PROGRAM_FILES_X86', label: 'Program Files (x86)', pattern: /(?:^|\\)program files \(x86\)(?:\\|$)/i, priority: 70 },
  { id: 'PROGRAM_FILES', label: 'Program Files', pattern: /(?:^|\\)program files(?:\\|$)/i, priority: 69 },
  { id: 'PROGRAM_DATA', label: 'ProgramData', pattern: /(?:^|\\)programdata(?:\\|$)/i, priority: 68 },
  { id: 'WINDOWS', label: 'Pasta do Windows', pattern: /(?:^|\\)windows(?:\\|$)/i, priority: 65 },
  { id: 'DEVELOPMENT', label: 'Projeto ou artefato de desenvolvimento', pattern: /(?:^|\\)(?:src|dist|build|target|bin|obj|\.git)(?:\\|$)/i, priority: 55 },
  { id: 'USER_PROFILE', label: 'Perfil do usuário', pattern: /(?:^|\\)users\\[^\\]+(?:\\|$)/i, priority: 40 },
];

const applicationRules: readonly ApplicationRule[] = [
  { id: 'google-chrome', name: 'Google Chrome', publisher: 'Google LLC', patterns: [/\\google\\chrome\\user data(?:\\|$)/i], confidence: 'HIGH' },
  { id: 'microsoft-edge', name: 'Microsoft Edge', publisher: 'Microsoft Corporation', patterns: [/\\microsoft\\edge\\user data(?:\\|$)/i], confidence: 'HIGH' },
  { id: 'mozilla-firefox', name: 'Mozilla Firefox', publisher: 'Mozilla', patterns: [/\\mozilla\\firefox(?:\\|$)/i], confidence: 'HIGH' },
  { id: 'android', name: 'Android SDK / Emulator', publisher: 'Google LLC', patterns: [/(?:^|\\)\.android\\avd(?:\\|$)/i, /(?:^|\\)(?:android\\sdk|android-sdk|sdk\\system-images)(?:\\|$)/i], confidence: 'HIGH' },
  { id: 'wsl', name: 'Windows Subsystem for Linux', publisher: 'Microsoft Corporation', patterns: [/\\localstate\\ext4\.vhdx$/i, /(?:^|\\)wsl(?:\\|$)/i], confidence: 'HIGH' },
  { id: 'capcut', name: 'CapCut', publisher: 'ByteDance', patterns: [/\\capcut\\user data(?:\\|$)/i, /\\capcut(?:\\|$)/i], confidence: 'HIGH' },
  { id: 'davinci-resolve', name: 'DaVinci Resolve', publisher: 'Blackmagic Design', patterns: [/\\blackmagic design\\davinci resolve(?:\\|$)/i, /(?:^|\\)davinci[_ -]?resolve[^\\]*\.(?:exe|zip)$/i], confidence: 'MEDIUM' },
  { id: 'sketchup', name: 'SketchUp', publisher: 'Trimble Inc.', patterns: [/\\sketchup(?:\\|$)/i, /(?:^|\\)sketchup[^\\]*\.(?:exe|msi|zip)$/i], confidence: 'MEDIUM' },
];

const normalize = (filePath: string) => filePath.replaceAll('/', '\\');

export function resolveKnownLocations(filePath: string) {
  const normalized = normalize(filePath);
  const matches = locationRules.filter((rule) => rule.pattern.test(normalized)).sort((left, right) => right.priority - left.priority);
  const primary = matches[0];
  return {
    primary: primary?.id ?? 'UNKNOWN' as FileContextId,
    label: primary?.label ?? 'Contexto não reconhecido',
    knownLocations: matches.map((match) => match.id),
    evidence: matches.map<InspectionEvidence>((match) => ({
      type: 'KNOWN_LOCATION', code: `LOCATION_${match.id}`, detail: match.label,
    })),
  };
}

export function resolveApplicationContext(filePath: string): ApplicationContext | 'unknown' {
  const normalized = normalize(filePath);
  const match = applicationRules.find((rule) => rule.patterns.some((pattern) => pattern.test(normalized)));
  if (!match) return 'unknown';
  const evidence: InspectionEvidence = {
    type: 'PATH_CONTEXT', code: 'KNOWN_APPLICATION_PATH', detail: `O caminho corresponde ao registro local de ${match.name}.`,
  };
  return { id: match.id, name: match.name, publisher: match.publisher, evidence: [evidence], confidence: match.confidence };
}

export function parentDirectories(filePath: string): string[] {
  const parents: string[] = [];
  let current = path.win32.dirname(normalize(filePath));
  while (current && current !== path.win32.dirname(current) && parents.length < 12) {
    parents.push(current);
    current = path.win32.dirname(current);
  }
  if (current && !parents.includes(current)) parents.push(current);
  return parents;
}

export const knownLocationRegistry = locationRules;

