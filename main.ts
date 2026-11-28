// Melody in Frame: Show Your SYMPHONY Prelude Notes.
// Renders the entrant's real "Your Melody" section as a 1024x1024 PNG.
// The melody is derived from the entrant's wallet address with the public
// recipe published by SYMPHONY (melody.js, Open Score):
//   h = keccak-256(address bytes); note i = SCALE[h[i] mod 10];
//   SCALE = C-major pentatonic [C4 D4 E4 G4 A4 C5 D5 E5 G5 A5];
//   note i lasts 0.5 beat if h[8+i] is even, else 1 beat; 1 beat = 0.45 s.
// No network, no randomness, no time: two runs are byte-identical.
// Writes /output/entry.png (or $OUTPUT_PATH, else ./entry.png).

import * as fs from "node:fs";
import * as zlib from "node:zlib";

// ---------------------------------------------------------------------------
// Keccak-256 (FIPS 202), pure TypeScript, BigInt lanes.
// ---------------------------------------------------------------------------
const MASK64 = (1n << 64n) - 1n;
const KECCAK_RC = [
  0x0000000000000001n, 0x0000000000008082n, 0x800000000000808an,
  0x8000000080008000n, 0x000000000000808bn, 0x0000000080000001n,
  0x8000000080008081n, 0x8000000000008009n, 0x000000000000008an,
  0x0000000000000088n, 0x0000000080008009n, 0x000000008000000an,
  0x000000008000808bn, 0x800000000000008bn, 0x8000000000008089n,
  0x8000000000008003n, 0x8000000000008002n, 0x8000000000000080n,
  0x000000000000800an, 0x800000008000000an, 0x8000000080008081n,
  0x8000000000008080n, 0x0000000080000001n, 0x8000000080008008n,
];
const KECCAK_R = [
  // Rotation offsets in pi-traversal order: the value moved at step i
  // comes from the source lane visited at that step, so the offset
  // belongs to the source lane, not the destination.
  1, 3, 6, 10, 15, 21, 28, 36, 45, 55, 2, 14,
  27, 41, 56, 8, 25, 43, 62, 18, 39, 61, 20, 44,
];
const KECCAK_PILN = [
  10, 7, 11, 17, 18, 3, 5, 16, 8, 21, 24, 4,
  15, 23, 19, 13, 12, 2, 20, 14, 22, 9, 6, 1,
];

function rotl64(v: bigint, n: number): bigint {
  const b = BigInt(n);
  return (((v << b) | (v >> (64n - b))) & MASK64);
}

function keccakF1600(a: BigUint64Array): void {
  const b = new BigUint64Array(25);
  const c = new BigUint64Array(5);
  const d = new BigUint64Array(5);
  for (let round = 0; round < 24; round++) {
    for (let x = 0; x < 5; x++) {
      c[x] = a[x] ^ a[x + 5] ^ a[x + 10] ^ a[x + 15] ^ a[x + 20];
    }
    for (let x = 0; x < 5; x++) {
      d[x] = c[(x + 4) % 5] ^ rotl64(c[(x + 1) % 5], 1);
    }
    for (let x = 0; x < 5; x++) {
      for (let y = 0; y < 5; y++) a[x + 5 * y] ^= d[x];
    }
    b[0] = a[0];
    let t = a[1];
    for (let i = 0; i < 24; i++) {
      const j = KECCAK_PILN[i];
      b[j] = rotl64(t, KECCAK_R[i]);
      t = a[j];
    }
    for (let y = 0; y < 5; y++) {
      for (let x = 0; x < 5; x++) {
        a[x + 5 * y] =
          b[x + 5 * y] ^ (~b[((x + 1) % 5) + 5 * y] & b[((x + 2) % 5) + 5 * y]);
      }
    }
    a[0] ^= KECCAK_RC[round];
  }
}

function keccak256(data: Uint8Array): Uint8Array {
  const rate = 136;
  const state = new BigUint64Array(25);
  const padded = new Uint8Array(
    Math.floor((data.length + 1 + rate - 1) / rate) * rate,
  );
  padded.set(data);
  padded[data.length] = 0x01;
  padded[padded.length - 1] |= 0x80;
  const view = new DataView(padded.buffer);
  for (let off = 0; off < padded.length; off += rate) {
    for (let i = 0; i < rate / 8; i++) {
      state[i] ^= view.getBigUint64(off + i * 8, true);
    }
    keccakF1600(state);
  }
  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  for (let i = 0; i < 4; i++) outView.setBigUint64(i * 8, state[i], true);
  return out;
}

// ---------------------------------------------------------------------------
// Melody derivation (public recipe, locked 2026-11-22 by the site).
// ---------------------------------------------------------------------------
const WALLET = "0xeaa99665a0cA3df9668E312eBaa762280bCDA3b3";
const SCALE = ["C4", "D4", "E4", "G4", "A4", "C5", "D5", "E5", "G5", "A5"];
const MIDI: Record<string, number> = {
  C4: 60, D4: 62, E4: 64, G4: 67, A4: 69,
  C5: 72, D5: 74, E5: 76, G5: 79, A5: 81,
};
const BEAT_SECONDS = 0.45;

type Note = { name: string; midi: number; beats: number };

function deriveMelody(address: string): Note[] {
  const bytes = new Uint8Array(20);
  for (let i = 0; i < 20; i++) {
    bytes[i] = parseInt(address.slice(2 + i * 2, 4 + i * 2), 16);
  }
  const h = keccak256(bytes);
  const notes: Note[] = [];
  for (let i = 0; i < 8; i++) {
    const name = SCALE[h[i] % 10];
    notes.push({ name, midi: MIDI[name], beats: h[8 + i] % 2 === 0 ? 0.5 : 1 });
  }
  return notes;
}

// Diatonic index on the treble staff (C4 = 0, each letter-name step = 1).
function diatonicIndex(name: string): number {
  const steps: Record<string, number> = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 };
  const letter = name[0];
  const octave = parseInt(name[1], 10);
  return (octave - 4) * 7 + steps[letter];
}

// ---------------------------------------------------------------------------
// PNG encoder (pure Node built-ins: zlib deflate + manual chunks).
// ---------------------------------------------------------------------------
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(8 + data.length + 4);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, "ascii"), data])), 8 + data.length);
  return out;
}

function pngEncode(width: number, height: number, rgba: Buffer): Buffer {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", idat),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------------------
// Rasterizer: draw in a 1024x1024 space, supersampled 2x, then downsample.
// ---------------------------------------------------------------------------
const W = 1024;
const H = 1024;
const SS = 2;
const buf = Buffer.alloc(W * SS * H * SS * 4);

type RGBA = [number, number, number, number];

function blend(x: number, y: number, c: RGBA): void {
  if (x < 0 || y < 0 || x >= W * SS || y >= H * SS) return;
  const i = (y * W * SS + x) * 4;
  const a = c[3] / 255;
  buf[i] = Math.round(c[0] * a + buf[i] * (1 - a));
  buf[i + 1] = Math.round(c[1] * a + buf[i + 1] * (1 - a));
  buf[i + 2] = Math.round(c[2] * a + buf[i + 2] * (1 - a));
  buf[i + 3] = 255;
}

function disc(cx: number, cy: number, r: number, c: RGBA): void {
  const X = Math.round(cx * SS);
  const Y = Math.round(cy * SS);
  const R = Math.max(1, Math.round(r * SS));
  for (let y = Y - R; y <= Y + R; y++) {
    for (let x = X - R; x <= X + R; x++) {
      const dx = (x - X) / R;
      const dy = (y - Y) / R;
      if (dx * dx + dy * dy <= 1) blend(x, y, c);
    }
  }
}

function line(x1: number, y1: number, x2: number, y2: number, w: number, c: RGBA): void {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  const steps = Math.max(1, Math.ceil(len * SS / Math.max(1, w * SS * 0.4)));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    disc(x1 + dx * t, y1 + dy * t, w / 2, c);
  }
}

function polyline(pts: [number, number][], w: number, c: RGBA): void {
  for (let i = 0; i + 1 < pts.length; i++) {
    line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], w, c);
  }
}

function fillRect(x: number, y: number, w: number, h: number, c: RGBA): void {
  const X0 = Math.round(x * SS);
  const Y0 = Math.round(y * SS);
  const X1 = Math.round((x + w) * SS);
  const Y1 = Math.round((y + h) * SS);
  for (let y0 = Y0; y0 < Y1; y0++) {
    for (let x0 = X0; x0 < X1; x0++) blend(x0, y0, c);
  }
}

function ellipse(cx: number, cy: number, rx: number, ry: number, rot: number, c: RGBA): void {
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  const X0 = Math.round((cx - rx - 2) * SS);
  const X1 = Math.round((cx + rx + 2) * SS);
  const Y0 = Math.round((cy - ry - 2) * SS);
  const Y1 = Math.round((cy + ry + 2) * SS);
  for (let y = Y0; y <= Y1; y++) {
    for (let x = X0; x <= X1; x++) {
      const dx = (x / SS - cx) / rx;
      const dy = (y / SS - cy) / ry;
      const u = dx * cos + dy * sin;
      const v = -dx * sin + dy * cos;
      if (u * u + v * v <= 1) blend(x, y, c);
    }
  }
}

function roundRect(x: number, y: number, w: number, h: number, r: number, fill: RGBA, stroke: RGBA, sw: number): void {
  // Fill: scan rows, rounded corners.
  for (let yy = Math.round(y * SS); yy < Math.round((y + h) * SS); yy++) {
    for (let xx = Math.round(x * SS); xx < Math.round((x + w) * SS); xx++) {
      const px = xx / SS;
      const py = yy / SS;
      const cx = Math.min(Math.max(px, x + r), x + w - r);
      const cy = Math.min(Math.max(py, y + r), y + h - r);
      if ((px - cx) * (px - cx) + (py - cy) * (py - cy) <= r * r) blend(xx, yy, fill);
    }
  }
  // Stroke: four lines + corner arcs (approximated by short segments).
  line(x + r, y, x + w - r, y, sw, stroke);
  line(x + r, y + h, x + w - r, y + h, sw, stroke);
  line(x, y + r, x, y + h - r, sw, stroke);
  line(x + w, y + r, x + w, y + h - r, sw, stroke);
  const arc = (cx: number, cy: number, a0: number) => {
    const pts: [number, number][] = [];
    for (let i = 0; i <= 8; i++) {
      const a = a0 + (i / 8) * (Math.PI / 2);
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
    polyline(pts, sw, stroke);
  };
  arc(x + w - r, y + r, -Math.PI / 2);
  arc(x + w - r, y + h - r, 0);
  arc(x + r, y + h - r, Math.PI / 2);
  arc(x + r, y + r, Math.PI);
}

// Quadratic bezier sampled to a polyline (for the treble clef).
function quadPts(
  p0: [number, number],
  c: [number, number],
  p1: [number, number],
  steps = 18,
): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    pts.push([
      u * u * p0[0] + 2 * u * t * c[0] + t * t * p1[0],
      u * u * p0[1] + 2 * u * t * c[1] + t * t * p1[1],
    ]);
  }
  return pts;
}

function arcPts(
  cx: number,
  cy: number,
  r: number,
  a0: number,
  a1: number,
  steps = 24,
): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const a = a0 + ((a1 - a0) * i) / steps;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return pts;
}

// ---------------------------------------------------------------------------
// Stroke font: single-line capitals + digits on a 5 wide x 7 high grid.
// Each glyph is a list of polylines; y grows downward.
// ---------------------------------------------------------------------------
type Glyph = [number, number][][];
const FONT: Record<string, Glyph> = {
  A: [[[0, 7], [2.5, 0], [5, 7]], [[1.3, 4.5], [3.7, 4.5]]],
  B: [[[0, 0], [0, 7]], [[0, 0], [3.5, 0], [4.8, 1.2], [4.8, 2.3], [3.5, 3.5], [0, 3.5]], [[0, 3.5], [3.5, 3.5], [5, 4.5], [5, 6], [3.5, 7], [0, 7]]],
  C: [[[5, 1], [3.5, 0], [1.5, 0], [0, 1.5], [0, 5.5], [1.5, 7], [3.5, 7], [5, 6]]],
  D: [[[0, 0], [0, 7]], [[0, 0], [3, 0], [5, 1.5], [5, 5.5], [3, 7], [0, 7]]],
  E: [[[0, 0], [0, 7]], [[0, 0], [5, 0]], [[0, 3.5], [4, 3.5]], [[0, 7], [5, 7]]],
  F: [[[0, 0], [0, 7]], [[0, 0], [5, 0]], [[0, 3.5], [4, 3.5]]],
  G: [[[5, 1], [3.5, 0], [1.5, 0], [0, 1.5], [0, 5.5], [1.5, 7], [3.5, 7], [5, 6], [5, 3.5], [3, 3.5]]],
  H: [[[0, 0], [0, 7]], [[5, 0], [5, 7]], [[0, 3.5], [5, 3.5]]],
  I: [[[2.5, 0], [2.5, 7]], [[1, 0], [4, 0]], [[1, 7], [4, 7]]],
  J: [[[4.5, 0], [4.5, 5.5], [3.5, 7], [1.5, 7], [0.5, 6]]],
  K: [[[0, 0], [0, 7]], [[5, 0], [0, 3.5], [5, 7]]],
  L: [[[0, 0], [0, 7]], [[0, 7], [5, 7]]],
  M: [[[0, 7], [0, 0], [2.5, 3.5], [5, 0], [5, 7]]],
  N: [[[0, 7], [0, 0], [5, 7], [5, 0]]],
  O: [[[1.5, 0], [3.5, 0], [5, 1.5], [5, 5.5], [3.5, 7], [1.5, 7], [0, 5.5], [0, 1.5], [1.5, 0]]],
  P: [[[0, 0], [0, 7]], [[0, 0], [3.5, 0], [5, 1], [5, 2.5], [3.5, 3.5], [0, 3.5]]],
  Q: [[[1.5, 0], [3.5, 0], [5, 1.5], [5, 5.5], [3.5, 7], [1.5, 7], [0, 5.5], [0, 1.5], [1.5, 0]], [[3.5, 5], [5, 7]]],
  R: [[[0, 0], [0, 7]], [[0, 0], [3.5, 0], [5, 1], [5, 2.5], [3.5, 3.5], [0, 3.5]], [[2.5, 3.5], [5, 7]]],
  S: [[[5, 1], [3.5, 0], [1.5, 0], [0, 1], [0, 2.5], [1, 3.5], [3.5, 3.5], [5, 4.5], [5, 6], [3.5, 7], [1.5, 7], [0, 6]]],
  T: [[[0, 0], [5, 0]], [[2.5, 0], [2.5, 7]]],
  U: [[[0, 0], [0, 5.5], [1.5, 7], [3.5, 7], [5, 5.5], [5, 0]]],
  V: [[[0, 0], [2.5, 7], [5, 0]]],
  W: [[[0, 0], [1.2, 7], [2.5, 3.5], [3.8, 7], [5, 0]]],
  X: [[[0, 0], [5, 7]], [[5, 0], [0, 7]]],
  Y: [[[0, 0], [2.5, 3.5], [5, 0]], [[2.5, 3.5], [2.5, 7]]],
  Z: [[[0, 0], [5, 0], [0, 7], [5, 7]]],
  "0": [[[1.5, 0], [3.5, 0], [5, 1.5], [5, 5.5], [3.5, 7], [1.5, 7], [0, 5.5], [0, 1.5], [1.5, 0]]],
  "1": [[[1, 1.5], [2.5, 0], [2.5, 7]], [[0.5, 7], [4.5, 7]]],
  "2": [[[0, 1], [1, 0], [4, 0], [5, 1], [5, 2.5], [4, 3.5], [0, 7], [5, 7]]],
  "3": [[[0.5, 0.8], [2, 0], [4, 0], [5, 1], [4.5, 2.5], [3, 3.5]], [[3, 3.5], [4.5, 3.5], [5, 4.5], [5, 6], [4, 7], [2, 7], [0.5, 6.2]]],
  "4": [[[3.5, 0], [0.5, 5], [4.8, 5]], [[3.5, 0], [3.5, 7]]],
  "5": [[[5, 0], [0, 0], [0, 3.5], [3.5, 3.5], [5, 4.5], [5, 6], [3.5, 7], [1.5, 7], [0, 6]]],
  "6": [[[5, 1], [3.5, 0], [1.5, 0], [0, 1.5], [0, 5.5], [1.5, 7], [3.5, 7], [5, 5.5], [5, 4], [3.5, 3.5], [1.5, 3.5], [0, 5]]],
  "7": [[[0, 0], [5, 0], [2.5, 7]]],
  "8": [[[1.5, 0], [3.5, 0], [5, 1.5], [4, 3.5], [1, 3.5], [0, 1.5], [1.5, 0]], [[1, 3.5], [4, 3.5], [5, 5.5], [3.5, 7], [1.5, 7], [0, 5.5], [1, 3.5]]],
  "9": [[[0, 6], [1.5, 7], [3.5, 7], [5, 5.5], [5, 1.5], [3.5, 0], [1.5, 0], [0, 1.5], [0, 3], [1.5, 3.5], [3.5, 3.5], [5, 2]]],
  ".": [[[2.5, 6.4], [2.5, 6.9]]],
  ",": [[[2.5, 5.5], [2.5, 6.5], [1.8, 7.6]]],
  "-": [[[0, 3.5], [5, 3.5]]],
  "/": [[[4.5, 0], [0.5, 7]]],
  "=": [[[0, 2.5], [5, 2.5]], [[0, 4.5], [5, 4.5]]],
  "'": [[[2.5, 0], [2, 2]]],
  "·": [[[2.5, 3.2], [2.5, 3.8]]],
  "—": [[[0, 3.5], [6, 3.5]]],
  ":": [[[2.5, 1.8], [2.5, 2.4]], [[2.5, 4.6], [2.5, 5.2]]],
  "(": [[[4, 0], [2, 1.5], [2, 5.5], [4, 7]]],
  ")": [[[1, 0], [3, 1.5], [3, 5.5], [1, 7]]],
  " ": [],
};

function textWidth(text: string, capH: number, tracking: number): number {
  const scale = capH / 7;
  let w = 0;
  for (const ch of text) {
    w += (ch === " " ? 3 : 6) * scale + tracking;
  }
  return w - tracking;
}

function drawText(
  text: string,
  cx: number,
  top: number,
  capH: number,
  color: RGBA,
  align: "center" | "left" = "center",
  tracking = 0,
): void {
  const scale = capH / 7;
  const sw = Math.max(1.2, capH * 0.13);
  const total = textWidth(text, capH, tracking);
  let x = align === "center" ? cx - total / 2 : cx;
  for (const ch of text) {
    const glyph = FONT[ch.toUpperCase()] ?? FONT[" "];
    if (glyph) {
      for (const stroke of glyph) {
        const pts: [number, number][] = stroke.map(([gx, gy]) => [
          x + gx * scale,
          top + gy * scale,
        ]);
        if (pts.length === 1) disc(pts[0][0], pts[0][1], sw / 2, color);
        else polyline(pts, sw, color);
      }
    }
    x += (ch === " " ? 3 : 6) * scale + tracking;
  }
}

// ---------------------------------------------------------------------------
// Composition.
// ---------------------------------------------------------------------------
const GOLD: RGBA = [212, 175, 106, 255];
const GOLD_DIM: RGBA = [138, 116, 66, 255];
const CREAM: RGBA = [245, 239, 224, 255];
const CREAM_DIM: RGBA = [185, 180, 163, 255];
const STAFF: RGBA = [232, 224, 200, 235];
const PANEL: RGBA = [20, 27, 61, 255];

const STAFF_TOP = 380;
const STAFF_GAP = 30;
const STAFF_X0 = 110;
const STAFF_X1 = 914;
// Bottom staff line is E4; each diatonic step is half a gap.
const E4_Y = STAFF_TOP + 4 * STAFF_GAP;
function noteY(name: string): number {
  return E4_Y - (diatonicIndex(name) - 2) * (STAFF_GAP / 2);
}

// Stylised treble clef, drawn as strokes in the box x 118..176, y 340..560.
// The inner spiral wraps the G line (second line from the bottom, y 470).
function drawClef(): void {
  const w = 3.2;
  const c: RGBA = GOLD;
  // Spine: tall S-curve from the top curl down to the tail.
  polyline(quadPts([150, 350], [128, 420], [146, 470]), w, c);
  polyline(quadPts([146, 470], [166, 520], [140, 550]), w, c);
  polyline(quadPts([140, 550], [128, 556], [134, 540]), w, c);
  // Upper bowl.
  polyline(quadPts([150, 350], [168, 374], [152, 400]), w, c);
  polyline(quadPts([152, 400], [136, 426], [146, 452]), w, c);
  // Inner spiral around the G line.
  polyline(arcPts(146, 470, 18, -1.8, 4.4), w, c);
  polyline(arcPts(146, 470, 9, 4.4, 7.2), w, c);
}

function render(): void {
  // Background: vertical gradient with a soft gold glow behind the staff.
  for (let y = 0; y < H * SS; y++) {
    const py = y / SS;
    const t = py / H;
    const base: RGBA = [
      Math.round(14 + (10 - 14) * t),
      Math.round(19 + (14 - 19) * t),
      Math.round(48 + (34 - 48) * t),
      255,
    ];
    const dx = 512;
    const dy = 445;
    for (let x = 0; x < W * SS; x++) {
      const px = x / SS;
      const ddx = px - dx;
      const ddy = py - dy;
      const d = Math.sqrt(ddx * ddx + ddy * ddy) / 640;
      const glow = d < 1 ? (1 - d) * (1 - d) * 22 : 0;
      const i = (y * W * SS + x) * 4;
      buf[i] = Math.min(255, Math.round(base[0] + glow));
      buf[i + 1] = Math.min(255, Math.round(base[1] + glow * 0.82));
      buf[i + 2] = Math.min(255, Math.round(base[2] + glow * 0.45));
      buf[i + 3] = 255;
    }
  }

  // Frame: double gold rule.
  line(20, 20, 1004, 20, 3, GOLD);
  line(20, 1004, 1004, 1004, 3, GOLD);
  line(20, 20, 20, 1004, 3, GOLD);
  line(1004, 20, 1004, 1004, 3, GOLD);
  line(34, 34, 990, 34, 1, GOLD_DIM);
  line(34, 990, 990, 990, 1, GOLD_DIM);
  line(34, 34, 34, 990, 1, GOLD_DIM);
  line(990, 34, 990, 990, 1, GOLD_DIM);

  // Header.
  drawText("SYMPHONY", 512, 72, 38, GOLD, "center", 10);
  drawText("PRELUDE · SEASON 1 · RHAPSODY NO. 1", 512, 124, 18, CREAM_DIM, "center", 2);
  line(322, 154, 702, 154, 2, GOLD_DIM);

  // Title.
  drawText("YOUR MELODY", 512, 176, 66, CREAM, "center", 4);

  const notes = deriveMelody(WALLET);

  // Staff lines.
  for (let i = 0; i < 5; i++) {
    line(STAFF_X0, STAFF_TOP + i * STAFF_GAP, STAFF_X1, STAFF_TOP + i * STAFF_GAP, 2, STAFF);
  }
  // Final barline.
  line(STAFF_X1, STAFF_TOP, STAFF_X1, STAFF_TOP + 4 * STAFF_GAP, 3, STAFF);
  // Treble clef at the staff start.
  drawClef();

  // Notes, evenly spaced so every note name stays legible at a glance.
  // The rhythm is shown by the beat value under each note instead.
  const xs: number[] = notes.map((_, i) => 196 + i * 88);
  const stemLen = 95;
  const stemTops: number[] = [];
  notes.forEach((n, i) => {
    const y = noteY(n.name);
    stemTops.push(y - stemLen);
    // Ledger lines for notes outside the staff.
    if (n.name === "C4") line(xs[i] - 24, y, xs[i] + 24, y, 2, STAFF);
    if (n.name === "A5") line(xs[i] - 24, y, xs[i] + 24, y, 2, STAFF);
    // Note head: filled ellipse, tilted.
    ellipse(xs[i], y, 17, 12, -0.32, CREAM);
    // Stem up.
    line(xs[i] + 15, y - 4, xs[i] + 15, y - stemLen, 3, CREAM);
  });
  // Beam the three eighth notes (indices 4, 5, 6).
  const beamY = Math.min(stemTops[4], stemTops[5], stemTops[6]);
  line(xs[4] + 15, beamY, xs[6] + 15, beamY, 12, CREAM);
  // Extend the shorter stems up to the beam.
  line(xs[5] + 15, stemTops[5], xs[5] + 15, beamY, 3, CREAM);
  line(xs[6] + 15, stemTops[6], xs[6] + 15, beamY, 3, CREAM);

  // Note names + beat values under the staff.
  notes.forEach((n, i) => {
    drawText(n.name, xs[i], 556, 30, CREAM, "center", 1);
    drawText(n.beats === 0.5 ? "1/2" : "1", xs[i], 596, 20, GOLD, "center", 1);
  });
  drawText("NOTES", 512, 636, 16, CREAM_DIM, "center", 3);

  // Melody No. panel. The wallet holds no Prelude Pass yet, so the
  // number is honestly shown as unassigned, exactly as the site shows
  // it for an unregistered holder.
  roundRect(262, 668, 500, 138, 10, PANEL, GOLD, 2);
  drawText("MELODY NO.", 512, 682, 20, GOLD, "center", 3);
  line(472, 732, 552, 732, 6, CREAM);
  drawText("YOUR MELODY NUMBER IS ASSIGNED", 512, 758, 16, CREAM_DIM, "center", 1);
  drawText("WHEN YOU REGISTER FOR PRELUDE.", 512, 780, 16, CREAM_DIM, "center", 1);

  // Footer.
  drawText("C-MAJOR PENTATONIC · 1 BEAT = 0.45 S · 6 BEATS · 2.7 S PHRASE", 512, 836, 19, CREAM, "center", 1);
  drawText("DERIVED FROM THE ENTRANT'S WALLET ADDRESS — PUBLIC RECIPE,", 512, 868, 16, CREAM_DIM, "center", 1);
  drawText("ANYONE CAN RECOMPUTE", 512, 890, 16, CREAM_DIM, "center", 1);
  drawText("SYMPHONY-OPUS.PAGES.DEV", 512, 922, 16, GOLD, "center", 2);
}

// ---------------------------------------------------------------------------
// Main.
// ---------------------------------------------------------------------------
function main(): void {
  // Self-test: keccak-256 of the empty string is a published vector.
  const empty = keccak256(new Uint8Array(0));
  const emptyHex = Buffer.from(empty).toString("hex");
  if (emptyHex !== "c5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470") {
    throw new Error(`keccak self-test failed: ${emptyHex}`);
  }
  const notes = deriveMelody(WALLET);
  console.log(
    "melody:",
    notes.map((n) => `${n.name}(${n.beats})`).join(" "),
    "| total beats:",
    notes.reduce((s, n) => s + n.beats, 0),
  );
  render();
  // Downsample 2x2 box average to 1024x1024.
  const out = Buffer.alloc(W * H * 4);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      for (let ch = 0; ch < 4; ch++) {
        let sum = 0;
        for (let dy = 0; dy < SS; dy++) {
          for (let dx = 0; dx < SS; dx++) {
            sum += buf[((y * SS + dy) * W * SS + (x * SS + dx)) * 4 + ch];
          }
        }
        out[(y * W + x) * 4 + ch] = Math.round(sum / (SS * SS));
      }
    }
  }
  const png = pngEncode(W, H, out);
  let target = process.env.OUTPUT_PATH ?? "/output/entry.png";
  try {
    fs.mkdirSync("/output", { recursive: true });
    fs.writeFileSync(target, png);
  } catch {
    target = "./entry.png";
    fs.writeFileSync(target, png);
  }
  console.log(`wrote ${target} (${png.length} bytes)`);
}

main();
