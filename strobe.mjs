// One draw on the return from a blackout. Only automated cues share a cooldown.
export function flashController(random = Math.random) {
  let held = false,
    origin = -Infinity;
  let armed = false,
    start = -Infinity,
    duration = 0;
  return (
    time,
    enabled,
    blackout,
    downbeat = false,
    manual = false,
    lead = 0,
  ) => {
    // A negative duration travels over the wire until the operator releases.
    if (enabled && manual) {
      if (!held && time - origin >= 0.34) origin = time;
      held = true;
      armed = false;
      start = time;
      duration = 0;
      return {
        start: origin,
        duration: -1,
        ...flashAt(time, true, origin, -1),
      };
    }
    held = false;
    const returned = armed && !blackout;
    armed = enabled && blackout;
    if (!enabled || blackout) duration = 0;
    else if (time - start >= 28) {
      if (returned && random() < 0.4) {
        start = time + lead;
        duration = 3;
      } else if (!returned && downbeat) {
        start = time + lead;
        duration = 1;
      }
    }
    return { start, duration, ...flashAt(time, enabled, start, duration) };
  };
}
export function flashAt(time, enabled, start, duration) {
  const age = time - start;
  const active = enabled && age >= 0 && (duration === -1 || age < duration);
  const rig = active && (duration === -1 || duration === 3);
  const pulse = rig
    ? +(age % 0.34 < 0.085)
    : active
      ? Math.max(0, 1 - (age % 0.5) * 5)
      : 0;
  return { rig, pulse };
}
