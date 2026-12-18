import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { live, current } from "./engine";
import { label, merge, makeCar } from "./car";
import type { Point } from "./types";
const V = T.Vector3;
export function start(host: HTMLDivElement, pts: Point[]) {
  const r = new T.WebGLRenderer({
    antialias: true,
    powerPreference: "high-performance",
  });
  r.shadowMap.enabled = true;
  r.shadowMap.type = T.PCFShadowMap;
  host.appendChild(r.domElement);
  const cam = new T.PerspectiveCamera(40, 1, 0.06, 3400),
    scene = new T.Scene(),
    controls = new OrbitControls(cam, r.domElement);
  controls.enabled = false;
  controls.maxPolarAngle = Math.PI / 2 - 0.02;
  controls.maxDistance = 720;
  controls.minDistance = 3;
  const skyColor = new T.Color("#bfd9f1");
  scene.fog = new T.FogExp2(skyColor, 0.00115);
  const sky = new T.Mesh(
    new T.SphereGeometry(2400, 32, 18),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { cloud: { value: 0 }, light: { value: 1 } },
      vertexShader:
        "varying vec3 w;void main(){w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec3 w;uniform float light,cloud;
 float hash(vec2 p){return fract(sin(dot(p,vec2(23.21,126.37)))*43171.21);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 void main(){vec3 d=normalize(w);float h=max(d.y,0.); vec2 p=d.xz*3./(h+.08);
 float n=noise(p)*.55+noise(p*2.)*.26+noise(p*4.)*.12+noise(p*9.)*.07;
 vec3 c=mix(vec3(.91,.94,.98),vec3(.13,.48,.86),pow(min(1.,h*1.65),.43));
 c=mix(c,vec3(1.),smoothstep(.52,.73,n)*.92);c=mix(c,vec3(.46,.53,.62)+n*.29,cloud);
 gl_FragColor=vec4(c*light,1.);}`,
    }),
  );
  scene.add(sky);
  const hemi = new T.HemisphereLight(0xf0f7ff, 0xc4bda7, 1.6),
    sun = new T.DirectionalLight(0xfff1dc, 2.45);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {
    left: -25,
    right: 25,
    top: 25,
    bottom: -25,
    near: 1,
    far: 150,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.014;
  sun.shadow.bias = -0.00022;
  scene.add(hemi, sun, sun.target);
  let seed = 125;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const environment = document.createElement("canvas");
  environment.width = 512;
  environment.height = 256;
  const ex = environment.getContext("2d")!;
  ex.fillStyle = "#bddff9";
  ex.fillRect(0, 0, 512, 128);
  ex.fillStyle = "#66686b";
  ex.fillRect(0, 128, 512, 128);
  for (let i = 0; i < 64; i++) {
    ex.fillStyle = i % 3 ? "#2c3947" : "white";
    ex.fillRect(i * 8, 88 + rand() * 30, 5, 42);
  }
  const env = new T.CanvasTexture(environment);
  env.mapping = T.EquirectangularReflectionMapping;
  env.colorSpace = T.SRGBColorSpace;
  scene.environment = env;
  scene.environmentIntensity = 0.55;
  function noise(grass = false) {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 512;
    let ctx = c.getContext("2d")!;
    let img = ctx.createImageData(512, 512);
    for (let i = 0; i < 512 * 512; i++) {
      const x = (i % 512) / 512;
      let p = grass
        ? 70 + rand() * 39
        : 64 +
          rand() * 43 -
          13 * Math.exp(-Math.pow((x - 0.54) * 6, 2)) +
          3 * Math.sin(x * 129);
      img.data.set(
        grass ? [p * 0.72, p, p * 0.39, 255] : [p, p + 1, p + 4, 255],
        i * 4,
      );
    }
    ctx.putImageData(img, 0, 0);
    if (!grass)
      for (let i = 0; i < 500; i++) {
        ctx.fillStyle = "rgba(18,19,20,.035)";
        ctx.fillRect(512 * rand(), rand() * 512, rand() * 4, rand() * 230);
      }
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }
  const grass = noise(true);
  grass.repeat.set(125, 125);
  const floor = new T.Mesh(
    new T.PlaneGeometry(4200, 4200),
    new T.MeshStandardMaterial({ map: grass }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.065;
  floor.receiveShadow = true;
  scene.add(floor);
  const road = new T.MeshStandardMaterial({
    map: noise(),
    roughness: 0.85,
    side: T.DoubleSide,
  });
  const basic = (color: string) =>
    new T.MeshStandardMaterial({ color, side: T.DoubleSide });
  const grey = basic("#a2adb2"),
    white = basic("#f4f3ec"),
    ink = basic("#1b2633"),
    red = basic("#d33937"),
    lime = basic("#bafa39"),
    blue = basic("#40576b");
  const n = pts.length;
  function loc(s: number, y = 0, z = 0) {
    let a = (((s * 0.5) % n) + n) % n,
      i = Math.floor(a),
      u = a - i;
    const [x0, z0] = pts[i],
      [x1, z1] = pts[(i + 1) % n],
      angle = Math.atan2(z1 - z0, x1 - x0);
    return {
      p: new V(
        x0 + (x1 - x0) * u - z * Math.sin(angle),
        y,
        z0 + (z1 - z0) * u + z * Math.cos(angle),
      ),
      angle,
    };
  }
  function ribbon(
    l: number,
    h: number,
    m: T.Material,
    y = 0,
    y2 = y,
    repeat = 16,
  ) {
    const xyz: number[] = [],
      uv: number[] = [],
      ids: number[] = [];
    for (let i = 0; i <= n; i++) {
      xyz.push(
        ...loc(i * 2, y, l).p.toArray(),
        ...loc(i * 2, y2, h).p.toArray(),
      );
      uv.push(0, (i * 2) / repeat, 1, (i * 2) / repeat);
      const a = i * 2;
      if (i) ids.push(a - 2, a - 1, a, a, a - 1, a + 1);
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(ids);
    g.computeVertexNormals();
    const obj = new T.Mesh(g, m);
    obj.receiveShadow = true;
    scene.add(obj);
  }
  ribbon(-7.45, 7.45, road);
  const curbCanvas = document.createElement("canvas");
  curbCanvas.width = 4;
  curbCanvas.height = 64;
  const cc = curbCanvas.getContext("2d")!;
  cc.fillStyle = "#f5f6fa";
  cc.fillRect(0, 0, 4, 64);
  cc.fillStyle = "#e33132";
  cc.fillRect(0, 0, 4, 32);
  const curb = new T.CanvasTexture(curbCanvas);
  curb.wrapT = T.RepeatWrapping;
  curb.colorSpace = T.SRGBColorSpace;
  for (const s of [-1, 1]) {
    ribbon(7.25 * s, 7.45 * s, white, 0.009);
    ribbon(
      7.45 * s,
      8.48 * s,
      new T.MeshStandardMaterial({ map: curb, side: T.DoubleSide }),
      0.002,
      0.036,
      5,
    );
    ribbon(8.48 * s, 9.8 * s, basic("#267663"), 0);
    ribbon(15 * s, 15 * s, grey, 0, 0.3);
    ribbon(15 * s, 15 * s, grey, 0.42, 0.75);
    ribbon(15 * s, 15 * s, grey, 0.86, 0.94);
    ribbon(15 * s, 15 * s, ink, 0.3, 0.42);
    ribbon(15 * s, 15 * s, ink, 0.75, 0.86);
  }
  const buildings = new T.Group();
  scene.add(buildings);
  function box(
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    const o = new T.Mesh(new T.BoxGeometry(w, h, d), m);
    o.position.set(x, y, z);
    buildings.add(o);
    return o;
  }
  box(basic("#64676a"), -48, 0.024, 11.2, 472, 0.04, 7.4);
  for (let i = -1; i <= 20; i++) {
    const x = -8 * i,
      z = i % 2 ? 2.25 : -2.25;
    box(white, x + 2.85, 0.015, z, 0.105, 0.012, 2.65);
    for (const s of [-1, 1])
      box(white, x + 2.1, 0.015, z + s * 1.3, 1.55, 0.014, 0.1);
    box(lime, x + 1.88, 0.016, z, 0.075, 0.012, 0.69);
  }
  for (let i = 0; i < 36; i++)
    for (let j = 0; j < 2; j++)
      box(
        (i + j) % 2 ? white : ink,
        6 + j * 0.4,
        0.018,
        i * 0.4 - 7,
        0.4,
        0.02,
        0.4,
      );
  function sign(
    text: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    angle: number,
    bg = "#121b29",
    fg = "#c0fb3e", size=90,
  ) {
    const plane = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map: label(text, bg, fg, size) }),
    );
    plane.position.set(x, y, z);
    plane.rotation.y = angle;
    scene.add(plane);
  }
  for (let j = -7; j < 10; j++) {
    const x = j * 18;
    box(grey, x, 5.1, 23, 17.99, 10.2, 15);
    box(blue, x, 7.6, 15, 17.95, 3.1, 1.8);
    box(white, x, 10.2, 20, 17.99, 0.46, 15);
    box(ink, x, 5.34, 16, 18, 0.6, 5);
    for (let k = -1; k <= 1; k++) {
      box(ink, x + k * 6, 2.36, 15.23, 5.5, 4.59, 0.37);
      box(j % 2 ? red : lime, x + k * 6, 4.65, 15.03, 5.5, 0.36, 0.46);
    }
    for (let k = -4; k <= 4; k++)
      box(white, x + k * 2, 7.74, 14.03, 0.086, 3.4, 0.16);
    sign(
      j % 2 ? "PIT   LANE" : "APEX   MOTORSPORT",
      x,
      5.34,
      13.46,
      13,
      0.58,
      Math.PI,
    );
    box(white, x, 11.7, 16, 0.085, 3, 0.08);
    box([red, white, lime][(j + 9) % 3], 12 + x - 11, 12.6, 16, 2, 1.04, 0.05);
  }
  const heads = new T.InstancedMesh(
    new T.SphereGeometry(0.134, 6, 5),
    basic("white"),
    12000,
  );
  const crowd = new T.InstancedMesh(
    new T.CylinderGeometry(0.17, 0.215, 0.54, 6),
    blue,
    12000,
  );
  crowd.material = basic("#ffffff");
  let ci = 0;
  for (let j = -6; j < 10; j++) {
    const x = j * 20;
    for (let k = 0; k < 14; k++) {
      box(blue, x, 1.45 + k * 0.55, -18 - k * 0.945, 20, 0.61, 1.16);
      for (let i = 0; i < 43; i++)
        if (rand() > 0.11) {
          const person = new V(
            x - 9.72 + i * 0.46 + rand() * 0.07,
            2.01 + k * 0.55 + rand() * 0.21,
            -18 - k * 0.945 + rand() * 0.1,
          );
          crowd.setMatrixAt(ci, new T.Matrix4().makeTranslation(person));
          heads.setMatrixAt(
            ci,
            new T.Matrix4().makeTranslation(
              person.x,
              person.y + 0.34,
              person.z,
            ),
          );
          heads.setColorAt(
            ci,
            new T.Color(
              [0x493128, 0xa77c60, 0xffdbb3, 0xb58460, 0x331c1b][ci % 5],
            ),
          );
          crowd.setColorAt(
            ci++,
            new T.Color(
              [0xda3531, 0xffffff, 0x11192d, 0xe08933, 0x353d58, 0x3366c9][
                Math.floor(rand() * 6)
              ],
            ),
          );
        }
    }
    box(ink, x, 13, -24, 20, 0.43, 18).rotation.x = 0.086;
    box(white, x, 13.53, -24, 20, 0.37, 18.2).rotation.x = 0.086;
    box(grey, x, 6.38, -29, 0.56, 13, 0.56);
    box(ink, x, 1.28, -15.32, 20, 2.58, 0.53);
    sign(
      j % 2 ? "P I T W A L L" : "APEX    RACING",
      x,
      1.5,
      -15.02,
      18,
      1.81,
      0,
    );
    for (let i = 0; i < 5; i++)
      box(grey, x + i * 4 - 9, 2.6, -14.94, 0.073, 5.25, 0.073);
  }
  heads.count = crowd.count = ci;
  scene.add(crowd, heads);
  for (let i = 0; i < 10; i++)
    box(ink, 20, 2.63 + i * 0.276, -14.81, 332, 0.029, 0.029);
  for (let x = -85; x < 190; x += 32) {
    box(ink, x, 12.15, -15.9, 0.24, 1.68, 1.8);
    for (let j = 0; j < 4; j++)
      box(white, x, 11.55 + j * 0.32, -14.97, 0.19, 0.21, 0.04);
    box(grey, x, 8.4, 12.4, 0.17, 16.8, 0.17);
    box(ink, x, 16.8, 12.4, 2.45, 0.6, 0.55);
    for (let j = -2; j <= 2; j++)
      box(white, x + j * 0.47, 16.8, 12.11, 0.345, 0.44, 0.045);
  }
  for (const x of [12, 208]) {
    for (const s of [-1, 1]) box(ink, x, 3.3, s * 13, 0.75, 6.6, 0.7);
    box(ink, x, 6.7, 0, 1.15, 2.5, 27);
    sign(
      "A P E X     / /     R A C I N G",
      x - 0.59,
      6.7,
      0,
      21,
      2.4,
      -Math.PI / 2,
    );
    box(lime, x - 0.6, 5.48, 0, 0.05, 0.09, 27);
    if (x === 12)
      for (let i = -2; i <= 2; i++) {
        box(ink, x, 4.79, i * 0.73, 0.61, 1.37, 0.66);
        for (const h of [4.54, 5.08])
          box(red, x - 0.317, h, i * 0.73, 0.046, 0.376, 0.376);
      }
  }
  // Brake markers and trackside panels share the road's sampled local frame.
  const ads = ["APEX   RACING", "P I T W A L L", "V E L O C E"];
  for (let s = 335, i = 0; s < n * 2 - 360; s += 105, i++) {
    const side = i % 2 ? 1 : -1;
    const { p, angle } = loc(s, 1.65, side * 14.4);
    const base = box(ink, p.x, 1.42, p.z, 14, 2.9, 0.2);
    base.rotation.y = -angle;
    const front = loc(s, 1.68, side * 14.24).p;
    sign(
      ads[i % 3],
      front.x,
      front.y,
      front.z,
      13.8,
      2.2,
      (side > 0 ? Math.PI : 0) - angle,
      "#172231",
      ["#bef744", "#ffffff", "#ff9555"][i % 3],
    );
    for (const offset of [-6, 6]) {
      const post = loc(s + offset, 0, side * 14.58).p;
      box(grey, post.x, 1.4, post.z, 0.14, 2.9, 0.14);
    }
  }
  for (let s = 232; s < 380; s += 50) {
    const { p, angle } = loc(s, 1.23, -11);
    box(white, p.x, 1.23, p.z, 0.15, 1.5, 2.9).rotation.y = -angle;
    const front = loc(s - 0.09, 1.26, -11).p;
    sign(
      String(382 - s),
      front.x,
      front.y,
      front.z,
      2.8,
      1.35,
      -Math.PI / 2 - angle,
      "#f7f6e8",
      "#101727",
      116,
    );
  }
  merge(buildings);
  const trees = new T.InstancedMesh(
    new T.LatheGeometry(
      [
        [0.068, -0.5],
        [0.068, -0.38],
        [0.88, -0.38],
        [0.92, -0.343],
        [0.55, -0.207],
        [0.8, -0.245],
        [0.84, -0.235],
        [0.49, -0.092],
        [0.75, -0.12],
        [0.36, 0.061],
        [0.64, 0.009],
        [0.28, 0.177],
        [0.52, 0.135],
        [0.23, 0.289],
        [0.352, 0.241],
        [0, 0.5],
      ].map(([x, y]) => new T.Vector2(x, y)),
      8,
    ),
    new T.MeshStandardMaterial({
      color: 0xffffff,
      flatShading: true,
      roughness: 0.95,
    }),
    1300,
  );
  for (let i = 0; i < 1300; i++) {
    const h = 5 + rand() * 13,
      p = loc(
        rand() * n * 2,
        0,
        (rand() > 0.5 ? 1 : -1) * (38 + rand() * 70),
      ).p;
    trees.setMatrixAt(
      i,
      new T.Matrix4()
        .makeScale(h * 0.24, h, h * 0.24)
        .setPosition(p.x, h * 0.46, p.z),
    );
    trees.setColorAt(
      i,
      new T.Color().setHSL(
        0.265 + 0.12 * rand(),
        0.32 + rand() * 0.24,
        0.13 + rand() * 0.16,
      ),
    );
  }
  scene.add(trees);
  const hills = new T.PlaneGeometry(1, 1, 280, 32),
    pos = hills.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const a = pos.getX(i) * Math.PI * 2,
      h = pos.getY(i) + 0.5,
      t = 130 + 60 * Math.sin(a * 9) + 36 * Math.cos(a * 21) + rand() * 51;
    pos.setXYZ(
      i,
      Math.cos(a) * (980 + h * 510),
      -18 + h * t,
      390 + Math.sin(a) * (980 + h * 510),
    );
  }
  hills.computeVertexNormals();
  scene.add(
    new T.Mesh(
      hills,
      new T.MeshStandardMaterial({
        color: 0x546876,
        flatShading: true,
        side: T.DoubleSide,
      }),
    ),
  );
  const vehicles = current().cars.map((c) => {
    let t = current().teams[c.id >> 1];
    let m = makeCar(t.color, t.name, current().drivers[c.id].number);
    scene.add(m.root);
    return m;
  });

  const lights = Array.from({ length: 5 }, (_, i) => {
    const light = new T.PointLight(0xeaf6ff, 0, 62, 1.5);
    light.position.set(0, 10, i % 2 ? -7 : 7);
    scene.add(light);
    return light;
  });
  const rainGeometry = new T.BufferGeometry(),
    drops: number[] = [];
  for (let i = 0; i < 850; i++) {
    const x = rand() * 50 - 25,
      y = rand() * 25,
      z = rand() * 50 - 25;
    drops.push(x, y, z, x - 0.06, y - 0.42, z);
  }
  rainGeometry.setAttribute("position", new T.Float32BufferAttribute(drops, 3));
  const rain = new T.LineSegments(
    rainGeometry,
    new T.LineBasicMaterial({
      color: 0xe6f3ff,
      transparent: true,
      opacity: 0.4,
    }),
  );
  scene.add(rain);
  let frame = 0,
    last = -1,
    mode = -1,
    focus = -1,
    px = 0,
    lastGame = current(),
    lastTime = 0,
    prev = lastGame;
  const size = () => {
    cam.aspect = host.clientWidth / host.clientHeight;
    cam.updateProjectionMatrix();
    r.setSize(host.clientWidth, host.clientHeight);
    px = 0;
  };
  const obs = new ResizeObserver(size);
  obs.observe(host);
  size();
  const look = new V();
  function draw(now: number) {
    frame = requestAnimationFrame(draw);
    const g = current(),
      f = live.focus,
      m = live.camera,
      cut = m !== mode || focus !== f;
    if (
      !cut &&
      last === g.ticks &&
      lastGame === g &&
      m !== 5 &&
      px === live.quality &&
      sky.material.uniforms.light.value === (live.night ? 0.26 : 1)
    )
      return;
    if (px !== live.quality) {
      px = live.quality;
      r.setPixelRatio(Math.min(devicePixelRatio, px === 1 ? 1.55 : 1));
      r.shadowMap.enabled = !!px;
    }
    if (g !== lastGame) {
      prev = lastGame;
      lastGame = g;
      lastTime = now;
    }
    const blend =
      live.speed && g.time > prev.time && g.time - prev.time < 3
        ? Math.min(1, (now - lastTime) / 16 + 0.45)
        : 1;
    const c = g.cars[f],
      s = T.MathUtils.lerp(prev.cars[f].s, c.s, blend),
      { p, angle } = loc(s, 0, c.lane);
    const at = (x: number, y: number, z = 0) =>
      new V(x, y, z).applyAxisAngle(new V(0, 1, 0), -angle).add(p);
    const chase = cam.aspect < 1.7 ? 8.7 : 7.5;
    let eye = at(-chase, 2.34, 2.23),
      aim = at(2.8, 0.77, -0.15);
    if (m === 1) {
      eye = loc((Math.floor((s + 38) / 100) + 1) * 100 - 38, 3.45, -12).p;
      aim = at(0, 0.66);
    }
    if (m === 2) {
      eye = at(0.1, 1.136);
      aim = at(16, 0.5);
    }
    if (m === 3) {
      eye = at(-18, 84, 4);
      aim = at(15, 0);
    }
    if (m === 4) {
      eye = new V(-128, 5.2, 13);
      aim = new V(-42, 1, 7);
    }
    controls.enabled = m === 5;
    if (m === 5) {
      if (cut) {
        cam.position.copy(at(-10, 4, 7));
        controls.target.copy(p);
      }
      controls.update();
    } else {
      cam.position.lerp(
        eye,
        cut || m === 2 || m === 1 || !live.speed ? 1 : 0.83,
      );
      look.lerp(aim, cut || m === 2 || !live.speed ? 1 : 0.85);
      cam.lookAt(look);
    }
    cam.fov =
      m === 1 ? Math.min(44, 16 + 300 / eye.distanceTo(p)) : m === 2 ? 73 : 40;
    cam.updateProjectionMatrix();
    for (const car of g.cars) {
      const model = vehicles[car.id],
        z = loc(
          T.MathUtils.lerp(prev.cars[car.id].s, car.s, blend),
          0,
          car.lane,
        ),
        dist = cam.position.distanceTo(z.p);
      model.root.visible =
        !car.out && dist < 550 && (!car.finish || g.finished);
      if (model.root.visible) {
        model.root.position.copy(z.p);
        model.root.rotation.y = -z.angle;
        model.update(car, dist < (px ? 72 : 30) || car.id === f);
      }
    }
    const night = live.night,
      cloud = g.rain || g.weather === 1 ? 0.8 : 0;
    rain.visible = g.rain > 0;
    rain.position.copy(cam.position);
    rain.position.y -= (g.time * 24) % 12;
    sky.position.copy(cam.position);
    sky.material.uniforms.cloud.value = cloud;
    sky.material.uniforms.light.value = night ? 0.26 : 1;
    road.roughness = 0.88 - g.water * 0.75;
    scene.fog!.color.set(night ? "#1c3045" : cloud ? "#b4c2cb" : "#bfd9f1");
    (scene.fog as T.FogExp2).density = g.rain ? 0.004 : 0.00105;
    sun.position.copy(at(-32, 52 + Math.cos(g.time * 0.002) * 7, -39));
    sun.target.position.copy(p);
    lights.forEach((light, i) => {
      light.intensity = night ? 380 : 0;
      if (night)
        light.position.copy(
          loc(Math.floor(c.s / 32) * 32 + (i - 2) * 32, 9, i % 2 ? 10 : -10).p,
        );
    });
    sun.intensity = night ? 0.58 : 2.28 - cloud * 1.75;
    hemi.intensity = night ? 0.44 : 1.62;
    r.render(scene, cam);
    last = g.ticks;
    mode = m;
    focus = f;
  }
  draw(performance.now());
  return () => {
    obs.disconnect();
    cancelAnimationFrame(frame);
    controls.dispose();
    scene.traverse((o) => {
      if (o instanceof T.Mesh || o instanceof T.LineSegments) {
        o.geometry.dispose();
        o.material.map?.dispose();
        o.material.dispose();
      }
    });
    sun.shadow.dispose();
    env.dispose();
    r.dispose();
    r.domElement.remove();
  };
}
