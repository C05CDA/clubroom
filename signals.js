const feeds = new Float32Array(12);
let probes;
function connectMeters(input, sub) {
  const splitter = ctx.createChannelSplitter(2);
  input.connect(splitter);
  probes = [splitter, splitter, sub].map((node, i) => {
    const reader = new AnalyserNode(ctx, { fftSize: 1024 });
    node.connect(reader, i === 1 ? 1 : 0);
    return { reader, block: new Float32Array(1024) };
  });
}
function measureFeeds() {
  feeds.fill(0);
  if (
    !probes ||
    (!source && !window.liveMusic) ||
    bypass ||
    master.gain.value < 0.0001
  )
    return;
  const [left, right, bass] = probes.map(({ reader, block }) => {
    reader.getFloatTimeDomainData(block);
    return block;
  });
  for (let j = 0; j < left.length; j++) {
    feeds[0] += left[j] ** 2;
    feeds[1] += right[j] ** 2;
    feeds[5] += bass[j] ** 2;
  }
  for (let i = 0; i < feeds.length; i++) {
    const rms = Math.sqrt(feeds[i] / left.length);
    feeds[i] = clamp((20 * Math.log10(rms + 1e-8) + 64) / 52, 0, 1);
    if (reduceMotion.matches && feeds[i] > 0) feeds[i] = 0.75;
  }
}
function speakerMap(m, span, sy, sz) {
  for (const { x, z, channel } of r.fills || []) {
    const u = mapX(x),
      v = 2 + (z * 234) / r.d;
    m.strokeStyle = m.fillStyle = "#ffc06e";
    m.strokeRect(u - 4, v - 4, 8, 8);
    m.globalAlpha = feeds[channel];
    m.fillRect(u - 4, v - 4, 8, 8);
    m.globalAlpha = 1;
  }
  const list = [["main", span, sy, sz], ...r.extra];
  if (r.h > 4 && !r.fullRange) list.push(["sub", 0, 0.67, sz]);
  for (const [kind, width, , depth] of list) {
    for (const sign of width ? [-1, 1] : [1]) {
      const channel = sign === 1 ? 1 : 0;
      const bus = {
        main: channel,
        center: 2,
        side: 3 + channel,
        back: 3 + channel,
        sub: 5,
        high: 6 + channel,
        rear: 8 + channel,
        tower: 10 + channel,
      }[kind];
      const strength = feeds[bus];
      const color =
        kind === "main" ? "#77f5ed" : kind === "sub" ? "#fc81af" : "#ffb964";
      const a = mapX((sign * width * 310) / 336),
        // Stack the screen center and the subwoofer vertically so both remain visible.
        b = 12 + (depth * 216) / r.d;
      const radius = kind === "main" ? 7 : 5;
      m.strokeStyle = m.fillStyle = color;
      m.lineWidth = 2;
      m.strokeRect(a - radius, b - radius, radius * 2, radius * 2);
      if (strength > 0) {
        m.fillRect(a - radius, b - radius, 2 * radius, 2 * radius);
        m.globalAlpha = 0.16 * strength;
        m.fillRect(
          a - radius - 5,
          b - radius - 5,
          2 * radius + 10,
          2 * radius + 10,
        );
        m.globalAlpha = 0.35 + strength * 0.6;
        m.beginPath();
        m.arc(a, b, radius + 4 + strength * 10, 0, 2 * Math.PI);
        m.stroke();
        m.globalAlpha = 1;
      }
    }
  }
}
function refreshSignals() {
  measureFeeds();
  window.speakerLights(feeds);
  drawMap();
  $("feedState").textContent = bypass
    ? "BYPASS"
    : feeds.some((v) => v > 0)
      ? "LIVE"
      : "IDLE";
}
