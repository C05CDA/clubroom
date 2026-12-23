import * as T from "three";

// Batch the distant woods, clearing and camp into one faceted landscape.
export function forest(scene, r, rhythm, wash, gels) {
  let seed = 594;
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const sky = new T.Mesh(
    new T.SphereGeometry(195, 48, 32),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);}`,
      fragmentShader: `varying vec3 dir;void main(){
 vec3 d=normalize(dir);float h=max(0.,d.y);
 vec3 c=mix(vec3(.99,.48,.42),vec3(.39,.23,.58),smoothstep(.01,.25,h));
 c=mix(c,vec3(.048,.06,.22),smoothstep(.14,.66,h));
 float moon=length(d-normalize(vec3(.34,.59,-1.)));
 c+=vec3(.96,.62,.44)*(.42*exp(-moon*9.)+.36*exp(-moon*27.));
 if(moon<.059)c=vec3(1.,.94,.76);
 vec2 p=d.xz/(.25+h)*86.;
 float star=fract(sin(dot(floor(p),vec2(34.15,78.79)))*1827.);
 c+=smoothstep(.22,.6,h)*step(.97,star)*step(length(fract(p)-.5),.135)*.86;
 gl_FragColor=vec4(floor(c*48.)/48.,1.);
 }`,
    }),
  );
  scene.add(sky);
  const coords = [],
    colors = [];
  const tau = Math.PI * 2;
  function tri(a, b, c, color, shade = 1) {
    coords.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++)
      colors.push(
        (((color >> 16) & 255) * shade) / 255,
        (((color >> 8) & 255) * shade) / 255,
        ((color & 255) * shade) / 255,
      );
  }
  function quad(a, b, c, d, col, light = 1) {
    tri(a, b, c, col, light);
    tri(a, c, d, col, light);
  }
  function cone(x, y, z, base, top, h, col, n = 7) {
    const point = (i, r, dy) => [
      x + r * Math.cos((i * tau) / n),
      y + dy,
      z + r * Math.sin((i * tau) / n),
    ];
    for (let i = 0; i < n; i++) {
      const a = point(i, base, 0),
        b = point(i + 1, base, 0),
        c = point(i + 1, top, h);
      const v = 0.65 + 0.35 * rand();
      tri(a, b, c, col, v);
      if (top) tri(a, c, point(i, top, h), col, v);
    }
  }
  function pole(a, b, width, col) {
    const start = new T.Vector3(...a),
      end = new T.Vector3(...b),
      dir = end.clone().sub(start).normalize();
    const u = new T.Vector3()
      .crossVectors(
        dir,
        Math.abs(dir.y) > 0.9 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0),
      )
      .normalize()
      .multiplyScalar(width);
    const v = new T.Vector3().crossVectors(dir, u);
    for (const offset of [u, v])
      quad(
        start.clone().add(offset).toArray(),
        start.clone().sub(offset).toArray(),
        end.clone().sub(offset).toArray(),
        end.clone().add(offset).toArray(),
        col,
      );
  }
  function bulb(x, y, z, r, c) {
    cone(x, y - r, z, 0, r, r, c, 5);
    cone(x, y, z, r, 0, r, c, 5);
  }
  function strand(a, b, sag, n, flags = false) {
    let last = a;
    for (let i = 1; i <= n; i++) {
      const t = i / n,
        [x, y, z] = a.map(
          (v, k) =>
            v + (b[k] - v) * t - (k === 1 ? sag * Math.sin(Math.PI * t) : 0),
        );
      pole(last, [x, y, z], 0.021, 0x23182e);
      if (flags)
        tri(
          last,
          [x, y, z],
          [(x + last[0]) / 2, y - 0.43, z - 0.04],
          [0xff6694, 0xffbb47, 0x47e9c5, 0xa36aff][i % 4],
        );
      else bulb(x, y - 0.07, z, i % 3 ? 0.092 : 0.15, 0xffc460);
      last = [x, y, z];
    }
  }
  // Forest floor rises beyond the playable glade.
  const height = (x, z) =>
    Math.max(0, Math.hypot(x, z - 18) - 29) *
    (0.13 + 0.06 * Math.sin(x * 0.17 + z * 0.13));
  for (let x = -70; x < 70; x += 2)
    for (let z = -52; z < 88; z += 2) {
      const point = (a, b) => [a, height(a, b) - 0.025, b];
      const col = Math.abs(x) < 8 && z < 21 ? 0x443545 : 0x183835;
      quad(
        point(x, z),
        point(x + 2, z),
        point(x + 2, z + 2),
        point(x, z + 2),
        col,
        0.76 + rand() * 0.28,
      );
    }
  for (let i = 0; i < 120; i++) {
    const t = (i * tau) / 120;
    cone(
      92 * Math.cos(t),
      -3,
      18 + 92 * Math.sin(t),
      15 + rand() * 17,
      0,
      13 + rand() * 19,
      0x422e60,
      6,
    );
  }
  function pine(x, z, h) {
    const y = height(x, z);
    cone(x, y - 0.1, z, h * 0.026, h * 0.009, h * 0.83, 0x362438, 6);
    const hue = [0x12313a, 0x19334b, 0x0d2931, 0x214649][
      Math.floor(rand() * 4)
    ];
    for (let i = 0; i < 4; i++)
      cone(
        x,
        y + h * (0.25 + i * 0.145),
        z,
        h * (0.18 - i * 0.028),
        0,
        h * 0.36,
        hue,
        7,
      );
  }
  for (let i = 0; i < 690; i++) {
    const t = rand() * tau,
      d = 22 + rand() * 48,
      x = d * Math.cos(t),
      z = 18 + d * Math.sin(t);
    if (Math.abs(x) < 20 && z > -3 && z < 42) continue;
    pine(x, z, 7 + rand() * 16 * (z < 0 && Math.abs(x) < 16 ? 0.25 : 1));
  }
  for (const [x, z] of r.trees) pine(x, z, 9 + rand() * 9);
  // A broken bank of scrub hides the playable bounds without enclosing the sky.
  for (let i = 0; i < 164; i++) {
    const a = (i / 164) * tau;
    const x =
      Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), 0.52) * 21;
    const z =
      20 + Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), 0.52) * 21;
    if (Math.abs(x) < 10 && z < 4) continue;
    cone(
      x,
      0,
      z,
      1.3 + rand(),
      0.43,
      1 + rand() * 2.2,
      i % 3 ? 0x22483c : 0x234053,
    );
  }
  for (let i = 0; i < 3200; i++) {
    const x = rand() * 55 - 27,
      z = rand() * 53 - 7;
    if (
      (Math.abs(x) < 8 && z < 22) ||
      Math.abs(x) < 1.9 ||
      Math.abs(z - 16) < 1.6
    )
      continue;
    const y = height(x, z),
      h = 0.12 + rand() * 0.45;
    if (i % 11 === 0) cone(x, y, z, h, 0.08, h * 0.61, 0x49405b, 5);
    else
      for (let j = 0; j < 3; j++)
        tri(
          [x - 0.085, y, z],
          [x + 0.085, y, z],
          [x + rand() * 0.62 - 0.31, y + h * rand(), z + rand() * 0.3],
          j === 2 ? 0x338169 : 0x245044,
        );
  }
  // Warm festoons along the clearing and rear trails.
  for (const s of [-1, 1]) {
    let last = [s * 7, 6, 3];
    for (const p of [
      [s * 9, 5, 12],
      [s * 9, 5, 22],
      [s * 6, 4.6, 31],
      [2, 4.9, 38],
    ]) {
      pole([p[0], 0, p[2]], p, 0.085, 0x69402f);
      strand(last, p, 1.24, 15);
      last = p;
    }
    strand([s * 7, 6, 3], [s * 9, 5, 22], 1.9, 32, true);
    strand([s * 9, 5, 22], [-2, 5.6, 26], 0.96, 15, true);
  }
  pole([-2, 0, 26], [-2, 5.6, 26], 0.075, 0x69402f);
  strand([-9, 5, 22], [9, 5, 22], 1.4, 32);
  // Camp tents and an ember circle.
  for (const [x, z, c] of [
    [-11, 28, 0xff9842],
    [-7, 34, 0x52cec3],
    [10, 32, 0xc65881],
    [14, 27, 0xd78f4c],
  ]) {
    const a = [x - 1.8, 0, z],
      b = [x + 1.8, 0, z],
      top = [x, 2.1, z];
    for (const foot of [a, b])
      quad(foot, top, [x, 2.1, z + 3], [foot[0], 0, z + 3], c, 0.64);
    tri(a, b, top, c);
    tri(
      [x - 1, 0, z - 0.01],
      [x + 1, 0, z - 0.01],
      [x, 1.58, z - 0.01],
      0x432035,
    );
    bulb(x, 1.15, z - 0.06, 0.16, 0xffcd68);
  }
  for (let i = 0; i < 14; i++) {
    const a = (i * tau) / 14;
    cone(
      -5 + 0.98 * Math.cos(a),
      0,
      27 + 0.98 * Math.sin(a),
      0.28,
      0.19,
      0.33,
      0x83645a,
      6,
    );
    cone(
      -5 + 0.46 * Math.cos(a),
      0.08,
      27 + 0.46 * Math.sin(a),
      0.33,
      0,
      0.4 + rand() * 0.82,
      i % 2 ? 0xff6631 : 0xffc340,
      5,
    );
  }
  for (const s of [-1, 1])
    pole(
      [-6.6, 0.33, 27 + s * 2.35],
      [-3.4, 0.33, 27 + s * 2.35],
      0.34,
      0x99624a,
    );
  // Timber drinks stall, striped awning and backlit shelves.
  for (const x of [11, 15])
    for (const z of [13, 19]) pole([x, 0, z], [x, 3.55, z], 0.1, 0x854d38);
  for (let i = 0; i < 12; i++) {
    const z = 13 + i * 0.5;
    quad(
      [10.5, 3.24, z],
      [15.6, 3.8, z],
      [15.6, 3.8, z + 0.5],
      [10.5, 3.24, z + 0.5],
      i % 2 ? 0xdd5659 : 0xffc170,
    );
  }
  strand([11, 3.18, 13], [11, 3.18, 19], 0.44, 14);
  for (let i = 0; i < 30; i++) {
    const z = 13.1 + i * 0.2;
    cone(11, 0, z, 0.15, 0.15, 1.1, 0x9c5a45, 5);
    for (const y of [1.32, 1.96])
      cone(14.8, y, z, 0.076, 0.06, 0.37, i % 2 ? 0x4ab498 : 0xff8837, 5);
  }
  for (const y of [1.32, 1.96])
    pole([14.8, y, 13], [14.8, y, 19], 0.056, 0xffbd63);
  pole([11, 1.1, 13], [11, 1.1, 19], 0.16, 0xffbb63);
  for (let i = 0; i < 110; i++) {
    const x = (rand() - 0.5) * 36,
      z = rand() * 32 + 6;
    if (Math.abs(x) > 8 || z > 23)
      bulb(x, 0.4 + rand() * 2, z, 0.034, 0xffed86);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(coords, 3));
  geo.setAttribute("paint", new T.Float32BufferAttribute(colors, 3));
  const mat = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: {
      music: { value: rhythm },
      wash: { value: wash },
      gels: { value: gels },
    },
    vertexShader: `attribute vec3 paint; varying vec3 p,c;uniform vec3 music;
 void main(){p=position;c=paint;
 if(length(p.xz-vec2(-5.,27.))<.7&&p.y>.34){
 p.y*=1.+.21*sin(music.x*10.+p.x*16.);
 p.x+=.12*sin(music.x*7.+p.z*6.);
 }
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: `varying vec3 p,c; uniform vec3 music,gels[2];uniform vec4 wash;
 void main(){
 float d=distance(cameraPosition,p);
 vec3 col=c;
 float camp=length(p.xz-vec2(-5.,27.));
 float bar=length(p.xz-vec2(12.,16.));
 float ember=.9+.1*sin(music.x*7.);
 col+=vec3(.75,.24,.055)*(ember*exp(-.53*camp)+.56*exp(-.46*bar));
 float pool=exp(-.034*abs(p.x*p.x-102.)-.14*abs(p.z-10.));
 col+=vec3(.03,.31,.32)*pool;
 if(p.y<.03){
  float track=abs(abs(p.x)-9.);
  col+=vec3(.38,.17,.047)*exp(-.55*track-.05*abs(p.z-16.));
 }
 if(p.y>0.1&&p.y<3.&&c.r>.56&&c.g>.52&&c.b>.24)col*=.86+.14*sin(music.x*2.+p.z*4.);
 if(p.y<.02){
  float fire=length(p.xz-vec2(-5.,27.));
  col+=vec3(.33,.077,.02)*exp(-.38*fire)*ember;
  float edge=smoothstep(7.,10.,abs(p.x));
  col+=vec3(.04,.08,.08)*edge*(.5+.5*cos(p.z*1.25));
 float grit=fract(sin(dot(floor(p.xz*15.),vec2(5.43,18.3)))*987.);
 col*=.8+grit*.33;
 col+=vec3(.12,.068,.07)*(1.-smoothstep(.7,2.,min(abs(p.x),abs(p.z-16.))));
 }
 if(wash.w>.5)col+=mix(gels[0],gels[1],.5+.5*sin(p.x*.62+wash.x))*wash.y*.36*exp(-.015*p.x*p.x-.007*(p.z-9.)*(p.z-9.));
 col=mix(col,vec3(.24,.18,.39),smoothstep(8.,65.,d)*.84);
 gl_FragColor=vec4(floor(col*42.)/42.,1.);
 }`,
  });
  scene.add(new T.Mesh(geo, mat));
}
