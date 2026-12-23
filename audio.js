let fillBus,
  doorFilter,
  doorGain,
  field,
  worker,
  busy = false,
  pending,
  firstKernel,
  release,
  fail,
  headphoneFilters,
  trim;
let monoGain,
  stereoGain,
  subLevel,
  subDelay,
  subCut,
  axisFilters,
  sendDelay,
  send,
  exciter,
  profiles = {};
const target = (param, value) =>
  param.setTargetAtTime(value, ctx.currentTime, 0.018);
const biquad = (type, frequency, Q = 0.707) =>
  new BiquadFilterNode(ctx, { type, frequency, Q });
const level = (gain = 0) => new GainNode(ctx, { gain });

async function init() {
  ctx = new AudioContext({ sampleRate: 48000 });
  await ctx.resume();
  if (ctx.sampleRate !== 48000) throw Error("48 kHz audio required");
  await ctx.audioWorklet.addModule("worklet.js");
  const module = await WebAssembly.compile(
    await (await fetch("engine.wasm")).arrayBuffer(),
  );
  const node = (name) =>
    new AudioWorkletNode(ctx, name, {
      processorOptions: module,
      outputChannelCount: [2],
      channelCount: 2,
      channelCountMode: "explicit",
    });
  field = node("binaural");
  const diffuse = node("room");
  master = level($("vol").value / 100);
  const guard = new DynamicsCompressorNode(ctx, {
    threshold: -1,
    knee: 0,
    ratio: 20,
    attack: 0.001,
    release: 0.12,
  });
  trim = level(1);
  headphoneFilters = Array.from({ length: 10 }, () => biquad("peaking", 1000));
  headphoneFilters
    .reduce((bus, f) => bus.connect(f), master.connect(trim))
    .connect(guard)
    .connect(ctx.destination);
  applyHeadphones();
  $("vol").oninput = () => target(master.gain, $("vol").value / 100);
  original = level(+bypass);
  processed = level(+!bypass);
  original.connect(master);
  window.roomMonitor = level(1);
  doorFilter = biquad("lowpass", 20000);
  doorGain = level();
  const local = level(1);
  window.directRoom = level(1);
  processed
    .connect(window.directRoom)
    .connect(local)
    .connect(window.roomMonitor)
    .connect(master);
  processed.connect(doorFilter).connect(doorGain).connect(local);

  bass = biquad("lowshelf", 130);
  treble = biquad("highshelf", 3500);
  filter = biquad("peaking", 370, 1.35);
  cut = biquad("highpass", 42);
  const sum = level(1);
  monoGain = level();
  monoGain.channelCount = 1;
  monoGain.channelCountMode = "explicit";
  stereoGain = level(1);
  bass.connect(monoGain).connect(sum);
  bass.connect(stereoGain).connect(sum);
  axisFilters = Array.from({ length: 9 }, () => biquad("peaking", 90, 7));
  const speakers = axisFilters.reduce(
    (bus, f) => bus.connect(f),
    sum.connect(treble).connect(filter),
  );
  speakers.connect(cut).connect(field).connect(processed);
  subCut = biquad("lowpass", 85);
  subLevel = level();
  subLevel.channelCount = 1;
  subLevel.channelCountMode = "explicit";
  subDelay = ctx.createDelay();
  speakers
    .connect(subCut)
    .connect(subDelay)
    .connect(subLevel)
    .connect(processed);
  connectMeters(cut, subLevel);
  late = level();
  sendDelay = ctx.createDelay();
  send = level(1);
  exciter = biquad("lowpass", 7500);
  cut
    .connect(sendDelay)
    .connect(exciter)
    .connect(send)
    .connect(diffuse)
    .connect(late)
    .connect(processed);
  // Compact speakers get a separate high-passed binaural return. Keep
  // main-room wall filtering, the DJ broadcast and private cue independent.
  const fillInput = biquad("highpass", 118);
  fillBus = level();
  fillBus.connect(local);
  let fillField;
  firstKernel = new Promise((resolve, reject) => {
    release = resolve;
    fail = reject;
  });
  worker = new Worker("impulse-worker.js");
  worker.onmessage = ({ data }) => {
    busy = false;
    if (data.error) {
      $("status").textContent = data.error;
      fail(Error(data.error));
    } else {
      field.port.postMessage(data.kernel, [data.kernel.buffer]);
      if (data.fills) {
        if (!fillField) {
          fillField = node("binaural");
          sum.connect(fillInput).connect(fillField).connect(fillBus);
        }
        fillField.port.postMessage(data.fills, [data.fills.buffer]);
      } else if (fillField) {
        fillField.port.postMessage(new Float32Array(0));
      }
      release();
    }
    pump();
  };
  worker.onerror = (e) => fail(Error(e.message));
  worker.postMessage({ module });
  fx = diffuse;
  update();
  await firstKernel;
}
function pump() {
  if (busy || !pending) return;
  busy = true;
  worker.postMessage(pending);
  pending = null;
}
function applyHeadphones() {
  const eq = profiles[$("headphones").value];
  if (!headphoneFilters) return;
  target(trim.gain, eq ? 10 ** (eq[0] / 20) : 1);
  headphoneFilters.forEach((f, i) => {
    const [kind, freq, db, q] = eq?.[i + 1] || ["PK", 1000, 0, 1];
    f.type = { PK: "peaking", LSC: "lowshelf", HSC: "highshelf" }[kind];
    target(f.frequency, freq);
    target(f.gain, db);
    target(f.Q, q);
  });
}
function spatialize(span, sy, sz, y, distance) {
  const hall = r.hall || r.d;
  const ramp = (t) => clamp(t, 0, 1);
  const bar = r.hall ? ramp((z - 21) / 2) : 0;
  const yard = r.arches ? ramp((-x - 24) / 2) : 0;
  const entry = r.arches
    ? bar * Math.max(ramp((Math.abs(x) - 9) / 2), ramp((z - 46) / 2))
    : bar * ramp((z - 29) / 1.8);
  const tile = r.arches ? (x > 9 ? entry : 0) : entry * ramp((-x - 2) / 1.6);
  const shadow =
    bar *
    (r.arches
      ? Math.max(ramp((z - 24) / 7), ramp((Math.abs(x) - 6) / 3))
      : ramp((Math.abs(x) - 1.8) / 4));
  // A parallel dry route keeps the original response on the dance floor.
  const loss = bar * 5 + shadow * 4 + entry * 6 + tile * 5 + yard * 5;
  target(window.directRoom.gain, 1 - bar);
  target(doorGain.gain, bar * 10 ** (-loss / 20));
  target(
    doorFilter.frequency,
    6200 * Math.exp(-shadow * 0.94 - entry * 1.14 - tile * 1.05),
  );
  const mono = false,
    cube = false,
    main = false,
    blend = 0;
  const profile = $("head").value;
  $("status").textContent = "Spatial club • " + profile;
  const low = r.low;
  target(fillBus.gain, r.arches && !bypass ? 0.78 : 0);
  target(original.gain, bypass ? 1 : 0);
  target(processed.gain, bypass ? 0 : 10 ** (-Math.max(low, 0) / 32));
  target(stereoGain.gain, +!mono);
  target(monoGain.gain, +mono);
  target(bass.gain, low);
  target(bass.frequency, 145);
  target(treble.gain, r.high - people * 2.7 - (cube ? 4 : 0));
  target(filter.frequency, 390);
  target(filter.gain, -2);
  // Axial modes. Both source and receiver coupling change with position.
  const axes = [
    [r.w, x + r.w / 2, r.w / 2 - span],
    [hall, z, sz],
    [r.h, y, sy],
  ];
  axisFilters.forEach((f, i) => {
    const [size, receiver, driver] = axes[i % 3];
    const order = 1 + Math.floor(i / 3);
    const freq = (343 * order) / (2 * size);
    const pressure =
      Math.cos((Math.PI * order * receiver) / size) *
      Math.cos((Math.PI * order * driver) / size);
    const weight = r.forest || freq < 21 || freq > 245 ? 0 : 2.1;
    target(f.frequency, freq);
    target(f.Q, clamp((freq * r.rt) / 2.2, 3, 14));
    target(f.gain, pressure * weight * (1 - blend));
  });
  const mix = { screen: true };
  const hasSub = r.h > 4 && !r.fullRange;
  const crossover = 102;
  target(cut.frequency, crossover);
  target(subCut.frequency, crossover);
  const subDistance = Math.hypot(x, z - sz, y - 0.67);
  // The second-order low-pass needs polarity reversal at the crossover.
  target(
    subLevel.gain,
    hasSub && mix.screen
      ? -($("sub").value / 100) *
          clamp(
            (r.seats[0][2] - sz) / subDistance,
            r.forest ? 0.15 : 0.35,
            1.34,
          )
      : 0,
  );
  subDelay.delayTime.setValueAtTime(
    (subDistance + 0.74) / 343,
    ctx.currentTime,
  );
  const rt =
    r.rt * (1 - 0.46 * people) * (1 - bar) +
    bar * 0.53 -
    entry * 0.15 +
    tile * 0.68 -
    yard * 0.21;
  const size = clamp(
    hall * 0.0022 * (1 - 0.5 * bar - 0.16 * tile),
    0.005,
    0.051,
  );
  const decay = Math.min(0.94, Math.pow(0.001, (size * 1.35) / rt));
  fx.port.postMessage([
    Math.round(size * 48000),
    decay,
    0.72 - people * 0.38,
    1,
  ]);
  const travel = distance;
  sendDelay.delayTime.setValueAtTime(travel / 343, ctx.currentTime);
  target(exciter.frequency, 9700 - people * 4300);
  const ambience = $("ambience").value / 100;
  target(
    late.gain,
    +mix.screen *
      ambience *
      (1 - blend) *
      (r.forest ? Math.min(1, 10 / distance) : 1) *
      (r.tunnel ? 1 - 0.84 * ramp((z - 21) / 8) : 1) *
      (1 - 0.93 * yard) *
      r.reflect *
      (1 - 0.45 * people) *
      0.83,
  );
  pending = {
    occlusion: $("occlusion").checked,
    mix,
    r: { ...r, d: hall },
    x,
    y,
    z,
    yaw,
    pitch,
    span,
    sy,
    sz,
    people,
    mode,
    blend,
    profile,
  };
  pump();
}
