// Directions use positive yaw to the listener's right. All files are 48 kHz.
let dsp, heap;
const recordings = new Map();
const clip = (x, l, h) => Math.max(l, Math.min(x, h));
function load(name) {
  if (!recordings.has(name))
    recordings.set(
      name,
      fetch("acoustics/" + name + ".pcm").then(async (response) => {
        if (!response.ok) throw Error("Missing recording: " + name);
        const v = new Int16Array(await response.arrayBuffer());
        return Float32Array.from(v, (x) => x / 32768);
      }),
    );
  return recordings.get(name);
}
const angle = 36 / Math.PI;
function interpolate(data, at, offset, n) {
  const a = offset + (Math.floor(at) % 72) * n,
    b = offset + ((Math.floor(at) + 1) % 72) * n;
  const fraction = at - Math.floor(at);
  const v = new Float32Array(n);
  for (let i = 0; i < n; i++)
    v[i] = data[a + i] * (1 - fraction) + data[b + i] * fraction;
  return v;
}
function head(data, az, el) {
  const a = az * angle + 72;
  const e = clip((el * 12) / Math.PI + 6, 0, 12);
  const lo = Math.floor(e),
    hi = Math.min(lo + 1, 12);
  const v = interpolate(data, a, lo * 72 * 512, 512);
  const top = interpolate(data, a, hi * 72 * 512, 512);
  for (let i = 0; i < v.length; i++) v[i] += (e - lo) * (top[i] - v[i]);
  return v;
}
// Reflection coefficients and high-frequency retention for each surface.
const materials = {
  club: [
    [0.72, 0.8],
    [0.56, 0.7],
    [0.62, 0.65],
    [0.74, 0.81],
    [0.55, 0.62],
  ],
};
// Separate room systems share the DJ feed. Crossfade between the cabinet
// and the opening a listener hears as they pass into an adjacent space.
function fillPaths(state, channel, path) {
  const { r, x, z, people } = state;
  const ramp = (t) => clip(t, 0, 1);
  for (const box of r.fills) {
    if (box.channel !== channel) continue;
    const { zone, x: a, y: b, z: c, axis, level } = box;
    let portal, depth;
    if (zone === "bar") {
      if (z < 26) {
        portal = [x < 0 ? -5.5 : 5.5, 26];
        depth = 26 - z;
      } else if (z > 46) {
        portal = [-2.5, 46];
        depth = z - 46;
      } else if (x < -9) {
        portal = [-9, 28];
        depth = -9 - x;
      }
    } else if (zone === "lounge") {
      portal = [-2.5, 46];
      depth = 46 - z;
    } else {
      portal = [-24, 28];
      depth = x + 24;
    }
    if (zone === "bar" && x > 9) {
      portal = [9, 24.5];
      depth = x - 9;
    }
    const spill = ramp((depth || 0) / 1.8);
    const local = level * (1 - spill);
    if (local) {
      path(a, b, c, local, 1, 0, 0, axis);
      // Floor image and lower level ceiling return. No ceiling in the yard.
      path(a, -b, c, local * (0.32 - 0.16 * people), 0.58, 1, 0, axis);
      if (zone !== "yard")
        path(
          a,
          2 * (zone === "bar" ? 4.62 : 3.38) - b,
          c,
          local * 0.23,
          0.66,
          1,
          0,
          axis,
        );
    }
    if (spill) {
      const [px, pz] = portal;
      const leg = Math.hypot(a - px, b - 2, c - pz);
      const distance = Math.hypot(x - px, z - pz);
      const gain =
        level *
        spill *
        0.44 *
        Math.exp(-distance * 0.16) *
        ramp((16 - distance) / 4);
      if (gain > 0)
        path(px, 2, pz, gain, 0.55, 0, leg, null, 2100 / (1 + distance * 0.27));
    }
  }
}
// Project each obstruction onto just the direct ray. Feather both lateral
// edges and shelf tops, leaving diffraction, room returns and subs audible.
function obstruction(r, sx, sy, sz, x, y, z) {
  const dx = x - sx,
    dz = z - sz,
    len2 = dx * dx + dz * dz;
  if (len2 < 0.01) return 0;
  let shade = 0;
  function screen(a, b, radius, height, strength) {
    const u = ((a - sx) * dx + (b - sz) * dz) / len2;
    if (u <= 0 || u >= 1) return;
    const lateral = Math.hypot(sx + u * dx - a, sz + u * dz - b);
    const fraction =
      clip((radius + 0.23 - lateral) / 0.46, 0, 1) *
      clip((height + 0.2 - sy - u * (y - sy)) / 0.4, 0, 1);
    shade = Math.max(
      shade,
      strength * fraction * fraction * (3 - 2 * fraction),
    );
  }
  if (r.forest) {
    for (const [a, b] of r.trees) screen(a, b, 0.24, 7, 0.28);
  } else {
    for (const [a, b] of r.columns || []) screen(a, b, 0.29, r.h, 0.43);
  }
  for (const [a, f, t] of r.shelves || []) {
    // Closest point on the rack to this ray. Shelf height is below the PA.
    const b = clip(Math.abs(dx) > 0.001 ? sz + (dz * (a - sx)) / dx : z, f, t);
    screen(a, b, 0.59, 2.1, 0.55);
  }
  return shade;
}
function calculate(state, hrir, fills = false) {
  const { r, x, y, z, yaw, pitch, span, sy, sz, people, mode, blend, profile } =
    state;
  const signals = Array.from({ length: 4 }, () => new Float32Array(65536));
  const parts = new Set();
  function mark(start, len) {
    for (let j = start >> 7; j <= (start + len - 1) >> 7; j++) parts.add(j);
  }
  const ref = Math.hypot(span, r.seats[0][2] - sz, sy - y);
  const surfaces = materials.club;
  for (let s = 0; s < 2 && blend < 1; s++) {
    const sx = (2 * s - 1) * span;
    function path(
      a,
      b,
      c,
      level,
      bright,
      order,
      extra = 0,
      aim,
      limit = 20100,
    ) {
      if (!level) return;
      const dx = a - x,
        dy = b - y,
        dz = c - z;
      const dist = Math.max(0.001, Math.hypot(dx, dy, dz));
      const side = dx * Math.cos(yaw) + dz * Math.sin(yaw);
      const front = dx * Math.sin(yaw) - dz * Math.cos(yaw);
      const el = Math.asin(
        clip((dy * Math.cos(pitch) - front * Math.sin(pitch)) / dist, -1, 1),
      );
      const az = Math.atan2(
        side,
        front * Math.cos(pitch) + dy * Math.sin(pitch),
      );
      const v = head(hrir, az, el);
      const start = ((dist + extra) * 48000) / 343;
      const n = Math.floor(start),
        frac = start - n;
      if (n + 320 >= 65536) return;
      const falloff = fills
        ? Math.min(1.7, (4.32 / (dist + extra + 0.32)) ** 0.81)
        : Math.min(
            1.48,
            ((ref + 0.32) / (dist + (r.forest ? extra : 0) + 0.32)) **
              (r.forest ? 1 : r.h > 4 ? 0.67 : 0.91),
          );
      const gain =
        (1 - blend) * falloff * level * (profile === "D2" ? 1.1 : 1) * 0.95;
      // Horizontal toe-in, driver directivity, audience and air absorption.
      const axis = aim ?? Math.atan2(-sx, r.seats[0][2] - sz);
      const cos = Math.cos(Math.atan2(x - a, z - c) - axis);
      const beam = 0.83;
      const offAxis = aim === null ? 1 : 1 - beam * (1 - cos) * 0.5;
      const cutoff = limit / (1 + dist * 0.025 + people * dist * 0.014);
      const alpha = 1 - Math.exp((-2 * Math.PI * cutoff) / 48000);
      const hf = bright * offAxis * (order ? 1 - 0.37 * people : 1);
      for (let ear = 0; ear < 2; ear++) {
        const out = signals[2 * s + ear];
        let air = 0,
          low = 0;
        for (let j = 0; j < 319; j++) {
          const sample = j < 256 ? v[ear * 256 + j] : 0;
          air += alpha * (sample - air);
          low += 0.18 * (air - low);
          const value = gain * (low + hf * (air - low));
          out[n + j] += (1 - frac) * value;
          out[n + j + 1] += frac * value;
        }
      }
      mark(n, 320);
    }

    if (fills) {
      fillPaths(state, s, path);
      continue;
    }
    // Route the directional field through successive openings. Above the
    // crossover, the last opening acts as the apparent source in each room.
    const bar = r.hall ? clip((z - 21) / 2, 0, 1) : 0;
    if (bar) {
      const entry = clip((z - 29) / 1.8, 0, 1),
        wc = entry * clip((-x - 2) / 1.6, 0, 1);
      const door = x < 0 ? -5.5 : 5.5;
      const yard = clip((-x - 24) / 2, 0, 1);
      const side = clip((Math.abs(x) - 9) / 2, 0, 1),
        lounge = clip((z - 46) / 2, 0, 1);
      let travel = Math.hypot(sx - (r.arches ? door : 0), sy - 2, 21 - sz);
      const openings = r.arches
        ? [
            [door, 21, bar * (1 - side - lounge), 0],
            x < 0
              ? [-9, 28, side - yard, Math.hypot(3.5, 7)]
              : [9, 24.5, side, Math.hypot(3.5, 3.5)],
            [-24, 28, yard, 15],
            [-2.5, 46, lounge, 0],
          ]
        : [
            [0, 21, bar * (1 - entry), 0],
            [4.5, 29, bar * (entry - wc), Math.hypot(4.5, 8)],
            [-2, 34, wc, Math.hypot(6.5, 5)],
          ];
      for (const [a, c, mix, leg] of openings) {
        travel += leg;
        if (!mix) continue;
        const level = mix * (ref / (travel + Math.hypot(x - a, z - c))) ** 0.67;
        // Compensate for path() using the last leg for geometric spreading.
        const tap = (b, g) =>
          path(
            a,
            b,
            c,
            (level * g) /
              Math.min(
                1.48,
                ((ref + 0.32) / (Math.hypot(a - x, b - y, c - z) + 0.32)) **
                  0.67,
              ),
            1,
            0,
            travel,
          );
        tap(2, 1);
        tap(-2, 0.46);
        tap(4.8, 0.38 * (r.arches ? 1 - yard : 1));
      }
      if (bar === 1) continue;
    }
    const shade =
      state.occlusion === false ? 0 : obstruction(r, sx, sy, sz, x, y, z);
    path(sx, sy, sz, (1 - bar) * (1 - 0.13 * shade), 1 - shade, 0);
    if (r.forest) {
      // Soft ground reflection plus weak scattered returns from the nearest
      // tree line. Each path includes travel from the PA to the trunk.
      path(
        sx,
        -sy,
        sz,
        0.34 * (1 - 0.42 * people),
        0.34,
        1,
        0,
        undefined,
        5100,
      );
      for (const [tx, tz] of r.trees) {
        const leg = Math.hypot(sx - tx, sy - 2.6, sz - tz);
        path(tx, 2.6, tz, 0.047 / (1 + leg * 0.055), 0.48, 1, leg, null, 6100);
      }
      continue;
    }
    const mirrors = [
      [-r.w - sx, sy, sz, 0],
      [r.w - sx, sy, sz, 0],
      [sx, sy, -sz, 1],
      [sx, sy, 2 * r.d - sz, 2],
      [sx, -sy, sz, 3],
      [sx, 2 * r.h - sy, sz, 4],
    ];
    // The railway vault opens onto the yard. No rear-wall image.
    const vault = r.tunnel ? clip((28 - z) / 7, 0, 1) : 1;
    const crowd = (1 - people * 0.53) * (1 - bar) * vault;
    for (let i = 0; i < 6; i++) {
      if (r.tunnel && i === 3) continue;
      const [a, b, c, k] = mirrors[i];
      const [amp, hf] = surfaces[k];
      path(a, b, c, amp * crowd, hf, 1);
      // Second order images across perpendicular surfaces.
      for (let j = i + 1; j < 6; j++) {
        if ((r.tunnel && j === 3) || i >> 1 === j >> 1) continue;
        const [u, v, w, t] = mirrors[j];
        const [amp2, hf2] = surfaces[t];
        path(
          a + u - sx,
          b + v - sy,
          c + w - sz,
          amp * amp2 * crowd * crowd * 0.64,
          hf * hf2,
          2,
        );
      }
    }
  }
  // Pack only occupied partitions. Each complex bin stores both ears.
  const data = new Float32Array(parts.size * 1050);
  const base = 2200000 / 4;
  let pos = 0;
  for (const part of parts) {
    data[pos] = part;
    for (let s = 0; s < 2; s++) {
      for (let j = 0; j < 128; j++) {
        heap[base + 2 * j] = signals[2 * s][part * 128 + j];
        heap[base + 2 * j + 1] = signals[2 * s + 1][part * 128 + j];
      }
      heap.fill(0, base + 256, base + 512);
      dsp.fft(2200000, 0);
      data.set(heap.subarray(base, base + 512), pos + 1 + s * 512);
    }
    pos += 1050;
  }
  return data;
}
onmessage = async ({ data }) => {
  try {
    if (data.module) {
      dsp = new WebAssembly.Instance(data.module).exports;
      dsp.setup();
      heap = new Float32Array(dsp.memory.buffer);
      return;
    }
    const hrir = await load(data.profile);
    const kernel = calculate(data, hrir);
    const fills =
      data.r.fills && data.z > 10 ? calculate(data, hrir, true) : null;
    postMessage(
      { kernel, fills },
      fills ? [kernel.buffer, fills.buffer] : [kernel.buffer],
    );
  } catch (e) {
    postMessage({ error: e.message });
  }
};
