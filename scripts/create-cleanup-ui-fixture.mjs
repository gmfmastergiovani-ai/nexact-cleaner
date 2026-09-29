import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const target = process.argv[2];
if (!target || !path.isAbsolute(target) || !/ncl-04b-ui-smoke-[a-f0-9-]+$/i.test(path.basename(target))) {
  throw new Error('Expected a unique absolute ncl-04b-ui-smoke-<id> target');
}
await mkdir(target, { recursive: false });
const filePath = path.join(target, 'ui-smoke.tmp');
await writeFile(filePath, Buffer.alloc(6144, 7));
console.log(JSON.stringify({ target, filePath, bytes: 6144 }));
