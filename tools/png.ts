// A tiny PNG writer, so sprites can be saved without a browser.
import { deflateSync, crc32 } from 'node:zlib';
import { writeFileSync } from 'node:fs';
import type { Px } from '../src/view/px.ts';

export function encodePng(p: Px, scale = 1): Buffer {
  const w = p.w * scale; const h = p.h * scale;
  const src = new Uint8Array(p.d.buffer, p.d.byteOffset, p.d.byteLength);
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (Math.floor(y / scale) * p.w + Math.floor(x / scale)) * 4; const o = y * (w * 4 + 1) + 1 + x * 4;
    raw[o] = src[i]; raw[o + 1] = src[i + 1]; raw[o + 2] = src[i + 2]; raw[o + 3] = src[i + 3];
  }
  const chunk = (t: string, d: Buffer): Buffer => {
    const b = Buffer.concat([Buffer.from(t), d]); const o = Buffer.alloc(b.length + 8);
    o.writeUInt32BE(d.length, 0); b.copy(o, 4); o.writeUInt32BE(crc32(b), b.length + 4); return o;
  };
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
export const savePng = (p: Px, file: string, scale = 1): void => writeFileSync(file, encodePng(p, scale));
