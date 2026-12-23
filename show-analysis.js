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
  for (let d = 33; d <= 85; d++) {
    let score = 0;
    for (let i = d; i < limit; i++) score += onset[i] * onset[i - d];
    if (score > best) {
      best = score;
      lag = d;
    }
  }
  let offset = 0;
  best = 0;
  for (let j = 0; j < lag; j++) {
    let score = 0;
    for (let i = j; i < limit; i += lag) score += onset[i];
    if (score > best) {
      best = score;
      offset = j;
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
  if (drops.length) offset = Math.round(drops[0] * 100) % (lag * 4);
  return {
    period: lag / 100,
    offset: offset / 100,
    drops,
    average: mean(0, n),
    levels,
  };
}
onmessage = ({ data }) => postMessage(analyze(data), [data.buffer]);
