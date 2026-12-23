// 10 ms energy windows. Track time keeps cues aligned through seeks and loops.
function analyze(levels) {
  const n = levels.length,
    onset = new Float32Array(n),
    sum = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) {
    sum[i + 1] = sum[i] + levels[i];
    onset[i] = Math.max(0, levels[i] - (levels[i - 3] ?? levels[i]));
  }
  let lag = 50,
    best = 0;
  const limit = Math.min(n, 18000);
  // Fold onsets onto fractional beat grids. Normalize by the square root
  // of the beat count so both missing and superfluous beats cost points.
  let offset = 0;
  const bins = new Float64Array(96);
  for (let tenth = 700; tenth <= 1900; tenth++) {
    const period = 60000 / tenth,
      count = Math.round(period);
    bins.fill(0);
    for (let i = 0; i < limit; i++) {
      if (!onset[i]) continue;
      const phase = ((i % period) * count) / period,
        j = Math.floor(phase);
      bins[j] += onset[i] * (1 - phase + j);
      bins[(j + 1) % count] += onset[i] * (phase - j);
    }
    for (let j = 0; j < count; j++) {
      const score =
        (bins[j] +
          0.65 * (bins[(j + 1) % count] + bins[(j + count - 1) % count])) *
        Math.sqrt(period) *
        (tenth % 10 === 0 ? 1.008 : 1);
      if (score > best) {
        best = score;
        lag = period;
        offset = (j * period) / count;
      }
    }
  }
  const mean = (a, b) => (sum[b] - sum[a]) / (b - a);
  const drops = [];
  for (let i = 200; i < n - 100; i += 5) {
    const before = mean(i - 180, i),
      after = mean(i, i + 100);
    if (after > before * 1.65 && after > mean(0, n) * 0.78 && after > 0.008) {
      let peak = i;
      for (let j = i + 1; j < i + 100; j++)
        if (onset[j] > onset[peak]) peak = j;
      drops.push(peak / 100);
      i += 790;
    }
  }
  // Anchor bar one to a strong return when available.
  if (drops.length)
    offset +=
      (((Math.round((drops[0] * 100 - offset) / lag) % 4) + 4) % 4) * lag;
  return {
    period: lag / 100,
    offset: offset / 100,
    drops,
    average: mean(0, n),
    levels,
  };
}
onmessage = ({ data }) => postMessage(analyze(data), [data.buffer]);
