// Routines are sampled from room time. A late arrival does not need a replay.
const rand = (n) => {
  let x = Math.imul(n + 71, 0x9e3779b1);
  x = Math.imul(x ^ (x >>> 16), 0x21f0aaad);
  return ((x ^ (x >>> 15)) >>> 0) / 4294967296;
};
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const facing = (a, b) => Math.atan2(a.x - b.x, a.z - b.z);
const mix = (a, b, t) => a + (b - a) * t;
const blend = (a, b, t) => ({ x: mix(a.x, b.x, t), z: mix(a.z, b.z, t) });
const point = (x, z, yaw = 0) => ({ x, z, yaw });

// Half-metre navigation grid, with clearance for shoulders and door frames.
function navigation(r) {
  const min = r.arches ? -36 : -r.w / 2,
    max = r.arches ? 21 : r.w / 2;
  const obstacles = [...(r.walls || []), ...(r.furniture || [])];
  const width = (max - min) * 2 + 1;
  const cells = new Array(width * (2 * r.d + 1));
  function clear(x, z) {
    return (
      z >= 5.5 &&
      z <= r.d - 0.5 &&
      x >= min + 0.5 &&
      x <= max - 0.5 &&
      (!r.zones ||
        r.zones.some(([l, h, f, t]) => x >= l && x <= h && z >= f && z <= t)) &&
      !obstacles.some(
        ([l, h, f, t]) =>
          x > l - 0.43 && x < h + 0.43 && z > f - 0.43 && z < t + 0.43,
      ) &&
      !r.trees?.some(([a, b]) => (a - x) ** 2 + (b - z) ** 2 < 0.85 ** 2)
    );
  }
  const index = (x, z) => Math.round(z * 2) * width + Math.round((x - min) * 2);
  for (let z = 5.5; z < r.d; z += 0.5)
    for (let x = min + 0.5; x < max; x += 0.5)
      if (clear(x, z)) cells[index(x, z)] = point(x, z);
  const queue = new Int32Array(cells.length),
    parent = new Int32Array(cells.length);

  const steps = [1, -1, width, -width];
  function route(a, b) {
    let first = index(a.x, a.z);
    const last = index(b.x, b.z);
    if (!cells[first]) {
      const near = steps
        .flatMap((i) => [first + i, first + i + 1, first + i - 1])
        .filter((j) => cells[j]);
      near.sort((i, j) => distance(a, cells[i]) - distance(a, cells[j]));
      first = near[0];
    }
    if (!cells[first] || !cells[last]) return null;
    parent.fill(-1);
    parent[first] = first;
    queue[0] = first;
    let head = 0,
      end = 1;
    while (head < end && parent[last] < 0) {
      const n = queue[head++];
      for (const step of steps) {
        const j = n + step;
        if (cells[j] && parent[j] < 0) {
          parent[j] = n;
          queue[end++] = j;
        }
      }
    }
    if (parent[last] < 0) return null;
    const path = [b];
    for (let n = last; n !== first; n = parent[n]) path.push(cells[n]);
    if (distance(a, cells[first]) > 0.35) path.push(cells[first]);
    path.push(a);
    path.reverse();
    // Pull straight lines through open spaces, keeping turns at doorways.
    const nodes = [{ ...a, d: 0 }];
    for (let i = 0; i < path.length - 1;) {
      let j = path.length - 1;
      for (; j > i + 1; j--) {
        const len = Math.ceil(distance(path[i], path[j]) * 5);
        let ok = true;
        for (let k = 1; k < len; k++) {
          const { x, z } = blend(path[i], path[j], k / len);
          if (!clear(x, z)) {
            ok = false;
            break;
          }
        }
        if (ok) break;
      }
      const d = nodes.at(-1).d + distance(path[i], path[j]);
      nodes.push({ ...path[j], d });
      i = j;
    }
    return nodes;
  }
  return { route, clear, cells, index };
}
function along(nodes, d) {
  for (let i = 1; i < nodes.length; i++) {
    const a = nodes[i - 1],
      b = nodes[i];
    if (d <= b.d)
      return blend(a, b, Math.max(0, d - a.d) / Math.max(0.001, b.d - a.d));
  }
  return nodes.at(-1);
}

function destination(r, kind, n, side) {
  const half = Math.PI / 2;
  if (kind === "wc")
    return r.arches
      ? point(11.5 + 1.3 * (n % 7), 23.5)
      : point(-8 + 1.65 * (n % 4), 36.8, Math.PI);
  if (kind === "away") return point(...r.exit, Math.PI);
  if (kind === "bar") {
    const b = r.bars[n % r.bars.length];
    return point(
      b.counter - b.side * (r.market ? 0.55 : 0.84),
      b.from + ((n % 101) / 100) * (b.to - b.from),
      -b.side * half,
    );
  }
  if (kind === "rest") {
    const index = n % r.chairs.length,
      s = r.chairs[index];
    return { ...point(s.frontX, s.frontZ, -s.yaw), chair: index };
  }
  const spots = r.tunnel
    ? [
        [-4, 22],
        [5, 24],
        [3, 34],
        [-4, 35],
        [0, 28],
      ]
    : r.market
      ? [
          [-5, 18],
          [5, 18],
          [2, 31],
          [-2, 32],
          [10, 10],
          [-10, 9],
        ]
      : r.arches
        ? [
            [-30, 34],
            [-31, 41],
            [1, 48],
            [3, 40],
            [-5, 31],
            [-2, 36],
          ]
        : r.forest
          ? [
              [6, 26],
              [-9, 24],
              [8, 19],
              [-5, 32],
              [3, 29],
            ]
          : r.hall
            ? [
                [5, 23],
                [-2, 26],
                [4, 32],
                [1, 37],
                [-2, 23],
              ]
            : [
                [-3, 25],
                [4, 25],
                [0, 24],
                [-6, 19],
                [6, 14],
              ];
  const [x, z] = spots[n % spots.length];
  return point(x + side * 0.72, z, side * half);
}

export function crowd(r, density) {
  const nav = navigation(r),
    people = [];
  const depth = r.market ? 18 : r.hall || (r.forest ? 21 : 20),
    span = r.forest ? 7.6 : 8;
  const homes = [];
  for (let row = 0; 6 + row * 1.25 < depth - 1; row++) {
    for (let col = -6; col <= 6; col++) {
      const k = 1000 + row * 20 + col;
      const x = col * 1.24 + ((row % 2) - 0.5) * 0.51 + (rand(k) - 0.5) * 0.22;
      const z = 6 + row * 1.25 + (rand(k + 800) - 0.5) * 0.22;
      if (
        Math.abs(x) < 0.95 ||
        Math.abs(x) > span ||
        !nav.clear(x, z) ||
        !nav.cells[nav.index(x, z)]
      )
        continue;
      homes.push({
        ...point(x, z, Math.atan2(x, z) + (rand(k + 200) - 0.5) * 0.8),
        rank: rand(k + 400),
      });
    }
  }
  homes.sort((a, b) => a.rank - b.rank);
  const count =
    2 *
    Math.min(
      Math.floor(homes.length / 2),
      Math.round((density * homes.length) / 2),
    );
  for (let i = 0; i < count; i++) {
    const home = homes[i],
      pair = i >> 1,
      side = i % 2 ? 1 : -1;
    const period = 4800 + rand(pair + 17) * 2400;
    // Friends meet together, but run their errands independently.
    const events = [];
    for (let slot = 0; slot < 6; slot++) {
      const kind =
        slot === 5 && i % 4 !== 0
          ? "away"
          : slot % 3 === 0
            ? "talk"
            : slot === 2 && r.hall
              ? "wc"
              : slot % 3 === 1
                ? "bar"
                : "rest";
      const seed = pair * 71 + slot * 439 + (kind === "talk" ? 0 : i * 13);
      const start =
        (slot * period) / 6 + (kind === "talk" ? side * 2 : rand(seed) * 300);
      const stay =
        kind === "away"
          ? 330 + rand(seed + 1) * 110
          : kind === "talk"
            ? 150 + rand(seed + 4) * 230
            : kind === "wc"
              ? 65 + rand(seed + 4) * 75
              : 45 + rand(seed + 4) * 100;
      events.push({
        kind,
        start: kind === "away" ? (slot * period) / 6 + rand(seed) * 75 : start,
        stay,
        seed,
      });
    }
    // Some trips are already underway when the room opens.
    const offset =
      i % 2
        ? people[i - 1].offset
        : pair === 0
          ? 105
          : pair === 1
            ? 6
            : pair === 2
              ? events[1].start + 12
              : pair === 3
                ? events[2].start + 25
                : pair === 4 && r.hall
                  ? events[5].start + 45
                  : rand(pair + 8000) * period;
    people.push({
      home,
      i,
      side,
      events,
      period,
      offset,
      speed: 1.04 + rand(i + 27) * 0.42,
      ...home,
    });
  }
  function sample(p, time) {
    const t = (time + p.offset + p.period) % p.period;
    const e = p.events.find((e) => t >= e.start && t < e.start + e.stay + 180);
    Object.assign(p, p.home, {
      activity: "dance",
      walk: 0,
      drink: 0,
      chair: -1,
      serviceAge: Infinity,
    });
    if (!e) return;
    const cycle = Math.floor((time + p.offset) / p.period);
    if (e.cycle !== cycle) {
      e.cycle = cycle;
      e.goal = destination(
        r,
        e.kind,
        Math.floor(rand(e.seed + cycle * 359) * 10000),
        p.side,
      );
      e.nodes = nav.route(p.home, e.goal);
    }
    if (!e.nodes) return;
    const length = e.nodes.at(-1).d,
      elapsed = t - e.start,
      travel = length / p.speed;
    if (e.kind === "bar" && elapsed > travel + 3) p.drink = 1 + (p.i % 3);
    if (elapsed >= travel * 2 + e.stay) return;
    if (elapsed >= travel && elapsed < travel + e.stay) {
      Object.assign(p, e.goal, {
        activity: e.kind,
        serviceAge: elapsed - travel,
      });
      return;
    }
    const back = elapsed > travel,
      sign = back ? -1 : 1;
    const d = (back ? 2 * travel + e.stay - elapsed : elapsed) * p.speed;
    const a = along(e.nodes, d);
    Object.assign(
      p,
      { x: a.x, z: a.z },
      {
        activity: "walk",
        walk: Math.min(1, d * 3, (length - d) * 3),
        yaw: facing(
          along(e.nodes, d - 0.33 * sign),
          along(e.nodes, d + 0.33 * sign),
        ),
      },
    );
  }
  // Reserve nearby standing spots before moving people through the gaps.
  // Rebuild a small spatial hash instead of comparing every pair of dancers.
  const bins = new Map();
  function cell(x, z) {
    return Math.floor(x) + 128 * Math.floor(z);
  }
  function reserve(a) {
    const key = cell(a.x, a.z);
    if (!bins.has(key)) bins.set(key, []);
    bins.get(key).push(a);
  }
  function space(x, z, limit) {
    const key = cell(x, z);
    for (let i = -1; i <= 1; i++)
      for (let j = -128; j <= 128; j += 128) {
        const bucket = bins.get(key + i + j);
        if (!bucket) continue;
        for (const b of bucket)
          if ((x - b.x) ** 2 + (z - b.z) ** 2 < limit * limit) return false;
      }
    return true;
  }
  function settle(p) {
    const limit = 0.75;
    if (!nav.clear(p.x, p.z) || !space(p.x, p.z, limit)) {
      // Prefer the previous side when passing a neighbour.
      const angle = Math.atan2(p.px - p.x, p.pz - p.z) || p.i;
      search: for (let radius = 0.1; radius <= 4; radius += 0.16) {
        const steps = Math.ceil(radius * 24);
        searchRay: for (let i = 0; i < steps; i++) {
          const a =
            angle + ((i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI * 2) / steps;
          const x = p.x + radius * Math.sin(a),
            z = p.z + radius * Math.cos(a);
          if (!space(x, z, limit) || !nav.clear(x, z)) continue;
          // A free spot across a thin wall is not accessible.
          for (let k = 0.15; k < radius; k += 0.15)
            if (!nav.clear(mix(p.x, x, k / radius), mix(p.z, z, k / radius)))
              continue searchRay;
          p.x = x;
          p.z = z;
          break search;
        }
      }
    }
    reserve(p);
  }
  // Share the displacement so walkers can pass instead of sliding around
  // a solid row of dancers. Near walls, slide along the unobstructed axis.
  function shift(a, x, z) {
    if (nav.clear(a.x + x, a.z + z)) {
      a.x += x;
      a.z += z;
    } else if (nav.clear(a.x + x, a.z)) a.x += x;
    else if (nav.clear(a.x, a.z + z)) a.z += z;
  }
  function separate(blockers) {
    const sorted = people.filter((p) => p.activity !== "away").concat(blockers);
    for (let pass = 0; pass < 6; pass++) {
      sorted.sort((a, b) => a.x - b.x);
      let moved = false;
      for (let i = 0; i < sorted.length; i++) {
        const a = sorted[i];
        for (let j = i + 1; j < sorted.length; j++) {
          const b = sorted[j],
            dx = b.x - a.x,
            dz = b.z - a.z;
          if (dx > 1) break;
          if (Math.abs(dz) > 1 || (!a.home && !b.home)) continue;
          const min = a.home && b.home ? 0.96 : 1;
          const d = Math.sqrt(dx * dx + dz * dz);
          if (d >= min - 0.005) continue;
          // Yield to a guest approaching a player, but never push a player.
          const moveA = a.home && (!a.visiting || !b.home || b.visiting);
          const moveB = b.home && (!b.visiting || !a.home || a.visiting);
          const k = (min - d) * (moveA && moveB ? 0.53 : 1);
          const x = d ? (k * dx) / d : k,
            z = d ? (k * dz) / d : 0;
          if (moveA) shift(a, -x, -z);
          if (moveB) shift(b, x, z);
          moved = true;
        }
      }
      if (!moved) break;
    }
  }
  let last = -Infinity;
  return {
    people,
    clear: nav.clear,
    update(time, blockers = [], visits = []) {
      const dt = time - last;
      last = time;
      bins.clear();
      for (const b of blockers) reserve(b);
      for (const p of people) {
        p.px = p.x;
        p.pz = p.z;
        sample(p, time);
        const visit = visits.find((v) => v.npc === p.i);
        if (p.visiting && !visit) p.returning = true;
        p.visiting = !!visit;
        if (p.returning) {
          const distance = Math.hypot(p.x - p.px, p.z - p.pz);
          if (visit || p.activity !== "dance" || distance < 0.55)
            p.returning = false;
          else {
            p.activity = "walk";
            p.walk = 1;
            p.yaw = facing({ x: p.px, z: p.pz }, p);
          }
        }
        if (visit) {
          const d = Math.hypot(p.px - visit.x, p.pz - visit.z);
          const walking = d > 0.58;
          const step =
            dt > 0 && dt < 0.5
              ? Math.min(1, (dt * 1.45) / Math.max(0.001, d))
              : 1;
          const from = { x: p.px, z: p.pz };
          p.x = mix(p.px, visit.x, step);
          p.z = mix(p.pz, visit.z, step);
          p.activity = walking ? "walk" : "talk";
          p.walk = walking ? 1 : 0;
          p.yaw = walking
            ? facing(from, visit)
            : facing(from, { x: visit.faceX, z: visit.faceZ });
          p.drink = 0;
        }
        if (dt >= 0 && dt < 0.5 && p.activity !== "away") {
          const ease = Math.min(
            visit ? 1 : 1 - Math.exp(-dt * 12),
            (dt * (p.returning ? 1.45 : 2.45)) /
              Math.max(0.001, Math.hypot(p.px - p.x, p.pz - p.z)),
          );
          const x = mix(p.px, p.x, ease),
            z = mix(p.pz, p.z, ease);
          if (nav.clear(x, z)) {
            p.x = x;
            p.z = z;
          } else {
            // Rejoin a route at the missed corner instead of crossing the wall
            // when an oncoming walker has pushed us off the intended line.
            const from = point(p.px, p.pz);
            const route = nav.route(from, p);
            const next = route ? along(route, dt * 1.65) : from;
            p.x = next.x;
            p.z = next.z;
            if (!route) {
              if (nav.clear(x, p.pz)) p.x = x;
              if (nav.clear(p.x, z)) p.z = z;
            }
          }
        } else p.px = p.pz = NaN;
      }
      separate(blockers);
      for (const p of people) if (p.visiting) settle(p);
      for (const p of people)
        if (!p.visiting && p.activity !== "walk" && p.activity !== "away")
          settle(p);
      for (const p of people)
        if (!p.visiting && p.activity === "walk") settle(p);
      return people.filter((p) => p.activity !== "away");
    },
  };
}
