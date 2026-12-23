import { flashController, flashAt } from "./strobe.mjs";
import * as T from "three";

// A short repeating cue sheet. Changes land on eight-beat boundaries.
// Each look specifies movement, two gel colors and beam spread.
const cues = [
  ["fan", 0x27ecff, 0x964aff, 0.42],
  ["cross", 0xff287e, 0x673aff, 0.23],
  ["sweep", 0xff833e, 0xff215e, 0.28],
  ["canopy", 0x344cff, 0x27ffd4, 0.13],
  ["cross", 0x52ffec, 0xff3bb3, 0.58],
  ["chase", 0xff376d, 0xffb637, 0.22],
  ["sweep", 0x8d52ff, 0x1af6ff, 0.34],
  ["canopy", 0x8832ff, 0xff3191, 0.14],
];

function softMap(smoke) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 96;
  const g = canvas.getContext("2d");
  function puff(x, y, r, alpha) {
    const gradient = g.createRadialGradient(x, y, 0, x, y, r);
    gradient.addColorStop(0, "rgba(255,255,255," + alpha + ")");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gradient;
    g.fillRect(0, 0, 96, 96);
  }
  if (smoke) {
    for (let i = 0; i < 48; i++) {
      const a = i * 2.4,
        r = 29 * Math.sqrt(i / 48);
      puff(48 + r * Math.cos(a), 48 + r * Math.sin(a), 17 - i * 0.15, 0.35);
    }
  } else {
    puff(48, 48, 48, 0.65);
    puff(48, 48, 16, 1);
  }
  return new T.CanvasTexture(canvas);
}
// Preserve the safety cooldown and consume each trigger once across scene rebuilds.
const flashes = flashController();
let lastPuff = "";
export function clubRig(scene, wash, colors, effects, forest = false) {
  const group = new T.Group();
  scene.add(group);
  group.visible = false;
  const glow = softMap(false),
    cloud = softMap(true);
  function sprite(map) {
    const item = new T.Sprite(
      new T.SpriteMaterial({
        map,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    );
    group.add(item);
    return item;
  }
  const haze = Array.from({ length: 24 }, () => sprite(cloud));
  const down = new T.Vector3(0, -1, 0),
    dir = new T.Vector3();
  const shafts = new T.CylinderGeometry(0.065, 1, 1, 12, 1, true).translate(
    0,
    -0.5,
    0,
  );
  const floor = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const heads = [];
  for (let row = 0; row < (forest ? 1 : 5); row++)
    for (let k = -4; k <= 4; k += row ? 4 : 1) {
      const beam = new T.Mesh(
        shafts,
        new T.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: T.AdditiveBlending,
          uniforms: { gel: { value: new T.Color() }, power: { value: 0 } },
          vertexShader: `varying float height;void main(){height=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
          fragmentShader: `varying float height;uniform vec3 gel;uniform float power;
 void main(){gl_FragColor=vec4(gel,power*(.22+.78*height*height));}`,
        }),
      );
      beam.position.set(k * 1.288, 5.56, 3.32 + row * 4.5);
      const lens = sprite(glow);
      lens.position.copy(beam.position);
      lens.position.z += 0.08;
      const pool = new T.Mesh(
        floor,
        new T.MeshBasicMaterial({
          map: glow,
          transparent: true,
          depthWrite: false,
          blending: T.AdditiveBlending,
        }),
      );
      group.add(beam, pool);
      heads.push({
        beam,
        lens,
        pool,
        k,
        row,
        target: new T.Vector3(k, 0, 7 + row * 4),
      });
    }
  // Two scanned fans share one line buffer. Keep them overhead.
  const rays = new T.BufferGeometry();
  const points = new T.BufferAttribute(new Float32Array(2 * 11 * 6), 3);
  rays.setAttribute("position", points);
  const laser = new T.LineSegments(
    rays,
    new T.LineBasicMaterial({
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  laser.frustumCulled = false;
  group.add(laser);
  const ball = new T.Mesh(
    new T.SphereGeometry(0.48, 16, 12),
    new T.ShaderMaterial({
      vertexShader: `varying vec2 tile;void main(){tile=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 tile;void main(){
vec2 p=tile*vec2(24.,14.);
float shade=fract(sin(dot(floor(p),vec2(12.,73.)))*4321.);
vec3 c=mix(vec3(.16,.18,.38),vec3(.99,.88,.79),shade);
gl_FragColor=vec4(c*(.36+.64*step(.12,min(fract(p.x),fract(p.y)))),1.);}`,
    }),
  );
  ball.position.set(0, 4.38, 5.3);
  group.add(ball);
  const jets = Array.from({ length: 28 }, () => sprite(cloud));
  const blinders = Array.from({ length: 6 }, (_, i) => {
    const lens = sprite(glow);
    lens.position.set((i < 3 ? -1 : 1) * (2.5 + (i % 3) * 0.7), 3.7, 3.3);
    lens.scale.setScalar(2.6);
    return lens;
  });

  let lastJet = -30,
    laserPower = 0,
    mirror = 0,
    dark = 1,
    accent = 0;
  const goal = new T.Color();
  let oldBeat = 0,
    motionBeat = 0,
    dim = 1;
  let beat = 0,
    period = 0.5,
    now = 0,
    last = -1,
    baseline = 0,
    burst = -20,
    phrase = -1;

  function conduct(dt, attack, energy, hit, fog, state) {
    const {
      desk = {},
      style = "auto",
      grid,
      relative = 1,
      until = Infinity,
      since = Infinity,
    } = state;
    now = performance.now() / 1000;
    const rate = state.rate || 1 / period;
    // Follow kick timing without snapping fixtures on syncopated hits.
    if (attack) {
      let interval = now - last;
      if (last >= 0 && interval > 0.26 && interval < 1.6) {
        if (interval > 0.8) interval /= 2;
        if (interval < 0.33) interval *= 2;
        period += 0.22 * (interval - period);
        beat += 0.16 * (Math.round(beat) - beat);
      }
      last = now;
    }
    beat += dt / period;
    baseline += (energy - baseline) * (1 - Math.exp(-dt * 0.65));
    const drive = T.MathUtils.smoothstep(
      energy,
      0.05,
      Math.max(0.4, baseline * 1.22),
    );
    if (Number.isFinite(grid)) beat = grid;
    const bar = Math.floor(beat / 4);
    const section = Math.floor(beat / 8);
    const slot = ((section % 8) + 8) % 8;
    let [look, a, b, width] = cues[slot];
    const build = Math.max(0, 1 - until / 4);
    const drop = Math.max(0, 1 - since / 2);
    const quiet = relative < 0.62;
    const red = bar % 32 >= 24 && bar % 32 < 28 && drive > 0.6;
    const disco =
      style === "disco" || (style === "auto" && (quiet || slot === 5));
    const film = style === "cinematic" || quiet;
    const rave = style === "festival" || (style === "auto" && relative > 1.12);
    if (style === "underground") {
      a = 0x5d1bff;
      b = 0xff0933;
      width *= 0.55;
      look = slot % 2 ? "cross" : "canopy";
    }
    if (disco) {
      a = 0xff8721;
      b = 0xff48ac;
      look = slot % 2 ? "sweep" : "fan";
    }
    if (film) {
      a = 0xff7430;
      b = 0xffdb77;
      look = "fan";
      width = 0.64;
    }
    if (red || (style === "underground" && slot < 3)) {
      a = 0xff0814;
      b = 0xb00408;
    }
    if (drop > 0.2) {
      look = "fan";
      width = 0.76;
    }
    width *= 1 - 0.8 * build;
    if (desk.pattern && desk.pattern !== "auto") look = desk.pattern;
    const palette = {
      ice: [0xa0faff, 0x3064ff],
      cherry: [0xff0523, 0xdc0306],
      sun: [0xff7a19, 0xffd26d],
      lime: [0x74ff22, 0x00ffbb],
      violet: [0x9021ff, 0xff42ff],
    }[desk.gels];
    if (palette) [a, b] = palette;
    if (desk.white) {
      a = b = 0xffffff;
    }
    width *= Number(desk.width ?? 100) / 100;
    const delta = beat - oldBeat;
    motionBeat +=
      Math.abs(delta) > 2 ? 0 : (delta * Number(desk.speed ?? 100)) / 100;
    oldBeat = beat;
    const fade =
      1 - Math.exp((-dt * (film ? 0.62 : 3) * 100) / Number(desk.fade || 100));
    colors[0].lerp(goal.setHex(a), fade);
    colors[1].lerp(goal.setHex(b), fade);
    const phase = (motionBeat * Math.PI) / (film ? 16 : 4);
    const lift = film ? 0.6 : look === "canopy" ? 0.58 : 1;
    const blackout = until < 0.68;
    dark += ((blackout ? 0.13 : 1) - dark) * (1 - Math.exp(-dt * 5));
    const downbeat = section !== phrase && bar >= 4 && bar % 4 === 0;
    const { start, duration } = flashes(
      now,
      !desk.blackout || desk.lxStrobe,
      blackout,
      downbeat && !film && drive > 0.65 && until > 4 && since > 3,
      desk.lxStrobe,
      0.16,
    );
    // Fade the main rig while allowing individual groups through blackout.
    const master = Number(desk.brightness ?? 100) / 100;
    const output = (on) => (desk.blackout && on ? master : dim);
    dim += ((desk.blackout ? 0 : master) - dim) * (1 - Math.exp(-dt * 5));

    mirror += (+disco - mirror) * fade;

    const fans =
      desk.laserHit ||
      desk.soloLaser ||
      (desk.lasers === "on"
        ? true
        : desk.lasers === "off"
          ? false
          : !film &&
            !disco &&
            (rave || slot === 3 || slot === 6 || build > 0.3));
    laserPower += ((fans ? 0.33 + 0.45 * drive : 0) - laserPower) * fade;
    if (
      fog &&
      now - lastJet > 17 &&
      (drop > 0.8 || (rave && downbeat && drive > 0.65))
    )
      lastJet = now;
    accent += ((look === "chase" || rave ? 1 : 0.22) - accent) * fade;

    if (section !== phrase) {
      phrase = section;
      if (section % 4 === 0 && now - burst > 13 && drive > 0.25 && fog)
        burst = now;
    }
    if (
      fog &&
      now - burst > 13 &&
      (burst < 0 || (attack && energy > baseline * 1.25)) &&
      drive > 0.7
    )
      burst = now;
    if (fog && desk.fogCue && desk.fogCue !== lastPuff) {
      lastPuff = desk.fogCue;
      lastJet = burst = now;
    }
    if (!fog) burst = -20;
    const intensity =
      (0.18 + 0.65 * drive + 0.17 * hit + 0.28 * drop) * lift * dark;

    return {
      now,
      beat,
      rate,
      phase,
      velocity:
        (((rate * Number(desk.speed ?? 100)) / 100) * Math.PI) /
        (film ? 16 : 4),
      a: colors[0].getHex(),
      b: colors[1].getHex(),
      look,
      width,
      dim,
      headDim: output(desk.soloHeads || desk.white),
      washDim: output(desk.soloWash || desk.white),
      laserDim: output(desk.soloLaser || desk.laserHit),
      fogDim: output(desk.soloFog),
      blinderDim: output(desk.lxStrobe),
      dark,
      mirror,
      accent,
      start: Number.isFinite(start) ? start : -100,
      duration,
      laserPower,
      slot,
      rave,
      build,
      drive,
      hit,
      intensity,
      fog,
      lastJet,
      burst,
      beams: +desk.beams / 100,
      washLevel: +desk.wash / 100,
      laserLevel: +desk.laserLevel / 100,
      pan: +desk.pan,
      tilt: +desk.tilt,
      lasersOff: desk.lasers === "off" && !desk.laserHit && !desk.soloLaser,
      white: desk.white,
    };
  }
  return function run(enabled, dt, attack, energy, hit, fog, state = {}) {
    group.visible = enabled && !state.staticView;
    if (!enabled) {
      wash.w = 0;
      if (!window.guestMode) window.lxFrame = null;
      return;
    }
    const frame = window.guestMode
      ? state.frame
      : conduct(dt, attack, energy, hit, fog, state);
    if (!frame) {
      group.visible = false;
      wash.w = 0;
      return;
    }
    if (!window.guestMode) window.lxFrame = frame;
    if (state.staticView) {
      wash.w = 0;
      return;
    }
    const elapsed = window.guestMode
      ? Math.max(0, Math.min(0.5, state.hostTime - frame.now))
      : 0;
    const {
      look,
      width,
      dim,
      dark,
      mirror,
      accent,
      laserPower,
      slot,
      rave,
      build,
      drive,
      intensity,
      lastJet,
      burst,
    } = frame;
    const now = frame.now + elapsed,
      phase = frame.phase + elapsed * frame.velocity;
    hit = frame.hit;
    fog = frame.fog;
    if (window.guestMode) {
      colors[0].setHex(frame.a);
      colors[1].setHex(frame.b);
    }
    const { rig, pulse } = flashAt(
      now,
      state.flash && (!window.guestMode || state.hostTime - frame.now < 0.5),
      frame.start,
      frame.duration,
    );
    const gate = rig ? 0.22 + 0.78 * pulse : dark;
    const shutter = frame.fogDim * gate;
    const fade = 1 - Math.exp(-dt * 5);
    effects.set(now, mirror, accent, frame.washDim * gate);
    ball.visible = mirror > 0.05 && frame.washDim > 0.05;
    ball.scale.setScalar(mirror);
    ball.rotation.y = now * 0.72;
    laser.visible = rig ? !!pulse : laserPower > 0.015;
    laser.material.opacity = frame.lasersOff
      ? 0
      : frame.laserLevel *
        frame.laserDim *
        (rig ? 0.82 * pulse : laserPower * dark);
    laser.material.color.copy(colors[slot % 2]);
    if (rave && !frame.white)
      laser.material.color.setHex(slot % 2 ? 0x00ff98 : 0x44eaff);
    for (let i = 0; i < 22; i++) {
      const side = i < 11 ? -1 : 1,
        u = ((i % 11) - 5) / 5;
      points.setXYZ(i * 2, side * 4, 4, 3.3);
      points.setXYZ(
        i * 2 + 1,
        side * 2 + u * (6 - build * 4),
        4 + 1.6 * Math.sin(phase + side + u * 0.6),
        26,
      );
    }
    points.needsUpdate = true;

    for (let i = 0; i < jets.length; i++) {
      const p = jets[i],
        age = now - lastJet - (i >> 1) * 0.056;
      p.visible = fog && age >= 0 && age < 1.6;
      if (!p.visible) continue;
      p.position.set(
        (i % 2 ? 1 : -1) * 3.1 + Math.sin(i) * age * 0.26,
        1 + 4.4 * (1 - Math.exp(-age * 2.7)),
        3.6 + age * 0.48,
      );
      p.scale.set(0.36 + age, 1.35 + age, 1);
      p.material.opacity = 0.52 * (1 - age / 1.6) * shutter;
    }
    for (const lens of blinders) {
      lens.visible = pulse > 0;
      lens.material.color.setHex(rig ? 0xffffff : 0xffd697);
      lens.material.opacity = pulse * 0.85 * frame.blinderDim;
    }
    wash.set(
      phase,
      (rig ? pulse : intensity) *
        frame.washLevel *
        (forest ? frame.washDim : 1),
      hit * frame.washLevel * (forest ? frame.washDim : 1),
      rig ? 2 : 1,
    );
    for (const { beam, lens, pool, k, row, target } of heads) {
      const u = k / 4;
      const swing = Math.sin(phase + row * 0.63);
      const wave = Math.cos(phase * 2 + u * Math.PI + row);
      let x = u * 7,
        z = 7 + row * 4 + wave * 2;
      if (look === "cross") x = -u * 6 + swing * 2;
      else if (look === "sweep") x = u * 2 + swing * 6;
      else if (look === "canopy") {
        x = u * 8;
        z = 22 + wave * 3;
      } else if (look === "chase") {
        x = u * 5 + wave * 3;
        z += 3 * swing;
      } else x *= 0.58 + 0.42 * swing;
      x *= 1 - 0.88 * build;
      if (row) z = beam.position.z + 3 * swing;
      x += frame.pan * 0.09;
      z += frame.tilt * 0.1;
      target.lerp(
        dir.set(x, 0.03, z),
        1 - Math.exp(-dt * (1.9 + drive * 2 + build * 5)),
      );
      dir.subVectors(target, beam.position);
      const radius =
        beam.scale.x + (width * (row ? 2 : 1) + 0.08 - beam.scale.x) * fade;
      beam.scale.set(radius, dir.length(), radius);
      beam.quaternion.setFromUnitVectors(down, dir.normalize());
      const power =
        frame.beams *
        frame.headDim *
        (rig
          ? pulse
          : intensity *
            (row ? 0.55 : 1) *
            (look === "chase"
              ? 0.18 + 0.82 * (0.5 + 0.5 * wave) ** 3
              : 0.82 + 0.18 * wave));
      const color = rig
        ? goal.setHex(0xe4f5ff)
        : colors[(Math.abs(k) + row) % 2];
      beam.material.uniforms.gel.value.copy(color);
      beam.material.uniforms.power.value = power * 0.78;
      lens.material.color.copy(color);
      lens.material.opacity = power;
      lens.scale.setScalar(1 + power * 1.25);
      pool.material.color.copy(color);
      pool.material.opacity = power * 0.9;
      pool.scale.set(radius * 5, 1, radius * 6);
      pool.position.copy(target);
    }
    for (let i = 0; i < haze.length; i++) {
      const p = haze[i],
        side = i % 2 ? 1 : -1;
      const age = now - burst - (i >> 1) * 0.12;
      p.visible = age > 0 && age < 6;
      if (!p.visible) continue;
      const travel = 1 - Math.exp(-age * 0.85);
      p.position.set(
        side * (3.7 - travel * 1.6 + Math.sin(i * 8 + age) * travel),
        1 + age * 0.47 + travel * Math.sin(i) * 0.65,
        3.15 + travel * 3 + age * 0.42,
      );
      p.scale.setScalar(0.3 + travel * 2 + age * 0.84);
      p.material.rotation = i + age * 0.25;
      p.material.color.copy(colors[i % 2]).lerp(goal.setHex(0xbbbbee), 0.33);
      p.material.opacity =
        Math.min(1, age * 3) * (1 - age / 6) ** 2 * 0.19 * shutter;
    }
  };
}
