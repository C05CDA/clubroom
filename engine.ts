// Memory in bytes: stereo I/O at 0 and 2048, filter state at 4096,
// eight circular buffers starting at 8192.
let frame: i32 = 0;
function tap(line: i32, offset: i32): usize {
  return 8192 + line * 262144 + ((frame - offset) & 65535) * 4;
}
// Orthogonal Householder feedback matrix, with frequency-dependent decay.
export function process(
  count: i32,
  size: i32,
  feedback: f32,
  damping: f32,
  wet: f32,
): void {
  for (let i = 0; i < count; i++) {
    const l = load<f32>(4 * i),
      r = load<f32>(2048 + 4 * i);
    let sum: f32 = 0;
    for (let j = 0; j < 8; j++) {
      let ptr = 4096 + j * 4;
      let prev = load<f32>(ptr);
      let len = size + (size * (83 * j + 5 * j * j)) / 1000 + 2 * j + 1;
      let v = prev + damping * (load<f32>(tap(j, len)) - prev);
      store<f32>(ptr, v);
      sum += v;
    }
    let left: f32 = 0,
      right: f32 = 0;
    for (let k = 0; k < 8; k++) {
      let v = load<f32>(4096 + 4 * k);
      let input = k & 1 ? r : l;
      store<f32>(
        tap(k, 0),
        feedback * (v - sum * 0.25) + (k & 2 ? -input : input) * 0.5,
      );
      left += k & 4 ? v : -v;
      right += k & 1 ? v : -v;
    }
    store<f32>(4 * i, wet * left * 0.36);
    store<f32>(2048 + 4 * i, wet * right * 0.36);
    frame++;
  }
}

// Uniform 128-sample partitioned overlap-save. A complex impulse carries
// left ear as real and right ear as imaginary, so one IFFT yields both ears.
// The worker prepares spectra. The worklet keeps 512 input blocks per speaker.
const scratch: i32 = 2200000;
const roots: i32 = 2204096;
const history: i32 = 2210000;
const banks: i32 = 4320000;
const stride: i32 = 4200; // index, then two complex spectra
let cursor: i32 = 0;
export function setup(): void {
  for (let k = 0; k < 128; k++) {
    const theta = (-Math.PI * k) / 128;
    store<f32>(roots + 8 * k, <f32>Math.cos(theta));
    store<f32>(roots + 8 * k + 4, <f32>Math.sin(theta));
  }
}
export function fft(ptr: i32, inverse: bool): void {
  let j = 0;
  for (let i = 1; i < 256; i++) {
    let bit = 128;
    while (j & bit) {
      j ^= bit;
      bit >>= 1;
    }
    j ^= bit;
    if (i < j) {
      let u = ptr + 8 * i,
        v = ptr + 8 * j;
      let temp = load<u64>(u);
      store<u64>(u, load<u64>(v));
      store<u64>(v, temp);
    }
  }
  for (let width = 1; width < 256; width *= 2) {
    let step = 128 / width;
    for (let base = 0; base < 256; base += 2 * width) {
      for (let k = 0; k < width; k++) {
        const a = ptr + (base + k) * 8,
          b = a + width * 8;
        let wr = load<f32>(roots + k * step * 8),
          wi = load<f32>(roots + k * step * 8 + 4);
        if (inverse) wi = -wi;
        const br = load<f32>(b),
          bi = load<f32>(b + 4);
        const re = br * wr - bi * wi,
          im = br * wi + bi * wr;
        const ar = load<f32>(a),
          ai = load<f32>(a + 4);
        store<f32>(a, ar + re);
        store<f32>(a + 4, ai + im);
        store<f32>(b, ar - re);
        store<f32>(b + 4, ai - im);
      }
    }
  }
}
export function analyze(): void {
  for (let s = 0; s < 2; s++) {
    const p = history + 4096 * cursor + s * 2048;
    const prev = scratch + 2048 + 512 * s;
    for (let k = 0; k < 128; k++) {
      let input = load<f32>(s * 2048 + 4 * k);
      store<f32>(p + 8 * k, load<f32>(prev + 4 * k));
      store<f32>(prev + 4 * k, input);
      store<f32>(p + 1024 + 8 * k, input);
      store<f32>(p + 8 * k + 4, 0);
      store<f32>(p + 1028 + 8 * k, 0);
    }
    fft(p, false);
  }
  cursor = (cursor + 1) & 511;
}
export function render(bank: i32, count: i32): void {
  memory.fill(scratch, 0, 2048);
  for (let n = 0; n < count; n++) {
    let p = banks + bank * stride * 512 + n * stride;
    let ix = (cursor - 1 - <i32>load<f32>(p)) & 511;
    let x = history + 4096 * ix;
    for (let k = 0; k < 4096; k += 8) {
      let ar = load<f32>(x + k),
        ai = load<f32>(x + k + 4);
      let br = load<f32>(p + k + 4),
        bi = load<f32>(p + k + 8);
      let y = scratch + (k & 2047);
      store<f32>(y, load<f32>(y) + ar * br - ai * bi);
      store<f32>(y + 4, load<f32>(y + 4) + ar * bi + ai * br);
    }
  }
  fft(scratch, true);
  for (let i = 0; i < 128; i++) {
    store<f32>(4 * i, load<f32>(scratch + 1024 + 8 * i) / 256);
    store<f32>(2048 + 4 * i, load<f32>(scratch + 1028 + 8 * i) / 256);
  }
}
