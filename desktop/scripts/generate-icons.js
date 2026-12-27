const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const rootIcon = path.join(__dirname, '..', '..', 'icons', 'logo-512.png');
const outDir = path.join(__dirname, '..', 'build');
const linuxDir = path.join(outDir, 'icons');
const LINUX_SIZES = [16, 24, 32, 48, 64, 128, 256, 512, 1024];

function icnsFromPngs(entries) {
  const chunks = [];
  for (const entry of entries) {
    const header = Buffer.alloc(8);
    header.write(entry.type, 0, 4, 'ascii');
    header.writeUInt32BE(entry.png.length + 8, 4);
    chunks.push(header, entry.png);
  }
  const body = Buffer.concat(chunks);
  const fileHeader = Buffer.alloc(8);
  fileHeader.write('icns', 0, 4, 'ascii');
  fileHeader.writeUInt32BE(body.length + 8, 4);
  return Buffer.concat([fileHeader, body]);
}

function icoFromPngs(images) {
  const count = images.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(count, 4);
  const dir = Buffer.alloc(16 * count);
  let offset = 6 + 16 * count;
  for (let i = 0; i < count; i++) {
    const img = images[i];
    const base = i * 16;
    dir.writeUInt8(img.size >= 256 ? 0 : img.size, base);
    dir.writeUInt8(img.size >= 256 ? 0 : img.size, base + 1);
    dir.writeUInt16LE(1, base + 4);
    dir.writeUInt16LE(32, base + 6);
    dir.writeUInt32LE(img.png.length, base + 8);
    dir.writeUInt32LE(offset, base + 12);
    offset += img.png.length;
  }
  return Buffer.concat([header, dir, ...images.map((img) => img.png)]);
}

async function render(size) {
  return sharp(rootIcon).resize(size, size, { kernel: 'lanczos3' }).png().toBuffer();
}

async function main() {
  if (!fs.existsSync(rootIcon)) throw new Error('Missing ' + rootIcon);
  fs.mkdirSync(linuxDir, { recursive: true });
  const pngs = new Map();
  for (const size of LINUX_SIZES) {
    const png = await render(size);
    pngs.set(size, png);
    fs.writeFileSync(path.join(linuxDir, size + 'x' + size + '.png'), png);
  }
  fs.writeFileSync(path.join(outDir, 'icon.png'), pngs.get(512));
  fs.writeFileSync(path.join(outDir, 'icon.ico'), icoFromPngs([16, 24, 32, 48, 64, 128, 256].map((size) => ({ size, png: pngs.get(size) }))));
  fs.writeFileSync(path.join(outDir, 'icon.icns'), icnsFromPngs([
    { type: 'ic07', png: pngs.get(128) },
    { type: 'ic08', png: pngs.get(256) },
    { type: 'ic09', png: pngs.get(512) },
    { type: 'ic10', png: pngs.get(1024) }
  ]));
  console.log('Wrote desktop icons in ' + outDir);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
