// Three-band envelopes at 100 Hz, calculated alongside beat analysis.
function analyzeColor(d, left, right, from, to, index) {
  const rate = d.clip.sampleRate;
  const low = 1 - Math.exp((-2 * Math.PI * 180) / rate),
    mid = 1 - Math.exp((-2 * Math.PI * 2700) / rate);
  let a = d.bassBand,
    b = d.midBand,
    l = 0,
    m = 0,
    h = 0;
  for (let j = from; j < to; j++) {
    const sample = (left[j] + right[j]) * 0.5;
    a += low * (sample - a);
    b += mid * (sample - b);
    l += a * a;
    m += (b - a) ** 2;
    h += (sample - b) ** 2;
  }
  d.bassBand = a;
  d.midBand = b;
  const scale = 1 / Math.max(1, to - from);
  for (const [k, v] of [l, m * 1.65, h * 6].entries())
    d.rgb[index * 3 + k] = Math.min(
      255,
      Math.round(390 * Math.sqrt(v * scale)),
    );
}
const loopSizes = [0.25, 0.5, 1, 2, 4, 8, 16, 32];
const fxNames = ["Echo", "Reverb", "Flanger", "LP", "HP"];
function performancePads(d, box) {
  const id = d.id;
  d.hot = Array(8).fill(null);
  d.amount = 0.42;
  d.division = 0.5;
  const row = (name, labels, handler) => {
    const line = document.createElement("div");
    line.className = "padRow";
    line.innerHTML = "<small>" + name + "</small>";
    labels.forEach((text, i) => {
      const b = document.createElement("button");
      b.id = id + name + i;
      b.textContent = text;
      b.dataset.midi = id + " · " + name + " " + text;
      b.onclick = (e) => handler(i, e);
      line.append(b);
    });
    box.append(line);
  };
  row("Hot", [1, 2, 3, 4, 5, 6, 7, 8, "DEL"], (i, e) => {
    if (i === 8) {
      d.erase = !d.erase;
      return;
    }
    if (!d.clip) return;
    if (e.shiftKey || d.erase) {
      d.hot[i] = null;
      d.erase = false;
      return;
    }
    if (d.hot[i] == null) d.hot[i] = position(d);
    else {
      seekDeck(d, d.hot[i] / d.clip.duration);
      if (!d.node) toggle(d);
    }
  });
  row("Loop", ["¼", "½", 1, 2, 4, 8, 16, 32], (i) => loopDeck(d, loopSizes[i]));
  row("FX", fxNames, (i) => {
    if (!d.node && d.effect === i) return setEffect(d, null, false);
    if (!d.score || !d.node) return note("Start an analyzed deck to use FX");
    setEffect(d, d.effect === i ? null : i, true);
  });
  const footer = document.createElement("div");
  footer.className = "fxLevel";
  footer.innerHTML =
    '<button data-midi="' +
    id +
    ' · FX beats" id="' +
    id +
    'Division">½ beat</button>' +
    range(id + "Wet", "Mix", 0, 100, 42);
  box.append(footer);
  $(id + "Division").onclick = () => {
    d.division = { 0.25: 0.5, 0.5: 1, 1: 2, 2: 0.25 }[d.division];
    if (d.effect != null) setEffect(d, d.effect, !!d.node);
  };
  $(id + "Wet").oninput = () => {
    d.amount = +$(id + "Wet").value / 100;
    if (d.effect != null) setEffect(d, d.effect, false);
  };
}
function paintPads(d) {
  const id = d.id;
  $(id + "Division").classList.toggle(
    "armed",
    !!d.pendingFX && d.pendingFX > ctx?.currentTime,
  );
  d.hot.forEach((t, i) => {
    const b = $(id + "Hot" + i);
    b.classList.toggle("armed", t != null);
    b.title =
      t == null
        ? "Set cue " + (i + 1)
        : "Jump to " + time(t) + " • Shift-click to clear";
  });
  $(id + "Hot8").classList.toggle("armed", !!d.erase);
  loopSizes.forEach((n, i) =>
    $(id + "Loop" + i).classList.toggle("armed", d.loop?.beats === n),
  );
  fxNames.forEach((n, i) =>
    $(id + "FX" + i).classList.toggle("armed", d.effect === i),
  );
  $(id + "Division").textContent =
    { 0.25: "¼", 0.5: "½", 1: "1", 2: "2" }[d.division] + " beat";
  $(id + "WetVal").textContent = Math.round(d.amount * 100) + "%";
  fill($(id + "Wet"));
}
function exitLoop(d) {
  if (!d.loop) return;
  if (d.node) {
    d.offset = position(d);
    d.started = ctx.currentTime;
    d.node.loopStart = 0;
    d.node.loopEnd = d.clip.duration;
  }
  d.loop = null;
}
function loopDeck(d, beats) {
  if (!d.score) return note("Wait for the beat grid");
  if (d.loop?.beats === beats) {
    exitLoop(d);
    return;
  }
  const { period, offset } = d.score;
  const now = position(d);
  const start =
    d.loop?.start ??
    Math.max(0, offset + Math.floor((now - offset) / period) * period);
  const end = start + beats * period;
  if (end > d.clip.duration) return note("Loop extends past track end");
  d.loop = { start, end, beats };
  if (d.node) {
    if (now >= end) {
      pauseDeck(d);
      d.offset = start;
      startDeck(d);
    } else {
      d.node.loopStart = start;
      d.node.loopEnd = end;
    }
  }
}
function createEffects(d) {
  // Each deck owns its sends. All returns go through the channel fader.
  const dry = level(1);
  d.High.connect(dry).connect(d.Level);
  const delay = new DelayNode(ctx, { maxDelayTime: 6 }),
    feedback = level(0.37);
  delay.connect(feedback).connect(delay);
  const impulse = ctx.createBuffer(
    2,
    Math.floor(ctx.sampleRate * 1.9),
    ctx.sampleRate,
  );
  for (let c = 0; c < 2; c++) {
    const data = impulse.getChannelData(c);
    for (let i = 0; i < data.length; i++)
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3;
  }
  const hall = new ConvolverNode(ctx, { buffer: impulse });
  const comb = new DelayNode(ctx, { maxDelayTime: 0.025, delayTime: 0.004 });
  const lfo = new OscillatorNode(ctx, { frequency: 0.4 });
  lfo.connect(level(0.003)).connect(comb.delayTime);
  lfo.start();
  const low = biquad("lowpass", 900, 0.86),
    high = biquad("highpass", 650, 0.86);
  const sends = [delay, hall, comb, low, high].map((node) => {
    const input = level(0);
    d.High.connect(input).connect(node).connect(d.Level);
    return input;
  });
  d.fx = { dry, sends, delay, lfo, low, high };
}
function setEffect(d, index, quantize) {
  d.effect = index;
  if (!d.fx) return;
  const { dry, sends, delay, lfo, low, high } = d.fx;
  const beat = (d.score?.period || 0.5) / d.rate;
  const now = ctx.currentTime;
  // Schedule on the audio clock so timer jitter cannot move a beat.
  const step = d.division;
  const tick = quantize
    ? now + ((step - (((phase(d) % step) + step) % step)) % step) * beat
    : now;
  d.pendingFX = tick;
  const smooth = (param, v) => {
    param.cancelScheduledValues(now);
    param.setTargetAtTime(v, tick, 0.012);
  };
  const filter = index === 3 || index === 4;
  smooth(dry.gain, filter ? 1 - d.amount : 1);
  sends.forEach((send, i) =>
    smooth(send.gain, i === index ? d.amount * (filter ? 1 : 0.64) : 0),
  );
  if (index === 0) smooth(delay.delayTime, beat * d.division);
  if (index === 2) smooth(lfo.frequency, 1 / (beat * d.division * 4));
  if (index === 3) smooth(low.frequency, 16000 * 0.012 ** d.amount);
  if (index === 4) smooth(high.frequency, 35 * 100 ** d.amount);
}
function rgbStrip(d, t) {
  const data = new Uint8Array(3 * 600);
  if (!d.rgb) return data;
  for (let i = 0; i < 600; i++) {
    const j = Math.round(100 * (t + ((i - 300) * d.rate) / 100));
    if (j >= 0 && j * 3 < d.rgb.length)
      data.set(d.rgb.subarray(j * 3, j * 3 + 3), 3 * i);
  }
  return data;
}
function drawStack() {
  if (inBooth && !$("console").hidden) {
    const g = $("stacked").getContext("2d");
    g.fillStyle = "#090b1a";
    g.fillRect(0, 0, 1200, 152);
    decks.forEach((d, k) => {
      const y = k * 76,
        t = DJ ? position(d) : remoteTime(d);
      const dur = d.clip?.duration || 0;
      const scale = +$("zoomWave").value;
      const tint = k ? "#ff80bd" : "#66ffde";
      g.fillStyle = "#292942";
      g.fillRect(0, y + 37, 1200, 1);
      if (d.rgb && dur) {
        const period = d.score?.period;
        if (period) {
          const lo = Math.floor(
            (t - d.score.offset - (600 * d.rate) / scale) / period,
          );
          for (
            let n = lo;
            n <= lo + 2 + (1200 * d.rate) / scale / period;
            n++
          ) {
            const x =
              600 + ((d.score.offset + n * period - t) * scale) / d.rate;
            g.fillStyle = n % 4 ? "#30334c" : "#8585a5";
            g.fillRect(x, y, n % 4 ? 1 : 2, 75);
            if (n % 4 === 0) {
              g.font = "12px monospace";
              g.fillText(String(n / 4 + 1), x + 4, y + 12);
            }
          }
        }
        if (d.loop) {
          g.fillStyle = "#ffa63a30";
          g.fillRect(
            600 + ((d.loop.start - t) * scale) / d.rate,
            y,
            ((d.loop.end - d.loop.start) * scale) / d.rate,
            75,
          );
        }
        for (let x = 0; x < 1200; x += 2) {
          const at = t + ((x - 600) * d.rate) / scale;
          const j =
            3 *
            Math.round(DJ ? at * 100 : 300 + ((at - d.offset) * 100) / d.rate);
          const r = d.rgb[j] || 0,
            m = d.rgb[j + 1] || 0,
            b = d.rgb[j + 2] || 0;
          const peak = Math.max(1, r, m, b),
            h = Math.min(35, Math.sqrt((r + m + b) * 3.9) * 1.24);
          g.fillStyle =
            "rgb(" +
            [r, m, b].map((v) => Math.round(45 + (210 * v) / peak)).join(",") +
            ")";
          g.fillRect(x, y + 38 - h, 2, h * 2);
        }
        d.hot.forEach((mark, i) => {
          if (mark == null) return;
          const x = 600 + ((mark - t) * scale) / d.rate;
          g.fillStyle = "#ffd571";
          g.fillRect(x, y, 2, 75);
          g.fillText("H" + (i + 1), x + 3, y + 69);
        });
      }
      g.fillStyle = tint;
      g.fillRect(0, y, 32, 75);
      g.fillStyle = "#101224";
      g.font = "bold 20px monospace";
      g.fillText(d.id, 10, y + 45);
    });
    g.fillStyle = "#ffefa8";
    g.fillRect(599, 0, 3, 152);
  }
  requestAnimationFrame(drawStack);
}
