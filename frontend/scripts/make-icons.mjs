// Draws the app icons (a steering wheel on a blue square) as PNG files with no image library: node scripts/make-icons.mjs
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc(body), body.length + 4);
  return out;
};

/** A steering wheel: outer ring, three spokes and a hub, white on blue. `inset` shrinks it for maskable icons. */
function icon(size, { rounded, inset }) {
  const blue = [29, 78, 216];
  const white = [255, 255, 255];
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const c = size / 2;
  const r = size * (0.5 - inset);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const dx = x + 0.5 - c;
      const dy = y + 0.5 - c;
      const d = Math.hypot(dx, dy);
      const angle = Math.atan2(dy, dx);
      const ring = d <= r && d >= r * 0.82;
      const hub = d <= r * 0.2;
      // spokes at 180 degrees (left), 0 (right) and 90 (down)
      const spoke =
        d <= r * 0.84 &&
        [Math.PI, 0, Math.PI / 2].some(
          (a) => Math.abs(Math.sin(angle - a)) * d < r * 0.09 && Math.cos(angle - a) > 0,
        );
      const inRound =
        !rounded ||
        Math.hypot(
          Math.max(Math.abs(dx) - (c - size * 0.2), 0),
          Math.max(Math.abs(dy) - (c - size * 0.2), 0),
        ) <=
          size * 0.2;
      const px = ring || hub || spoke ? white : blue;
      const o = y * (size * 4 + 1) + 1 + x * 4;
      raw[o] = px[0];
      raw[o + 1] = px[1];
      raw[o + 2] = px[2];
      raw[o + 3] = inRound ? 255 : 0;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const out = new URL('../public/', import.meta.url);
writeFileSync(new URL('icon-192.png', out), icon(192, { rounded: true, inset: 0.12 }));
writeFileSync(new URL('icon-512.png', out), icon(512, { rounded: true, inset: 0.12 }));
writeFileSync(new URL('icon-maskable-512.png', out), icon(512, { rounded: false, inset: 0.28 })); // full bleed, wheel inside the safe zone
writeFileSync(new URL('apple-touch-icon.png', out), icon(180, { rounded: false, inset: 0.14 }));
console.warn('icons written');
