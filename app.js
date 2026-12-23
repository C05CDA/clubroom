const $ = (id) => document.getElementById(id);
let room = 1,
  x = 0,
  z = 0.64,
  yaw = 0,
  bypass = false,
  ctx,
  source,
  inBooth = false,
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
  name: "Pulse",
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
    ["Left wall", -7.5, 20],
    ["Back wall", 0, 25],
  ],
};
const clubs = {
  glade: {
    ...r,
    name: "Afterglow",
    forest: true,
    w: 40,
    d: 40,
    low: 5,
    high: 0,
    rt: 0.42,
    reflect: 0.12,
    seats: [
      ["Clearing", 0, 13],
      ["Front row", 0, 6],
      ["Forest bar", 8, 16],
      ["Ember circle", -2, 27],
      ["Pine trail", -13, 16],
      ["Camp", 0, 35],
    ],
    trees: [
      [-10, 7],
      [10, 7],
      [-10, 12],
      [10, 11],
      [-12, 19],
      [11, 22],
      [-10, 23],
      [6, 24],
      [-14, 25],
      [15, 8],
      [17, 21],
      [-16, 11],
      [4, 32],
      [-3, 36],
      [14, 35],
      [-13, 36],
      [-16, 31],
      [17, 30],
      [2, 38],
      [-17, 19],
      [-6, 21],
    ],
    walls: [],
    furniture: [
      [10.8, 15.2, 12.9, 19.1],
      [-6, -4, 26, 28],
      [-6.6, -3.4, 24.4, 24.9],
      [-6.6, -3.4, 29.1, 29.6],
      [-12.8, -9.2, 28, 31],
      [-8.8, -5.2, 34, 37],
      [8.2, 11.8, 32, 35],
      [12.2, 15.8, 27, 30],
      [-2.12, -1.88, 25.9, 26.1],
      ...[-1, 1].flatMap((s) =>
        [
          [9 * s, 12],
          [9 * s, 22],
          [6 * s, 31],
        ].map(([a, b]) => [a - 0.08, a + 0.08, b - 0.08, b + 0.08]),
      ),
    ],
  },

  // Ground-floor adaptation of Ministry Venues' Box option 1, rotated so the DJ is north.
  arches: {
    ...r,
    name: "Arches",
    arches: true,
    // Cabinet centres, horizontal aim (radians from +Z), gain at 4 m.
    fills: [
      ...[-1, 1].flatMap((side) => [
        {
          zone: "bar",
          x: side * 5,
          y: 3.35,
          z: 30,
          axis: -side * 0.52,
          channel: +(side > 0),
          level: 0.49,
        },
        {
          zone: "bar",
          x: side * 5,
          y: 3.35,
          z: 43,
          axis: Math.PI + side * 0.52,
          channel: +(side > 0),
          level: 0.49,
        },
        {
          zone: "lounge",
          x: 2 + side * 3,
          y: 2.55,
          z: 53.18,
          axis: Math.PI + side * 0.42,
          channel: +(side < 0),
          level: 0.16,
        },
        {
          zone: "yard",
          x: -33.65,
          y: 2.48,
          z: 36.5 + side * 3.4,
          axis: Math.PI / 2 + side * 0.45,
          channel: +(side > 0),
          level: 0.105,
        },
      ]),
    ],
    d: 54,
    hall: 21,
    rt: 1.04,
    reflect: 0.51,
    low: 8,
    seats: [
      ["The Box", 0, 12],
      ["Front row", 1, 5],
      ["103 bar", 1, 35],
      ["Entrance tunnel", -17, 28],
      ["Courtyard", -29, 35],
      ["Washroom", 15, 24],
      ["Lounge", 2, 48],
    ],
    zones: [
      [-9, 9, 0, 54],
      [-24, -9, 26, 30],
      [-36, -24, 26, 46],
      [9, 21, 21, 28],
    ],
    walls: [
      [-9, -8.8, 0, 26],
      [-9, -8.8, 30, 54],
      [8.8, 9, 0, 23],
      [8.8, 9, 26, 54],
      [-9, -7, 20.85, 21.15],
      [-4, 4, 20.85, 21.15],
      [7, 9, 20.85, 21.15],
      [-4, 3, 21, 24],
      [-4, 4, 25.9, 26.2],
      [-7, -6.7, 21, 23],
      [-9, -4, 45.8, 46.1],
      [-1, 9, 45.8, 46.1],
      [-9, -5, 46, 54],
      [-36, -9, 26, 26.2],
      [-24, -9, 29.8, 30],
      [-24, -23.8, 30, 46],
      [-36, -24, 45.8, 46],
      [-36, -35.8, 26, 46],
      [9, 21, 21, 21.2],
      [9, 21, 27.8, 28],
      [20.8, 21, 21, 28],
    ],
    furniture: [
      [6, 9, 30, 44],
      [-8.8, -7, 33, 43],
      [-4, 8, 52, 54],
      [9.5, 20.5, 26.5, 28],
      [11, 20, 21, 22.7],
      [-36, -34, 32, 41],
      [-25, -24, 31.4, 45.2],
      ...[-2.7, 0, 2.7, 5.4].map((a) => [a - 0.78, a + 0.78, 50.3, 51.1]),
      ...[31, 35, 39, 43].map((t) => [-28, -25, t, t + 1.6]),
    ],
  },

  pulse: r,
  relay: {
    ...r,
    name: "Relay",
    d: 40,
    hall: 21,
    rt: 1.16,
    reflect: 0.57,
    low: 6,
    seats: [
      ["Dance floor", 0, 12],
      ["Front row", 1, 5],
      ["Bar", -3, 25],
      ["Entrance", 4, 37],
      ["Washroom", -5, 34],
    ],
    // Bounds in metres, shared by renderer, map and collision detection.
    walls: [
      [-9, -1.8, 20.86, 21.14],
      [1.8, 9, 20.86, 21.14],
      [-9, 3, 28.86, 29.14],
      [6, 9, 28.86, 29.14],
      [-2.14, -1.86, 29, 33],
      [-2.14, -1.86, 35, 40],
    ],
    furniture: [
      [-9, -5.6, 22, 28],
      [7, 9, 22, 28],
      [-9, -2, 37.6, 40],
      [-9, -3, 29, 30],
      [7, 9, 31, 37],
    ],
  },
};
// Service positions face across each counter. Seats have a separate walk-up point.
function bar(counter, staff, from, to) {
  return { counter, staff, from, to, side: Math.sign(staff - counter) };
}
function sofa(x, z, yaw, count, spacing = 1.35) {
  return Array.from({ length: count }, (_, i) => {
    const a = x + i * spacing * Math.cos(yaw),
      b = z + i * spacing * Math.sin(yaw);
    return {
      x: a,
      z: b,
      yaw,
      frontX: a + Math.sin(yaw) * 1.12,
      frontZ: b - Math.cos(yaw) * 1.12,
    };
  });
}
Object.assign(clubs.pulse, {
  walls: [],
  furniture: [
    [-9, -6.5, 20, 25.5],
    [7, 9, 20, 26],
  ],
  bars: [bar(-6.5, -7.73, 20.5, 25)],
  chairs: sofa(7.6, 25, -Math.PI / 2, 4),
  exit: [0, 26.35],
});
clubs.pulse.seats.push(["Bar", -5.3, 23], ["Sofas", 6.3, 23]);
Object.assign(clubs.relay, {
  bars: [bar(-5.6, -7.32, 22.5, 27.5)],
  chairs: sofa(7.62, 27, -Math.PI / 2, 4, 1.4),
  exit: [3, 39.3],
});
Object.assign(clubs.arches, {
  bars: [bar(6, 7.63, 30.75, 43.25), bar(-34, -35.1, 32.5, 40.5)],
  chairs: [...sofa(-7.56, 34, Math.PI / 2, 7), ...sofa(7, 52.4, 0, 1)],
  exit: [-35, 28],
});
Object.assign(clubs.glade, {
  bars: [bar(10.85, 11.8, 13.5, 18.5)],
  chairs: [...sofa(-6, 29.35, 0, 3, 1), ...sofa(-4, 24.65, Math.PI, 3, 1)],
  exit: [0, 39],
});
for (const s of clubs.glade.chairs) s.frontZ = s.z > 27 ? 28.5 : 25.5;
for (const s of clubs.pulse.chairs) s.frontX = 6;
const shelves = [
  [-8, 6, 16],
  [8, 6, 16],
  ...[-8, -4, 0, 4, 8].map((x) => [x, 20, 29]),
];
clubs.market = {
  ...r,
  name: "Nightmart",
  market: true,
  w: 26,
  d: 36,
  h: 5.8,
  rt: 1.04,
  reflect: 0.49,
  low: 5,
  walls: [],
  shelves,
  furniture: [
    ...shelves.map(([a, f, t]) => [a - 0.6, a + 0.6, f, t]),
    [-13, -10, 20, 29],
    [10, 13, 20, 29],
    [-12.8, -11.8, 5, 16],
    [11.8, 12.8, 5, 16],
    [-8, -6, 31, 34],
    [6, 8, 31, 34],
  ],
  bars: [bar(-10, -11, 20.6, 28.4)],
  chairs: sofa(10.65, 28, -Math.PI / 2, 6),
  exit: [0, 35.35],
  seats: [
    ["Main floor", 0, 12],
    ["Front row", 1, 5],
    ["Juice bar", -9.45, 24],
    ["Aisle 03", 2, 27],
    ["Checkout", 0, 33],
    ["Chill zone", 9.34, 25],
  ],
};
clubs.tunnel = {
  ...r,
  name: "Tunnel",
  tunnel: true,
  d: 40,
  h: 8.6,
  rt: 1.88,
  reflect: 0.69,
  low: 6,
  walls: [],
  furniture: [
    [-9, -6.7, 26, 32],
    [6.76, 8.35, 26.25, 32],
    ...[-1, 1].flatMap((s) =>
      Array.from({ length: 6 }, (_, i) => [
        s * 8.25 - 0.3,
        s * 8.25 + 0.3,
        i * 4 + 1.55,
        i * 4 + 2.29,
      ]),
    ),
    [-9, -1.3, 38.42, 39.14],
    [1.3, 9, 38.42, 39.14],
  ],
  bars: [bar(-6.7, -8.16, 26.55, 31.45)],
  chairs: sofa(7.4, 31.26, -Math.PI / 2, 4, 1.42),
  exit: [0, 39.25],
  seats: [
    ["Underpass", 0, 13],
    ["Front row", 0, 5.9],
    ["Night bar", -5.5, 29],
    ["Rail yard", 0, 36],
    ["Flight cases", 6, 29],
  ],
};
for (const seat of clubs.tunnel.chairs) seat.frontX = 6;
// Shared geometry for collision, rendering, acoustics and navigation.
// Keep the back row clear where it would intersect the sofas or counters.
for (const club of Object.values(clubs)) {
  club.columns = [];
  if (club.forest || club.tunnel) continue;
  for (const side of [-1, 1])
    for (const i of club.hall ? [1, 4, 7] : [1, 4]) {
      const a = side * club.w * 0.385,
        b = club.sz + (i * (club.hall || club.d)) / 9;
      club.columns.push([a, b]);
      club.furniture.push([a - 0.25, a + 0.25, b - 0.25, b + 0.25]);
    }
}
window.venueKey = "pulse";
window.switchClub = (key) => {
  if (!Object.hasOwn(clubs, key) || key === window.venueKey) return;
  window.resetSocial?.();
  window.venueKey = key;
  r = clubs[key];
  window.activities?.reset();
  $("venue").value = key;
  select();
  if (inBooth) booth(true);
  else if (window.guestMode) move(Math.random() * 4 - 2, 9 + Math.random() * 5);
};
const mapDepth = () => (r.arches ? 222 : 234);
const mapZ = (depth) => 2 + (depth * mapDepth()) / r.d;
const mapX = (a) =>
  r.arches ? 2 + ((a + 36) * 336) / 57 : 170 + (a * 336) / r.w;
window.stageHeight = (a, b) =>
  Math.abs(a) < 4.84 ? clamp((5 - b) / 2, 0, 1) * 1.1 : 0;
function blocked(a, b) {
  const u = Math.abs(a);
  if (r.forest && r.trees.some(([tx, tz]) => Math.hypot(a - tx, b - tz) < 0.66))
    return true;
  if (
    b < 0.68 ||
    (b >= 1.5 && b < 3.32 && u < 1.89) ||
    (b >= 3.01 && b < 5 && Math.abs(u - 3.35) > 0.91 && u < 5.04)
  )
    return true;
  if (b < 3.6 && u > 4.5) return true;
  if (
    r.arches &&
    !r.zones.some(([l, h, f, t]) => a >= l && a <= h && b >= f && b <= t)
  )
    return true;

  return (
    r.walls &&
    [...r.walls, ...r.furniture].some(
      ([l, h, f, t]) =>
        a > l - 0.32 && a < h + 0.32 && b > f - 0.32 && b < t + 0.32,
    )
  );
}
function area() {
  if (inBooth || z <= 3) return "DJ booth";
  if (r === clubs.pulse && z > 19 && Math.abs(x) > 4)
    return x < 0 ? "Bar" : "Sofas";
  if (r.tunnel)
    return z < 24 ? "Underpass" : x < -4 ? "Night bar" : "Rail yard";
  if (r.market)
    return z > 30
      ? "Checkout"
      : z < 19 && Math.abs(x) < 7
        ? "Dance floor"
        : x < -8.6 && z >= 20
          ? "Juice bar"
          : x > 8.6 && z >= 20
            ? "Chill zone"
            : "Aisles";
  if (r.forest)
    return x > 7 && z > 12 && z < 21
      ? "Forest bar"
      : Math.hypot(x + 5, z - 27) < 5
        ? "Ember circle"
        : z > 26
          ? "Camp"
          : Math.abs(x) > 9
            ? "Pine trail"
            : "Clearing";
  if (r.arches)
    return z < 21
      ? "The Box"
      : x < -24
        ? "Courtyard"
        : x < -9
          ? "Entry tunnel"
          : x > 9
            ? "Washroom"
            : z > 46
              ? "Lounge"
              : z < 26
                ? "Link"
                : "The 103";
  if (!r.hall || z < 21) return "Dance floor";
  return z < 29 ? "Bar" : x < -2 ? "Washroom" : "Entrance";
}
function speaker() {
  return [r.span, r.sy, r.sz];
}
function update() {
  const [span, sy, sz] = speaker();
  const y = inBooth
    ? window.rackView === "Crowd"
      ? 2.77
      : window.rackView === "All"
        ? 3.46
        : 3.18
    : (window.social?.seat >= 0 ? 1.19 : 1.67) + window.stageHeight(x, z);
  $("place").textContent = r.name + " / " + area();
  window.socialHUD?.();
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
  if (r.arches) {
    m.fillStyle = "#101226";
    m.fillRect(0, 0, 340, 240);
    m.fillStyle = "#3b385d";
    for (const [a, b, c, d] of r.zones)
      m.fillRect(
        mapX(a),
        mapZ(c),
        mapX(b) - mapX(a),
        ((d - c) * mapDepth()) / r.d,
      );
  }
  if (r.forest) {
    m.fillStyle = "#49a791";
    for (const [a, b] of r.trees) {
      m.beginPath();
      m.arc(mapX(a), mapZ(b), 5, 0, 2 * Math.PI);
      m.fill();
    }
  }
  m.fillStyle = "#7fffea";
  for (const a of [-3.35, 3.35])
    m.fillRect(
      mapX(a - 0.9),
      mapZ(3),
      mapX(1.8) - mapX(0),
      (2 * mapDepth()) / r.d,
    );
  if (r.walls) {
    m.fillStyle = "#ffbb77";
    for (const [a, b, c, d] of [...r.walls, ...r.furniture])
      m.fillRect(
        mapX(a),
        mapZ(c),
        Math.max(2, mapX(b) - mapX(a)),
        Math.max(3, ((d - c) * mapDepth()) / r.d),
      );
  }
  speakerMap(m, span, sy, sz);
  window.drawGuests?.(m);
  m.save();
  m.translate(mapX(x), mapZ(z));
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
  window.standUp?.();
  seat = (n + r.seats.length) % r.seats.length;
  $("seat").value = seat;
  releaseStick();
  keys.clear();
  vx = vz = 0;
  const [, a, b] = r.seats[seat];
  destination = null;
  if (
    instant ||
    r.market ||
    r.tunnel ||
    r.forest ||
    z < 5 ||
    r.hall ||
    reduceMotion.matches
  ) {
    x = a;
    z = b;
  } else destination = [a, b];
  pitch = r.forest && seat === 0 ? 0.12 : 0;
  yaw = r.tunnel
    ? [0, 0, -Math.PI / 2, 0, Math.PI / 2][seat]
    : r.market
      ? [0, 0, -Math.PI / 2, 0, 0, Math.PI / 2][seat]
      : r.forest
        ? [0, 0, Math.PI / 2, -Math.PI / 2, 0.84, 0][seat]
        : r.arches
          ? [0, 0, Math.PI / 2, Math.PI / 2, -2.35, Math.PI, Math.PI][seat]
          : r.hall && seat === 2
            ? -Math.PI / 2
            : 0;
  if (r.tunnel && seat === 3) pitch = 0.52;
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
  if (window.social?.seat >= 0) {
    window.standUp();
    return;
  }
  if (inBooth) return;
  const steps = Math.ceil(Math.hypot(a - x, b - z) / 0.16);
  const dx = (a - x) / steps,
    dz = (b - z) / steps;
  for (let i = 0; i < steps; i++) {
    const nx = clamp(
        x + dx,
        r.arches ? -35.5 : -r.w * 0.46,
        r.arches ? 20.5 : r.w * 0.46,
      ),
      nz = clamp(z + dz, 0.7, r.d * 0.98);
    if (!blocked(nx, z)) x = nx;
    if (!blocked(x, nz)) z = nz;
  }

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
        r.arches
          ? ((e.clientX - b.left) / b.width) * 57 - 36
          : ((e.clientX - b.left) / b.width - 0.5) * r.w,
        clamp(
          ((((e.clientY - b.top) / b.height) * 240 - 2) * r.d) / mapDepth(),
          0.7,
          r.d * 0.98,
        ),
      ];
      if (!r.arches)
        destination[0] = clamp(destination[0], -r.w * 0.46, r.w * 0.46);

      $("seat").value = -1;
      if (r.furniture || z < 5 || destination[1] < 5) {
        if (!blocked(...destination)) {
          const target = destination;
          window.standUp?.();
          [x, z] = target;
          update();
        }
        destination = null;
        vx = vz = 0;
      } else if (reduceMotion.matches) {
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
  pitch = 0;
  yaw = z <= 3 ? Math.PI : 0;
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
  if (inBooth) {
    vx = vz = 0;
    destination = null;
  } else if (destination) {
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
  window.deskTick?.();
  if (
    r.id === "club" &&
    (source || window.liveMusic) &&
    (!reduceMotion.matches || !window.guestMode) &&
    $("lighting").value !== "classic"
  ) {
    window.lightShow(
      true,
      Math.min(elapsed, 0.5),
      time === lastHit,
      energy,
      hit,
      $("lighting").value === "fog",
      {
        ...(window.guestMode
          ? { frame: window.lxFrame, hostTime: lxTime() }
          : showState()),
        staticView: reduceMotion.matches,
        flash: $("flashes").checked,
        desk: window.guestMode ? null : deskState(),
      },
    );
  }
  window.socialTick?.(dt, hit, lowAvg);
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
$("operator").onchange = () => ($("showOptions").textContent = "LX desk");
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
function time(t) {
  return Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
}
function prepareShow(deck) {
  deck.worker?.terminate();
  deck.score = null;
  const clip = deck.clip;
  const levels = new Float32Array(Math.ceil(clip.duration * 100));
  const l = clip.getChannelData(0),
    r = clip.numberOfChannels === 1 ? l : clip.getChannelData(1);
  deck.rgb = new Uint8Array(levels.length * 3);
  deck.bassBand = deck.midBand = 0;
  const stride = clip.sampleRate / 100;
  let i = 0;
  function scan() {
    if (clip !== deck.clip) return;
    const end = Math.min(i + 2000, levels.length);
    for (; i < end; i++) {
      analyzeColor(
        deck,
        l,
        r,
        Math.floor(i * stride),
        Math.min(l.length, Math.floor((i + 1) * stride)),
        i,
      );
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
    const worker = (deck.worker = new Worker("show-analysis.js"));
    worker.onmessage = ({ data }) => {
      if (clip === demoBuffer) {
        data.period = 0.5;
        data.offset = 0;
      }
      if (clip === deck.clip) deck.score = data;
      worker.terminate();
    };
    worker.postMessage(levels, [levels.buffer]);
  }
  scan();
}
function showState() {
  const deck = leadDeck();
  const score = deck.score,
    buffer = deck.clip,
    t = position(deck);
  const style = $("operator").value,
    flash = $("flashes").checked;
  if (!score) return { style, flash };
  const { drops, offset: origin, period, levels, average } = score;
  const loops = Math.floor(position(deck, false) / buffer.duration);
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
    rate: deck.rate / period,
    grid:
      (t - origin) / period +
      loops * Math.max(4, 4 * Math.round(buffer.duration / period / 4)),
    until: (next - t) / deck.rate,
    since: (t - prior) / deck.rate,
    relative,
  };
}

select(0);
