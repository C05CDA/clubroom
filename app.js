const $ = (id) => document.getElementById(id);
let room = 1,
  x = 0,
  z = 0.64,
  yaw = 0,
  bypass = false,
  ctx,
  source,
  buffer,
  start,
  offset = 0,
  master,
  original,
  processed,
  fx,
  bass,
  treble,
  initializing;
// Dimensions in metres. The front wall is z = 0.
let r,
  mode = 0,
  pitch = 0,
  seat = 0,
  people = 0,
  filter,
  cut,
  late;
const clamp = (v, l, h) => Math.max(l, Math.min(v, h));
const rad = Math.PI / 180;
r = {
  id: "club",
  name: "Clubroom",
  w: 18,
  d: 27,
  h: 7,
  span: 5.6,
  sy: 3.42,
  sz: 3,
  low: 7,
  high: -1,
  rt: 1.42,
  reflect: 0.65,
  extra: [],
  seats: [
    ["Dance floor", 0, 12],
    ["Front row", 1, 5],
    ["By the bar", -7.5, 20],
    ["Back wall", 0, 25],
  ],
};
function speaker() {
  return [r.span, r.sy, r.sz];
}
function update() {
  const [span, sy, sz] = speaker();
  const y = 1.67;
  look(x, y, z, yaw, pitch);
  $("deg").textContent = Math.round(yaw / rad) + "°";
  $("yaw").value = yaw / rad;
  $("yaw").style.setProperty("--fill", (yaw / Math.PI + 1) * 50 + "%");
  const distance = Math.hypot(x, z - sz, y - sy);
  $("dist").textContent = distance.toFixed(1) + " m";
  refreshSignals();
  $("subRow").hidden = r.h <= 4 || r.fullRange;
  if (!fx) $("status").textContent = r.name + " • Ready";
  if (fx) spatialize(span, sy, sz, y, distance);
}
function drawMap() {
  const [span, sy, sz] = speaker();
  const m = $("map").getContext("2d");
  m.clearRect(0, 0, 340, 240);
  m.strokeStyle = "#3e3860";
  m.lineWidth = 2;
  for (let i = 0; i <= 6; i++) {
    m.beginPath();
    m.moveTo(i * 56 + 2, 2);
    m.lineTo(i * 56 + 2, 238);
    m.moveTo(2, i * 39 + 2);
    m.lineTo(338, i * 39 + 2);
    m.stroke();
  }
  speakerMap(m, span, sy, sz);
  window.drawGuests?.(m);
  m.save();
  m.translate(170 + (x * 336) / r.w, (z * 234) / r.d + 2);
  m.rotate(yaw);
  m.fillStyle = "#9bd9ff40";
  m.beginPath();
  m.moveTo(0, 0);
  m.arc(0, 0, 76, -2.16, -0.98);
  m.fill();
  m.fillStyle = "white";
  m.beginPath();
  m.arc(0, 0, 10, 0, Math.PI * 2);
  m.fill();
  m.restore();
}
let destination,
  vx = 0,
  vz = 0;
function choose(n, instant = false) {
  seat = (n + r.seats.length) % r.seats.length;
  $("seat").value = seat;
  releaseStick();
  keys.clear();
  vx = vz = 0;
  const [, a, b] = r.seats[seat];
  destination = null;
  if (instant || reduceMotion.matches) {
    x = a;
    z = b;
  } else destination = [a, b];
  yaw = pitch = 0;
  update();
}
function select() {
  $("seat").replaceChildren(
    ...r.seats.map(([label], i) => new Option(label, i)),
    new Option("Custom", -1),
  );
  $("seat").lastChild.disabled = true;
  people = $("crowd").value / 100;
  $("people").textContent = $("crowd").value + "%";
  build(r, mode, people);
  choose(0, true);
}
$("crowd").oninput = (e) => {
  people = e.target.value / 100;
  $("people").textContent = e.target.value + "%";
  update();
};
$("crowd").onchange = () => {
  build(r, mode, people);
  update();
};
$("prev").onclick = () => choose(seat - 1);
$("next").onclick = () => choose(seat + 1);
$("seat").onchange = (e) => choose(+e.target.value);
$("reset").onclick = () => choose(0);
$("yaw").oninput = (e) => {
  yaw = e.target.value * rad;
  update();
};
function move(a, b, manual = true) {
  x = clamp(a, -r.w * 0.46, r.w * 0.46);
  z = clamp(b, r.sz + 0.6, r.d * 0.98);

  if (manual) $("seat").value = -1;
  update();
}
for (const el of [$("map"), $("view")]) {
  let px, py;
  el.onpointerdown = (e) => {
    el.setPointerCapture(e.pointerId);
    px = e.clientX;
    py = e.clientY;
    el.onpointermove(e);
  };
  el.onpointermove = (e) => {
    if (!el.hasPointerCapture(e.pointerId)) return;
    if (el === $("map")) {
      const b = el.getBoundingClientRect();
      destination = [
        ((e.clientX - b.left) / b.width - 0.5) * r.w,
        clamp(((e.clientY - b.top) / b.height) * r.d, r.sz + 0.6, r.d * 0.98),
      ];
      destination[0] = clamp(destination[0], -r.w * 0.46, r.w * 0.46);

      $("seat").value = -1;
      if (reduceMotion.matches) {
        move(...destination);
        destination = null;
      }
    } else {
      yaw += 0.005 * (e.clientX - px);
      pitch = clamp(pitch - 0.004 * (e.clientY - py), -1.35, 1.35);
      yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
      px = e.clientX;
      py = e.clientY;
      update();
    }
  };
}
$("view").ondblclick = () => {
  yaw = pitch = 0;
  update();
};
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
const keys = new Set();
const stick = $("stick");
let stickX = 0,
  stickY = 0;
function releaseStick() {
  stickX = stickY = 0;
  stick.firstElementChild.style.transform = "";
}
stick.onpointerdown = (e) => {
  stick.setPointerCapture(e.pointerId);
  destination = null;
  stick.onpointermove(e);
};
stick.onpointermove = (e) => {
  if (!stick.hasPointerCapture(e.pointerId)) return;
  const b = stick.getBoundingClientRect();
  const dx = e.clientX - b.left - b.width / 2,
    dy = e.clientY - b.top - b.height / 2;
  const length = Math.max(26, Math.hypot(dx, dy));
  stickX = dx / length;
  stickY = -dy / length;
  stick.firstElementChild.style.transform =
    "translate(" + stickX * 25 + "px," + -stickY * 25 + "px)";
};
stick.onlostpointercapture = releaseStick;

const movementKeys = [
  "w",
  "a",
  "s",
  "d",
  "arrowup",
  "arrowdown",
  "arrowleft",
  "arrowright",
];
window.addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  if (k === "shift") {
    keys.add(k);
    return;
  }
  if (
    e.metaKey ||
    e.ctrlKey ||
    e.altKey ||
    document.querySelector("dialog[open]") ||
    !movementKeys.includes(k)
  )
    return;
  if (e.target.matches("input,select") && k.startsWith("arrow")) return;
  e.preventDefault();
  keys.add(k);
  destination = null;
});
window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
function halt() {
  releaseStick();
  keys.clear();
  vx = vz = 0;
  destination = null;
}
window.addEventListener("blur", halt);
document.addEventListener("visibilitychange", halt);
let lastFrame = 0,
  analyser,
  lowAvg = 0,
  hit = 0,
  energy = 0,
  lastHit = -1,
  clock = 0;
const bins = new Uint8Array(512);
function animate(time) {
  requestAnimationFrame(animate);
  const elapsed = (time - lastFrame) / 1000;
  const dt = Math.min(0.09, elapsed);
  lastFrame = time;
  if (document.querySelector("dialog[open]") && keys.size) halt();
  const down = (a, b) => +(keys.has(a) || keys.has(b));
  const right = stickX + down("d", "arrowright") - down("a", "arrowleft");
  const forward = stickY + down("w", "arrowup") - down("s", "arrowdown");
  const speed =
    ((keys.has("shift") ? 2.2 : 1) * clamp(r.d * 0.102, 0.65, 5.7)) /
    Math.max(1, Math.hypot(right, forward));
  const ease = 1 - Math.exp(-dt * 13);
  vx += (speed * (right * Math.cos(yaw) + forward * Math.sin(yaw)) - vx) * ease;
  vz += (speed * (right * Math.sin(yaw) - forward * Math.cos(yaw)) - vz) * ease;
  if (destination) {
    const [a, b] = destination;
    const f = Math.hypot(a - x, b - z) < 0.003 ? 1 : 1 - Math.exp(-dt * 10);
    move(x + f * (a - x), z + f * (b - z), false);
    if (f === 1) destination = null;
  } else if (Math.hypot(vx, vz) > 0.008) move(x + vx * dt, z + vz * dt);
  if (source || window.liveMusic || energy > 0.005 || hit > 0.005) {
    let level = 0;
    if ((source || window.liveMusic) && analyser) {
      analyser.getByteFrequencyData(bins);
      // Detect low-end attacks relative to the recent bass envelope.
      const low = (bins[1] + bins[2] + bins[3] + bins[4]) / 1020;
      lowAvg += (low - lowAvg) * (1 - Math.exp(-dt * 4));
      if (low > 0.18 && low > lowAvg + 0.055 && time - lastHit > 205) {
        hit = clamp((low - lowAvg) * 5, 0.48, 1);
        lastHit = time;
      }
      for (let j = 1; j < 70; j++) level += bins[j] / (69 * 150);
      level = Math.min(1, level);
      clock += dt;
    } else lowAvg = 0;
    energy += (level - energy) * (1 - Math.exp(-dt * 9));
    hit *= Math.exp(-dt * 6.8);
    refreshSignals();
    if (!reduceMotion.matches) window.pulse(clock, hit, energy);
    $("meter").style.setProperty(
      "--level",
      Math.round(10 * Math.min(1, energy * 0.75 + hit * 0.44)) * 10 + "%",
    );
  }
  if (
    r.id === "club" &&
    (source || window.liveMusic) &&
    !reduceMotion.matches &&
    $("lighting").value !== "classic"
  ) {
    window.lightShow(
      true,
      Math.min(elapsed, 0.5),
      time === lastHit,
      energy,
      hit,
      $("lighting").value === "fog",
      window.remoteCue
        ? { ...window.remoteCue, flash: $("flashes").checked }
        : showState(),
    );
  }
  window.updateGuests?.(dt, hit, energy);
  window.flushScene();
}
function resetLights() {
  window.lightShow(false);
  if (reduceMotion.matches) $("lighting").disabled = true;
  $("showOptions").hidden =
    $("lighting").value === "classic" || reduceMotion.matches;
  if (reduceMotion.matches) $("flashes").checked = false;
  $("flashes").disabled = reduceMotion.matches;
}
$("lighting").onchange = resetLights;
$("showOptions").onclick = () => $("showDialog").showModal();
$("operator").onchange = () =>
  ($("showOptions").textContent =
    $("operator").selectedOptions[0].text + " • Settings");
reduceMotion.addEventListener("change", resetLights);
resetLights();
requestAnimationFrame(animate);
$("help").onclick = () => document.querySelector("dialog").showModal();
function demo() {
  const b = new AudioBuffer({
    numberOfChannels: 2,
    length: 16 * 44100,
    sampleRate: 44100,
  });
  for (let c = 0; c < 2; c++) {
    const data = b.getChannelData(c);
    for (let step = 0; step < 64; step++) {
      const chord = [
        [45, 52, 59, 60, 64],
        [41, 48, 55, 57, 64],
        [48, 55, 59, 62, 67],
        [43, 50, 57, 59, 62],
      ][step >> 4];
      const f =
        6.283185 *
        440 *
        2 ** ((chord[[1, 3, 2, 4, 3, 2, 4, 2][step % 8]] - 69) / 12);
      for (let j = 0; j < 88200; j++) {
        const t = j / 44100;
        let v =
          0.128 *
          Math.sin(f * t + 0.6 * Math.sin(f * t * 2) * Math.exp(-8 * t)) *
          Math.exp(-4 * t) *
          (1 - Math.exp(-200 * t)) *
          (step % 2 === c ? 1 : 0.56);
        if (step % 8 === 0)
          v +=
            0.19 *
            Math.sin(1382 * t * 2 ** ((chord[0] - 69) / 12)) *
            Math.exp(-1.3 * t) *
            (1 - Math.exp(-100 * t));
        if (step % 4 === 0 && t < 0.6)
          v +=
            0.34 *
            Math.sin(308 * t + 17 * (1 - Math.exp(-40 * t))) *
            Math.exp(-9 * t);
        if (j < 11025)
          v +=
            (Math.random() - 0.5) *
            (step % 8 === 4
              ? 0.23 * Math.exp(-21 * t)
              : step % 2
                ? 0.09 * Math.exp(-70 * t)
                : 0);
        data[(step * 11025 + j) % data.length] += v;
      }
    }
  }
  return b;
}
function now() {
  return source ? (ctx.currentTime - start + offset) % buffer.duration : offset;
}
function stop() {
  if (source) {
    offset = now();
    source.stop();
    source.disconnect();
    source = null;
    resetLights();
  }
  refreshSignals();
  $("play").textContent = "▶︎";
  $("play").ariaLabel = "Play";
}
function play() {
  source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  if (!analyser)
    analyser = new AnalyserNode(ctx, {
      fftSize: 1024,
      smoothingTimeConstant: 0.26,
      maxDecibels: -6,
    });
  source.connect(analyser);
  if (window.broadcast) source.connect(window.broadcast);
  source.connect(original);
  source.connect(bass);
  start = ctx.currentTime;
  source.start(0, offset);
  $("play").textContent = "Ⅱ";
  $("play").ariaLabel = "Pause";
}
async function ready() {
  if (!initializing) {
    $("play").disabled = true;
    $("play").ariaLabel = "Loading audio";
    $("play").textContent = "…";
    initializing = init().finally(() => {
      $("play").disabled = false;
      $("play").ariaLabel = "Play";
      $("play").textContent = "▶︎";
    });
  }
  await initializing;
  await ctx.resume();
}
$("play").onclick = async () => {
  try {
    await ready();
    source ? stop() : play();
  } catch (e) {
    console.error(e);
    alert("Audio could not start. Reload in a modern browser over HTTPS.");
  }
};
$("upload").onclick = () => $("file").click();
$("file").onchange = async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  e.target.value = "";
  try {
    await ready();
    const b = await ctx.decodeAudioData(await f.arrayBuffer());
    if (b.numberOfChannels > 2) throw Error();
    stop();
    offset = 0;
    demoBuffer = null;
    buffer = b;
    if (b.numberOfChannels === 1) {
      buffer = ctx.createBuffer(2, b.length, b.sampleRate);
      for (let i = 0; i < 2; i++) buffer.copyToChannel(b.getChannelData(0), i);
    }
    $("name").textContent = f.name;
    $("type").textContent = "Local track";
    peaks();
  } catch {
    alert("Could not load this file. Try a mono or stereo WAV or MP3.");
  }
};
$("seek").oninput = (e) => {
  const running = !!source;
  stop();
  offset = (e.target.value / 1000) * buffer.duration;
  if (running) play();
};
const wave = $("wave"),
  g = wave.getContext("2d");
let levels = [];
function time(t) {
  return Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
}
let score, analysisWorker;
function prepareShow() {
  analysisWorker?.terminate();
  score = null;
  const clip = buffer;
  const levels = new Float32Array(Math.ceil(clip.duration * 100));
  const l = clip.getChannelData(0),
    r = clip.getChannelData(1);
  const stride = clip.sampleRate / 100;
  let i = 0;
  function scan() {
    if (clip !== buffer) return;
    const end = Math.min(i + 2000, levels.length);
    for (; i < end; i++) {
      let power = 0;
      for (
        let j = Math.floor(i * stride);
        j < Math.min(l.length, (i + 1) * stride);
        j += 8
      )
        power += l[j] * l[j] + r[j] * r[j];
      levels[i] = Math.sqrt((power * 4) / stride);
    }
    if (i < levels.length) return setTimeout(scan, 0);
    const worker = (analysisWorker = new Worker("show-analysis.js"));
    worker.onmessage = ({ data }) => {
      if (clip === demoBuffer) {
        data.period = 0.5;
        data.offset = 0;
      }
      if (clip === buffer) score = data;
      worker.terminate();
    };
    worker.postMessage(levels, [levels.buffer]);
  }
  scan();
}
function showState() {
  const t = now();
  const style = $("operator").value,
    flash = $("flashes").checked;
  if (!score) return { style, flash };
  const { drops, offset: origin, period, levels, average } = score;
  const loops = Math.floor(
    (ctx.currentTime - start + offset) / buffer.duration,
  );
  const next = drops.find((d) => d > t) ?? Infinity;
  const prior = drops.findLast((d) => d <= t) ?? -Infinity;
  const i = Math.floor(t * 100);
  let mean = 0;
  const a = Math.max(0, i - 60),
    b = Math.min(levels.length, i + 40);
  for (let j = a; j < b; j++) mean += levels[j];
  const relative = mean / (b - a) / Math.max(0.0001, average);
  return {
    style,
    flash,
    grid:
      (t - origin) / period +
      loops * Math.max(4, 4 * Math.round(buffer.duration / period / 4)),
    until: next - t,
    since: t - prior,
    relative,
  };
}

function peaks() {
  prepareShow();
  $("duration").textContent = time(buffer.duration);
  const data = buffer.getChannelData(0);
  levels = Array.from({ length: 500 }, (_, i) => {
    let peak = 0;
    for (
      let j = Math.floor((i * data.length) / 500);
      j < ((i + 1) * data.length) / 500;
      j += Math.max(1, Math.floor(data.length / 200000))
    )
      peak = Math.max(peak, Math.abs(data[j]));
    return peak;
  });
}
function draw() {
  if (window.guestMode) return;
  const t = now(),
    p = t / buffer.duration;
  $("elapsed").textContent = time(t);
  $("seek").value = p * 1000;
  if (wave.width !== wave.clientWidth * 2 || wave.height !== 100) {
    wave.width = wave.clientWidth * 2;
    wave.height = 100;
  }
  g.clearRect(0, 0, wave.width, 100);
  for (let i = 0; i < wave.width; i += 10) {
    g.fillStyle = i / wave.width < p ? "#77f5ed" : "#797698";
    const h = 4 + 90 * Math.sqrt(levels[Math.floor((i / wave.width) * 500)]);
    for (let k = 0; k < h / 2; k += 8) {
      g.fillRect(i, 50 + k, 7, 6);
      g.fillRect(i, 42 - k, 7, 6);
    }
  }
}
select(0);
let demoBuffer = demo();
buffer = demoBuffer;
peaks();
draw();
setInterval(draw, 60);
