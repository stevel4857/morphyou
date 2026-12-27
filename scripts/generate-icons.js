#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'icons');
const SOURCE = path.join(OUT_DIR, 'logo-512.png');

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      const mask = -(crc & 1);
      crc = (crc >>> 1) ^ (0xedb88320 & mask);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (width * 4 + 1);
    raw[rowStart] = 0;
    rgba.copy(raw, rowStart + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function decodePng(buf) {
  if (buf.slice(0, 8).toString('hex') !== '89504e470d0a1a0a') {
    throw new Error('Not a PNG');
  }
  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  const idat = [];
  while (offset < buf.length) {
    const length = buf.readUInt32BE(offset);
    const type = buf.slice(offset + 4, offset + 8).toString('ascii');
    const data = buf.slice(offset + 8, offset + 8 + length);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
    } else if (type === 'IDAT') {
      idat.push(data);
    } else if (type === 'IEND') {
      break;
    }
    offset += 12 + length;
  }
  if (bitDepth !== 8 || colorType !== 6) {
    throw new Error('Expected 8-bit RGBA PNG');
  }
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = width * 4;
  const rgba = Buffer.alloc(width * height * 4);
  let src = 0;
  let prev = Buffer.alloc(stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[src++];
    const row = Buffer.from(raw.slice(src, src + stride));
    src += stride;
    for (let x = 0; x < stride; x++) {
      const left = x >= 4 ? row[x - 4] : 0;
      const up = prev[x];
      const upLeft = x >= 4 ? prev[x - 4] : 0;
      if (filter === 1) row[x] = (row[x] + left) & 255;
      else if (filter === 2) row[x] = (row[x] + up) & 255;
      else if (filter === 3) row[x] = (row[x] + Math.floor((left + up) / 2)) & 255;
      else if (filter === 4) row[x] = (row[x] + paeth(left, up, upLeft)) & 255;
      else if (filter !== 0) throw new Error('Unsupported PNG filter ' + filter);
    }
    row.copy(rgba, y * stride);
    prev = row;
  }
  return { width: width, height: height, rgba: rgba };
}

function resizeArea(src, destSize) {
  const out = Buffer.alloc(destSize * destSize * 4);
  const scaleX = src.width / destSize;
  const scaleY = src.height / destSize;
  for (let y = 0; y < destSize; y++) {
    const y0 = y * scaleY;
    const y1 = (y + 1) * scaleY;
    for (let x = 0; x < destSize; x++) {
      const x0 = x * scaleX;
      const x1 = (x + 1) * scaleX;
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      let w = 0;
      const iy0 = Math.floor(y0);
      const iy1 = Math.min(src.height - 1, Math.ceil(y1) - 1);
      const ix0 = Math.floor(x0);
      const ix1 = Math.min(src.width - 1, Math.ceil(x1) - 1);
      for (let iy = iy0; iy <= iy1; iy++) {
        const wy = Math.min(y1, iy + 1) - Math.max(y0, iy);
        if (wy <= 0) continue;
        for (let ix = ix0; ix <= ix1; ix++) {
          const wx = Math.min(x1, ix + 1) - Math.max(x0, ix);
          if (wx <= 0) continue;
          const weight = wx * wy;
          const i = (iy * src.width + ix) * 4;
          const alpha = src.rgba[i + 3] / 255;
          r += src.rgba[i] * alpha * weight;
          g += src.rgba[i + 1] * alpha * weight;
          b += src.rgba[i + 2] * alpha * weight;
          a += src.rgba[i + 3] * weight;
          w += weight;
        }
      }
      const o = (y * destSize + x) * 4;
      const alpha = w ? a / w : 0;
      out[o + 3] = Math.round(alpha);
      if (alpha > 0) {
        const premul = (a / 255) || 1;
        out[o] = Math.round(r / premul);
        out[o + 1] = Math.round(g / premul);
        out[o + 2] = Math.round(b / premul);
      }
    }
  }
  return out;
}

function main() {
  if (!fs.existsSync(SOURCE)) {
    throw new Error('Missing icons/logo-512.png');
  }
  const src = decodePng(fs.readFileSync(SOURCE));
  fs.mkdirSync(OUT_DIR, { recursive: true });
  [16, 48, 128].forEach(function (size) {
    const file = path.join(OUT_DIR, 'icon' + size + '.png');
    fs.writeFileSync(file, encodePng(size, size, resizeArea(src, size)));
    console.log('Wrote', path.relative(ROOT, file));
  });
}

main();
