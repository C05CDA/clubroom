// The crossfader feeds both the network and the spatial renderer. The headphone
// bus is local, so a private preview never reaches the audience.
const decks = [];
let mixBus,
  phones,
  monitorDeck = null,
  demoBuffer;
const DJ = !/^#club-[a-f0-9]{32}$/.test(location.hash);
function range(id, label, min, max, value, step = 1) {
  return `<label>${label}<input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${value}" data-midi="${id[0]} · ${label}"><output id="${id}Val"></output></label>`;
}
function makeDeck(id) {
  const box = $("deck" + id);
  const d = {
    id,
    clip: null,
    node: null,
    offset: 0,
    rate: 1,
    cue: 0,
    started: 0,
    name: "Empty",
    peaks: [],
  };
  box.innerHTML = `<div class="deckHead"><b>${id}</b><strong id="${id}Name">Empty deck</strong><button id="${id}Load">+ Load</button><input id="${id}File" type="file" accept="audio/*" hidden></div>
 <div class="scopeLine"><canvas width="640" height="62" id="${id}Wave"></canvas><input id="${id}Seek" aria-label="Seek deck ${id}" type="range" max="1000" value="0"></div>
 <div class="spread"><output id="${id}Time"></output><output id="${id}Bpm"></output></div>

 <div class="gridKeys">${["÷2", "×2", "Beat here", "Sync"].map((k, i) => `<button id="${id + ["Half", "Double", "Anchor", "Sync"][i]}" data-midi="${id} · ${k}">${k}</button>`).join("")}<output id="${id}Delta"></output></div>
 <div class="deckKeys">${["Play", "Cue", "Set", "Phones", "Match"].map((k) => `<button id="${id + k}" data-midi="${id} · ${k}">${k}</button>`).join("")}</div>
 <div class="channel">${range(id + "Low", "Low", -24, 9, 0)}${range(id + "Mid", "Mid", -24, 9, 0)}${range(id + "High", "High", -24, 9, 0)}</div>
 <div class="rate"><button id="${id}Back" data-midi="${id} · Nudge back" title="Back 25 ms">−25</button>${range(id + "Tempo", "Tempo", -20, 20, 0, 0.1)}<button id="${id}Ahead" data-midi="${id} · Nudge forward" title="Forward 25 ms">+25</button></div>`;
  $(id + "Load").onclick = () => $(id + "File").click();
  $(id + "File").onchange = (e) => loadDeck(d, e.target);
  $(id + "Play").onclick = () => toggle(d);
  $(id + "Cue").onclick = () => {
    pauseDeck(d);
    d.cueUntil = performance.now() + 300;
    exitLoop(d);
    d.offset = d.cue;
  };
  $(id + "Set").onclick = () => {
    d.cue = position(d);
    note(id + " • Cue saved at " + time(d.cue));
  };
  $(id + "Phones").onclick = async () => {
    if (!d.clip) return;
    await ensureMixer();
    monitor(monitorDeck === d ? null : d);
  };
  $(id + "Seek").oninput = (e) => seekDeck(d, e.target.value / 1000);
  for (const [suffix, delta] of [
    ["Back", -0.025],
    ["Ahead", 0.025],
  ])
    $(id + suffix).onclick = () => {
      if (!d.clip) return;
      const length = d.clip.duration;
      seekDeck(d, ((position(d) + delta + length) % length) / length);
    };
  for (const [key, factor] of [
    ["Double", 0.5],
    ["Half", 2],
    ["Anchor", 1],
  ]) {
    $(id + key).onclick = () => {
      if (!d.score) return;
      unlock();
      exitLoop(d);
      if (factor === 1) d.score.offset = position(d);
      else d.score.period = clamp(d.score.period * factor, 0.15, 2);
      if (d.effect != null) setEffect(d, d.effect, false);
      note(id + " • Beat grid adjusted");
    };
  }
  $(id + "Match").onclick = () => matchBeat(d, false);
  $(id + "Sync").onclick = () => {
    if (d.locked) {
      unlock();
      note("Sync off");
      return;
    }
    matchBeat(d, true);
  };
  [...box.querySelectorAll("input[data-midi]"), $(id + "Level")].forEach(
    (input) => {
      input.oninput = () => {
        if (input.id === id + "Tempo") {
          unlock();
          d.exact = null;
        }
        channel(d);
      };
      input.ondblclick = () => {
        input.value = input.defaultValue;
        input.oninput();
      };
    },
  );
  performancePads(d, box);
  channel(d);
  return d;
}
function note(msg) {
  $("mixNote").textContent = msg;
}
function fill(input) {
  input.style.setProperty(
    "--fill",
    (100 * (+input.value - Number(input.min || 0))) /
      (Number(input.max || 100) - Number(input.min || 0)) +
      "%",
  );
}
function channel(d) {
  const previousRate = d.rate;
  for (const k of ["Low", "Mid", "High", "Level", "Tempo"]) {
    fill($(d.id + k));
    const v = +$(d.id + k).value;
    $(d.id + k + "Val").textContent =
      v + (k === "Level" || k === "Tempo" ? "%" : " dB");
    if (k === "Tempo") {
      if (d.exact != null && +$(d.id + "Tempo").value === d.slider) continue;
      d.exact = null;
      if (d.node) {
        d.offset = position(d, false);
        d.started = ctx.currentTime;
      }
      d.rate = 1 + v / 100;
      if (d.node) d.node.playbackRate.value = d.rate;
    } else if (d[k]) target(d[k].gain, k === "Level" ? v / 100 : v);
  }
  if (d.rate !== previousRate && d.effect != null)
    setEffect(d, d.effect, false);
}
function unlock() {
  for (const d of decks) {
    d.locked = false;
    $(d.id + "Sync").classList.remove("lit");
  }
}
function phase(d, at) {
  return (position(d, true, at) - d.score.offset) / d.score.period;
}
function difference(d, ref, at = ctx?.currentTime) {
  const delta = phase(d, at) - phase(ref, at);
  return delta - Math.round(delta);
}
function align(d, ref, at) {
  const length = d.clip.duration;
  let t = position(d, true, at) - difference(d, ref, at) * d.score.period;
  if (t < 0) t += d.score.period;
  if (t >= length) t -= d.score.period;
  d.offset = Math.max(0, t);
}
function matchBeat(d, sync) {
  const ref = decks.find((v) => v !== d);
  if (!ref.score || !d.score) return note("Analyze both decks first");
  const rate = (d.score.period * ref.rate) / ref.score.period;
  if (rate < 0.799999 || rate > 1.200001)
    return note("Outside ±20% • check ×2 or ÷2");
  unlock();
  const playing = !!d.node;
  pauseDeck(d);
  const slider = $(d.id + "Tempo");
  slider.value = (rate - 1) * 100;
  d.slider = +slider.value;
  d.exact = d.rate = rate;
  channel(d);
  if (d.effect != null) setEffect(d, d.effect, false);
  d.locked = sync;
  $(d.id + "Sync").classList.toggle("lit", sync);
  if (playing) startDeck(d);
  note(
    sync
      ? d.id + " synced to " + ref.id + " • manual edits release sync"
      : "Tempo matched",
  );
}
function beatGrid(d) {
  const ref = decks.find((v) => v !== d);
  const out = $(d.id + "Delta");
  out.textContent = "";
  if (!d.score) return;
  if (ref.score)
    out.textContent =
      Math.round(((difference(d, ref) * d.score.period) / d.rate) * 1000) +
      " ms";
}
function weight(d) {
  const t = +$("cross").value / 100;
  return d === decks[0]
    ? Math.cos((t * Math.PI) / 2)
    : Math.sin((t * Math.PI) / 2);
}
window.audibleMix = () =>
  decks.some(
    (d) => d.node && weight(d) > 0.0001 && +$(d.id + "Level").value > 0,
  );
function leadDeck() {
  const strength = (d) => (d.node ? weight(d) * +$(d.id + "Level").value : -1);
  if (!source && decks[1].clip && +$("cross").value > 50) return decks[1];
  return strength(decks[1]) > strength(decks[0]) ? decks[1] : decks[0];
}
function crossfade() {
  fill($("cross"));
  for (const d of decks)
    if (d.fader) target(d.fader.gain, weight(d) < 1e-6 ? 0 : weight(d));
}
async function ensureMixer() {
  await ready();
  if (mixBus) return;
  mixBus = new DynamicsCompressorNode(ctx, {
    threshold: -3,
    knee: 2,
    ratio: 16,
    attack: 0.002,
    release: 0.12,
  });
  analyser = new AnalyserNode(ctx, {
    fftSize: 1024,
    smoothingTimeConstant: 0.26,
    maxDecibels: -6,
  });
  mixBus.connect(analyser);
  mixBus.connect(bass);
  phones = level(0);
  phones.connect(master);
  window.clubMixer = mixBus;
  if (window.broadcast) mixBus.connect(window.broadcast);
  for (const d of decks) {
    d.Low = biquad("lowshelf", 220);
    d.Mid = biquad("peaking", 1200, 0.75);
    d.High = biquad("highshelf", 5200);
    d.Level = level(1);
    d.fader = level(weight(d));
    d.cueTap = level(0);
    d.Low.connect(d.Mid).connect(d.High);
    createEffects(d);
    d.Level.connect(d.fader).connect(mixBus);
    d.High.connect(d.cueTap).connect(phones);
    channel(d);
  }
}
function monitor(d) {
  monitorDeck = d;
  for (const item of decks) {
    target(item.cueTap.gain, +(item === d));
    $(item.id + "Phones").classList.toggle("lit", item === d);
  }
  target(phones.gain, d ? 0.65 : 0);
  target(window.roomMonitor.gain, d ? 0 : 1);
  note(
    d
      ? "Phones changes your output only. Close the channel or fade away for private cueing."
      : "Listening to the room mix",
  );
  $("monitorText").textContent = d ? "Phones • " + d.id : "Room • live";
}
function position(d, wrap = true, at = ctx?.currentTime) {
  if (!d.clip) return 0;
  const t = d.offset + (d.node ? Math.max(0, at - d.started) * d.rate : 0);
  if (d.loop && t >= d.loop.end)
    return d.loop.start + ((t - d.loop.start) % (d.loop.end - d.loop.start));
  return wrap ? t % d.clip.duration : t;
}
function syncTransport() {
  source = decks.some((d) => d.node) ? mixBus : null;
  if (!source) resetLights();
  for (const d of decks) {
    $(d.id + "Play").textContent = d.node ? "Pause" : "Play";
    $(d.id + "Play").classList.toggle("lit", !!d.node);
  }
  $("play").textContent = source ? "Ⅱ" : "▶︎";
  $("play").ariaLabel = source ? "Pause" : "Play";
}
function pauseDeck(d) {
  if (!d.node) return;
  d.offset = position(d);
  d.node.stop();
  d.node.disconnect();
  d.node = null;
  syncTransport();
}
function startDeck(d) {
  if (!d.clip || d.node) return;
  d.node = ctx.createBufferSource();
  d.node.buffer = d.clip;
  d.node.loop = true;
  if (d.loop) {
    d.node.loopStart = d.loop.start;
    d.node.loopEnd = d.loop.end;
  }
  d.node.playbackRate.value = d.rate;
  d.node.connect(d.Low);
  d.started = ctx.currentTime + (d.locked ? 0.008 : 0);
  if (d.locked) {
    const ref = decks.find((v) => v !== d);
    // Compute the reference phase at the scheduled Web Audio start time.
    align(d, ref, d.started);
  }
  d.node.start(d.started, d.offset % d.clip.duration);
  syncTransport();
}
async function toggle(d) {
  if (!d.clip) return $(d.id + "File").click();
  for (const item of decks) item.resume = false;
  await ensureMixer();
  d.node ? pauseDeck(d) : startDeck(d);
}
function seekDeck(d, fraction) {
  if (!d.clip) return;
  unlock();
  const resume = !!d.node;
  pauseDeck(d);
  exitLoop(d);
  d.offset = fraction * d.clip.duration;
  if (resume) startDeck(d);
}
function assign(d, clip, name) {
  pauseDeck(d);
  unlock();
  d.exact = null;
  d.loop = null;
  d.hot.fill(null);
  d.erase = false;
  setEffect(d, null, false);
  d.clip = clip;
  d.resume = false;
  d.cue = d.offset = 0;
  d.name = name;
  $(d.id + "Name").textContent = name;
  $(d.id + "Tempo").value = 0;
  channel(d);
  const samples = clip.getChannelData(0);
  d.peaks = Array.from({ length: 320 }, (_, i) => {
    const from = Math.floor((i * samples.length) / 320),
      to = Math.floor(((i + 1) * samples.length) / 320);
    let peak = 0;
    for (let j = from; j < to; j += Math.max(1, Math.floor((to - from) / 120)))
      peak = Math.max(peak, Math.abs(samples[j]));
    return Math.sqrt(peak);
  });
  prepareShow(d);
}
async function loadDeck(d, input) {
  const file = input.files[0];
  if (!file) return;
  input.value = "";
  d.loading = file;
  try {
    note("Decoding " + d.id + "…");
    await ensureMixer();
    const clip = await ctx.decodeAudioData(await file.arrayBuffer());
    if (d.loading !== file || $(d.id + "Load").disabled) return;
    if (clip.numberOfChannels > 2) throw Error();
    assign(d, clip, file.name);
    note("Deck " + d.id + " ready • double-click sliders to reset");
  } catch {
    note("Unsupported audio • choose mono or stereo");
    if (!inBooth) alert("Could not decode track");
  }
}
function scope(canvas, d, fraction) {
  const g = canvas.getContext("2d"),
    w = canvas.width,
    h = canvas.height;
  g.clearRect(0, 0, w, h);
  for (let i = 0; i < 320; i++) {
    const bar = 2 + Math.min(1, d.peaks[i] || 0) * (h - 3);
    g.fillStyle =
      i / 320 < fraction ? (d.id === "A" ? "#77f5ed" : "#ff88bc") : "#6e698d";
    g.fillRect((i * w) / 320, (h - bar) / 2, w / 420, bar);
  }
  if (d.clip) {
    g.fillStyle = "#ffb967";
    g.fillRect((d.cue / d.clip.duration) * w, 0, 2, h);
  }
}
function draw() {
  if (!DJ) return;
  // Loop lengths need not contain an integer number of beats. Re-anchor
  // the follower only across a discontinuity, never on every audio frame.
  const follower = decks.find((d) => d.locked);
  if (
    follower &&
    decks.every((d) => d.node && (!d.loop || d.loop.beats >= 1))
  ) {
    const ref = decks.find((d) => d !== follower);
    if (Math.abs(difference(follower, ref)) > 0.025) {
      pauseDeck(follower);
      startDeck(follower);
    }
  }
  const lead = leadDeck();
  $("name").textContent = lead.name;
  $("type").textContent =
    "Deck " + lead.id + (lead.clip === demoBuffer ? " • Demo" : " • Local");
  if (inBooth) {
    fill($("boothVol"));
    $("masterMeter").value = energy;
    for (const d of decks) {
      const t = position(d),
        p = d.clip ? t / d.clip.duration : 0;
      $(d.id + "Time").textContent =
        time(t) + " / " + time(d.clip?.duration || 0);
      $(d.id + "Bpm").textContent = d.score
        ? ((60 * d.rate) / d.score.period).toFixed(1) + " BPM"
        : d.clip
          ? "Analyzing…"
          : "— BPM";
      $(d.id + "Seek").value = p * 1000;
      paintPads(d);
      beatGrid(d);
      scope($(d.id + "Wave"), d, p);
    }
  } else {
    const t = position(lead),
      p = t / lead.clip.duration;
    $("elapsed").textContent = time(t);
    $("duration").textContent = time(lead.clip.duration);
    $("seek").value = p * 1000;
    scope($("wave"), lead, p);
  }
}
function booth(show) {
  if (show) window.standUp?.();
  if (show && !inBooth) returnSpot = { x, z, yaw, pitch, room: r };
  halt();
  const canMix = DJ || window.guestDecks?.length;
  document.body.classList.toggle("mixing", !!(show && canMix));
  inBooth = show;
  window.atDecks = DJ && show;
  window.watching = !DJ && show;
  $("angles").hidden = !show;
  if (!show) {
    window.rackView = null;
    window.resizeBooth();
  }
  $("console").hidden = !show || !canMix;
  for (const el of document.querySelectorAll("article,footer,aside,#stick"))
    el.hidden = show;
  $("booth").textContent = show
    ? "Exit booth"
    : canMix
      ? "DJ booth"
      : "Watch DJ";
  if (show) {
    $("boothVol").value = $("vol").value;
    focusRack(window.rackView || (DJ ? "Crowd" : "All"));
  } else {
    if (phones) monitor(null);
    if (returnSpot?.room === r) {
      ({ x, z, yaw, pitch } = returnSpot);
      update();
    } else choose(0, true);
  }
  draw();
}
decks.push(makeDeck("A"), makeDeck("B"));
requestAnimationFrame(drawStack);
if (!DJ) {
  $("booth").textContent = "Watch DJ";
  $("booth").onclick = () => booth(!inBooth);
}
if (DJ) {
  demoBuffer = demo();
  assign(decks[0], demoBuffer, "Soft Focus");
  $("wave").width = 960;
  $("wave").height = 100;
  $("booth").onclick = () => booth(!inBooth);
  $("floor").onclick = () => booth(false);
  crossfade();
  $("cross").oninput = crossfade;
  $("middle").onclick = () => {
    $("cross").value = 50;
    crossfade();
  };
  $("play").onclick = async () => {
    await ensureMixer();
    if (source) {
      for (const d of decks) {
        d.resume = !!d.node;
        pauseDeck(d);
      }
    } else if (decks.some((d) => d.resume)) {
      for (const d of decks) {
        if (d.resume) startDeck(d);
        d.resume = false;
      }
    } else startDeck(decks[0]);
  };
  $("upload").onclick = () => $("file").click();
  $("file").onchange = (e) => {
    const d = leadDeck();
    $("cross").value = d.id === "A" ? 0 : 100;
    crossfade();
    loadDeck(d, e.target);
  };
  $("seek").oninput = (e) => seekDeck(leadDeck(), +e.target.value / 1000);
  $("boothVol").oninput = (e) => {
    $("vol").value = e.target.value;
    $("vol").dispatchEvent(new Event("input"));
  };
  draw();
  setInterval(draw, 80);
}

// Learn absolute MIDI CCs and note-on buttons. No SysEx or device-specific driver.
{
  const controls = Array.from(document.querySelectorAll("[data-midi]"));
  const chooser = $("targetControl");
  const storageKey = "clubroom.midi.v1";
  // Keep unavailable DJ targets when a guest edits lighting mappings.
  const targets = new Map(controls.map((el) => [el.id, el]));
  const bindings = new Map();
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || "[]");
    if (Array.isArray(saved))
      for (const pair of saved)
        if (
          Array.isArray(pair) &&
          pair.every((v) => typeof v === "string") &&
          pair.length === 2
        )
          bindings.set(pair[0], pair[1]);
  } catch {}
  function persist() {
    try {
      localStorage.setItem(storageKey, JSON.stringify([...bindings]));
      return " • Saved on this browser";
    } catch {
      return " • Session only (storage unavailable)";
    }
  }
  function refreshOptions() {
    for (const option of chooser.options) {
      const mapped = [...bindings.values()].includes(option.value);
      option.textContent =
        targets.get(option.value).dataset.midi + (mapped ? " ✓" : "");
    }
    $("connectMidi").hidden = !!access || !bindings.size;
  }
  let access,
    learning = false;
  for (const el of controls) chooser.add(new Option(el.dataset.midi, el.id));
  const msg = (t) => ($("midiStatus").textContent = t);
  function midiMessage({ data: [status, key, value] }) {
    const type = status & 240;
    const pitch = type === 224;
    if (type === 128 || (type === 144 && !value)) {
      const btn = targets.get(bindings.get(144 + (status & 15) + "-" + key));
      if (
        btn &&
        !btn.matches(":disabled") &&
        ["laserHit", "white", "lxStrobe"].includes(btn.id)
      )
        btn.onkeyup();
      return;
    }
    if (!pitch && type !== 176 && type !== 144) return;
    const address = status + "-" + (pitch ? "pitch" : key);
    if (learning) {
      const el = $(chooser.value);
      if ((pitch || type === 176) !== (el.type === "range"))
        return msg(
          el.type === "range"
            ? "Move an absolute CC fader"
            : "Press a MIDI note button",
        );
      for (const [k, v] of bindings) if (v === el.id) bindings.delete(k);
      bindings.set(address, el.id);
      refreshOptions();
      learning = false;
      msg(
        el.dataset.midi +
          " mapped • channel " +
          ((status & 15) + 1) +
          ", " +
          key +
          persist(),
      );
      return;
    }
    const el = targets.get(bindings.get(address));
    if (!el || el.matches(":disabled")) return;
    if (type === 144 && ["laserHit", "white", "lxStrobe"].includes(el.id))
      el.onkeydown({ key: "Enter" });
    else if (type === 144) el.click();
    else {
      el.value =
        Number(el.min || 0) +
        (Number(el.max || 100) - Number(el.min || 0)) *
          (pitch ? ((value << 7) + key) / 16383 : value / 127);
      if (/^[AB](High|Mid|Low)$/.test(el.id) && !pitch)
        el.value =
          value < 64 ? ((value - 64) * 24) / 64 : ((value - 64) * 9) / 63;
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }
  }
  $("midi").onclick = () => {
    $("mapping").showModal();
    refreshOptions();
    msg(
      bindings.size && !access
        ? "Connect to use saved mappings."
        : "Choose a control and press Learn. ✓ marks mapped controls.",
    );
  };
  $("lxMidi").onclick = () => {
    $("midi").onclick();
    chooser.value = "lxPad0";
  };
  $("pioneer").onclick = () => {
    let count = 0;
    function add(status, key, id) {
      const address = status + "-" + key;
      if (
        bindings.has(address) ||
        [...bindings.values()].includes(id) ||
        !targets.has(id)
      )
        return;
      bindings.set(address, id);
      count++;
    }
    for (const [i, id] of ["A", "B"].entries()) {
      for (const [cc, k] of [
        [11, "Play"],
        [12, "Cue"],
        [88, "Sync"],
        [84, "Phones"],
      ])
        add(144 + i, cc, id + k);
      for (const [cc, k] of [
        [0, "Tempo"],
        [7, "High"],
        [11, "Mid"],
        [15, "Low"],
        [19, "Level"],
      ])
        add(176 + i, cc, id + k);
      for (let n = 0; n < 8; n++) {
        add(151 + 2 * i, n, id + "Hot" + n);
        add(151 + 2 * i, 96 + n, id + "Loop" + n);
      }
    }
    add(182, 31, "cross");
    refreshOptions();
    msg(count + " added" + persist());
  };
  $("learn").onclick = () => {
    learning = true;
    connect();
  };
  $("connectMidi").onclick = () => {
    learning = false;
    connect();
  };
  async function connect() {
    if (!navigator.requestMIDIAccess)
      return msg("Web MIDI unavailable. Try desktop Chrome or Edge.");
    try {
      access ??= await navigator.requestMIDIAccess({ sysex: false });
      const attach = () => {
        for (const port of access.inputs.values())
          port.onmidimessage = midiMessage;
        msg(
          access.inputs.size
            ? "Listening for MIDI…"
            : "Waiting for a MIDI device…",
        );
      };
      refreshOptions();
      access.onstatechange = attach;
      attach();
    } catch {
      msg("MIDI unavailable. Check site permissions.");
    }
  }
  // Reconnect silently only when the user has already granted access.
  if (bindings.size && navigator.permissions && navigator.requestMIDIAccess)
    navigator.permissions
      .query({ name: "midi", sysex: false })
      .then((permission) => {
        if (permission.state === "granted" && !access && !learning) connect();
      })
      .catch(() => {});
  $("unmap").onclick = () => {
    for (const [k, v] of bindings) if (v === chooser.value) bindings.delete(k);
    learning = false;
    refreshOptions();
    msg("Mapping cleared" + persist());
  };
  $("mapping").onclose = () => (learning = false);
}

// No audio, filenames or monitor routing in equipment updates.
window.mixerState = () =>
  DJ
    ? {
        cross: +$("cross").value / 100,
        decks: decks.map((d) => ({
          level: +$(d.id + "Level").value / 100,
          eq: ["High", "Mid", "Low"].map((k) => {
            const db = +$(d.id + k).value;
            return db / (db < 0 ? 24 : 9);
          }),
          tempo: (d.rate - 0.8) / 0.4,
          bpm: d.score ? Math.round((600 * d.rate) / d.score.period) / 10 : 0,
          progress: d.clip ? position(d) / d.clip.duration : 0,
          play: !!d.node,
          sync: !!d.locked,
          cue: performance.now() < d.cueUntil,
        })),
      }
    : window.remoteMixer;
window.receiveMixer = (state) => {
  if (DJ || !Array.isArray(state?.decks) || state.decks.length !== 2) return;
  const number = (v, min = 0, max = 1) =>
    Number.isFinite(v) ? clamp(v, min, max) : 0;
  window.remoteMixer = {
    cross: number(state.cross),
    decks: state.decks.map((d) => ({
      level: number(d?.level),
      tempo: number(d?.tempo),
      bpm: number(d?.bpm, 0, 999),
      progress: number(d?.progress),
      eq: [0, 1, 2].map((i) => number(d?.eq?.[i], -1, 1)),
      play: !!d?.play,
      sync: !!d?.sync,
      cue: !!d?.cue,
    })),
  };
};
let returnSpot;
function focusRack(view) {
  window.rackView = view;
  window.resizeBooth();
  x = view === "A" ? 0.97 : view === "B" ? -0.97 : 0;
  z = view === "Crowd" ? 1.04 : view === "All" ? 1.08 : 1.78;
  yaw = Math.PI;
  pitch = view === "Crowd" ? -0.17 : view === "All" ? -0.79 : -1.2;
  for (const button of $("angles").children)
    button.setAttribute("aria-pressed", button.textContent === view);
  update();
}
for (const view of ["Crowd", "All", "A", "Mixer", "B"]) {
  const button = document.createElement("button");
  button.textContent = view;
  button.onclick = () => focusRack(view);
  $("angles").append(button);
}
