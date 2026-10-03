import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

const [installerArg, siteArg] = process.argv.slice(2);
if (!installerArg || !siteArg) {
  throw new Error('Uso: node scripts/prepare-release-site.mjs <installer.exe> <site-dist>');
}

const installerPath = path.resolve(installerArg);
const siteDist = path.resolve(siteArg);
const partsDir = path.join(siteDist, 'downloads', 'parts');
const installerName = 'NEXACT-Storage-0.2.0-Early-Access-Windows-x64.exe';
const chunkSize = 10 * 1024 * 1024;
const installer = await readFile(installerPath);
const sha256 = createHash('sha256').update(installer).digest('hex').toUpperCase();

await mkdir(partsDir, { recursive: true });
for (const entry of await readdir(partsDir)) {
  if (/^NEXACT-Storage-.*\.exe\.part\d+$/.test(entry)) {
    await rm(path.join(partsDir, entry));
  }
}

const parts = [];
for (let offset = 0, index = 1; offset < installer.length; offset += chunkSize, index += 1) {
  const chunk = installer.subarray(offset, Math.min(offset + chunkSize, installer.length));
  const name = `${installerName}.part${String(index).padStart(2, '0')}`;
  await writeFile(path.join(partsDir, name), chunk);
  parts.push({
    name,
    bytes: chunk.length,
    sha256: createHash('sha256').update(chunk).digest('hex').toUpperCase(),
  });
}

const manifest = { file: installerName, bytes: installer.length, sha256, parts };
await writeFile(path.join(siteDist, 'downloads', 'PARTS.json'), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
await writeFile(
  path.join(siteDist, 'downloads', 'SHA256SUMS.txt'),
  `${sha256}  ${installerName}\n${parts.map((part) => `${part.sha256}  parts/${part.name}`).join('\n')}\n`,
  'utf8',
);

const indexPath = path.join(siteDist, 'index.html');
let html = await readFile(indexPath, 'utf8');
html = html
  .replaceAll('__INSTALLER_SHA256__', sha256)
  .replaceAll('__INSTALLER_BYTES__', String(installer.length))
  .replaceAll('__INSTALLER_PARTS__', String(parts.length))
  .replace(/(<span id="sha">)[A-F0-9]{64}(<\/span>)/, `$1${sha256}$2`)
  .replace(/(<span id="bytes">)\d+(<\/span>)/, `$1${installer.length}$2`)
  .replace(/(<span id="download-sha">)[A-F0-9]{64}(<\/span>)/, `$1${sha256}$2`)
  .replace(/Array\.from\(\{length: \d+\}/, `Array.from({length: ${parts.length}}`)
  .replace(/const installerBytes = \d+;/, `const installerBytes = ${installer.length};`)
  .replace(/const installerSha256 = '[A-F0-9]{64}';/, `const installerSha256 = '${sha256}';`);
await writeFile(indexPath, html, 'utf8');

const actualSize = (await stat(installerPath)).size;
console.log(JSON.stringify({ installerPath, siteDist, bytes: actualSize, sha256, parts: parts.length }, null, 2));
