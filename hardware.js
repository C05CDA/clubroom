import * as T from "three";

// The DJ looks towards +Z. Positive panel coordinates run to their right.
export function hardware(scene) {
  const rack = new T.Group();
  rack.position.set(0, 2.01, 2.22);
  rack.rotation.y = Math.PI;
  scene.add(rack);
  const mint = 0x5fffe3,
    rose = 0xff659e,
    white = 0xe6eafa,
    dark = 0x101220;
  function mesh(geo, color, x, y, z, parent = rack) {
    const m = new T.Mesh(geo, new T.MeshBasicMaterial({ color }));
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  function block(x, y, z, w, h, d, c, parent) {
    return mesh(new T.BoxGeometry(w, h, d), c, x, y, z, parent);
  }
  function disc(x, y, z, r, h, c) {
    return mesh(new T.CylinderGeometry(r, r, h, 32), c, x, y, z);
  }
  function panel(x, w, draw) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(512 * w);
    canvas.height = 512;
    const g = canvas.getContext("2d");
    g.scale(512, 512);
    g.translate(w / 2, 0.5);
    const face = mesh(new T.PlaneGeometry(w, 1), white, x, 0.042, 0);
    face.rotation.x = -Math.PI / 2;
    const map = (face.material.map = new T.CanvasTexture(canvas));
    const paint = (data) => {
      draw(g, data);
      map.needsUpdate = true;
    };
    paint(null);
    return paint;
  }
  function label(g, s, x, z, size = 0.04, color = "#d8e6ff") {
    g.font = "bold " + size + "px monospace";
    g.fillStyle = color;
    g.textAlign = "center";
    g.fillText(s, x, z);
  }
  let ease = 1;
  function slider(x, z, len, horizontal = false) {
    const w = horizontal ? len : 0.019,
      d = horizontal ? 0.019 : len;
    block(x, 0.046, z, w, 0.005, d, 0x080918);
    const cap = block(
      x,
      0.073,
      z,
      horizontal ? 0.066 : 0.118,
      0.046,
      horizontal ? 0.103 : 0.059,
      0x929db6,
    );
    block(
      0,
      0.024,
      0,
      horizontal ? 0.01 : 0.102,
      0.004,
      horizontal ? 0.089 : 0.01,
      white,
      cap,
    );
    return (value) => {
      const axis = horizontal ? "x" : "z";
      cap.position[axis] +=
        ease *
        (-cap.position[axis] +
          (horizontal ? x : z) +
          (value - 0.5) * len * (horizontal ? 1 : -1));
    };
  }
  block(0, 0, 0, 3.04, 0.08, 1.04, dark);
  panel(0, 0.86, (g) => {
    g.fillStyle = "#282b41";
    g.fillRect(-0.43, -0.5, 0.86, 1);
    for (const side of [-1, 1]) {
      const x = side * 0.216;
      label(g, side < 0 ? "CH 01" : "CH 02", x, -0.44);
      for (let j = 0; j < 3; j++) {
        const z = -0.34 + j * 0.145;
        label(g, ["HI", "MID", "LO"][j], x + side * 0.126, z + 0.014, 0.036);
        g.strokeStyle = "#909bb4";
        g.lineWidth = 0.006;
        g.beginPath();
        g.arc(x, z, 0.066, 2.22, 7.2);
        g.stroke();
      }
      for (let i = 0; i < 11; i++) {
        g.fillStyle = "#a5abc1";
        g.fillRect(x - 0.083, 0.058 + i * 0.024, 0.166, 0.005);
      }
      label(g, side < 0 ? "A" : "B", side * 0.345, 0.442, 0.05);
    }
  });
  const cross = slider(0, 0.419, 0.53, true);
  const channels = [-1, 1].map((side) => {
    const x = side * 0.216,
      deck = side * 0.97,
      color = side < 0 ? mint : rose;
    const level = slider(x, 0.178, 0.245);
    const knobs = [-0.34, -0.195, -0.05].map((z) => {
      const knob = disc(x, 0.083, z, 0.052, 0.075, 0x080b16);
      block(0, 0.039, -0.026, 0.013, 0.004, 0.046, color, knob);
      return knob;
    });
    let last = "";
    const screen = panel(deck, 1.02, (g, v) => {
      g.fillStyle = "#1d2132";
      g.fillRect(-0.51, -0.5, 1.02, 1);
      g.fillStyle = "#080c1a";
      g.fillRect(-0.44, -0.456, 0.88, 0.18);
      const tint = side < 0 ? "#5fffe3" : "#ff659e";
      label(g, side < 0 ? "A" : "B", -0.36, -0.345, 0.077, tint);
      label(g, v?.bpm ? v.bpm.toFixed(1) + " BPM" : "— BPM", 0, -0.353, 0.065);
      label(g, v?.play ? "PLAY" : "STOP", 0.337, -0.353, 0.05, tint);
      g.fillStyle = "#515979";
      g.fillRect(-0.39, -0.315, 0.78, 0.014);
      g.fillStyle = tint;
      g.fillRect(-0.39, -0.315, 0.78 * (v?.progress || 0), 0.014);
      label(g, "TEMPO", 0.393, -0.195, 0.043);
      for (const [i, s] of ["CUE", "PLAY", "SYNC"].entries())
        label(g, s, -0.34 + i * 0.19, 0.377, 0.04);
    });
    const tempo = slider(deck + 0.395, 0.06, 0.394);
    const cx = deck - 0.055;
    disc(cx, 0.063, 0.022, 0.278, 0.032, 0x464d65);
    disc(cx, 0.084, 0.022, 0.256, 0.012, color);
    const platter = disc(cx, 0.097, 0.022, 0.238, 0.016, dark);
    disc(cx, 0.109, 0.022, 0.083, 0.012, 0x49506a);
    block(0, 0.012, -0.166, 0.021, 0.005, 0.12, white, platter);
    const pads = [0, 1, 2].map((i) =>
      block(deck - 0.34 + i * 0.19, 0.068, 0.436, 0.148, 0.046, 0.078, dark),
    );
    return (v, dt) => {
      level(v.level);
      tempo(v.tempo);
      knobs.forEach(
        (k, i) => (k.rotation.y += ease * (-v.eq[i] * 2.36 - k.rotation.y)),
      );
      if (v.play) platter.rotation.y -= dt * (0.8 + 0.4 * v.tempo) * 3.49;
      [v.cue, v.play, v.sync].forEach((on, i) => {
        pads[i].position.y = on ? 0.055 : 0.071;
        pads[i].material.color.set(
          on ? (i === 0 ? 0xffbe53 : color) : 0x555d78,
        );
      });
      const key = [v.play, v.bpm, Math.floor(v.progress * 100)].join();
      if (last !== key) {
        screen(v);
        last = key;
      }
    };
  });
  return (state, dt) => {
    ease = 1 - Math.exp(-dt * 26);
    cross(state.cross);
    channels.forEach((apply, i) => apply(state.decks[i], dt));
  };
}
