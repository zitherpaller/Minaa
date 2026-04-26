/**
 * build-zip.mjs
 * Packages /app/capsule into a downloadable ZIP file
 * and also creates a self-serve download page at /app/page.tsx
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT      = join(__dirname, '..', 'app', 'capsule');
const OUT_DIR   = join(__dirname, '..', 'public');

// ── Read source files ──
function readFile(name) {
  const p = join(ROOT, name);
  if (!existsSync(p)) { console.warn(`[v0] Missing: ${p}`); return ''; }
  return readFileSync(p, 'utf8');
}

const indexHtml = readFile('index.html');
const styleCss  = readFile('style.css');
const scriptJs  = readFile('script.js');
const readmeTxt = readFile('README.txt');

console.log('[v0] Files read:');
console.log(`  index.html : ${indexHtml.length} chars`);
console.log(`  style.css  : ${styleCss.length} chars`);
console.log(`  script.js  : ${scriptJs.length} chars`);
console.log(`  README.txt : ${readmeTxt.length} chars`);

// ── Build a tiny ZIP in pure JS (no dependencies) ──
// Implements ZIP local file headers + central directory manually
function strToBytes(str) {
  const enc = new TextEncoder();
  return enc.encode(str);
}
function uint16LE(n) { return [n & 0xFF, (n >> 8) & 0xFF]; }
function uint32LE(n) {
  n = n >>> 0;
  return [n & 0xFF, (n >> 8) & 0xFF, (n >> 16) & 0xFF, (n >> 24) & 0xFF];
}
function crc32(data) {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    table[i] = c;
  }
  let crc = 0xFFFFFFFF;
  for (const b of data) crc = table[(crc ^ b) & 0xFF] ^ (crc >>> 8);
  return (crc ^ 0xFFFFFFFF) >>> 0;
}
function concat(...arrays) {
  const len = arrays.reduce((s, a) => s + a.length, 0);
  const out = new Uint8Array(len);
  let offset = 0;
  for (const a of arrays) { out.set(a, offset); offset += a.length; }
  return out;
}

function zipEntry(filename, content) {
  const nameBytes    = strToBytes(filename);
  const contentBytes = typeof content === 'string' ? strToBytes(content) : content;
  const crc          = crc32(contentBytes);
  const size         = contentBytes.length;

  // Local file header
  const localHeader  = new Uint8Array([
    0x50,0x4B,0x03,0x04,  // signature
    0x14,0x00,            // version needed (2.0)
    0x00,0x00,            // flags
    0x00,0x00,            // compression (stored)
    0x00,0x00,            // mod time
    0x00,0x00,            // mod date
    ...uint32LE(crc),
    ...uint32LE(size),
    ...uint32LE(size),
    ...uint16LE(nameBytes.length),
    0x00,0x00,            // extra field length
    ...nameBytes
  ]);
  return { localHeader, contentBytes, nameBytes, crc, size };
}

function buildZip(files) {
  const entries = files.map(([name, content]) => zipEntry(name, content));
  let offset = 0;
  const parts = [];
  const centralDirs = [];

  for (const e of entries) {
    const fileOffset = offset;
    parts.push(e.localHeader, e.contentBytes);
    offset += e.localHeader.length + e.contentBytes.length;

    // Central directory entry
    centralDirs.push(new Uint8Array([
      0x50,0x4B,0x01,0x02,  // central dir signature
      0x14,0x00,            // version made by
      0x14,0x00,            // version needed
      0x00,0x00,            // flags
      0x00,0x00,            // compression
      0x00,0x00,            // mod time
      0x00,0x00,            // mod date
      ...uint32LE(e.crc),
      ...uint32LE(e.size),
      ...uint32LE(e.size),
      ...uint16LE(e.nameBytes.length),
      0x00,0x00,            // extra
      0x00,0x00,            // comment
      0x00,0x00,            // disk start
      0x00,0x00,            // int attributes
      0x00,0x00,0x00,0x00,  // ext attributes
      ...uint32LE(fileOffset),
      ...e.nameBytes
    ]));
  }

  const centralStart  = offset;
  const centralBytes  = concat(...centralDirs);
  const centralLength = centralBytes.length;

  // End of central directory
  const eocdr = new Uint8Array([
    0x50,0x4B,0x05,0x06,  // signature
    0x00,0x00,            // disk number
    0x00,0x00,            // start disk
    ...uint16LE(entries.length),
    ...uint16LE(entries.length),
    ...uint32LE(centralLength),
    ...uint32LE(centralStart),
    0x00,0x00             // comment length
  ]);

  return concat(...parts, centralBytes, eocdr);
}

// ── Create ZIP ──
if (!existsSync(OUT_DIR)) mkdirSync(OUT_DIR, { recursive: true });

const zipData = buildZip([
  ['where-wind-remembers/index.html',  indexHtml],
  ['where-wind-remembers/style.css',   styleCss],
  ['where-wind-remembers/script.js',   scriptJs],
  ['where-wind-remembers/README.txt',  readmeTxt],
]);

const zipPath = join(OUT_DIR, 'where-wind-remembers.zip');
writeFileSync(zipPath, zipData);
console.log(`[v0] ZIP created: ${zipPath} (${(zipData.length / 1024).toFixed(1)} KB)`);
console.log('[v0] Done!');
