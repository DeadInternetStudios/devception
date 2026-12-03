// A PNG writer for exactly one kind of picture: a small image of flat colors (up to 16), drawn at half size and shown
// at twice that. No wasm, no canvas, no library: this is what lets a free-plan Worker make a 1200 x 630 preview in a few
// milliseconds. Each logical pixel becomes one byte holding two equal 4-bit pixels, so a 600 x 315 picture is a 1200 x 630
// 4-bit PNG. Rows are written with the PNG "Up" filter, so the repeated row of every doubled line is all zeros, and the
// deflate stream is one fixed-Huffman block that only knows two things: a literal, and "repeat the last byte".

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

export function crc32(buf: Uint8Array, start = 0, end = buf.length, seed = 0): number {
  let c = ~seed >>> 0;
  for (let i = start; i < end; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return ~c >>> 0;
}

// ---- deflate, fixed Huffman ---------------------------------------------------------------------------------

/** Reverse the low `n` bits of `v`: Huffman codes go into the stream most significant bit first. */
const rev = (v: number, n: number): number => { let r = 0; for (let i = 0; i < n; i++) { r = (r << 1) | (v & 1); v >>= 1; } return r; };

const LIT_CODE = new Uint16Array(288);
const LIT_BITS = new Uint8Array(288);
for (let v = 0; v < 288; v++) {
  let code: number, bits: number;
  if (v < 144) { code = 0x30 + v; bits = 8; }
  else if (v < 256) { code = 0x190 + (v - 144); bits = 9; }
  else if (v < 280) { code = v - 256; bits = 7; }
  else { code = 0xc0 + (v - 280); bits = 8; }
  LIT_CODE[v] = rev(code, bits);
  LIT_BITS[v] = bits;
}

const LEN_BASE = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
const LEN_EXTRA = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
/** For a match length 3..258: its symbol (257..285), the extra bits and their count. */
const LEN_SYM = new Uint16Array(259);
const LEN_XVAL = new Uint8Array(259);
const LEN_XBITS = new Uint8Array(259);
for (let i = 0, len = 3; len <= 258; len++) {
  while (i < 28 && len >= LEN_BASE[i + 1]) i++;
  LEN_SYM[len] = 257 + i;
  LEN_XVAL[len] = len - LEN_BASE[i];
  LEN_XBITS[len] = LEN_EXTRA[i];
}

class Bits {
  buf: Uint8Array;
  n = 0;
  constructor(buf: Uint8Array) { this.buf = buf; }
  private acc = 0;
  private have = 0;
  put(value: number, bits: number): void {
    this.acc |= value << this.have;
    this.have += bits;
    while (this.have >= 8) {
      if (this.n === this.buf.length) { const bigger = new Uint8Array(this.buf.length * 2); bigger.set(this.buf); this.buf = bigger; }
      this.buf[this.n++] = this.acc & 0xff;
      this.acc >>>= 8;
      this.have -= 8;
    }
  }
  finish(): Uint8Array {
    if (this.have > 0) this.put(0, 8 - this.have);
    return this.buf.subarray(0, this.n);
  }
}

/** Scratch space that lives as long as the isolate: encoding is synchronous, so nothing else uses it meanwhile. */
let scratchBits: Uint8Array = new Uint8Array(1 << 16);
let scratchRaw: Uint8Array = new Uint8Array(0);
let scratchPrev: Uint8Array = new Uint8Array(0);
let scratchSame: Uint8Array = new Uint8Array(0);

/** A run of `run` equal bytes after its first one, as distance-1 matches. Never leaves a remainder of 1 or 2 after a full match. */
function putRun(w: Bits, run: number): number {
  while (run >= 3) {
    let len = run > 258 ? 258 : run;
    if (run - len > 0 && run - len < 3) len -= 3 - (run - len);
    w.put(LIT_CODE[LEN_SYM[len]], LIT_BITS[LEN_SYM[len]]);
    if (LEN_XBITS[len]) w.put(LEN_XVAL[len], LEN_XBITS[len]);
    w.put(0, 5); // distance code 0 = 1 byte back, no extra bits
    run -= len;
  }
  return run;
}

/** zlib stream: header, one fixed-Huffman deflate block of literals and distance-1 repeats, Adler-32. */
export function zlibRuns(data: Uint8Array): Uint8Array {
  const w = new Bits(scratchBits);
  w.put(0x78, 8); w.put(0x01, 8); // CMF, FLG: deflate, 32 KB window, no preset dictionary, (0x7801 % 31 = 0)
  w.put(1, 1); w.put(1, 2); // final block, fixed Huffman (BTYPE 01, least significant bit first)
  const n = data.length;
  let i = 0;
  while (i < n) {
    const b = data[i++];
    w.put(LIT_CODE[b], LIT_BITS[b]);
    let run = 0;
    while (i + run < n && data[i + run] === b) run++;
    i += run - putRun(w, run);
  }
  let a = 1, sum = 0;
  for (let k = 0; k < n; k += 3800) {
    const end = Math.min(n, k + 3800);
    for (let j = k; j < end; j++) { a += data[j]; sum += a; }
    a %= 65521; sum %= 65521;
  }
  return closeStream(w, a, sum);
}

/** End of block, then the Adler-32 of everything that was written. */
function closeStream(w: Bits, a: number, sum: number): Uint8Array {
  w.put(LIT_CODE[256], LIT_BITS[256]);
  const body = w.finish();
  scratchBits = w.buf; // keep the grown buffer for the next image
  const out = new Uint8Array(body.length + 4);
  out.set(body);
  const adler = ((sum << 16) | a) >>> 0;
  out[body.length] = adler >>> 24; out[body.length + 1] = (adler >>> 16) & 255; out[body.length + 2] = (adler >>> 8) & 255; out[body.length + 3] = adler & 255;
  return out;
}

/** The tokens of a line that is a filter byte 2 and `stride - 1` zeros: literal 2, literal 0, the other zeros as matches. */
function repeatLine(w: Bits, stride: number): void {
  w.put(LIT_CODE[2], LIT_BITS[2]);
  w.put(LIT_CODE[0], LIT_BITS[0]);
  for (let left = putRun(w, stride - 2); left > 0; left--) w.put(LIT_CODE[0], LIT_BITS[0]); // a remainder of 1 or 2 zeros is literals
}

/**
 * The stream `zlibRuns` would write for these rows with an all-zero repeat row after each one, without ever building or
 * scanning the repeats. A repeat row is the filter byte 2 and `stride - 1` zeros, so its tokens and its effect on the
 * Adler-32 are known. The two streams are the same bytes as long as no data byte equals 2, which the Up filter of a
 * 4-bit picture guarantees (every byte is 17 times a difference, never 2). test/og.test.ts holds the two to that.
 */
export function zlibDoubledRows(rows: Uint8Array, stride: number, h: number, same?: Uint8Array): Uint8Array {
  const w = new Bits(scratchBits);
  w.put(0x78, 8); w.put(0x01, 8);
  w.put(1, 1); w.put(1, 2);
  let a = 1, sum = 0;
  for (let y = 0; y < h; y++) {
    const end = (y + 1) * stride;
    let i = y * stride;
    if (same !== undefined && same[y] === 1) {
      // A line equal to the one above is the same bytes as a repeat line (a 2, then zeros), so it needs no scan.
      repeatLine(w, stride);
      a = (a + 2) % 65521;
      sum = (sum + stride * a) % 65521;
      i = end;
    }
    while (i < end) {
      const b = rows[i++];
      w.put(LIT_CODE[b], LIT_BITS[b]);
      a += b; sum += a;
      let run = 0;
      while (i + run < end && rows[i + run] === b) run++;
      const used = run - putRun(w, run); // the bytes the matches took; the Adler-32 takes them in one step
      if (used) { sum += used * a + b * ((used * (used + 1)) / 2); a += used * b; i += used; }
    }
    a %= 65521; sum %= 65521;
    // the repeat line of this row
    repeatLine(w, stride);
    a = (a + 2) % 65521;
    sum = (sum + stride * a) % 65521;
  }
  return closeStream(w, a, sum);
}

// ---- the PNG ------------------------------------------------------------------------------------------------

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  dv.setUint32(8 + data.length, crc32(out, 4, 8 + data.length));
  return out;
}

/**
 * @param pixels  w * h palette indexes 0..15, the logical picture
 * @param palette up to 16 colors as 0xRRGGBB
 * @returns a (2w) x (2h) PNG
 */
export function encodeDoubled(pixels: Uint8Array, w: number, h: number, palette: readonly number[]): Uint8Array {
  const stride = w + 1; // a filter byte, then w bytes of two equal nibbles each
  const need = stride * h; // the doubled lines are not stored: they are the same line again, all zeros under the Up filter
  if (scratchRaw.length < need) scratchRaw = new Uint8Array(need);
  const raw = scratchRaw.subarray(0, need); // every byte below is written, so a reused buffer is as good as a new one
  if (scratchPrev.length < w) scratchPrev = new Uint8Array(w);
  const prev = scratchPrev;
  if (scratchSame.length < h) scratchSame = new Uint8Array(h);
  const same = scratchSame;
  // Words are four pixels, so a line is compared in w / 4 steps when the picture is aligned for it.
  const words = w % 4 === 0 && pixels.byteOffset % 4 === 0 ? new Uint32Array(pixels.buffer, pixels.byteOffset, pixels.length >> 2) : null;
  const ww = w >> 2;
  for (let y = 0; y < h; y++) {
    const o = y * stride;
    const row = y * w;
    let equal = y > 0;
    if (equal) {
      if (words) { const a0 = y * ww, b0 = a0 - ww; for (let k = 0; k < ww; k++) if (words[a0 + k] !== words[b0 + k]) { equal = false; break; } }
      else for (let x = 0; x < w; x++) if (pixels[row + x] !== pixels[row - w + x]) { equal = false; break; }
    }
    same[y] = equal ? 1 : 0;
    if (equal) { raw[o] = 2; raw.fill(0, o + 1, o + stride); continue; } // same as above: all zeros under the Up filter, and prev stays
    if (y === 0) {
      raw[o] = 0; // first line: no filter
      for (let x = 0; x < w; x++) { const v = pixels[row + x] * 17; raw[o + 1 + x] = v; prev[x] = v; }
    } else {
      raw[o] = 2;
      for (let x = 0; x < w; x++) { const v = pixels[row + x] * 17; raw[o + 1 + x] = (v - prev[x]) & 255; prev[x] = v; }
    }
  }
  const idat = zlibDoubledRows(raw, stride, h, same);

  const ihdr = new Uint8Array(13);
  const dv = new DataView(ihdr.buffer);
  dv.setUint32(0, w * 2); dv.setUint32(4, h * 2);
  ihdr[8] = 4; ihdr[9] = 3; // 4 bits per pixel, indexed color
  const plte = new Uint8Array(palette.length * 3);
  palette.forEach((c, i) => { plte[i * 3] = (c >> 16) & 255; plte[i * 3 + 1] = (c >> 8) & 255; plte[i * 3 + 2] = c & 255; });

  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('PLTE', plte), chunk('IDAT', idat), chunk('IEND', new Uint8Array(0))];
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}
