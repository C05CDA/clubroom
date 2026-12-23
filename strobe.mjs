// One draw on the return from a blackout. Both cues share a cooldown.
export function flashController(random = Math.random) {
  let armed = false,
    start = -Infinity,
    duration = 0;
  return (time, enabled, blackout, downbeat = false) => {
    const returned = armed && !blackout;
    armed = enabled && blackout;
    if (!enabled || blackout) duration = 0;
    else if (time - start >= 28) {
      if (returned && random() < 0.4) {
        start = time;
        duration = 3;
      } else if (!returned && downbeat) {
        start = time;
        duration = 1;
      }
    }
    const age = time - start;
    // Keep the shutter closed between hits, distinct from normal playback.
    const active = age < duration;
    const rig = active && duration === 3;
    const pulse = rig
      ? +(age % 0.34 < 0.085)
      : active
        ? Math.max(0, 1 - (age % 0.5) * 5)
        : 0;
    return { rig, pulse };
  };
}
