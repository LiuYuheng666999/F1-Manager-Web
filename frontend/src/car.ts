import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { tires, type Car } from "./types";
export function label(text: string, bg: string, fg: string, size = 90) {
  const c = document.createElement("canvas");
  c.width = 768;
  c.height = 128;
  const x = c.getContext("2d")!;
  x.fillStyle = bg;
  x.fillRect(0, 0, 768, 128);
  x.fillStyle = fg;
  x.font = "italic 1000 " + size + "px Arial";
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.fillText(text, 384, 68, 720);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}
export function merge(group: T.Group) {
  const by = new Map<T.Material, T.BufferGeometry[]>();
  for (const o of [...group.children]) {
    if (!(o instanceof T.Mesh) || Array.isArray(o.material)) continue;
    o.updateMatrix();
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(o.matrix);
    g.deleteAttribute("uv");
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!by.has(o.material)) by.set(o.material, []);
    by.get(o.material)!.push(g);
    group.remove(o);
  }
  for (const [m, geo] of by) {
    const obj = new T.Mesh(mergeGeometries(geo), m);
    obj.castShadow = obj.receiveShadow = true;
    group.add(obj);
    geo.forEach((g) => g.dispose());
  }
}
const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
export function makeCar(color: string, team: string, number: number) {
  const root = new T.Group(),
    body = new T.Group(),
    low = new T.Group();
  root.add(body, low);
  const mat = (c: string, r = 0.37, m = 0.23) =>
    new T.MeshStandardMaterial({
      color: c,
      roughness: r,
      metalness: m,
      side: T.DoubleSide,
    });
  const paint = mat(color, 0.24, 0.32),
    carbon = mat("#11161e"),
    black = mat("#0e0e11", 0.7, 0.08),
    steel = mat("#78818c", 0.21, 0.75),
    rim = mat("#252833", 0.42, 0.62),
    white = mat("#eeeff5"),
    visor = mat("#1a385a", 0.14, 0.76);
  const brake = new T.MeshBasicMaterial({ color: 0xff3227 });
  function piece(
    p: T.Group,
    geometry: T.BufferGeometry,
    m: T.Material,
    x = 0,
    y = 0,
    z = 0,
  ) {
    const o = new T.Mesh(geometry, m);
    o.position.set(x, y, z);
    p.add(o);
    return o;
  }
  function box(
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    p = body,
    r = 0,
  ) {
    return piece(
      p,
      r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d),
      m,
      x,
      y,
      z,
    );
  }
  function rod(a: T.Vector3, b: T.Vector3, r: number, m = carbon) {
    const c = a.clone().lerp(b, 0.5),
      o = piece(
        body,
        new T.CylinderGeometry(r, r, a.distanceTo(b), 8),
        m,
        c.x,
        c.y,
        c.z,
      );
    o.quaternion.setFromUnitVectors(v(0, 1, 0), b.clone().sub(a).normalize());
  }
  function loft(m: T.Material, sections: number[][], offset = 0) {
    const pos: number[] = [],
      idx: number[] = [];
    sections.forEach(([x, y, w, h], i) => {
      for (let k = 0; k < 20; k++) {
        let a = (k * Math.PI) / 10;
        pos.push(x, y + h * Math.sin(a), offset + w * Math.cos(a));
        if (i) {
          const u = i * 20 + k,
            t = i * 20 + ((k + 1) % 20);
          idx.push(u - 20, t - 20, t, u - 20, t, u);
        }
      }
    });
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    piece(body, g, m);
  }
  box(carbon, -0.24, 0.135, 0, 3.85, 0.076, 1.65, body, 0.03);
  loft(paint, [
    [-2.02, 0.4, 0.12, 0.14],
    [-1.5, 0.52, 0.21, 0.32],
    [-0.69, 0.56, 0.38, 0.4],
    [0.42, 0.464, 0.355, 0.29],
    [1.15, 0.435, 0.288, 0.218],
    [2.54, 0.3, 0.09, 0.08],
    [2.66, 0.28, 0.025, 0.04],
  ]);
  loft(carbon, [
    [-1.98, 0.63, 0.07, 0.04],
    [-0.98, 0.84, 0.155, 0.22],
    [-0.63, 0.94, 0.19, 0.25],
    [-0.51, 0.96, 0.18, 0.225],
  ]);
  piece(
    body,
    new T.SphereGeometry(0.16, 20, 14),
    black,
    -0.49,
    1.046,
    0,
  ).scale.set(0.36, 0.82, 1);
  box(paint, -1.18, 0.955, 0, 1.19, 0.18, 0.026).rotation.z = 0.24;
  box(black, 0.005, 0.719, 0, 0.92, 0.088, 0.59, body, 0.04);
  piece(body, new T.SphereGeometry(0.205, 24, 16), white, -0.145, 0.825, 0);
  piece(
    body,
    new T.SphereGeometry(0.211, 24, 16),
    visor,
    -0.135,
    0.852,
    0,
  ).scale.set(1, 0.36, 0.99);
  rod(v(0.47, 0.707, 0), v(0.35, 1, 0), 0.027);
  piece(
    body,
    new T.TorusGeometry(0.35, 0.035, 8, 28, Math.PI),
    carbon,
    -0.07,
    0.99,
    0,
  ).rotation.set(Math.PI / 2, 0, -Math.PI / 2);
  for (const s of [-1, 1]) {
    const z = (x: number) => x * s;
    loft(
      paint,
      [
        [-1.8, 0.3, 0.01, 0.08],
        [-1.12, 0.37, 0.22, 0.17],
        [-0.15, 0.445, 0.374, 0.24],
        [0.4, 0.493, 0.34, 0.208],
        [0.54, 0.52, 0.28, 0.164],
      ],
      z(0.455),
    );
    loft(
      carbon,
      [
        [-1.47, 0.33, 0.06, 0.07],
        [-0.65, 0.36, 0.18, 0.11],
        [0.38, 0.42, 0.134, 0.118],
      ],
      z(0.636),
    );
    box(carbon, -0.26, 0.171, z(0.805), 2.8, 0.09, 0.044);
    box(paint, 0.28, 0.792, z(0.65), 0.19, 0.1, 0.24, body, 0.033);
    rod(v(0.21, 0.63, z(0.35)), v(0.31, 0.78, z(0.68)), 0.014);
    rod(v(-0.46, 0.78, z(0.3)), v(-0.14, 1, z(0.32)), 0.035);
    rod(v(-0.14, 1, z(0.32)), v(0.15, 1, z(0.29)), 0.03);
    for (const x of [-1.78, 1.78]) {
      for (const y of [0.23, 0.45])
        for (const dx of [-0.39, 0.4])
          rod(v(x + dx, y + 0.058, z(0.18)), v(x, y, z(0.805)), 0.022);
      rod(v(x - 0.13, 0.63, z(0.16)), v(x, 0.22, z(0.74)), 0.019, steel);
    }
    box(carbon, 2.42, 0.247, z(0.95), 0.61, 0.28, 0.038, body, 0.016);
    box(paint, -2.285, 0.772, z(0.543), 0.52, 0.493, 0.048, body, 0.023);
    box(carbon, -2.28, 0.78, z(0.57), 0.38, 0.216, 0.01);
    rod(v(-1.89, 0.21, z(0.08)), v(-2.25, 0.81, z(0.08)), 0.043);
  }
  for (let n = 0; n < 4; n++)
    box(
      n === 2 ? paint : carbon,
      2.62 - n * 0.13,
      0.163 + n * 0.059,
      0,
      0.177,
      0.037,
      1.92,
    ).rotation.z = -0.22;
  for (let j = -4; j <= 4; j++)
    box(carbon, -1.977, 0.158, 0.132 * j, 0.47, 0.193, 0.03).rotation.z = -0.16;
  box(carbon, -2.24, 0.678, 0, 0.39, 0.058, 1.09).rotation.z = 0.21;
  box(carbon, -2.39, 0.827, 0, 0.185, 0.26, 1.083, body, 0.027);
  box(paint, -2.422, 0.971, 0, 0.155, 0.035, 1.105);
  box(carbon, -2.194, 0.356, 0, 0.24, 0.32, 0.198);
  for (let j = 0; j < 5; j++)
    box(brake, -2.326, 0.278 + j * 0.038, 0, 0.012, 0.023, 0.101);
  piece(
    body,
    new T.CylinderGeometry(0.094, 0.094, 0.235, 16),
    steel,
    -2.064,
    0.549,
    0,
  ).rotation.z = Math.PI / 2;
  piece(
    body,
    new T.CylinderGeometry(0.081, 0.081, 0.015, 16),
    black,
    -2.19,
    0.549,
    0,
  ).rotation.z = Math.PI / 2;
  for (const s of [-1, 1]) {
    rod(v(-1.46, 0.75, 0.078 * s), v(-0.77, 0.965, 0.169 * s), 0.027, paint);
    rod(v(-1.0, 0.506, 0.515 * s), v(0.29, 0.566, 0.822 * s), 0.034, carbon);
    box(carbon, -1.3, 0.161, s * 0.742, 0.38, 0.21, 0.035).rotation.z = -0.26;
  }
  merge(body);
  const logo = new T.MeshBasicMaterial({
    map: label(
      team.split(" ")[0].toUpperCase().split("").join(" "),
      "#10141a",
      color,
      94,
    ),
  });
  const flap = piece(
    body,
    new T.PlaneGeometry(1.04, 0.217),
    logo,
    -2.486,
    0.829,
    0,
  );
  flap.rotation.y = -Math.PI / 2;
  const line = mat("#ffcc2c");
  const wheels = [0, 1, 2, 3].map((i) => {
    const outer = new T.Group(),
      wheel = new T.Group(),
      s = i % 2 ? 1 : -1,
      depth = i < 2 ? 0.329 : 0.397;
    outer.position.set(i < 2 ? 1.78 : -1.78, 0.361, s * (1 - depth / 2));
    root.add(outer);
    outer.add(wheel);
    const profile = [
      [0.212, -0.5],
      [0.313, -0.5],
      [0.346, -0.47],
      [0.36, -0.39],
      [0.36, 0.39],
      [0.346, 0.47],
      [0.313, 0.5],
      [0.212, 0.5],
      [0.212, -0.5],
    ].map(([a, b]) => new T.Vector2(a, b * depth));
    piece(wheel, new T.LatheGeometry(profile, 36), black).rotation.x =
      Math.PI / 2;
    for (const [radius, width, m] of [
      [0.293, 0.009, line],
      [0.315, 0.003, line],
      [0.236, 0.01, steel],
    ] as const)
      piece(
        wheel,
        new T.TorusGeometry(radius, width, 6, 36),
        m,
        0,
        0,
        s * depth * 0.502,
      );
    piece(
      wheel,
      new T.CylinderGeometry(0.218, 0.218, depth * 0.93, 32),
      rim,
    ).rotation.x = Math.PI / 2;
    piece(
      wheel,
      new T.CylinderGeometry(0.135, 0.135, depth * 0.95, 28),
      steel,
    ).rotation.x = Math.PI / 2;
    for (let k = 0; k < 10; k++) {
      const a = (k * Math.PI) / 5;
      box(
        carbon,
        0.112 * Math.sin(a),
        0.112 * Math.cos(a),
        s * depth * 0.49,
        0.027,
        0.205,
        0.017,
        wheel,
      ).rotation.z = -a;
    }
    piece(
      wheel,
      new T.CylinderGeometry(0.05, 0.05, depth + 0.02, 8),
      line,
    ).rotation.x = Math.PI / 2;
    merge(wheel);
    return { outer, wheel };
  });
  box(paint, 0, 0.428, 0, 4.61, 0.51, 1.14, low);
  box(carbon, -2.3, 0.81, 0, 0.32, 0.292, 1.12, low);
  for (let x of [-1.78, 1.78])
    for (let z of [-0.803, 0.803])
      box(black, x, 0.36, z, 0.72, 0.72, 0.39, low);
  merge(low);
  const shadowMask = document.createElement("canvas");
  shadowMask.width = shadowMask.height = 128;
  const ctx = shadowMask.getContext("2d")!,
    fade = ctx.createRadialGradient(64, 64, 12, 64, 64, 64);
  fade.addColorStop(0, "#000");
  fade.addColorStop(0.54, "#000c");
  fade.addColorStop(1, "#0000");
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 128, 128);
  const shadow = new T.MeshBasicMaterial({
    map: new T.CanvasTexture(shadowMask),
    transparent: true,
    opacity: 0.91,
    depthWrite: false,
  });
  piece(root, new T.PlaneGeometry(6.1, 2.85), shadow, 0, 0.055, 0).rotation.x =
    -Math.PI / 2;
  return {
    root,
    update(c: Car, detail: boolean) {
      body.visible = detail;
      low.visible = !detail;
      root.position.y = c.lane > 7.7 ? 0.05 : 0;
      body.rotation.z = c.chassis[0];
      body.rotation.x = c.chassis[1];
      body.position.y = -c.chassis[2];
      brake.color.set(c.brake > 0.15 ? "#ff2d15" : "#701010");
      line.color.set(tires[c.compound]);
      flap.rotation.x = c.drs ? -0.72 : 0;
      wheels.forEach(({ outer, wheel }, i) => {
        outer.visible = detail;
        outer.rotation.y = i < 2 ? -c.steer : 0;
        wheel.rotation.z = -c.s / 0.36;
      });
    },
  };
}
