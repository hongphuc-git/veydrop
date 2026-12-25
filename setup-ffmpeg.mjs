// SPDX-License-Identifier: MIT
// Local installation only: never download or redistribute the binary.
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const source = process.argv[2];
if (!source) throw Error('Usage: node setup-ffmpeg.mjs <path-to-ffmpeg-core.wasm>');
const data = readFileSync(source);
const expected = '9f57947a5bd530d8f00c5b3f2cb2a3492faa7e5d823315342d6a8656d0a6b7b7';
if (createHash('sha256').update(data).digest('hex') !== expected) throw Error('Unexpected FFmpeg build. Nothing installed.');
const dir = new URL('./ffmpeg/', import.meta.url);
mkdirSync(dir, {recursive:true});
writeFileSync(new URL('ffmpeg-core.wasm',dir),data,{flag:'wx'});
console.log('Matching local FFmpeg core installed. Reload Veydrop when transfers are idle.');
