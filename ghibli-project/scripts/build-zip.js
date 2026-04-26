/**
 * build-zip.js (CommonJS / Node.js)
 * Packages the time capsule files into a ZIP
 */

const fs   = require('fs');
const path = require('path');

const ROOT    = path.join(__dirname, '..', 'app', 'capsule');
const OUT_DIR = path.join(__dirname, '..', 'public');

function readFile(name) {
  const p = path.join(ROOT, name);
  if (!fs.existsSync(p)) { console.warn('[v0] Missing:', p); return ''; }
  return fs.readFileSync(p, 'utf8');
}

const indexHtml = readFile('index.html');
const styleCss  = readFile('style.css');
const scriptJs  = readFile('script.js');
const readmeTxt = readFile('README.txt');

console.log('[v0] Files loaded:');
console.log('  index.html :', indexHtml.length, 'chars');
console.log('  style.css  :', styleCss.length,  'chars');
console.log('  script.js  :', scriptJs.length,  'chars');
console.log('  README.txt :', readmeTxt.length,  'chars');

// ── Pure-JS ZIP builder (stored, no compression) ──

function uint16LE(n) {
  return Buffer.from([n & 0xFF, (n >> 8) & 0xFF]);
}
function uint32LE(n) {
  n = n >>> 0;
  return Buffer.from([n & 0xFF, (n >> 8) & 0xFF, (n >> 16) & 0xFF, (n >> 24) & 0xFF]);
}

function crc32(buf) {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    table[i] = c;
  }
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) crc = table[(crc ^ buf[i]) & 0xFF] ^ (crc >>> 8);
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

function makeEntry(filename, contentStr) {
  const nameBytes    = Buffer.from(filename, 'utf8');
  const contentBytes = Buffer.from(contentStr, 'utf8');
  const crc          = crc32(contentBytes);
  const size         = contentBytes.length;

  const localHeader = Buffer.concat([
    Buffer.from([0x50,0x4B,0x03,0x04]),  // sig
    uint16LE(0x0014),                    // version needed
    uint16LE(0x0000),                    // flags
    uint16LE(0x0000),                    // method = stored
    uint16LE(0x0000),                    // mod time
    uint16LE(0x0000),                    // mod date
    uint32LE(crc),
    uint32LE(size),
    uint32LE(size),
    uint16LE(nameBytes.length),
    uint16LE(0),                         // extra field len
    nameBytes
  ]);
  return { localHeader, contentBytes, nameBytes, crc, size };
}

function buildZip(files) {
  const entries = files.map(([n, c]) => makeEntry(n, c));
  const localParts = [];
  const centralDirs = [];
  let offset = 0;

  for (const e of entries) {
    const fileOffset = offset;
    localParts.push(e.localHeader, e.contentBytes);
    offset += e.localHeader.length + e.contentBytes.length;

    centralDirs.push(Buffer.concat([
      Buffer.from([0x50,0x4B,0x01,0x02]),
      uint16LE(0x0014), uint16LE(0x0014),
      uint16LE(0x0000), uint16LE(0x0000),
      uint16LE(0x0000), uint16LE(0x0000),
      uint32LE(e.crc),
      uint32LE(e.size), uint32LE(e.size),
      uint16LE(e.nameBytes.length),
      uint16LE(0), uint16LE(0),
      uint16LE(0), uint16LE(0),
      uint32LE(0x00000000),
      uint32LE(fileOffset),
      e.nameBytes
    ]));
  }

  const centralStart = offset;
  const centralBuf   = Buffer.concat(centralDirs);

  const eocdr = Buffer.concat([
    Buffer.from([0x50,0x4B,0x05,0x06]),
    uint16LE(0), uint16LE(0),
    uint16LE(entries.length), uint16LE(entries.length),
    uint32LE(centralBuf.length),
    uint32LE(centralStart),
    uint16LE(0)
  ]);

  return Buffer.concat([...localParts, centralBuf, eocdr]);
}

// ── Write ZIP ──
if (!fs.existsSync(OUT_DIR)) fs.mkdirSync(OUT_DIR, { recursive: true });

const zipBuf  = buildZip([
  ['where-wind-remembers/index.html', indexHtml],
  ['where-wind-remembers/style.css',  styleCss],
  ['where-wind-remembers/script.js',  scriptJs],
  ['where-wind-remembers/README.txt', readmeTxt],
]);

const zipPath = path.join(OUT_DIR, 'where-wind-remembers.zip');
fs.writeFileSync(zipPath, zipBuf);
console.log('[v0] ZIP written to:', zipPath);
console.log('[v0] ZIP size:', (zipBuf.length / 1024).toFixed(1), 'KB');
console.log('[v0] All done!');
