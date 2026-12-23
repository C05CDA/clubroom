import { crowd } from "./crowd.mjs";
import { forest } from "./forest.js";
import { hardware } from "./hardware.js";
let animateHardware;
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
let rig, passingTrain;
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
      clock: { value: 0 },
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

 #ifdef USE_INSTANCING
 attribute vec4 action; attribute vec2 mood;
 uniform float clock;
 #endif
 attribute vec4 paint;
 attribute vec3 motion; attribute float pivot;
 uniform vec3 music;
 varying vec4 pigment; varying vec3 pos; varying vec3 norm;
 void main(){
 pos=(modelMatrix*vec4(position,1.)).xyz;norm=mat3(modelMatrix)*normal;pigment=paint;
 vec3 point=position;
 #ifdef USE_INSTANCING
   float phase=action.x;
   float walk=action.y;
   float dance=action.z;
   float chat=action.w;
   float stride=sin(clock*6.2+phase);
   float breath=sin(clock*2.15+phase);
   float nod=sin(clock*4.4+phase)*smoothstep(.0,.65,breath);
   float weight=smoothstep(.55,1.4,position.y);
   point.y+=abs(stride)*walk*.045+weight*(breath*.012+nod*.023*chat);
   point.x+=weight*(breath*.028+walk*stride*.028);
   if(motion.z!=0.){
     float gesture=.5+.5*sin(clock*3.1+phase+motion.z);
     float lift=chat*smoothstep(-.1,.8,sin(clock*1.1+phase+motion.z))*(.48+.38*gesture);
     float a=motion.z*stride*walk*.48+lift;
     vec2 arm=position.yz-vec2(1.46,0.);
     point.yz+=mat2(cos(a),sin(a),-sin(a),cos(a))*arm-arm;
   }else if(position.y<1.01 && motion.x>0.){
     float a=-sign(position.x)*stride*walk*.42;
     vec2 leg=position.yz-vec2(.99,0.);
     point.yz+=mat2(cos(a),sin(a),-sin(a),cos(a))*leg-leg;
   }
 // Phase varies by person. Feet stay grounded while legs bend and shoulders sway.
 if(motion.x>0.){

   float t=music.x;
   float drive=clamp(music.z*1.35,0.,1.)*dance;
   float hit=dance*music.y*(.56+.42*sin(phase));
   float groove=t*(3.13+step(3.,phase)*1.57)+phase;
   float stepSide=sin(groove)*drive;
   float high=smoothstep(.35,.91,sin(t*.81+phase*4.))*drive;
   float hop=max(0.,sin(groove*2.))*high*.13;
   float weight=clamp(position.y/max(.1,motion.y-.68),0.,1.);
   point.y+=hop-weight*(hit*.14+abs(stepSide)*.067);
   point.x+=weight*(stepSide*.12+hit*.06);
   point.z+=weight*(cos(groove)*.094*drive);
   if(motion.z!=0.){
     float lift=smoothstep(.05,.87,sin(t*1.1+phase*2.+motion.z))*drive;
     float angle=motion.z*mix(.16+lift*2.22+hit*.48+high*.38,2.88,mood.x);
     vec2 local=position.xy-vec2(pivot,motion.y-.19);
     point.xy+=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*local-local;
     // Lift hands forward to keep elbows inside each dancer's space.
     point.x+=sin(angle)*local.y*.53;
     point.z+=local.y*(.52*stepSide+.75*abs(sin(angle)));
   }
 }
 if(motion.x>0.){
   if(mood.y>.5&&motion.z==1.){
    vec2 arm=position.yz-vec2(1.46,0.);
    point=position;
    point.yz+=mat2(.36,.93,-.93,.36)*arm-arm;
   }
   if(motion.z==2.)point=mood.y>.5?position:vec3(0.);
   if(motion.z!=2.){
    point.y+=mood.x*.075;

   }
 }
 point=(instanceMatrix*vec4(point,1.)).xyz;
 pos=point;
 norm=mat3(instanceMatrix)*normal;
 #endif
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
 if((depth<30.||pos.z<21.) && wash.w>.5 && pigment.a>=0.){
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
function sign(text, x, y, z, width, angle = 0, color = "#ffbd74") {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 88;
  const g = c.getContext("2d");
  g.fillStyle = "#151222";
  g.fillRect(0, 0, 512, 88);
  g.fillStyle = color;
  g.textAlign = "center";
  g.font = "bold 60px monospace";
  g.fillText(text, 256, 65, 480);
  const map = new T.CanvasTexture(c);
  map.magFilter = T.NearestFilter;
  const panel = new T.Mesh(
    new T.PlaneGeometry(width, (width * 88) / 512),
    new T.MeshBasicMaterial({ map }),
  );
  panel.position.set(x, y, z);
  panel.rotation.y = angle;
  scene.add(panel);
}
function relay(r) {
  for (const [a, b, c, d] of r.walls)
    box((a + b) / 2, 3.5, (c + d) / 2, b - a, 7, d - c, 0x51384b);
  box(0, 4.7, 21, 3.6, 4.6, 0.28, steel);
  box(0, 3.56, 30.55, 18, 0.25, 18.9, 0x271e30);
  for (const [x, z, width] of [
    [0, 21, 3.6],
    [4.5, 29, 3],
  ]) {
    box(x, 2.9, z, width, 1, 0.28, steel);
    for (const side of sides)
      box(x + side * (width / 2 - 0.04), 1.2, z, 0.08, 2.4, 0.31, amber, 1);
  }
  sign("BAR  /  WC", 0, 2.88, 20.83, 3, -Math.PI);
  sign("01 • FLOOR", 0, 2.88, 21.17, 3);
  sign("WC ←  EXIT", 4.5, 2.88, 28.83, 2.8, Math.PI);
  sign("02 • BAR", 4.5, 2.88, 29.17, 2.8);
  sign("← WC", 1, 2.25, 29.18, 2);
  sign("03 / WC", -1.82, 2.8, 34, 2, Math.PI / 2, "#7fffe9");
  box(-2, 2.94, 34, 0.28, 1.08, 2, steel);
  // Backlit bottle rails and brass bar footrest.
  box(-6.3, 0.54, 25, 1.16, 1.08, 6, 0x814939);
  box(-6.3, 1.12, 25, 1.4, 0.1, 6.1, black);
  for (let i = 0; i < 36; i++)
    box(-5.71, 0.56, 22.07 + i / 6, 0.05, 1, 0.042, black);
  for (const y of [0.23, 1]) box(-5.58, y, 25, 0.07, 0.045, 6, amber, 1);
  sign("RELAY  /  02", -8.87, 2.94, 25, 3.3, Math.PI / 2);
  for (let j = 0; j < 3; j++) {
    const y = 1 + j * 0.56;
    box(-8.66, y, 25, 0.68, 0.08, 5.9, steel);
    box(-8.32, y, 25, 0.04, 0.034, 5.9, amber, 1);
    for (let i = 0; i < 26; i++) {
      const c = [0x52a190, 0xb54949, 0xeb983a, 0x548fb8][(i + j) % 4],
        z = 22.3 + i * 0.21;
      box(-8.57, y + 0.19, z, 0.14, 0.29, 0.12, c);
      box(-8.57, y + 0.38, z, 0.06, 0.12, 0.06, c);
      box(-8.49, y + 0.18, z, 0.01, 0.1, 0.11, ivory);
    }
  }
  for (let i = 0; i < 4; i++) {
    const z = 22.8 + i * 1.45;
    box(8.55, 0.7, z, 0.6, 1.4, 1.4, 0x762441);
    box(7.85, 0.3, z, 1, 0.6, 1.4, 0x982e46);
    box(-6, 2.9, z, 0.04, 1, 0.04);
    box(-6, 2.42, z, 0.4, 0.21, 0.4, amber, 1);
  }
  for (let z = 22; z < 40; z += 2)
    box(0, 3.35, z, 17.9, 0.09, 0.13, z > 29 ? cyan : amber, 1);
  // Coat check, lockers and double entrance doors.
  for (let i = 0; i < 12; i++)
    for (let j = 0; j < 3; j++) {
      const z = 31.25 + i * 0.5;
      box(8, 0.46 + j * 0.88, z, 1.88, 0.84, 0.47, j % 2 ? steel : 0x435972);
      box(7.04, 0.5 + j * 0.88, z, 0.04, 0.1, 0.04, amber, 1);
    }
  sign("LOCKERS", 7, 2.95, 34, 3, -Math.PI / 2);
  for (const side of sides) {
    box(3 + side * 0.82, 1.25, 39.9, 1.6, 2.5, 0.18, steel);
    box(3 + side * 0.82, 1.1, 39.76, 1.4, 0.1, 0.1, amber);
    box(3 + side * 0.82, 1.8, 39.79, 1, 0.65, 0.045, black);
  }
  sign("E X I T", 3, 2.94, 39.8, 2.5, Math.PI, "#74ffb0");
  // Tiled wet room, mirrors, basins, taps and cubicles.
  box(-5.5, 0.006, 34.5, 7, 0.02, 11, 0x62918a);
  for (let i = 0; i < 23; i++)
    box(-5.5, 0.019, 29 + i * 0.5, 7, 0.006, 0.02, steel);
  for (let i = 0; i < 14; i++)
    box(-9 + i * 0.5, 0.019, 34.5, 0.02, 0.006, 11, steel);
  box(-6, 0.85, 29.6, 6, 0.12, 0.8, ivory);
  for (let i = 0; i < 3; i++) {
    const x = -8 + i * 2;
    box(x, 1.82, 29.2, 1.62, 1.32, 0.08, 0x87bdcb);
    box(x, 2.56, 29.28, 1.65, 0.08, 0.06, cyan, 1);
    box(x, 0.94, 29.65, 0.85, 0.07, 0.54, steel);
    box(x, 1.1, 29.34, 0.08, 0.4, 0.08);
    box(x, 1.26, 29.45, 0.08, 0.08, 0.28);
  }
  for (let i = 0; i < 4; i++) {
    const x = -8.12 + i * 1.75;
    box(x, 1.24, 37.8, 1.68, 2, 0.1, 0x34716c);
    box(x + 0.57, 1.2, 37.73, 0.11, 0.11, 0.06, i % 2 ? pink : cyan, 1);
    box(x - 0.86, 1.21, 38.85, 0.06, 2.4, 2.28, steel);
  }
  for (let i = 0; i < 4; i++)
    add(
      new T.TorusGeometry(1.05 + i * 0.38, 0.065, 5, 12),
      0,
      4,
      0.5,
      i % 2 ? amber : cyan,
      1,
    );
  sign("R E L A Y", 0, 4, 0.65, 4.6);
}
function arches(r) {
  for (const { x, y, z, axis, zone, channel } of r.fills) {
    const first = pieces.length;
    const size = zone === "bar" ? 1 : 0.74;
    box(0, 0, 0, 0.68, 1.02, 0.52, black);
    box(0, 0, 0.26, 0.61, 0.93, 0.025, steel);
    driver(0, -0.132, 0.28, 0.25, false);
    box(0, 0.27, 0.29, 0.45, 0.17, 0.04, black);
    box(0, 0.27, 0.316, 0.25, 0.066, 0.015, steel);
    box(0, -0.422, 0.29, 0.165, 0.04, 0.018, cyan, -1 - channel);
    for (let i = first; i < pieces.length; i++)
      pieces[i]
        .scale(size, size, size)
        .rotateX(0.32)
        .rotateY(axis)
        .translate(x, y, z);
    const top = zone === "bar" ? 4.65 : zone === "yard" ? 3 : 3.4;
    box(x, (top + y) / 2, z, 0.085, top - y, 0.085, black);
  }

  // The two rear exits feed the link, then the long bar and yard passage.
  for (const [a, b, c, d] of r.walls) {
    const h = c >= 26 && a <= -24 ? 3.6 : 7;
    box(
      (a + b) / 2,
      h / 2,
      (c + d) / 2,
      b - a,
      h,
      d - c,
      a <= -24 ? 0x834c43 : 0x393746,
    );
  }
  for (const [a, b, c, d] of r.zones.slice(1)) {
    box((a + b) / 2, -0.08, (c + d) / 2, b - a, 0.16, d - c, 0x535164, 2);
    if (a !== -36)
      box((a + b) / 2, 3.54, (c + d) / 2, b - a, 0.18, d - c, black);
  }
  for (const side of sides) {
    const x = 5.5 * side;
    box(x, 4.9, 21, 3, 4.2, 0.3, black);
    sign("103  /  OUT", x, 3.15, 20.8, 2.88, Math.PI);
    sign("THE BOX", x, 3.15, 21.2, 2.88);
    for (const offset of sides)
      box(x + offset * 1.43, 1.4, 21, 0.09, 2.8, 0.4, cyan, 1);
  }
  sign("T H E   B O X", 0, 3.82, 0.48, 5);
  for (let i = 0; i < 15; i++) {
    const x = (i - 7) * 0.91;
    box(
      x,
      3.65,
      0.18,
      0.43,
      3.1 + Math.cos(i * 1.8) * 1.6,
      0.24,
      i % 2 ? pink : cyan,
      1,
    );
  }
  // Triangular suspended lighting frames.
  for (let z = 5; z <= 19; z += 3)
    for (let x = -6; x <= 6; x += 3) {
      const color = x < 0 ? cyan : pink;
      for (let j = 0; j < 3; j++) {
        const t = (j * 2 * Math.PI) / 3;
        box(
          x + 0.64 * Math.sin(t),
          4.96,
          z + 0.64 * Math.cos(t),
          2.22,
          0.066,
          0.066,
          color,
          1,
          t,
        );
      }
      add(new T.SphereGeometry(0.17, 8, 6), x, 4.89, z, ivory, 1);
    }
  box(0, 4.75, 36, 18, 0.27, 20, black);
  sign("THE  103", 0, 3.48, 26.36, 5);
  sign("←  BOX   /   WC  →", 0, 2.32, 26.37, 6);
  sign("LOUNGE", -2.5, 2.95, 45.68, 2.8, Math.PI);
  box(-2.5, 4.73, 46, 3, 4.54, 0.32, steel);
  for (let i = 0; i < 10; i++) {
    const z = 30.7 + i * 1.4;
    box(6.65, 0.56, z, 1.14, 1.12, 1.4, 0x794435);
    box(6.6, 1.14, z, 1.25, 0.1, 1.4, black);
    box(6.04, 0.95, z, 0.06, 0.058, 1.39, amber, 1);
    for (let j = 0; j < 3; j++) {
      box(8.49, 1 + j * 0.56, z, 0.58, 0.06, 1.4, amber, 1);
      for (let k = 0; k < 6; k++) {
        const c = [0x239786, 0xdf8137, 0xa93451][(k + j) % 3];
        box(8.45, 1.18 + j * 0.56, z - 0.55 + 0.22 * k, 0.13, 0.33, 0.13, c);
        box(8.45, 1.38 + j * 0.56, z - 0.55 + 0.22 * k, 0.055, 0.11, 0.055, c);
      }
    }
    box(0, 4.24, z, 11, 0.05, 0.058, i % 2 ? amber : pink, 1);
  }
  sign("BAR   /   103", 8.06, 3.26, 37, 5, -Math.PI / 2);
  for (let i = 0; i < 5; i++) {
    const z = 34 + i * 2;
    box(-8.37, 0.78, z, 0.72, 1.56, 1.98, 0x75314e);
    box(-7.58, 0.29, z, 1.18, 0.58, 1.98, 0x942e47);
    box(-7.95, 1.68, z, 0.07, 0.07, 1.96, pink, 1);
    box(-2.68 + i * 2.35, 0.49, 53, 2.32, 0.98, 2, 0x663963);
    box(-2.68 + i * 2.35, 1.12, 53.7, 2.32, 1.22, 0.45, 0x854f75);
  }
  sign("LOUNGE", 2, 2.67, 53.8, 4, Math.PI);
  for (let j = 0; j < 5; j++)
    box(2, 3.4, 47 + j * 1.25, 12, 0.12, 0.08, amber, 1);
  // Long tiled washroom.
  sign("WC", 8.64, 2.92, 24.5, 2.7, -Math.PI / 2);
  for (let i = 0; i < 7; i++) {
    const x = 11.6 + i * 1.28;
    box(x, 1.28, 22.58, 1.24, 2.32, 0.1, 0x358183);
    box(x + 0.43, 1.13, 22.67, 0.08, 0.1, 0.07, ivory);
    box(x, 0.88, 27.14, 1.26, 0.14, 1.1, ivory);
    box(x, 0.97, 27.04, 0.72, 0.07, 0.58, steel);
    box(x, 1.85, 27.6, 1.15, 1.33, 0.06, 0x92bfd1);
    box(x, 2.57, 27.56, 1.15, 0.06, 0.06, cyan, 1);
    box(x, 1.1, 27.36, 0.06, 0.42, 0.06);
  }
  // Portal frames and open courtyard with picnic tables and a kiosk.
  for (let i = 0; i < 16; i++) {
    const x = -9 - i;
    for (const s of sides)
      box(x, 1.7, 28 + s * 1.71, 0.095, 3.4, 0.08, cyan, 1);
    box(x, 3.35, 28, 0.096, 0.06, 3.5, cyan, 1);
    box(x, 0.014, 28, 0.12, 0.022, 3.5, 0x566fff, 1);
  }
  sign("COURTYARD", -9, 3.96, 28, 4, Math.PI / 2);
  sign("←  103", -24.12, 2.78, 31.9, 3, -Math.PI / 2);
  for (let i = 0; i < 4; i++) {
    const z = 31.8 + i * 4;
    box(-26.5, 0.8, z, 3, 0.14, 0.76, 0xb97941);
    for (const s of sides) {
      box(-26.5, 0.44, z + s * 0.68, 3, 0.094, 0.36, 0x925332);
      box(-26.5 + s, 0.4, z, 0.15, 0.8, 1.58, steel);
    }
    box(-30, 4.1, z, 12, 0.036, 0.036);
    for (let k = 0; k < 11; k++)
      add(new T.SphereGeometry(0.115, 6, 5), -35 + k, 4, z, amber, 1);
  }
  box(-35, 0.55, 36.5, 2, 1.1, 9, 0x5d3537);
  box(-35, 3, 36.5, 2, 0.22, 9, black);
  for (let i = 0; i < 5; i++) {
    const z = 32.4 + i * 2;
    box(-34.2, 1.97, z, 0.12, 2.1, 0.12, black);
    if (i === 4) continue;
    box(-35.55, 1.8, z + 1, 0.32, 0.05, 1.92, amber, 1);
    for (let j = 0; j < 7; j++)
      box(
        -35.5,
        2,
        z + 0.24 + j * 0.24,
        0.12,
        0.34,
        0.12,
        j % 2 ? 0x328c70 : 0xce664b,
      );
  }
  for (let i = 0; i < 11; i++) {
    const z = 32 + i * 1.25;
    box(-24.68, 0.37, z, 0.71, 0.74, 1.22, 0x422933);
    for (let j = 0; j < 4; j++)
      add(
        new T.ConeGeometry(0.32, 1.3 + random(i + j), 5),
        -24.65,
        1.08,
        z - 0.45 + j * 0.28,
        0x267558,
      );
  }
  for (let i = 0; i < 4; i++) {
    const x = -2.7 + i * 2.7;
    box(x, 0.34, 50.7, 1.55, 0.085, 0.79, steel);
    box(x, 0.15, 50.7, 0.3, 0.3, 0.3, black);
    box(x, 0.49, 50.7, 0.135, 0.21, 0.135, amber, 1);
  }
  sign("YARD BAR", -33.94, 2.82, 36.5, 4, Math.PI / 2);
  for (let i = 0; i < 80; i++)
    add(
      new T.SphereGeometry(0.036, 4, 3),
      -36 + random(i) * 12,
      8 + random(i + 33) * 5,
      26 + random(i + 80) * 20,
      ivory,
      1,
    );
}
function bloom() {
  // Three layers of open, pointed petals around the stage.
  for (let layer = 0; layer < 3; layer++) {
    const n = layer === 0 ? 18 : 12;
    for (let i = 0; i < n; i++) {
      const a = ((i + layer * 0.5) * Math.PI * 2) / n;
      const vertices = [];
      for (let j = 0; j <= 16; j++) {
        const t = (j * Math.PI * 2) / 16;
        const radius =
          0.82 + (0.5 - 0.5 * Math.cos(t)) * [4.45, 3.02, 1.66][layer];
        const angle = a + 0.146 * Math.sin(t);
        vertices.push(
          new T.Vector3(
            radius * Math.sin(angle) * (layer === 0 ? 1.52 : 1.15),
            4.13 + radius * Math.cos(angle) * 0.82,
            layer * 0.22 - 0.5 + 0.13 * Math.cos(t),
          ),
        );
      }
      const curve = new T.CatmullRomCurve3(vertices.slice(0, -1), true);
      add(
        new T.TubeGeometry(curve, 24, 0.054, 4, true),
        0,
        0,
        0,
        [0x21ffcc, 0xff558c, 0xffcb61][layer],
        1,
      );
    }
  }
  for (const radius of [0.52, 0.75])
    add(new T.TorusGeometry(radius, 0.07, 5, 32), 0, 4.14, 0.28, 0xffde82, 1);
  for (const side of sides) {
    box(7 * side, 3, 3, 0.24, 6.12, 0.24, black);
    for (let j = 0; j < 7; j++) {
      const x = side * (8 + j * 0.66),
        h = 2.2 + Math.sin(j * 0.52) * 2.1;
      box(x, h / 2, 2, 0.14, h, 0.14, j % 2 ? pink : cyan, 1);
    }
  }
}
function venue(r) {
  const { w, d, h, span, sy, sz, id } = r;
  const seated = !!r.rise,
    outside = false,
    stage = span * 1.73,
    large = outside;
  const scale = large ? 1.82 : 1;
  box(0, 0.55, sz * 0.5, stage, 1.1, sz);
  box(0, 1.53, 2.22, 3.2, 0.88, 1.12);
  for (const s of sides) {
    for (let i = 0; i < 7; i++) {
      const top = ((7 - i) * 1.1) / 7,
        z = 3 + ((i + 0.5) * 2) / 7;
      box(s * 3.35, top / 2, z, 2.12, top, 2 / 7, steel);
      box(s * 3.35, top + 0.008, z + 0.105, 2.08, 0.02, 0.055, cyan, 1);
    }
  }
  animateHardware = hardware(scene);
  box(0, 1.81, 2.8, stage * 0.31, 0.07, 0.07, theme[1], 1);
  if (r.forest) {
    bloom();
  } else if (!r.hall && !r.market && !r.tunnel)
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
    for (let i = 0; i < 9 && !outside && !r.forest && !r.tunnel; i++) {
      const z = sz + (i * d) / 9;
      box(s * (w / 2 - 0.24), h / 2, z, 0.49, h, 0.5, steel);
      box(s * (w / 2 - 0.53), h * 0.41, z, 0.08, h * 0.64, 0.22, theme[1], 1);
    }
  }
  for (let i = 0; i < (r.forest || r.tunnel ? 1 : 6); i++) {
    let z = sz + (i * d) / 6;
    box(0, h * 0.86, z, r.forest ? 14 : w, 0.46, 0.39);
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
}
const shirts = [0x7244bd, 0x292340, 0xe44978, 0x17a7ad, 0xb7dc4a, 0xe6dcec];
const hair = [0x1b1524, 0x65392c, 0xc45c35, 0xf6c783, 0xb595ff, 0x4561c4];
const skin = [0x804d40, 0xb76c4c, 0xe19a64, 0xffc694, 0xf4af97, 0x56352e];
const looks = [
  "01200",
  "14021",
  "23333",
  "30145",
  "45504",
  "52052",
  "12314",
  "32421",
  "24105",
  "51030",
  "33543",
  "40252",
  "10022",
  "05434",
  "31151",
  "23213",
  "43125",
  "54304",
];
function silhouette(code) {
  const [s, h, t, c, style] = Array.from(code, Number),
    dye = hair[t],
    col = shirts[c];
  const y = 1.65;
  add(new T.IcosahedronGeometry(0.143), 0, y, 0, skin[s]);
  add(new T.IcosahedronGeometry(0.153), 0, y + 0.061, 0.024, dye);
  if (h === 1 || h === 4)
    box(0, 1.58, 0.1, 0.325, h === 4 ? 0.54 : 0.27, 0.15, dye);
  if (h === 2)
    add(new T.CylinderGeometry(0.076, 0.04, 0.39, 6), 0, 1.55, 0.18, dye);
  if (h === 5 || h === 3)
    for (const side of sides)
      add(
        new T.IcosahedronGeometry(h === 3 ? 0.145 : 0.084),
        side * 0.12,
        h === 3 ? 1.69 : 1.8,
        0.05,
        dye,
      );
  if (h === 3) add(new T.IcosahedronGeometry(0.184), 0, 1.75, 0, dye);
  for (const side of sides)
    box(0.052 * side, 1.652, -0.126, 0.034, 0.025, 0.02, black);
  const wide = style === 2;
  add(
    new T.CylinderGeometry(
      wide ? 0.25 : 0.214,
      style === 4 ? 0.115 : wide ? 0.2 : 0.15,
      0.555,
      7,
    ),
    0,
    1.229,
    0,
    col,
  );
  if (style === 1)
    add(new T.CylinderGeometry(0.14, 0.258, 0.36, 7), 0, 0.985, 0, col);
  if (style === 5) box(0, 1.26, -0.161, 0.11, 0.44, 0.038, ivory);
  if (style === 4) box(0, 1.01, 0, 0.254, 0.067, 0.25, skin[s]);
  box(0, 1.413, -0.192, 0.077, 0.037, 0.02, style === 2 ? pink : cyan);
  return style === 3 ? skin[s] : col;
}
function person(i) {
  add(
    new T.CircleGeometry(0.36, 8).rotateX(-Math.PI / 2).scale(0.77, 1, 1.4),
    0,
    0.008,
    0,
    0x21172c,
  );
  dancer = [1, 1.65, 0];
  const col = silhouette(looks[i]);
  for (const side of sides) {
    dancer[2] = 0;
    box(side * 0.093, 0.495, 0, 0.149, 0.99, 0.17, black);
    dancer[2] = side;
    box(side * 0.241, 1.186, 0, 0.091, 0.549, 0.117, col);
  }
  dancer[2] = 2;
  add(
    new T.CylinderGeometry(0.065, 0.05, 0.17, 7),
    0.26,
    1.3,
    -0.52,
    liquids[1 + (i % 3)],
    1,
  );
  dancer = null;
}
// One instanced draw per shirt colour, including the contact shadows.
let updateCrowd = () => {};
const still = matchMedia("(prefers-reduced-motion: reduce)");
function buildCrowd(r, count, paint) {
  const service = staff(r);
  const world = crowd(r, count),
    batches = [];
  window.nightCrowd = world;
  const marker = new T.Mesh(
    new T.OctahedronGeometry(0.15),
    new T.MeshBasicMaterial({ color: 0xffcf56 }),
  );
  marker.scale.y = 1.6;
  scene.add(marker);
  const model = new T.Object3D();
  for (let i = 0; i < looks.length; i++) {
    const group = world.people.filter((p) => p.i % looks.length === i);
    if (!group.length) continue;
    pieces = [];
    person(i);
    const geom = mergeGeometries(pieces);
    const action = new T.InstancedBufferAttribute(
      new Float32Array(group.length * 4),
      4,
    );
    geom.setAttribute("action", action);
    const mood = new T.InstancedBufferAttribute(
      new Float32Array(group.length * 2),
      2,
    );
    geom.setAttribute("mood", mood);
    const mesh = new T.InstancedMesh(geom, paint, group.length);
    mesh.frustumCulled = false;
    scene.add(mesh);
    batches.push({ mesh, group, action, mood });
  }
  let last = -Infinity;
  updateCrowd = () => {
    const time = window.lxTime?.() ?? performance.now() / 1000;
    if (time - last < 1 / 45 && time >= last) return;
    const snap = time < last || time - last > 0.5;
    const ease = snap ? 1 : 1 - Math.exp(-12 * (time - last));
    const deltaTime = Math.min(0.45, Math.max(0, time - last));
    last = time;
    const blockers = [
      window.localPose?.() ?? camera.position,
      ...Array.from(avatars.values(), (a) => a.p),
    ];
    const night = window.activities?.snapshot();
    const visits = night
      ? [...Object.values(night.offers), ...Object.values(night.quests)].filter(
          (v) => v.npc != null,
        )
      : [];
    const attending = world.update(still.matches ? 0 : time, blockers, visits);
    const id = blockers[0].id;
    const visit = night?.offers[id] || night?.quests[id];
    const npc =
      visit?.npc < 0
        ? window.floorCast[-1 - visit.npc]
        : world.people[visit?.npc];
    marker.visible = !!npc;
    marker.material.color.setHex(visit?.chat ? 0x74ffed : 0xffcf56);
    if (npc)
      marker.position.set(
        npc.x,
        2.25 + (still.matches ? 0 : 0.08 * Math.sin(time * 3)),
        npc.z,
      );
    service(time, attending, blockers, deltaTime);
    dirty = true;
    paint.uniforms.clock.value = still.matches ? 0 : time;
    for (const { mesh, group, action, mood } of batches) {
      group.forEach((p, j) => {
        const pose = (p.pose ??= {
          x: p.x,
          z: p.z,
          yaw: p.yaw,
          dance: 0,
          chat: 0,
        });
        const delta = p.yaw - pose.yaw;
        pose.yaw += ease * Math.atan2(Math.sin(delta), Math.cos(delta));
        pose.x += (p.x - pose.x) * ease;
        pose.z += (p.z - pose.z) * ease;
        pose.dance += (+(p.activity === "dance") - pose.dance) * ease;
        const speaking =
          p.activity === "talk" &&
          Math.sin(time * 0.91 + (p.i >> 1)) * p.side > 0;
        pose.chat +=
          ((speaking
            ? 1
            : p.activity === "bar" || p.activity === "talk"
              ? 0.32
              : 0) -
            pose.chat) *
          ease;
        action.setXYZW(
          j,
          0.1 + random(p.i + 13) * 6.28,
          still.matches ? 0 : p.walk,
          pose.dance,
          pose.chat,
        );
        const age = time - window.dropTime - random(p.i + 38) * 0.43;
        const reacts =
          !still.matches &&
          p.activity === "dance" &&
          random(p.i + Math.floor(window.dropTime || 0)) < 0.2;
        mood.setXY(
          j,
          reacts && age > 0 && age < 1.6 ? Math.sin((age * Math.PI) / 1.6) : 0,
          p.drink,
        );
        const cameraDist = Math.hypot(
          camera.position.x - pose.x,
          camera.position.z - pose.z,
        );
        const behind =
          follow &&
          cameraDist < 2.8 &&
          Math.abs(
            (pose.x - camera.position.x) * Math.cos(camera.rotation.y) -
              (pose.z - camera.position.z) * Math.sin(camera.rotation.y),
          ) < 0.48;
        model.position.set(
          pose.x,
          p.sitting || p.activity === "away" || cameraDist < 0.5 || behind
            ? -100
            : 0,
          pose.z,
        );
        model.rotation.y = pose.yaw;
        model.scale.set(1, 0.9 + random(p.i + 5) * 0.2, 1);
        model.updateMatrix();
        mesh.setMatrixAt(j, model.matrix);
      });
      mood.needsUpdate =
        action.needsUpdate =
        mesh.instanceMatrix.needsUpdate =
          true;
    }
    dirty = true;
  };
  updateCrowd();
}
// Render the final camera and music state only once per animation frame.
let dirty = false;
window.lightShow = (enabled, dt, attack, energy, hit, fog, state) => {
  if (!rig) return;
  rig(enabled, dt, attack, energy, hit, fog, state);
  for (const { beam } of beams) beam.visible = !enabled || !!state?.staticView;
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
      if (o.isInstancedMesh) o.dispose();
      o.geometry?.dispose();
      o.material?.map?.dispose();
      o.material?.dispose();
    });
  scene = new T.Scene();
  camera.clear();
  scene.add(camera);
  handCup = new T.Mesh(
    new T.CylinderGeometry(0.063, 0.046, 0.16, 7),
    new T.MeshBasicMaterial(),
  );
  const rim = new T.Mesh(
    new T.TorusGeometry(0.062, 0.005, 5, 8),
    new T.MeshBasicMaterial({ color: ivory }),
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.08;
  handCup.add(rim);
  handCup.visible = false;
  camera.add(handCup);
  wash.w = 0;
  rig = r.id === "club" ? clubRig(scene, wash, gels, effects, r.forest) : null;
  pieces = [];
  beams = [];
  theme = r.tunnel
    ? [0x13182c, 0xff6226, 0x3650ac]
    : r.market
      ? [0x282543, 0x35feda, 0xff5084]
      : r.forest
        ? [0x392952, 0x24ffcf, 0xff448e]
        : themes[r.id];
  scene.background = new T.Color(theme[0]);
  const { w, d, h, id } = r;
  passingTrain = null;
  if (r.tunnel) underpass(r);
  else if (r.forest) forest(scene, r, rhythm, wash, gels);
  else {
    box(0, -0.085, d / 2, w, 0.16, d, 0x34304a, 2);
    {
      box(0, h + 0.1, d / 2, w, 0.19, d, 0x221b36);
      if (!r.auto) {
        if (!r.arches)
          for (let s of sides)
            box(s * (w / 2 + 0.1), h / 2, d / 2, 0.18, h, d, 0x382947);
        for (let z of [-0.1, d + 0.1]) box(0, h / 2, z, w, h, 0.18, 0x291e3c);
      }
    }
  }
  for (const [a, b] of r.columns) box(a, h / 2, b, 0.5, h, 0.5);
  window.roomSeats = r.chairs;
  if (r.market) nightmart(r);
  else if (!r.hall && !r.forest && !r.tunnel) {
    for (const s of sides) {
      box(s * 0.58, 1.34, 26.94, 1.13, 2.68, 0.09, steel);
      box(s * 0.13, 1.25, 26.86, 0.04, 0.45, 0.05, ivory);
    }
    sign("EXIT", 0, 2.95, 26.8, 1.8, Math.PI, "#70ffbf");
    box(-6.9, 0.55, 22.75, 0.8, 1.1, 5.5, 0x492459);
    box(-6.95, 1.12, 22.75, 1, 0.09, 5.6, steel);
    box(-6.46, 0.92, 22.75, 0.04, 0.06, 5.5, cyan, 1);
    sign("PULSE  /  BAR", -8.76, 2.7, 22.75, 3, Math.PI / 2);
    for (let j = 0; j < 23; j++)
      box(
        -8.64,
        1.42,
        20.3 + j * 0.22,
        0.12,
        0.43,
        0.117,
        j % 2 ? pink : cyan,
        1,
      );
    box(-8.65, 1.18, 22.75, 0.64, 0.08, 5.3, steel);
    box(7.7, 0.25, 23, 1.22, 0.5, 6, 0x752c5e);
    box(8.35, 0.61, 23, 0.32, 1.22, 6, 0x752c5e);
    box(8.15, 1.21, 23, 0.06, 0.034, 6, pink, 1);
  }
  if (r.arches) arches(r);
  else if (r.hall) relay(r);
  venue(r.forest ? { ...r, w: 16, d: 21 } : r.hall ? { ...r, d: r.hall } : r);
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
  buildCrowd(r, count, paint);
  pieces = null;
};
function resize() {
  let { clientWidth: w, clientHeight: h } = canvas;
  const focus = window.rackView && window.rackView !== "Crowd";
  const ratio = focus
    ? Math.min(1, 480 / h, 1024 / w)
    : Math.min(1, 252 / h, 640 / w);
  renderer.setSize(Math.round(w * ratio), Math.round(h * ratio), false);

  camera.aspect = w / h;
  camera.fov = focus
    ? window.rackView === "All"
      ? Math.max(63, (Math.atan(1.12 / camera.aspect) * 360) / Math.PI)
      : Math.max(60, (Math.atan(0.46 / camera.aspect) * 360) / Math.PI)
    : Math.max(63, Math.min(103, 112 / camera.aspect));
  camera.updateProjectionMatrix();
  if (pose) window.look(...pose);
}
let follow = false,
  localAvatar,
  handCup;
window.look = (x, y, z, yaw, pitch) => {
  pose = [x, y, z, yaw, pitch];
  follow = false;
  camera.position.set(x, y, z);
  if (window.thirdPerson && !window.rackView && window.social?.seat >= 0) {
    const chair = window.roomSeats[window.social.seat];
    follow = true;
    const angle = chair.yaw + 0.32 * Math.sin(yaw - chair.yaw);
    camera.position.set(
      x + 2 * Math.sin(angle),
      y + 0.51,
      z - 2 * Math.cos(angle),
    );
    yaw = angle + Math.PI;
    pitch = -0.46;
  } else if (window.thirdPerson && !window.rackView) {
    let length = 0;
    for (let d = 0.1; d <= 3.35; d += 0.1) {
      if (!window.cameraSpace(x - d * Math.sin(yaw), z + d * Math.cos(yaw)))
        break;
      length = d;
    }
    if (length > 0.68) {
      follow = true;
      camera.position.set(
        x - length * Math.sin(yaw),
        y + 0.32 + length * 0.16,
        z + length * Math.cos(yaw),
      );
      pitch = Math.max(
        -1.15,
        Math.min(0.5, pitch - Math.atan2(0.82 + length * 0.16, length)),
      );
    }
  }
  camera.rotation.set(pitch, -yaw, 0, "YXZ");
  dirty = true;
};
let vibration = 0;
window.cameraFX = (pressure, time) => {
  const held = window.social;
  const visible = !follow && !window.rackView && !!held.drink;
  if (handCup.visible !== visible) dirty = true;
  handCup.visible = visible;
  if (visible) {
    const age = time - held.sip;
    const sip =
      held.sip && age >= 0 && age < 1 && !still.matches
        ? Math.sin(age * Math.PI)
        : 0;
    const half = Math.tan((camera.fov * Math.PI) / 360) * 0.55;
    handCup.material.color.setHex(liquids[held.drink]);
    handCup.position.set(
      half * camera.aspect * (0.55 - 0.5 * sip),
      half * (-0.71 + 0.21 * sip),
      -0.55 + 0.29 * sip,
    );
    handCup.rotation.x = 0.09 + 0.91 * sip;
    dirty = true;
  }
  const next = pressure * 0.009 * Math.sin(time * 109);
  if (next || vibration) {
    camera.rotation.z = next;
    dirty = true;
  }
  vibration = next;
};
window.resizeBooth = resize;
new ResizeObserver(resize).observe(canvas);
resize();

// Remote people are independent of the static NPC batches.
const avatars = new Map();
function avatar(p, role) {
  const body = new T.Group();
  scene.add(body);
  const code = p.outfit || looks[0];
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
  const keep = pieces;
  pieces = [];
  const col = silhouette(code);
  body.add(new T.Mesh(mergeGeometries(pieces), cloth));
  pieces = keep;
  const cup = part(
    new T.CylinderGeometry(0.07, 0.05, 0.18, 7),
    0.24,
    1.24,
    -0.5,
    ivory,
  );
  cup.visible = false;
  const shins = [];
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
        new T.BoxGeometry(0.149, 0.49, 0.17).translate(0, -0.245, 0),
        side * 0.093,
        0.98,
        0,
        black,
      ),
    );
    const shin = part(
      new T.BoxGeometry(0.149, 0.49, 0.17).translate(0, -0.245, 0),
      0,
      -0.49,
      0,
      black,
    );
    legs.at(-1).add(shin);
    shins.push(shin);
  }
  const actor = { body, arms, legs, shins, cup, role, p };
  body.position.set(p.x, 0, p.z);
  if (!p.name) return actor;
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
  if (p.reaction) {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d");
    g.font = "92px sans-serif";
    g.textAlign = "center";
    g.fillText(p.reaction, 64, 100);
    const icon = new T.Sprite(
      new T.SpriteMaterial({ map: new T.CanvasTexture(c), depthWrite: false }),
    );
    icon.position.y = 2.82;
    icon.scale.setScalar(0.68);
    body.add(icon);
  }
  return actor;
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
    const job = window.activities?.job(p.id);
    const role = job
      ? job.k === "door"
        ? "Door"
        : "Bar"
      : p.assigned
        ? "DJ " + p.assigned
        : p.id === op
          ? "LX"
          : p.id === dj
            ? "Host"
            : "";
    let a = avatars.get(p.id);
    if (
      !a ||
      a.role !== role ||
      a.p.name !== p.name ||
      a.p.outfit !== p.outfit ||
      a.p.reaction !== p.reaction ||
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
  updateCrowd();
  passingTrain?.(window.lxTime());
  const equipment = camera.position.z < 6 && window.mixerState?.();
  if (equipment && camera.position.z < 6) {
    animateHardware(equipment, dt);
    dirty = true;
  }
  if (follow && window.localPose) {
    const p = { ...window.localPose(), name: "" };
    if (
      !localAvatar ||
      localAvatar.p.outfit !== p.outfit ||
      localAvatar.body.parent !== scene
    ) {
      if (localAvatar) discard(localAvatar);
      localAvatar = avatar(p, "");
    }
    localAvatar.p = p;
  } else if (localAvatar) localAvatar.body.visible = false;
  const cast = [...avatars.values()];
  if (follow && localAvatar) cast.push(localAvatar);
  for (const actor of cast) {
    const { body, arms, legs } = actor;
    const p = window.activities?.worker(actor.p) ?? actor.p;
    body.visible =
      !(window.rackView && (p.booth || p.watching)) &&
      Math.hypot(camera.position.x - p.x, camera.position.z - p.z) > 0.52;
    const ease = 1 - Math.exp(-dt * 13);
    const walk = Math.min(
      1,
      Math.hypot(p.x - body.position.x, p.z - body.position.z) * 4,
    );
    body.position.x += ease * (p.x - body.position.x);
    body.position.z += ease * (p.z - body.position.z);
    const angle =
      -(p.seat >= 0 ? (window.roomSeats[p.seat]?.yaw ?? p.yaw) : p.yaw) -
      body.rotation.y;
    body.rotation.y += ease * Math.atan2(Math.sin(angle), Math.cos(angle));
    const motion = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    const swing = motion ? Math.sin(stride * 6) : 0;
    const bounce = p.dance && motion ? 0.09 * (swing + 1) + 0.14 * hit : 0;
    body.position.y =
      p.booth || p.watching
        ? 1.1 + bounce * 0.22
        : window.stageHeight(body.position.x, body.position.z) + bounce;
    body.rotation.z = p.dance ? swing * 0.13 : 0;
    for (let j = 0; j < 2; j++) {
      arms[j].rotation.z =
        (j ? 1 : -1) * (p.dance ? 2.36 + swing * 0.44 : 0.14);
      arms[j].rotation.x = p.booth ? -1.1 + swing * 0.12 : walk * swing * 0.4;
      legs[j].rotation.x =
        (j ? 1 : -1) *
        (motion ? walk * Math.sin(stride * 10) * 0.59 + bounce : 0);
    }
    if (p.dance && p.style === "shuffle") {
      body.rotation.z = swing * 0.22;
      for (let j = 0; j < 2; j++) {
        legs[j].rotation.x = (j ? 1 : -1) * swing * 0.72;
        arms[j].rotation.z = (j ? 1 : -1) * 0.86;
        arms[j].rotation.x = -0.48 + (j ? -1 : 1) * swing * 0.48;
      }
    }
    if (p.dance && p.style === "pump") {
      arms[0].rotation.z = -0.42;
      arms[1].rotation.z = 2.8 + swing * 0.32;
      arms[1].rotation.x = swing * 0.74;
      body.rotation.x = 0.18 * swing;
    } else body.rotation.x = 0;
    if (p.reaction === "👋") {
      arms[1].rotation.z = 2.57 + (motion ? 0.48 * Math.sin(stride * 14) : 0);
      arms[1].rotation.x = 0;
    } else if (p.reaction)
      for (let j = 0; j < 2; j++)
        arms[j].rotation.z =
          (j ? 1 : -1) * (p.reaction === "❤️" ? 3.42 : 2.6 + swing * 0.28);
    if (p !== actor.p) arms[0].rotation.x = 1 + 0.22 * swing;
    if (p.seat >= 0) seatPose(actor);
    else for (const shin of actor.shins) shin.rotation.x = 0;
    carry(actor, p.drink, window.lxTime() - p.sip);
    dirty = true;
  }
};
function seatPose(a) {
  a.body.position.y = -0.46;
  for (let i = 0; i < 2; i++) {
    a.legs[i].rotation.x = Math.PI / 2;
    a.shins[i].rotation.x = -Math.PI / 2;
    a.arms[i].rotation.x = 0.65;
  }
}
const liquids = [0, 0x64eefa, 0xffb335, 0xff5884];
function carry(a, drink, age) {
  const { cup, arms } = a;
  cup.visible = !!drink;
  if (!drink) return;
  const sip =
    age >= 0 && age < 1 && !still.matches ? Math.sin(age * Math.PI) : 0;
  arms[1].rotation.set(1.2 + 0.65 * sip, 0, 0.08);
  cup.position.set(0.26 - sip * 0.14, 1.3 + 0.34 * sip, -0.53 + 0.27 * sip);
  cup.rotation.x = sip * 0.8;
  if (a.color !== drink) {
    a.color = drink;
    const paint = cup.geometry.attributes.paint,
      c = rgb(liquids[drink]);
    for (let i = 0; i < paint.count; i++) paint.setXYZW(i, c.x, c.y, c.z, 1);
    paint.needsUpdate = true;
  }
}
window.previewLook = (outfit) => {
  const preview = new T.Scene(),
    lens = new T.OrthographicCamera(
      -1.08 * camera.aspect,
      1.08 * camera.aspect,
      1.08,
      -1.08,
      0.1,
      10,
    );
  const actor = avatar({ x: 0, z: 0, outfit }, "");
  preview.add(actor.body);
  actor.body.rotation.y = Math.PI - 0.32;
  actor.arms[0].rotation.z = -0.16;
  actor.arms[1].rotation.z = 0.16;
  actor.body.traverse((o) => {
    if (o.material) o.material.uniforms.wash.value = new T.Vector4();
  });
  preview.background = new T.Color(0x30264b);
  lens.position.set(0, 0.96, 4);
  renderer.render(preview, lens);
  const out = document.getElementById("portrait"),
    w = (canvas.height * out.width) / out.height;
  out
    .getContext("2d")
    .drawImage(
      canvas,
      (canvas.width - w) / 2,
      0,
      w,
      canvas.height,
      0,
      0,
      out.width,
      out.height,
    );
  discard(actor);
  dirty = true;
};

// Assign a section of the rail to each bartender so the large bar can
// serve several people at once. Visitors take priority over ambient orders.
function staff(r) {
  const crew = [];
  for (const bar of r.bars) {
    const n = Math.ceil((bar.to - bar.from) / 5);
    for (let i = 0; i < n; i++) {
      const width = (bar.to - bar.from) / n,
        center = bar.from + (i + 0.5) * width;
      const a = avatar(
        { x: bar.staff, z: center, outfit: ["32115", "15035", "00215"][i % 3] },
        "",
      );
      const apron = new T.Mesh(
        new T.BoxGeometry(0.31, 0.43, 0.032),
        new T.MeshBasicMaterial({ color: 0x31304c }),
      );
      apron.position.set(0, 1.14, -0.181);
      a.body.add(apron);
      const pin = new T.Mesh(
        new T.BoxGeometry(0.104, 0.047, 0.03),
        new T.MeshBasicMaterial({ color: 0x72ffde }),
      );
      pin.position.set(0.085, 1.32, -0.21);
      a.body.add(pin);
      a.body.rotation.y = (bar.side * Math.PI) / 2;
      crew.push({ a, bar, center, width, i, n });
    }
  }
  const [ex, ez] = r.exit;
  const guard = avatar(
    { x: ex + (r.arches ? 1.4 : -1.6), z: ez - 0.65, outfit: "20342" },
    "",
  );
  const mika = avatar(
    {
      x: ex + (r.arches ? 2 : 1.55),
      z: ez - (r.arches ? 1.35 : 1.2),
      name: "Mika · ?",
      outfit: "15232",
    },
    "",
  );
  const sol = avatar(
    { x: -2.7, z: 6.4, name: "Sol · Cable", outfit: "33214" },
    "",
  );
  const phone = new T.Mesh(
    new T.BoxGeometry(0.21, 0.36, 0.055),
    new T.MeshBasicMaterial({ color: 0x74ffec }),
  );
  phone.position.set(2.6, 0.6, 10);
  scene.add(phone);
  const clients = r.bars.map((b) =>
    avatar(
      { x: b.counter - b.side * 0.85, z: b.from + 0.48, outfit: "13245" },
      "",
    ),
  );
  const line = [0, 1, 2].map((i) =>
    avatar(
      {
        x: ex + (r.arches ? 0.9 + i * 0.83 : 0),
        z: ez - (r.arches ? 0 : 0.45 + i * 0.79),
        outfit: ["33102", "20315", "05312"][i],
      },
      "",
    ),
  );
  const arrivals = [0, 1, 2, 3].map((i) =>
    avatar(
      {
        x: (i % 2 ? 1 : -1) * 4.7,
        z: 9 + Math.floor(i / 2) * 3,
        outfit: ["33102", "20315", "05312", "12542"][i],
      },
      "",
    ),
  );
  const crewBadge = new T.Mesh(
    new T.BoxGeometry(0.27, 0.064, 0.03),
    new T.MeshBasicMaterial({ color: 0xbaff57 }),
  );
  crewBadge.position.set(0, 1.31, -0.202);
  guard.body.add(crewBadge);
  // Negative IDs keep fixed cast members independent of the crowd slider.
  const cast = [
    mika,
    sol,
    guard,
    ...clients,
    ...line,
    ...arrivals,
    ...crew.map((c) => c.a),
  ];
  window.floorCast = cast.map(({ body }, i) => ({
    i: -1 - i,
    name:
      ["Mika", "Sol", "Door staff"][i] ??
      (i >= cast.length - crew.length ? "Bartender" : null),
    bar: i >= cast.length - crew.length,
    get x() {
      return body.position.x;
    },
    get z() {
      return body.position.z;
    },
    get activity() {
      return body.visible ? "staff" : "away";
    },
  }));
  const seated = new Map();
  return (now, people, players, dt) => {
    const clock = still.matches ? 0 : now;
    const night = window.activities?.snapshot();
    const favor = night?.quests[window.localPose?.().id];
    sol.body.visible = favor?.kind === 1 && !favor.done;
    phone.visible = favor?.kind === 0 && !favor.done;
    phone.rotation.y = clock * 2;
    phone.position.y = 0.6 + 0.12 * Math.sin(clock * 3);
    mika.arms[1].rotation.x = 1.9 + 0.32 * Math.sin(clock * 2);
    guard.body.visible = !night?.jobs.door;
    line.forEach(({ body, arms }, i) => {
      body.visible = !!night?.jobs.door;
      body.rotation.y = r.arches ? Math.PI / 2 : Math.PI;
      arms[0].rotation.x = 0.55 + 0.23 * Math.sin(clock + i);
    });
    arrivals.forEach(({ body, arms }, i) => {
      body.visible = i < (night?.arrivals.length || 0);
      body.position.y = 0.05 * Math.sin(clock * 6 + i);
      body.rotation.z = 0.09 * Math.cos(clock * 3 + i);
      arms[0].rotation.x = 1.8 + 0.55 * Math.sin(clock * 4 + i);
    });
    clients.forEach(({ body, arms }, i) => {
      const job = night?.jobs[i];
      body.visible = !!job && !job.customer;
      body.rotation.y = (-r.bars[i].side * Math.PI) / 2;
      arms[0].rotation.x = 0.85 + 0.25 * Math.sin(clock * 2);
    });
    guard.body.rotation.y =
      (r.arches ? -Math.PI / 2 : 0) + 0.38 * Math.sin(clock * 0.53);
    guard.arms[0].rotation.x = 0.38 + 0.2 * Math.sin(clock * 0.92);
    guard.arms[1].rotation.x =
      0.65 + 0.64 * Math.max(0, Math.sin(clock * 0.47));
    const taken = new Set(players.map((p) => p.seat));
    const occupied = (window.npcSeats = new Set());
    const visitors = players.filter((p) => p.order > 0 && now - p.order < 3.2);
    for (const p of people) {
      p.sitting = false;
      if (p.activity === "bar" && p.serviceAge < 3)
        visitors.push({
          ...p,
          serving: 1 + (p.i % 3),
          order: now - p.serviceAge,
        });
      if (
        p.activity !== "rest" ||
        p.chair < 0 ||
        p.chair === Math.floor(r.chairs.length / 2) ||
        taken.has(p.chair) ||
        occupied.has(p.chair)
      )
        continue;
      const seat = r.chairs[p.chair];
      if (Math.hypot(p.x - seat.frontX, p.z - seat.frontZ) > 1.1) continue;
      occupied.add(p.chair);
      p.sitting = true;
      let actor = seated.get(p.chair);
      if (!actor) {
        actor = avatar(
          { x: seat.x, z: seat.z, outfit: looks[p.i % looks.length] },
          "",
        );
        seated.set(p.chair, actor);
      }
      seatPose(actor);
      actor.body.rotation.y = -seat.yaw + 0.1 * Math.sin(clock + p.i);
      actor.body.rotation.x = -0.09 + 0.04 * Math.sin(clock * 1.7 + p.i);
    }
    for (const [id, a] of seated)
      if (!occupied.has(id)) {
        discard(a);
        seated.delete(id);
      }
    for (const { a, bar: b, center, width, i, n } of crew) {
      a.body.visible = !(i === 0 && night?.jobs[r.bars.indexOf(b)]);
      const order = visitors.find(
        (p) =>
          Math.abs(p.x - b.counter) < 2 &&
          p.z >= center - width / 2 - (i ? 0 : 0.65) &&
          p.z < center + width / 2 + (i === n - 1 ? 0.65 : 0),
      );
      const age = order ? now - order.order : 0;
      const target = order
        ? T.MathUtils.clamp(
            order.z,
            center - width / 2 + 0.28,
            center + width / 2 - 0.28,
          )
        : center + 0.42 * Math.sin(clock * 0.46 + i);
      const diff = target - a.body.position.z;
      a.body.position.z += T.MathUtils.clamp(diff, -dt * 1.7, dt * 1.7);
      for (let j = 0; j < 2; j++) {
        a.legs[j].rotation.x =
          Math.min(1, Math.abs(diff) * 5) *
          Math.sin(clock * 8 + j * Math.PI) *
          0.38;
        a.arms[j].rotation.x = 0.8 + 0.23 * Math.sin(clock * 3 + j * 2);
      }
      carry(a, order && age > 1 ? order.serving || 1 : 0, 2);
      if (order && age > 1) {
        const hand = T.MathUtils.smoothstep(age, 1.4, 2.7);
        // Lean towards the customer, then slide the cup along the countertop.
        a.body.rotation.order = "YXZ";
        a.body.rotation.x = -0.2 * hand;
        a.cup.rotation.x = -a.body.rotation.x;
        a.cup.position
          .set(0.2, 1.3, -0.52 - hand * (Math.abs(b.staff - b.counter) - 0.46))
          .applyAxisAngle(new T.Vector3(1, 0, 0), -a.body.rotation.x);
        a.arms[1].rotation.x = 1.3 + 0.39 * hand;
      } else a.body.rotation.x = 0;
    }
  };
}

// A cleared centre bay surrounded by retail shelving and cold cases.
function nightmart(r) {
  const mint = 0x44ffd6,
    lemon = 0xffd534,
    red = 0xef354f,
    navy = 0x192138;
  const palette = [red, lemon, 0x49c7fa, 0xb562de, 0xff8630, 0x62da81, ivory];
  const board = (text, x, y, z, w, ang = 0) =>
    sign(text, x, y, z, w, ang, "#ffe244");
  box(0, 3.8, 0.26, 16, 1.42, 0.25, red);
  board("N I G H T M A R T", 0, 3.85, 0.405, 8);
  box(0, 1.56, 2.81, 3.28, 0.6, 0.05, red);
  board("EXPRESS  /  DJ", 0, 1.56, 2.85, 2.6);
  for (const side of sides) {
    for (let n = 0; n < 6; n++) {
      const z = 5.9 + n * 1.82;
      box(side * 12.44, 1.25, z, 1.07, 2.5, 1.8, navy);
      box(side * 11.88, 1.3, z, 0.05, 1.97, 1.68, 0x4c8799);
      for (let j = 0; j < 4; j++)
        box(side * 11.84, 0.32 + j * 0.58, z, 0.08, 0.04, 1.69, mint, 1);
      box(side * 11.82, 1.27, z + 0.62, 0.07, 0.5, 0.055, ivory);
    }
    for (let n = 0; n < 7; n++)
      box(
        side * (1.9 + n * 1.43),
        5.31,
        18,
        0.095,
        0.082,
        33,
        n % 2 ? mint : ivory,
        1,
      );
    box(side * 7, 0.49, 32.5, 2, 0.98, 3, red);
    box(side * 7, 1, 32.5, 2.04, 0.08, 3.06, black);
    box(side * 7, 1.23, 31.5, 0.76, 0.45, 0.32, steel);
    box(side * 7, 2.05, 31.5, 0.055, 2, 0.055, navy);
    board(
      side < 0 ? "01 • OPEN" : "02 • OPEN",
      side * 7,
      3,
      31.5,
      2.3,
      Math.PI,
    );
    for (let n = 0; n < 8; n++)
      box(side * (2.45 + n * 0.58), 1.52, 35.8, 0.52, 3, 0.12, 0x33536a);
    box(side * 0.95, 1.43, 35.83, 1.85, 2.86, 0.13, 0x29707b);
  }
  board("AUTOMATIC DOORS", 0, 3.28, 35.72, 3.84, Math.PI);
  const names = [
    "FROZEN",
    "SODA",
    "FRUIT",
    "SNACKS",
    "CEREAL",
    "PASTA",
    "COFFEE",
  ];
  r.shelves.forEach(([x, start, end], i) => {
    const length = end - start,
      z = (start + end) / 2;
    box(x, 1.03, z, 0.96, 2.06, length, navy);
    for (let row = 0; row < 5; row++) {
      const y = 0.16 + row * 0.416;
      box(x, y, z, 1.25, 0.065, length, ivory);
      for (let n = 0; n < 22; n++) {
        const a = start + ((n + 0.5) * length) / 22;
        const shade =
          palette[(i + row * 3 + Math.floor(n / 3)) % palette.length];
        box(
          x,
          y + 0.19,
          a,
          1.13,
          0.3 + 0.04 * Math.sin(n * i),
          length / 22 - 0.028,
          shade,
        );
        box(x, y + 0.22, a, 1.14, 0.056, length / 22 - 0.085, ivory);
      }
    }
    for (const s of sides) {
      const front = z + (s * length) / 2;
      box(x, 1.13, front, 1.25, 2.26, 0.072, red);
      box(x, 1.98, front + s * 0.05, 1.25, 0.23, 0.04, lemon, 1);
      board(
        "0" + (i + 1),
        x,
        1.35,
        front + s * 0.08,
        1.02,
        s === 1 ? 0 : Math.PI,
      );
      board(names[i], x, 2.89, front, 2.1, s === 1 ? 0 : Math.PI);
      for (const off of [-0.64, 0.64])
        box(x + off, 4.14, front, 0.018, 2.48, 0.018, steel);
    }
  });
  box(-10.31, 0.54, 24.5, 0.62, 1.08, 9, red);
  box(-10.3, 1.1, 24.5, 0.79, 0.08, 9, lemon, 1);
  board("FRESH  /  JUICE", -12.5, 2.55, 24.5, 4, Math.PI / 2);
  for (let i = 0; i < 32; i++)
    box(-12.2, 1.23, 20.5 + i * 0.25, 0.41, 0.38, 0.215, palette[i % 7]);
  box(10.76, 0.25, 24.5, 1.28, 0.5, 9, 0x9262a5);
  box(11.45, 0.65, 24.5, 0.22, 1.3, 9, red);
  board("BREAK TIME", 11.4, 2.5, 24.5, 3, -Math.PI / 2);
  for (const x of [-6.4, 6.4]) box(x, 0.012, 11, 0.12, 0.02, 11, lemon, 1);
}
// A concrete railway viaduct with a vaulted road deck and open service yard.
function underpass(r) {
  const orange = 0xff6724,
    rust = 0x613833,
    slate = 0x414556,
    concrete = 0x63606b,
    ice = 0x83ceff;
  const arch = (radius, z, length, thickness, color, lit = 0) => {
    for (let i = 0; i < 24; i++) {
      const a = ((i + 0.5) * Math.PI) / 24;
      add(
        new T.BoxGeometry(radius * 0.135, thickness, length).rotateZ(
          a - Math.PI / 2,
        ),
        Math.cos(a) * radius,
        1.35 + Math.sin(a) * radius,
        z,
        color,
        lit,
      );
    }
  };
  box(0, -0.085, 20, 18, 0.16, 40, 0x26263b, 2);
  box(0, 5, -0.15, 19, 10, 0.3, slate);
  arch(9.34, 12, 24, 0.76, slate);
  for (let i = 0; i <= 6; i++) {
    const z = i * 4;
    arch(8.96, z, 0.54, 0.56, i % 2 ? concrete : 0x454451);
    arch(8.63, z + 0.08, 0.14, 0.054, i % 3 ? orange : ice, 1);
  }
  for (let s of sides) {
    box(s * 8.98, 1.3, 12, 0.54, 2.6, 24, concrete);
    box(s * 15, 5, 23.64, 12, 10, 0.8, slate);
    box(s * 8.2, 1.7, 12, 0.086, 0.086, 24, orange, 1);
    for (let y of [2.4, 2.65, 2.91])
      add(
        new T.CylinderGeometry(0.085, 0.085, 24, 7).rotateX(Math.PI / 2),
        s * 8.25,
        y,
        12,
        rust,
      );
    for (let i = 0; i < 6; i++) {
      const z = i * 4 + 1.92;
      box(s * 8.25, 1.55, z, 0.55, 3.1, 0.68, steel);
      for (let n = 0; n < 6; n++)
        box(
          s * 8.25,
          0.25 + n * 0.23,
          z,
          0.59,
          0.125,
          0.71,
          n % 2 ? black : orange,
        );
      box(s * 8.05, 3.22, z, 0.23, 0.19, 1.34, ice, 1);
    }
    for (let n = 0; n < 18; n++)
      box(s * 2.35, 0.007, 1 + n * 2.2, 0.085, 0.014, 1.1, 0xc0ad89);
    for (let n = 0; n < 4; n++) {
      const z = 25 + n * 4;
      box(s * 8.83, 1.5, z, 0.15, 3, 0.18, steel);
      box(s * 8.83, 2.9, z, 0.14, 0.09, 4, steel);
      for (let k = 0; k < 15; k++)
        box(s * 8.83, 1.4, z + k * 0.26, 0.034, 2.8, 0.034, slate);
    }
    for (let n = 0; n < 8; n++) {
      const x = s * (10 + random(n + 1) * 9),
        z = 25 + random(n + 5) * 18;
      const h = 3 + random(n + 7) * 9;
      box(x, h / 2, z, 3, h, 3, 0x23233b);
      for (let k = 0; k < 7; k++)
        box(
          x - s * 1.52,
          1 + random(n * 17 + k) * h * 0.85,
          z - 0.86 + k * 0.28,
          0.04,
          0.32,
          0.19,
          k % 3 ? 0xffbe64 : ice,
          1,
        );
    }
  }
  box(0, 10.96, 23.6, 43, 1.55, 1.12, steel);
  for (let i = -16; i <= 16; i++)
    box(i * 1.25, 11.98, 24, 0.065, 1, 0.065, slate);
  box(0, 12.42, 24, 43, 0.07, 0.07, slate);
  for (const x of [-9, 9]) {
    box(x, 14, 22, 0.17, 6, 0.17, slate);
    box(x, 16.9, 21, 0.14, 0.14, 4, steel);
    box(x, 17, 22, 0.1, 0.25, 0.1, 0xff2640, 1);
  }
  for (let y of [15.9, 16.55]) box(0, y, 21, 75, 0.045, 0.045, steel);
  const train = new T.Group();
  const coach = (x, y, z, w, h, d, color) => {
    const m = new T.Mesh(
      new T.BoxGeometry(w, h, d),
      new T.MeshBasicMaterial({ color }),
    );
    m.position.set(x, y, z);
    train.add(m);
  };
  for (let i = 0; i < 4; i++) {
    const x = i * 10.4;
    coach(x, 13.4, 21.5, 10, 3.2, 3, 0x555569);
    coach(x, 12.52, 23.04, 10, 0.37, 0.09, 0xb73228);
    for (let n = 0; n < 8; n++)
      coach(
        x - 4.1 + n * 1.17,
        13.66,
        23.04,
        0.87,
        0.91,
        0.08,
        n % 5 ? 0xffc982 : 0x232133,
      );
  }
  scene.add(train);
  passingTrain = (time) => {
    train.position.x = still.matches ? -15 : ((time + 4) % 63) * 8 - 49;
    train.visible = train.position.x < 38;
  };
  sign("R A I L   /   0 6", 0, 5.25, 0.14, 6, 0, "#ff7728");
  sign("4.2 m", 0, 10.95, 24.2, 2);
  for (let i = 0; i < 14; i++) {
    const a = i / 13;
    add(
      new T.BoxGeometry(0.37, 2.4 + random(i) * 1.3, 0.15).rotateZ(0.27),
      -3.54 + a * 7.1,
      3.16,
      0.11,
      i % 2 ? rust : orange,
      i % 2 ? 0 : 1,
    );
  }
  // Mobile bar, road barriers, flight cases and festoon lighting.
  box(-7.3, 0.55, 29, 1, 1.1, 6, rust);
  box(-7.3, 1.13, 29, 1.15, 0.095, 6, black);
  box(-7.5, 3.1, 29, 2.94, 0.18, 6.45, 0x8b4329);
  sign("NIGHT SHIFT", -6.08, 2.64, 29, 3.2, Math.PI / 2);
  for (const z of [26, 32]) box(-6.65, 1.6, z, 0.11, 3.2, 0.11, orange);
  for (let i = 0; i < 4; i++) {
    const z = 27 + i * 1.42;
    box(7.43, 0.245, z, 1.24, 0.49, 1.38, black);
    box(7.43, 0.46, z, 1.26, 0.058, 1.4, steel);
    box(7.43, 0.15, z, 1.26, 0.04, 1.4, orange);
  }
  for (let i = -3; i <= 3; i++) {
    if (!i) continue;
    box(i * 2.5, 0.46, 38.8, 2.32, 0.92, 0.6, concrete);
    for (let n = -2; n <= 2; n++)
      box(i * 2.5 + n * 0.41, 0.61, 38.46, 0.22, 0.38, 0.04, orange, 1);
  }
  for (let z of [26, 32, 37])
    for (let n = -11; n <= 11; n++)
      add(
        new T.IcosahedronGeometry(0.078),
        n * 0.8,
        3.2 + n * n * 0.009,
        z,
        n % 2 ? orange : ivory,
        1,
      );
}
