import { clubRig } from "./lighting.js";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
const canvas = document.getElementById("view");
const renderer = new T.WebGLRenderer({ canvas });
const camera = new T.PerspectiveCamera(64, 1, 0.022, 400);

const sides = [-1, 1],
  black = 0x141326,
  steel = 0x484966,
  ivory = 0xffecd4,
  cyan = 0x67faff,
  amber = 0xff963d,
  pink = 0xff4479;
let scene, pieces, pose, theme;
const lamps = new Float32Array(12);
window.speakerLights = (levels) => {
  for (let i = 0; i < levels.length; i++) {
    if (Math.abs(lamps[i] - levels[i]) > 0.015 || (!levels[i] && lamps[i])) {
      lamps[i] = levels[i];
      dirty = true;
    }
  }
};
let rig;
const effects = new T.Vector4();
const wash = new T.Vector4(0, 0, 0, 0);
const gels = [new T.Color(0x27ecff), new T.Color(0x964aff)];
const rhythm = new T.Vector3();
let dancer = null,
  beams = [];
const random = (n) => Math.abs(Math.sin(n * 134.349) * 6571) % 1;
const themes = {
  club: [0x480e3a, 0xff1857, 0x6330ff],
};
function rgb(c) {
  return new T.Vector3(
    (c >> 16) / 255,
    ((c >> 8) & 255) / 255,
    (c & 255) / 255,
  );
}
// Snap projected vertices to a subpixel grid and quantize with ordered dithering.
function material(r) {
  return new T.ShaderMaterial({
    uniforms: {
      music: { value: rhythm },
      wash: { value: wash },
      effects: { value: effects },
      gels: { value: gels },
      lamps: { value: lamps },
      mist: { value: rgb(theme[0]) },
      depth: { value: r.d },
      key: { value: rgb(theme[1]) },
      rim: { value: rgb(theme[2]) },
      span: { value: r.w },
    },
    vertexShader: `

 attribute vec4 paint;
 attribute vec3 motion; attribute float pivot;
 uniform vec3 music;
 varying vec4 pigment; varying vec3 pos; varying vec3 norm;
 void main(){
 pos=(modelMatrix*vec4(position,1.)).xyz;norm=mat3(modelMatrix)*normal;pigment=paint;
 vec3 point=position;
 // Phase varies by person. Feet stay grounded while legs bend and shoulders sway.
 if(motion.x>0.){
   float phase=motion.x;
   float t=music.x;
   float drive=clamp(music.z*1.35,0.,1.);
   float hit=music.y*(.56+.42*sin(phase));
   float groove=t*(3.13+step(3.,phase)*1.57)+phase;
   float stepSide=sin(groove)*drive;
   float high=smoothstep(.35,.91,sin(t*.81+phase*4.))*drive;
   float hop=max(0.,sin(groove*2.))*high*.13;
   float weight=clamp(position.y/max(.1,motion.y-.68),0.,1.);
   point.y+=hop-weight*(hit*.14+abs(stepSide)*.067);
   point.x+=weight*(stepSide*.18+hit*.06);
   point.z+=weight*(cos(groove)*.094*drive);
   if(motion.z!=0.){
     float lift=smoothstep(.05,.87,sin(t*1.1+phase*2.+motion.z))*drive;
     float angle=motion.z*(.16+lift*2.22+hit*.48+high*.38);
     vec2 local=position.xy-vec2(pivot,motion.y-.19);
     point.xy+=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*local-local;
     point.z+=local.y*.52*stepSide;
   }
 }
 vec4 p=projectionMatrix*modelViewMatrix*vec4(point,1.);
 gl_Position=p;
 }`,
    fragmentShader: `
 uniform vec3 gels[2]; uniform vec4 wash,effects; uniform float lamps[12]; uniform vec3 music;uniform vec3 mist,key,rim;uniform float depth,span;
 varying vec4 pigment; varying vec3 pos;varying vec3 norm;
 void main(){
 vec3 n=normalize(norm);
 vec3 q=floor(pos*32.);
 float noise=fract(sin(dot(mod(q,512.),vec3(5.71,7.19,3.54)))*3214.);
 float t=clamp(pos.x/span+.5,0.,1.);
 vec3 light=mix(key,rim,t);
 float bright=.6+.24*n.y+.16*n.z-.1*n.x;
 vec3 c=pigment.rgb*(bright+.36*light+noise*.115);
 if(pigment.a<-.5){
   float signal=lamps[int(-pigment.a-.5)];
   float threshold=fract(-pigment.a+.001)*1.6;
   signal*=smoothstep(threshold,threshold+.09,signal);
   c=pigment.rgb*(.12+1.6*signal)+vec3(.18*signal);
 }else if(pigment.a>2.5){
 float bar=music.z*8.+music.y*4.+sin(music.x*8.+floor(pos.x*10.))*1.4;
 c=pigment.rgb*(.18+.82*step(pigment.a-3.,bar));
 }else if(pigment.a>1.5){
 float seam=step(.024,fract(pos.x*3.))*step(.012,fract(pos.z*.68+floor(pos.x*3.)*.45));
 c*=.64+.27*seam+.2*fract(q.x*.377);
 }else if(pigment.a>.5)c=pigment.rgb*(.94+.16*music.y+.12*music.z);

 else c+=light*.1*max(0.,dot(n,normalize(vec3(-pos.x,.7,1.))));
 if(pigment.a>=0.&&pigment.a<.5)c+=light*.1*music.y*max(0.,n.y+.2);
 if(wash.w>.5 && pigment.a>=0.){
 float band=.5+.5*cos(wash.x*2.-abs(pos.x)*.76-pos.z*.46);
 vec3 gel=mix(gels[0],gels[1],band);
 c*=.53+.25*wash.y;
 c+=gel*wash.y*(.14+.26*band+.08*wash.z);
 if(pigment.a>.5 && pigment.a<1.5)c=mix(c,gel*(.45+.84*band),.75);
 float clock=effects.x;
 if(pigment.a>.5 && pigment.a<1.5){
 float pixel=sin(floor(pos.y*5.)*.46+floor(pos.z)*.77+abs(pos.x)*2.-wash.x*3.);
 c+=gel*effects.z*smoothstep(.35,1.,pixel)*.66;
 }
 if(pos.y<.03||abs(pos.x)>8.3||pos.z<.7){
 vec2 uv=pos.y<.03?pos.xz:(abs(pos.x)>8.3?pos.zy:pos.xy);
 vec2 tiles=uv*1.85+vec2(sin(clock*.42+uv.y*.27),clock*.43);
 float seed=fract(sin(dot(floor(tiles),vec2(13.7,46.3)))*763.);
 float spot=length(fract(tiles)-.25-seed*.5);
 c+=vec3(.99,.88,.69)*effects.y*step(.6,seed)*(1.-smoothstep(.03,.18,spot));
 }
 if(wash.w>1.5){
   if(pigment.a>.5 && pigment.a<1.5)c=vec3(.86,.95,1.)*wash.y;
   else c=mix(c,vec3(dot(c,vec3(.3,.59,.11)))*vec3(.85,.94,1.),.78);
 }
 c*=effects.w;
 }
 float f=length(pos-cameraPosition)/depth;
 c=mix(c,mist,clamp(f*f*.65,0.,.86));
 vec2 p=mod(floor(gl_FragCoord.xy),4.);
 float d=mod(p.x+2.*p.y,4.)*.25+mod(floor(p.x*.5)+2.*floor(p.y*.5),4.)*.0625;
 gl_FragColor=vec4(floor(c*31.+d)/31.,1.);
 }`,
  });
}
function add(g, x, y, z, c, kind = 0, rot = 0) {
  if (g.index) g = g.toNonIndexed();
  g.rotateY(rot);
  g.translate(x, y, z);
  g.computeVertexNormals();
  let a = new Float32Array(g.attributes.position.count * 4);
  const v = [...rgb(c).toArray(), kind];
  for (let i = 0; i < a.length; i += 4) a.set(v, i);
  g.setAttribute("paint", new T.BufferAttribute(a, 4));
  const m = new Float32Array(g.attributes.position.count * 3);
  if (dancer) for (let i = 0; i < m.length; i += 3) m.set(dancer, i);
  g.setAttribute("motion", new T.BufferAttribute(m, 3));
  g.setAttribute(
    "pivot",
    new T.BufferAttribute(new Float32Array(m.length / 3).fill(x), 1),
  );
  pieces.push(g);
}
function box(x, y, z, w, h, d, c = black, k = 0, rot = 0) {
  add(new T.BoxGeometry(w, h, d), x, y, z, c, k, rot);
}
function disc(x, y, z, r, c, k = 0) {
  add(
    new T.CylinderGeometry(r, r, 0.008, 12).rotateX(Math.PI / 2),
    x,
    y,
    z,
    c,
    k,
  );
}
function driver(x, y, z, r, on) {
  const colors = [
    0x090917,
    0x63627b,
    0x181525,
    on ? 0xffbe55 : 0x575576,
    0x252237,
    0x100e1a,
  ];
  [1, 0.925, 0.86, 0.72, 0.4, 0.32].forEach((a, i) =>
    disc(x, y, z + i * 0.009, r * a, colors[i]),
  );
}
function array(x, y, z, scale, n, relay = false) {
  for (let j = 0; j < n; j++) {
    let k = j - (n - 1) / 2,
      curve = Math.max(-k, 0);
    let h = y + k * 0.485 * scale,
      d = z - curve * curve * 0.055 * scale;
    const first = pieces.length;
    box(
      0,
      0,
      -0.4 * scale,
      1.18 * scale,
      0.475 * scale,
      0.82 * scale,
      0x0b0b16,
    );
    box(
      0,
      0,
      0.026 * scale,
      1.11 * scale,
      0.397 * scale,
      0.026 * scale,
      0x333347,
    );
    for (let t of sides)
      disc(t * 0.295 * scale, 0, 0.055 * scale, 0.18 * scale, black);
    box(
      0,
      0,
      0.058 * scale,
      0.094 * scale,
      0.24 * scale,
      0.02,
      cyan,
      -(relay ? 11 : 1) - (x > 0 ? 1 : 0),
    );
    for (let i = first; i < pieces.length; i++)
      pieces[i]
        .rotateX(0.1 + curve * 0.13)
        .rotateY(-Math.sign(x) * 0.28)
        .translate(x, h, d);
  }
}
// Build the bowl in sections so the renderer can cull whole seating blocks.
function venue(r, count) {
  const { w, d, h, span, sy, sz, id } = r;
  const seated = !!r.rise,
    outside = false,
    stage = span * 1.73,
    large = outside;
  const scale = large ? 1.82 : 1;
  box(0, 0.55, sz * 0.5, stage, 1.1, sz);
  box(0, 1.53, 2.22, 3.2, 0.88, 1.12);
  for (const side of sides) {
    box(side * 0.94, 2.01, 2.22, 0.96, 0.095, 1.04, steel);
    for (const [rad, y, color] of [
      [0.35, 2.075, black],
      [0.29, 2.09, side > 0 ? cyan : pink],
      [0.27, 2.1, black],
      [0.084, 2.12, steel],
    ])
      add(
        new T.CylinderGeometry(rad, rad, 0.02, 16),
        side * 0.94,
        y,
        2.25,
        color,
        1,
      );
    for (let i = 0; i < 4; i++)
      box(
        side * (0.65 + i * 0.18),
        2.08,
        1.84,
        0.12,
        0.02,
        0.08,
        i === 1 ? amber : cyan,
        1,
      );
  }
  for (let i = -3; i <= 3; i++) {
    box(i * 0.105, 2.005, 2.22, 0.023, 0.04, 0.68, steel);
    box(i * 0.105, 2.04, 2.04 + 0.14 * Math.sin(i), 0.08, 0.04, 0.065, ivory);
    for (let j = 0; j < 4; j++)
      box(
        i * 0.105,
        2.05,
        2.34 + j * 0.074,
        0.05,
        0.05,
        0.04,
        j === 3 ? amber : cyan,
        1,
      );
  }
  box(0, 1.81, 2.8, stage * 0.31, 0.07, 0.07, theme[1], 1);
  for (let j = -13; j <= 13; j++) {
    let height = (1.74 + 1.31 * Math.cos(j * 0.53) + random(j) * 0.9) * scale;
    box(
      j * span * 0.053,
      2.7 + height / 2,
      0.35,
      span * 0.033,
      height,
      0.3,
      j % 3 ? theme[1] : theme[2],
      1,
    );
  }
  for (let j = -1; j <= 1; j++) {
    box(j * 1.31, 0.67, sz - 0.41, 1.29, 1.34, 1.1);
    box(j * 1.31, 1.27, sz + 0.22, 0.46, 0.057, 0.026, pink, -6);
    driver(j * 1.31, 0.67, sz + 0.16, 0.52, false);
  }
  for (let s of sides) {
    for (let off of [-0.47, 0.47])
      box(
        s * span + off * scale,
        (sy + h * 0.86) / 2,
        sz - 0.4,
        0.054,
        h * 0.86 - sy,
        0.054,
        steel,
      );
    array(s * span, sy, sz, scale, large ? 7 : 5);
    for (let i = 0; i < 9 && !outside; i++) {
      const z = sz + (i * d) / 9;
      box(s * (w / 2 - 0.24), h / 2, z, 0.49, h, 0.5, steel);
      box(s * (w / 2 - 0.53), h * 0.41, z, 0.08, h * 0.64, 0.22, theme[1], 1);
      if (id === "club" && i % 3 === 1)
        box(s * w * 0.385, h / 2, z, 0.5, h, 0.5);
    }
  }
  for (let i = 0; i < 6; i++) {
    let z = sz + (i * d) / 6;
    box(0, h * 0.86, z, outside ? 40 : w, 0.46, 0.39);
    for (let k = -4; k <= 4; k++) {
      let x = k * span * 0.23,
        c = k % 2 ? theme[1] : theme[2];
      box(x, h * 0.86 - 0.46, z, 0.56, 0.52, 0.56);
      disc(x, h * 0.86 - 0.46, z + 0.31, 0.206, c, 1);
      if (!seated && i === 0) {
        const beam = new T.Mesh(
          new T.ConeGeometry(1.48 * scale, h * 0.85, 8),
          new T.MeshBasicMaterial({
            color: c,
            transparent: true,
            opacity: 0.18,
            blending: T.AdditiveBlending,
            depthWrite: false,
          }),
        );
        beam.rotation.z = -k * 0.19;
        beam.position.set(
          x + Math.sin(-k * 0.19) * h * 0.425,
          h * 0.86 - 0.46 - Math.cos(-k * 0.19) * h * 0.425,
          z + 0.43,
        );
        beams.push({ beam, k, x, y: h * 0.86 - 0.46, length: h * 0.425 });
        scene.add(beam);
      }
    }
  }
  for (let i = 0; i < count * (outside ? 860 : 320); i++) {
    const x = (random(i + 47) - 0.5) * w * 0.92,
      z = sz + 1.6 + random(i * 37) * (d - sz - 2);
    if (Math.abs(x) > 1.24) person(x, 1.44 + random(i * 17) * 0.37, z, 0, i);
  }
}
const shirts = [0x342057, 0x222141, 0x82324f, 0x245066, 0x24172d];
function person(x, y, z, base, i) {
  if (!base) {
    add(
      new T.CircleGeometry(0.36, 8).rotateX(-Math.PI / 2).scale(0.77, 1, 1.4),
      x,
      0.008,
      z,
      0x21172c,
    );
    dancer = [0.1 + random(x + z) * 6.28, y, 0];
  }
  if (base) dancer = [-0.1 - random(x * 11 + z) * 6.28, y, z];
  const col = shirts[i % 5];
  add(new T.IcosahedronGeometry(0.137), x, y, z, 0x71434c);
  add(
    new T.IcosahedronGeometry(0.142),
    x,
    y + 0.054,
    z + 0.01,
    i % 3 ? black : 0x492b41,
  );
  if (base) dancer = null;
  add(new T.CylinderGeometry(0.217, 0.146, 0.56, 6), x, y - 0.414, z, col);
  if (base === 0)
    for (let side of sides) {
      dancer[2] = 0;
      box(x + side * 0.093, (y - 0.66) / 2, z, 0.149, y - 0.66, 0.17, black);
      dancer[2] = side;
      box(x + side * 0.241, y - 0.464, z, 0.091, 0.549, 0.117, col);
    }
  dancer = null;
}
// Render the final camera and music state only once per animation frame.
let dirty = false;
window.lightShow = (enabled, dt, attack, energy, hit, fog, state) => {
  if (!rig) return;
  rig(enabled, dt, attack, energy, hit, fog, state);
  for (const { beam } of beams) beam.visible = !enabled;
  dirty = true;
};
window.flushScene = () => {
  if (!dirty || !scene) return;
  renderer.render(scene, camera);
  dirty = false;
};
window.pulse = (time, hit, energy) => {
  rhythm.set(time, hit, energy);
  for (const { beam, k, x, y, length } of beams) {
    const a = -k * 0.19 + Math.sin(time * 1.41 + k) * 0.14 * energy;
    beam.rotation.z = a;
    beam.position.x = x + Math.sin(a) * length;
    beam.position.y = y - Math.cos(a) * length;
    beam.material.opacity = 0.145 + hit * 0.088;
  }
  dirty = true;
};
window.build = (r, mode, count) => {
  if (scene)
    scene.traverse((o) => {
      o.geometry?.dispose();
      o.material?.map?.dispose();
      o.material?.dispose();
    });
  scene = new T.Scene();
  wash.w = 0;
  rig = r.id === "club" ? clubRig(scene, wash, gels, effects) : null;
  pieces = [];
  beams = [];
  theme = themes[r.id];
  scene.background = new T.Color(theme[0]);
  const { w, d, h, id } = r;
  box(0, -0.085, d / 2, w, 0.16, d, 0x34304a, 2);
  {
    box(0, h + 0.1, d / 2, w, 0.19, d, 0x221b36);
    if (!r.auto) {
      for (let s of sides)
        box(s * (w / 2 + 0.1), h / 2, d / 2, 0.18, h, d, 0x382947);
      for (let z of [-0.1, d + 0.1]) box(0, h / 2, z, w, h, 0.18, 0x291e3c);
    }
  }
  venue(r, count);
  // Cull distant sections of the audience outside the camera frustum.
  const chunks = new Map();
  for (const g of pieces) {
    const p = g.attributes.position;
    const key =
      r.h > 4
        ? Math.floor((p.getX(0) * 6) / r.w) +
          ":" +
          Math.floor((p.getZ(0) * 8) / r.d)
        : "room";
    if (!chunks.has(key)) chunks.set(key, []);
    chunks.get(key).push(g);
  }
  const paint = material(r);
  for (const group of chunks.values()) {
    const geometry = mergeGeometries(group);
    geometry.computeBoundingSphere();
    geometry.boundingSphere.radius += 0.7;
    scene.add(new T.Mesh(geometry, paint));
  }
  pieces = null;
};
function resize() {
  let { clientWidth: w, clientHeight: h } = canvas;
  const ratio = Math.min(1, 252 / h, 640 / w);
  renderer.setSize(Math.round(w * ratio), Math.round(h * ratio), false);

  camera.aspect = w / h;
  camera.fov = Math.max(63, Math.min(103, 112 / camera.aspect));
  camera.updateProjectionMatrix();
  if (pose) window.look(...pose);
}
window.look = (x, y, z, yaw, pitch) => {
  pose = [x, y, z, yaw, pitch];
  camera.position.set(x, y, z);
  camera.rotation.set(pitch, -yaw, 0, "YXZ");
  dirty = true;
};
new ResizeObserver(resize).observe(canvas);
resize();

// Remote people are independent of the static NPC batches.
const avatars = new Map();
function avatar(p, role) {
  const body = new T.Group();
  scene.add(body);
  const seed = [...p.id].reduce((n, c) => n + c.charCodeAt(0), 0);
  const col = shirts[seed % shirts.length];
  const cloth = material({ w: 18, d: 27 });
  function part(geometry, x, y, z, color) {
    const keep = pieces;
    pieces = [];
    add(geometry, 0, 0, 0, color);
    const m = new T.Mesh(pieces.pop(), cloth);
    pieces = keep;
    m.position.set(x, y, z);
    body.add(m);
    return m;
  }
  part(new T.IcosahedronGeometry(0.137), 0, 1.64, 0, 0x71434c);
  part(
    new T.IcosahedronGeometry(0.142),
    0,
    1.694,
    0.01,
    seed % 3 ? black : 0x492b41,
  );
  part(new T.CylinderGeometry(0.217, 0.146, 0.56, 6), 0, 1.226, 0, col);
  const arms = [],
    legs = [];
  for (const side of sides) {
    arms.push(
      part(
        new T.BoxGeometry(0.091, 0.549, 0.117).translate(0, -0.274, 0),
        side * 0.241,
        1.45,
        0,
        col,
      ),
    );
    legs.push(
      part(
        new T.BoxGeometry(0.149, 0.98, 0.17).translate(0, -0.49, 0),
        side * 0.093,
        0.98,
        0,
        black,
      ),
    );
  }
  const tag = document.createElement("canvas");
  tag.width = 384;
  tag.height = 64;
  const g = tag.getContext("2d");
  g.fillStyle = "#101329e8";
  g.fillRect(0, 0, 384, 64);
  g.fillStyle = role ? "#ffcd70" : "#73ffe9";
  g.font = "bold 27px monospace";
  g.textAlign = "center";
  g.fillText((role ? role + " • " : "") + p.name, 192, 42, 362);
  const label = new T.Sprite(
    new T.SpriteMaterial({ map: new T.CanvasTexture(tag), depthWrite: false }),
  );
  label.position.y = 2.28;
  label.scale.set(1.7, 0.28, 1);
  body.add(label);
  body.position.set(p.x, 0, p.z);
  return { body, arms, legs, role, p };
}
function discard(a) {
  a.body.removeFromParent();
  a.body.traverse((o) => {
    o.geometry?.dispose();
    o.material?.map?.dispose();
    o.material?.dispose();
  });
}
window.syncPeople = (list, dj, op) => {
  for (const [id, a] of avatars)
    if (!list.some((p) => p.id === id)) {
      discard(a);
      avatars.delete(id);
      dirty = true;
    }
  for (const p of list) {
    const role = p.id === dj ? "DJ" : p.id === op ? "LX" : "";
    let a = avatars.get(p.id);
    if (
      !a ||
      a.role !== role ||
      a.p.name !== p.name ||
      a.body.parent !== scene
    ) {
      if (a) discard(a);
      a = avatar(p, role);
      avatars.set(p.id, a);
    }
    a.p = p;
  }
};
let stride = 0;
window.updateGuests = (dt, hit, energy) => {
  stride += dt;
  for (const { body, arms, legs, p } of avatars.values()) {
    const ease = 1 - Math.exp(-dt * 13);
    const walk = Math.min(
      1,
      Math.hypot(p.x - body.position.x, p.z - body.position.z) * 4,
    );
    body.position.x += ease * (p.x - body.position.x);
    body.position.z += ease * (p.z - body.position.z);
    const angle = -p.yaw - body.rotation.y;
    body.rotation.y += ease * Math.atan2(Math.sin(angle), Math.cos(angle));
    const motion = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    const swing = motion ? Math.sin(stride * 6) : 0;
    const bounce = p.dance && motion ? 0.09 * (swing + 1) + 0.14 * hit : 0;
    body.position.y = p.booth ? 1.1 + bounce * 0.22 : bounce;
    body.rotation.z = p.dance ? swing * 0.13 : 0;
    for (let j = 0; j < 2; j++) {
      arms[j].rotation.z =
        (j ? 1 : -1) * (p.dance ? 2.36 + swing * 0.44 : 0.14);
      arms[j].rotation.x = p.booth ? -1.1 + swing * 0.12 : walk * swing * 0.4;
      legs[j].rotation.x =
        (j ? 1 : -1) *
        (motion ? walk * Math.sin(stride * 10) * 0.59 + bounce : 0);
    }
    dirty = true;
  }
};
