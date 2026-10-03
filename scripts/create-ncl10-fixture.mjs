import { mkdir, open, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

const target = path.resolve(process.argv[2] ?? '.tmp/ncl10-fixture');
if (path.basename(target) !== 'ncl10-fixture') throw new Error('Fixture target must end in ncl10-fixture');
await rm(target, { recursive: true, force: true });
const cache = path.join(target, '.npm-cache');
const imageDirectory = path.join(target, 'Android', 'Sdk', 'system-images', 'android-35', 'google_apis', 'x86_64');
await mkdir(cache, { recursive: true });
await mkdir(imageDirectory, { recursive: true });
await writeFile(path.join(cache, 'nexact-smoke-cache.tmp'), Buffer.alloc(16 * 1024, 7));
const image = path.join(imageDirectory, 'system.img');
const handle = await open(image, 'w');
await handle.truncate(128 * 1024 * 1024);
await handle.close();
await writeFile(path.join(target, 'mystery.blob'), Buffer.alloc(2048, 3));
console.log(JSON.stringify({ target, image, logicalBytes: 128 * 1024 * 1024 }));
