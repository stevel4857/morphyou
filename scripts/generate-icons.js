#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'icons');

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

function mix(dst, src) {
  const srcA = src[3] / 255;
  const dstA = dst[3] / 255;
  const outA = srcA + dstA * (1 - srcA);
  if (outA <= 0) return [0, 0, 0, 0];
  return [
    Math.round((src[0] * srcA + dst[0] * dstA * (1 - srcA)) / outA),
    Math.round((src[1] * srcA + dst[1] * dstA * (1 - srcA)) / outA),
    Math.round((src[2] * srcA + dst[2] * dstA * (1 - srcA)) / outA),
    Math.round(outA * 255)
  ];
}

function createCanvas(size) {
  return { size: size, data: Buffer.alloc(size * size * 4) };
}

function setPixel(canvas, x, y, color) {
  x = Math.round(x);
  y = Math.round(y);
  if (x < 0 || y < 0 || x >= canvas.size || y >= canvas.size) return;
  const i = (y * canvas.size + x) * 4;
  const next = mix(
    [canvas.data[i], canvas.data[i + 1], canvas.data[i + 2], canvas.data[i + 3]],
    color
  );
  canvas.data[i] = next[0];
  canvas.data[i + 1] = next[1];
  canvas.data[i + 2] = next[2];
  canvas.data[i + 3] = next[3];
}

function cover(distance, width) {
  return Math.max(0, Math.min(1, width - distance + 0.5));
}

function fillRoundedRect(canvas, radius, color) {
  const size = canvas.size;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const cx = px < radius ? radius : px > size - radius ? size - radius : px;
      const cy = py < radius ? radius : py > size - radius ? size - radius : py;
      const dx = px - cx;
      const dy = py - cy;
      const dist = Math.hypot(dx, dy);
      const inCorner = (px < radius || px > size - radius) && (py < radius || py > size - radius);
      const alpha = inCorner ? cover(dist, radius) : 1;
      if (alpha > 0) setPixel(canvas, x, y, [color[0], color[1], color[2], Math.round(alpha * 255)]);
    }
  }
}

function strokeCircle(canvas, cx, cy, radius, stroke, color) {
  const size = canvas.size;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.abs(Math.hypot(x + 0.5 - cx, y + 0.5 - cy) - radius);
      const alpha = cover(d, stroke / 2);
      if (alpha > 0) setPixel(canvas, x, y, [color[0], color[1], color[2], Math.round(alpha * 255)]);
    }
  }
}

function strokeLine(canvas, x0, y0, x1, y1, stroke, color) {
  const size = canvas.size;
  const vx = x1 - x0;
  const vy = y1 - y0;
  const len2 = vx * vx + vy * vy || 1;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      let t = ((px - x0) * vx + (py - y0) * vy) / len2;
      t = Math.max(0, Math.min(1, t));
      const d = Math.hypot(px - (x0 + t * vx), py - (y0 + t * vy));
      const alpha = cover(d, stroke / 2);
      if (alpha > 0) setPixel(canvas, x, y, [color[0], color[1], color[2], Math.round(alpha * 255)]);
    }
  }
}

function fillTriangle(canvas, a, b, c, color) {
  const minX = Math.floor(Math.min(a[0], b[0], c[0]));
  const maxX = Math.ceil(Math.max(a[0], b[0], c[0]));
  const minY = Math.floor(Math.min(a[1], b[1], c[1]));
  const maxY = Math.ceil(Math.max(a[1], b[1], c[1]));

  function edge(px, py, p0, p1) {
    return (px - p1[0]) * (p0[1] - p1[1]) - (p0[0] - p1[0]) * (py - p1[1]);
  }

  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      let hits = 0;
      for (let oy = 0; oy < 2; oy++) {
        for (let ox = 0; ox < 2; ox++) {
          const px = x + 0.25 + ox * 0.5;
          const py = y + 0.25 + oy * 0.5;
          const e1 = edge(px, py, a, b);
          const e2 = edge(px, py, b, c);
          const e3 = edge(px, py, c, a);
          const hasNeg = e1 < 0 || e2 < 0 || e3 < 0;
          const hasPos = e1 > 0 || e2 > 0 || e3 > 0;
          if (!(hasNeg && hasPos)) hits++;
        }
      }
      if (hits) setPixel(canvas, x, y, [color[0], color[1], color[2], Math.round((hits / 4) * 255)]);
    }
  }
}

function downsample(src, factor) {
  const size = src.size / factor;
  const out = createCanvas(size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let oy = 0; oy < factor; oy++) {
        for (let ox = 0; ox < factor; ox++) {
          const i = (((y * factor + oy) * src.size) + (x * factor + ox)) * 4;
          r += src.data[i];
          g += src.data[i + 1];
          b += src.data[i + 2];
          a += src.data[i + 3];
        }
      }
      const n = factor * factor;
      const i = (y * size + x) * 4;
      out.data[i] = Math.round(r / n);
      out.data[i + 1] = Math.round(g / n);
      out.data[i + 2] = Math.round(b / n);
      out.data[i + 3] = Math.round(a / n);
    }
  }
  return out;
}

function renderIcon(size) {
  const factor = size <= 16 ? 8 : 4;
  const canvas = createCanvas(size * factor);
  const s = canvas.size;
  fillRoundedRect(canvas, s * 0.22, [17, 19, 24]);
  const stroke = Math.max(factor * 1.4, s * 0.0625);
  strokeCircle(canvas, s * 0.4375, s * 0.4375, s * 0.203, stroke, [138, 180, 248]);
  strokeLine(canvas, s * 0.594, s * 0.594, s * 0.797, s * 0.797, stroke, [138, 180, 248]);
  fillTriangle(
    canvas,
    [s * 0.375, s * 0.348],
    [s * 0.375, s * 0.527],
    [s * 0.535, s * 0.4375],
    [241, 243, 244]
  );
  const small = downsample(canvas, factor);
  return encodePng(size, size, small.data);
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  [16, 48, 128].forEach(function (size) {
    const file = path.join(OUT_DIR, 'icon' + size + '.png');
    fs.writeFileSync(file, renderIcon(size));
    console.log('Wrote', path.relative(ROOT, file));
  });
}

main();
