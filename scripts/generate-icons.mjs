import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const outDir = path.resolve(process.cwd(), 'public', 'icons');
fs.mkdirSync(outDir, { recursive: true });

// CRC32 table for valid PNG chunks
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n += 1) {
  let c = n;
  for (let k = 0; k < 8; k += 1) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * stride] = 0; // filter none
    rgba.copy(raw, y * stride + 1, y * width * 4, (y + 1) * width * 4);
  }

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function mix(a, b, t) {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function sdRoundedRect(px, py, cx, cy, hw, hh, r) {
  const qx = Math.abs(px - cx) - hw + r;
  const qy = Math.abs(py - cy) - hh + r;
  const out = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
  const inside = Math.min(Math.max(qx, qy), 0);
  return out + inside - r;
}

function sdSegment(px, py, ax, ay, bx, by) {
  const pax = px - ax;
  const pay = py - ay;
  const bax = bx - ax;
  const bay = by - ay;
  const h = Math.max(0, Math.min(1, (pax * bax + pay * bay) / (bax * bax + bay * bay)));
  return Math.hypot(pax - bax * h, pay - bay * h);
}

function renderIcon(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const aa = 1.3 / size;

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const u = (x + 0.5) / size;
      const v = (y + 0.5) / size;

      // Rich Mediterranean green gradient background
      let r = mix(22, 34, u * 0.5 + v * 0.5);
      let g = mix(94, 134, 1 - v * 0.65);
      let b = mix(60, 84, u * 0.6 + v * 0.3);

      // Subtle warm highlight circle at top-left
      const glow = 1 - smoothstep(0.0, 0.72, Math.hypot(u - 0.25, v - 0.22));
      r = mix(r, 72, glow * 0.28);
      g = mix(g, 185, glow * 0.28);
      b = mix(b, 118, glow * 0.22);

      // Cream shopping basket body (trapezoid approximated by rounded rect + angled rim)
      const basketBody = sdRoundedRect(u, v, 0.5, 0.59, 0.24, 0.145, 0.055);
      const basketRim = sdRoundedRect(u, v, 0.5, 0.455, 0.27, 0.032, 0.02);

      // Basket handles (two diagonal strokes)
      const leftHandle = sdSegment(u, v, 0.36, 0.45, 0.44, 0.27) - 0.026;
      const rightHandle = sdSegment(u, v, 0.64, 0.45, 0.56, 0.27) - 0.026;

      const creamDist = Math.min(basketBody, basketRim, leftHandle, rightHandle);
      const creamAlpha = 1 - smoothstep(-aa, aa, creamDist);

      r = mix(r, 248, creamAlpha);
      g = mix(g, 246, creamAlpha);
      b = mix(b, 240, creamAlpha);

      // Terracotta accent dot / fresh produce badge inside basket
      const tomatoDist = Math.hypot(u - 0.44, v - 0.38) - 0.058;
      const tomatoAlpha = 1 - smoothstep(-aa, aa, tomatoDist);
      r = mix(r, 212, tomatoAlpha);
      g = mix(g, 92, tomatoAlpha);
      b = mix(b, 50, tomatoAlpha);

      // Fresh basil leaf next to it
      const leafDist = Math.hypot((u - 0.57) * 1.15, (v - 0.36) * 0.85) - 0.052;
      const leafAlpha = 1 - smoothstep(-aa, aa, leafDist);
      r = mix(r, 118, leafAlpha);
      g = mix(g, 214, leafAlpha);
      b = mix(b, 132, leafAlpha);

      // Basket vertical ribs (subtle dark green cutouts inside basket body)
      const rib1 = sdSegment(u, v, 0.41, 0.53, 0.41, 0.66) - 0.015;
      const rib2 = sdSegment(u, v, 0.50, 0.53, 0.50, 0.66) - 0.015;
      const rib3 = sdSegment(u, v, 0.59, 0.53, 0.59, 0.66) - 0.015;
      const ribDist = Math.min(rib1, rib2, rib3);
      const ribAlpha = (1 - smoothstep(-aa, aa, ribDist)) * creamAlpha;
      r = mix(r, 27, ribAlpha);
      g = mix(g, 107, ribAlpha);
      b = mix(b, 69, ribAlpha);

      const idx = (y * size + x) * 4;
      rgba[idx] = Math.round(r);
      rgba[idx + 1] = Math.round(g);
      rgba[idx + 2] = Math.round(b);
      rgba[idx + 3] = 255;
    }
  }

  return encodePng(size, size, rgba);
}

const targets = [
  { outPath: path.join(outDir, 'icon-192.png'), size: 192 },
  { outPath: path.join(outDir, 'icon-512.png'), size: 512 },
  { outPath: path.join(outDir, 'apple-touch-icon.png'), size: 180 },
  {
    outPath: path.resolve(
      process.cwd(),
      'ios',
      'MenuCesta',
      'Assets.xcassets',
      'AppIcon.appiconset',
      'icon.png'
    ),
    size: 1024,
  },
];

for (const t of targets) {
  fs.mkdirSync(path.dirname(t.outPath), { recursive: true });
  const buf = renderIcon(t.size);
  fs.writeFileSync(t.outPath, buf);
  console.log(`Generated ${path.relative(process.cwd(), t.outPath)} (${t.size}x${t.size}, ${buf.length} bytes)`);
}
