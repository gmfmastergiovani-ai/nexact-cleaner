import type { FileClassification, StorageCategory } from '../../shared/contracts.js';

type ExtensionRule = { category: StorageCategory; confidence: 'HIGH' | 'MEDIUM' };

const rules = (category: StorageCategory, extensions: readonly string[], confidence: 'HIGH' | 'MEDIUM' = 'HIGH') =>
  Object.fromEntries(extensions.map((extension) => [extension, { category, confidence }] as const));

/** Central, finite and extensible registry. Keys never include a leading dot. */
export const extensionRegistry: Readonly<Record<string, ExtensionRule>> = Object.freeze({
  ...rules('DOCUMENTS', ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt', 'csv', 'odt', 'ods', 'odp', 'rtf', 'md']),
  ...rules('IMAGES', ['jpg', 'jpeg', 'png', 'webp', 'gif', 'tif', 'tiff', 'bmp', 'svg', 'heic', 'raw']),
  ...rules('VIDEOS', ['mp4', 'mov', 'avi', 'mkv', 'webm', 'wmv', 'm4v', 'mpeg', 'mpg']),
  ...rules('AUDIO', ['mp3', 'wav', 'flac', 'm4a', 'ogg', 'aac', 'wma']),
  ...rules('ARCHIVES', ['zip', 'rar', '7z', 'tar', 'gz', 'bz2', 'xz', 'tgz']),
  ...rules('INSTALLERS', ['msi', 'msix', 'appx', 'appxbundle', 'deb', 'rpm', 'pkg']),
  ...rules('EXECUTABLES', ['exe', 'dll', 'sys', 'com', 'scr']),
  ...rules('DEVELOPMENT', ['js', 'jsx', 'ts', 'tsx', 'py', 'java', 'c', 'cc', 'cpp', 'h', 'hpp', 'cs', 'go', 'rs', 'php', 'rb', 'swift', 'kt', 'kts', 'sql', 'map']),
  ...rules('DISK_IMAGES', ['iso', 'img', 'vhd', 'vhdx', 'vmdk', 'qcow', 'qcow2']),
  ...rules('DATABASES', ['db', 'sqlite', 'sqlite3', 'mdb', 'accdb', 'db3']),
  ...rules('TEMPORARY', ['tmp', 'temp'], 'MEDIUM'),
});

const cacheSegments = new Set(['.cache', 'cache', 'caches', '.npm', '.npm-cache', 'npm-cache', '.yarn', '.pnpm-store']);
const temporarySegments = new Set(['temp', 'tmp', 'temporary']);
const developmentSegments = new Set(['node_modules', '.next', 'dist', 'build', 'target']);
const buildArtifactExtensions = new Set(['dll', 'exe', 'pdb', 'class', 'jar', 'map', 'o', 'obj']);

export function normalizedExtension(fileName: string): string | null {
  const dot = fileName.lastIndexOf('.');
  if (dot <= 0 || dot === fileName.length - 1) return null;
  return fileName.slice(dot + 1).toLowerCase();
}

function segments(filePath: string) {
  return filePath.replaceAll('/', '\\').split('\\').filter(Boolean).map((segment) => segment.toLowerCase());
}

export function classifyContext(directoryPath: string, extension: string | null): FileClassification | null {
  const pathSegments = segments(directoryPath);
  const nodeModulesIndex = pathSegments.indexOf('node_modules');
  if (nodeModulesIndex >= 0) {
    const nestedToolCache = pathSegments.slice(nodeModulesIndex + 1).find((segment) => segment === '.cache');
    if (nestedToolCache) {
      return { category: 'CACHE', evidence: 'KNOWN_CACHE_PATH', confidence: 'HIGH', ruleOrigin: 'CONTEXT_RULE', context: nestedToolCache, secondaryTags: [] };
    }
    return { category: 'DEVELOPMENT', evidence: 'KNOWN_DEVELOPMENT_PATH', confidence: 'HIGH', ruleOrigin: 'CONTEXT_RULE', context: 'node_modules', secondaryTags: [] };
  }
  const cache = pathSegments.find((segment) => cacheSegments.has(segment));
  if (cache) {
    return { category: 'CACHE', evidence: 'KNOWN_CACHE_PATH', confidence: 'HIGH', ruleOrigin: 'CONTEXT_RULE', context: cache, secondaryTags: [] };
  }
  const temporary = pathSegments.find((segment) => temporarySegments.has(segment));
  if (temporary) {
    return { category: 'TEMPORARY', evidence: 'KNOWN_TEMPORARY_PATH', confidence: 'HIGH', ruleOrigin: 'CONTEXT_RULE', context: temporary, secondaryTags: [] };
  }
  const development = pathSegments.find((segment) => developmentSegments.has(segment));
  const buildDirectory = pathSegments.find((segment) => (segment === 'bin' || segment === 'obj') && extension !== null && buildArtifactExtensions.has(extension));
  if (development || buildDirectory) {
    const context = development ?? buildDirectory ?? 'development';
    return { category: 'DEVELOPMENT', evidence: 'KNOWN_DEVELOPMENT_PATH', confidence: 'HIGH', ruleOrigin: 'CONTEXT_RULE', context, secondaryTags: [] };
  }
  return null;
}

export function classifyFileName(fileName: string, context: FileClassification | null = null): FileClassification {
  if (context) return context;
  const extension = normalizedExtension(fileName);
  if (extension) {
    const rule = extensionRegistry[extension];
    if (rule) {
      return { category: rule.category, evidence: 'EXTENSION_MATCH', confidence: rule.confidence, ruleOrigin: 'EXTENSION_REGISTRY', context: null, secondaryTags: [] };
    }
    return { category: 'OTHER', evidence: 'UNKNOWN_EXTENSION', confidence: 'LOW', ruleOrigin: 'FALLBACK', context: null, secondaryTags: [] };
  }
  return { category: 'OTHER', evidence: 'NO_EXTENSION', confidence: 'LOW', ruleOrigin: 'FALLBACK', context: null, secondaryTags: [] };
}

export function classifyFile(filePath: string): FileClassification {
  const pathSegments = segments(filePath);
  const name = pathSegments.at(-1) ?? filePath;
  const extension = normalizedExtension(name);
  const directory = pathSegments.slice(0, -1).join('\\');
  return classifyFileName(name, classifyContext(directory, extension));
}
