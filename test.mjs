import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const wasm = await WebAssembly.compile(await readFile("engine.wasm"));

function impulse(size, feedback) {
  const { memory, process } = new WebAssembly.Instance(wasm).exports;
  const samples = new Float32Array(memory.buffer);
  let first = -1,
    tail = 0,
    stereoDifference = 0;
  for (let n = 0; n < 48000; n += 128) {
    samples.fill(0, 0, 1024);
    if (n === 0) samples[0] = 1;
    process(128, size, feedback, 0.65, 1);
    for (let i = 0; i < 128; i++) {
      const left = samples[i],
        right = samples[i + 512];
      assert(Number.isFinite(left + right));
      if (first === -1 && (left || right)) first = n + i;
      stereoDifference += Math.abs(left - right);
      if (n > 16000) tail += left * left + right * right;
    }
  }
  assert.equal(first, size + 1);
  assert(stereoDifference > 0);
  return tail;
}
assert(impulse(1000, 0.83) > impulse(1000, 0.45));
assert(impulse(2400, 0.83) > 0);
console.log("Impulse timing, stereo diffusion and decay passed.");
const dsp = new WebAssembly.Instance(wasm).exports;
dsp.setup();
const ram = new Float32Array(dsp.memory.buffer);
const base = 4320000 / 4;
for (let i = 0; i < 2; i++) {
  ram[base + 1050 * i] = i;
  for (let s = 0; s < 2; s++) {
    let ptr = base + 1050 * i + 1 + 512 * s;
    ram[ptr + 2 * 127] = 0.25 * (i + 1);
    ram[ptr + 2 * 13 + 1] = 0.17 * (s + 1);
    dsp.fft(ptr * 4, false);
  }
}
for (let n = 0; n < 6; n++) {
  ram.fill(0, 0, 640);
  if (n === 0) ram[3] = 1;
  if (n === 3) ram[512 + 3] = 1;
  dsp.analyze();
  dsp.render(0, 2);
  for (let i = 0; i < 128; i++) {
    assert(Math.abs(ram[i] - (i === 2 ? (n % 3) * 0.25 : 0)) < 1e-5);
    assert(
      Math.abs(
        ram[512 + i] - (i === 16 && n % 3 !== 2 ? (n < 3 ? 0.17 : 0.34) : 0),
      ) < 1e-5,
    );
  }
}
console.log("True stereo convolution and block boundaries passed.");

// Exercise the lighting worker with a synthetic 120 BPM track and a quiet break.
const { runInNewContext } = await import("node:vm");
let result;
const sandbox = {
  postMessage: (data) => {
    result = data;
  },
};
runInNewContext(await readFile("show-analysis.js", "utf8"), sandbox);
const envelope = Float32Array.from(
  { length: 2400 },
  (_, i) => (i % 50 < 5 ? 0.8 : 0.2) * (i >= 800 && i < 1200 ? 0.05 : 1),
);
sandbox.onmessage({ data: envelope });
assert.equal(result.period, 0.5);
for (const bpm of [80, 128, 145, 160, 174]) {
  const clicks = new Float32Array(9000);
  for (let i = 0; i < 200; i++) clicks[Math.round(17 + (i * 6000) / bpm)] = 1;
  const beat = sandbox.analyze(clicks);
  assert(Math.abs(60 / beat.period - bpm) < 0.11, String(60 / beat.period));
  assert(Math.abs((beat.offset % beat.period) - 0.17) < 0.015);
}
assert(result.drops.some((t) => Math.abs(t - 12) < 0.1));
sandbox.onmessage({ data: new Float32Array(400) });
assert.equal(result.drops.length, 0);
console.log("Lighting tempo, drop lookahead and silence passed.");

import { flashController } from "./strobe.mjs";
for (const chance of [0.39, 0.41]) {
  let draws = 0;
  const cue = flashController(() => {
    draws++;
    return chance;
  });
  const flash = (...args) => cue(...args).pulse;
  assert.equal(flash(0, false, true), 0);
  assert.equal(flash(1, true, false), 0);
  assert.equal(flash(2, true, true), 0);
  const pulses = Array.from({ length: 300 }, (_, i) =>
    cue(3 + i / 100, true, false),
  );
  assert.equal(draws, 1);
  assert(pulses.every((v) => v.rig === chance < 0.4));
  const hits = pulses.flatMap((v, i) =>
    v.pulse && !pulses[i - 1]?.pulse ? [i] : [],
  );
  assert.equal(hits.length, chance < 0.4 ? 9 : 0);
  for (let i = 3; i < hits.length; i++) assert(hits[i] - hits[i - 3] >= 100);
  assert.equal(cue(6, true, false).rig, false);
  assert.equal(flash(6, true, false), 0);
  flash(8, true, true);
  assert.equal(flash(9, true, false), 0);
  assert.equal(draws, chance < 0.4 ? 1 : 2);
}
console.log("Blackout trigger, pulse count, opt-in and cooldown passed.");

// Inspect the same path descriptions that feed the binaural renderer.
const acoustics = {};
runInNewContext(await readFile("impulse-worker.js", "utf8"), acoustics);
function routes(zone, x, z) {
  const fills = [
    { zone, x: 4, y: 3, z: 32, axis: 0.2, channel: 0, level: 0.4 },
  ];
  const taps = [];
  acoustics.fillPaths({ x, z, r: { fills }, people: 0.5 }, 0, (...args) =>
    taps.push(args),
  );
  acoustics.fillPaths({ x, z, r: { fills }, people: 0.5 }, 1, () =>
    assert.fail("Wrong stereo channel"),
  );
  return taps;
}
assert.equal(routes("bar", 0, 35).length, 3);
assert.equal(routes("lounge", 2, 50).length, 3);
assert.equal(routes("yard", -29, 35).length, 2);
assert.equal(routes("bar", 0, 8).length, 0);
const tunnel = routes("bar", -17, 28);
assert.equal(tunnel.length, 1);
assert.deepEqual(tunnel[0].slice(0, 3), [-9, 2, 28]);
assert(tunnel[0][6] > 0 && tunnel[0][8] < 1000);
assert.deepEqual(routes("bar", 15, 24)[0].slice(0, 3), [9, 2, 24.5]);
console.log(
  "Local speaker channels, reflection counts and doorway spill passed.",
);

import { flashAt } from "./strobe.mjs";
const manual = flashController();
const held = manual(10, true, true, false, true);
assert.equal(held.pulse, 1);
assert.deepEqual(manual(70, true, false, false, true).start, held.start);
assert.equal(flashAt(10.01, false, held.start, held.duration).pulse, 0);
assert.equal(manual(70.01, true, false).rig, false);
assert.equal(manual(70.02, true, true, false, true).pulse, 1);
assert.equal(manual(70.03, false, false, false, true).rig, false);
console.log("Held strobe, blackout, release, retrigger and opt-out passed.");

import { crowd } from "./crowd.mjs";
const appSource = await readFile("app.js", "utf8");
const venues = runInNewContext(
  appSource.split("window.venueKey =")[0] + "\nclubs",
);
for (const r of Object.values(venues)) {
  const simulation = crowd(r, 1);
  assert.equal(crowd(r, 0).update(0).length, 0);
  const seen = new Set(),
    counts = new Set();
  for (let time = 0; time < 7400; time += 67) {
    const people = simulation.update(time, [{ x: 0, z: 13 }]);
    counts.add(people.length);
    for (const [index, a] of people.entries()) {
      seen.add(a.activity);
      assert(simulation.clear(a.x, a.z), r.name + " obstacle");
      for (const e of a.events)
        assert.notEqual(e.nodes, null, r.name + " unreachable destination");
      for (let j = 0; j < index; j++) {
        const b = people[j];
        assert(
          (a.x - b.x) ** 2 + (a.z - b.z) ** 2 >= 0.74 ** 2,
          r.name + " spacing",
        );
      }
    }
  }
  for (const activity of ["dance", "walk", "talk", "rest"])
    assert(seen.has(activity));
  assert(counts.size > 1);
  assert(seen.has("bar"));
  assert.equal(seen.has("wc"), !!r.hall);
}
console.log("Venue routines, routes and crowd spacing passed.");
const shade = acoustics.obstruction;
assert.equal(shade(venues.pulse, 5.6, 3.42, 3, 0, 1.67, 12), 0);
assert(shade(venues.pulse, 5.6, 3.42, 3, 8.26, 1.67, 9) > 0.4);
assert(shade(venues.market, 5.6, 3.42, 3, 3.7, 1.67, 29) > 0.4);
assert.equal(shade(venues.market, 5.6, 3.42, 3, 3.7, 3, 29), 0);
console.log("Direct ray shelf height, pillar shadow and clear floor passed.");

// Exercise the same band envelopes and timing paths used by the booth.
const boothTest = {
  position: (d) => d.t,
  note: () => {},
  ctx: { currentTime: 12.1 },
  phase: () => 1.25,
};
runInNewContext(await readFile("performance.js", "utf8"), boothTest);
for (const [band, hz] of [70, 850, 9000].entries()) {
  const d = {
    clip: { sampleRate: 48000 },
    rgb: new Uint8Array(300),
    bassBand: 0,
    midBand: 0,
  };
  const samples = Float32Array.from(
    { length: 48000 },
    (_, i) => 0.2 * Math.sin((i * 2 * Math.PI * hz) / 48000),
  );
  for (let i = 0; i < 100; i++)
    boothTest.analyzeColor(d, samples, samples, i * 480, (i + 1) * 480, i);
  const color = Array.from(d.rgb.slice(-3));
  assert.equal(color.indexOf(Math.max(...color)), band);
}
const track = {
  t: 5.27,
  score: { period: 0.5, offset: 0.12 },
  clip: { duration: 30 },
  rate: 1,
  node: {},
};
boothTest.loopDeck(track, 4);
assert(Math.abs(track.node.loopStart - 5.12) < 0.001);
assert(Math.abs(track.node.loopEnd - 7.12) < 0.001);
boothTest.loopDeck(track, 4);
assert.equal(track.node.loopEnd, 30);
assert.equal(track.loop, null);
const param = () => ({
  cancelScheduledValues() {},
  setTargetAtTime(v, t) {
    this.v = v;
    this.t = t;
  },
});
const gain = () => ({ gain: param() });
track.fx = {
  sends: Array.from({ length: 5 }, gain),
  dry: gain(),
  delay: { delayTime: param() },
};
track.amount = 0.5;
track.division = 0.5;
boothTest.setEffect(track, 0, true);
assert.equal(track.fx.delay.delayTime.v, 0.25);
assert.equal(track.fx.sends[0].gain.t, 12.225);
assert.equal(track.fx.sends[1].gain.v, 0);
console.log("RGB frequency bands, loop boundaries and quantized echo passed.");
