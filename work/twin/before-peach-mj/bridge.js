import * as T from 'three';
import {bridgeLevel} from './lake-ground.js';

const HALF_LENGTH = 12;
const RADIUS = 4.30;
const RAIL_Z = 1.66;
const FLIGHT_STEPS = 34;
const TREAD = HALF_LENGTH / FLIGHT_STEPS;
const SIDES = [-1, 1];
const PI = Math.PI;
const SNOW = 0xf7fbff;
const ASHLAR = 0xd8e2f0;
const GRANITE = 0xe1ebfa;
const RECESS = 0x9cadbf;
const MORTAR = 0x87919a;

// A rounded crest, straight flights and a short easing into each bank.
function crown(x) {
  const d = Math.min(Math.abs(x), HALF_LENGTH);
  const grade = 4.23 / (HALF_LENGTH - 3.8 / 2 - 1.25 / 2);
  if (d < 3.8) return 5.15 - grade * d * d / 7.6;
  if (d > 10.75) return .92 + grade * (HALF_LENGTH - d) ** 2 / 2.5;
  return 5.15 - grade * (d - 1.9);
}

function riser(x) {
  return crown(Math.round(Math.abs(x) / TREAD) * TREAD);
}

export const bridgeHeight = x => bridgeLevel(riser(x));

// Flat dressed faces and soft snow use separate indexed batches. Stone UVs
// are projected in metres, including the barrel and the returns of the piers.
class Surface {
  constructor(smooth = false) {
    this.smooth = smooth;
    this.positions = [];
    this.colors = [];
    this.uv = [];
    this.indices = [];
  }

  vertices(points, color, light, u = 0, v = 2) {
    const start = this.positions.length / 3;
    const tint = Array.isArray(color) ? null : new T.Color(color);
    points.forEach((p, i) => {
      const s = Array.isArray(light) ? light[i] : light;
      const rgb = tint ?? color[i];
      this.positions.push(p[0], bridgeLevel(p[1]), p[2]);
      this.colors.push(rgb.r * s, rgb.g * s, rgb.b * s);
      this.uv.push(p[u], p[v]);
    });
    return start;
  }

  face(points, color, light = 1) {
    const a = new T.Vector3(...points[0]);
    const normal = new T.Vector3(...points[1]).sub(a).cross(new T.Vector3(...points[2]).sub(a));
    const x = Math.abs(normal.x), y = Math.abs(normal.y), z = Math.abs(normal.z);
    const start = this.vertices(points, color, light, x > Math.max(y, z) ? 2 : 0, y > Math.max(x, z) ? 2 : 1);
    for (let i = 2; i < points.length; i++) this.indices.push(start, start + i - 1, start + i);
  }

  // Wind each cross-section facing the direction of travel.
  loft(rows, color, light = [], wrap = true) {
    const n = rows[0].length;
    const bases = this.smooth && rows.map((row, k) => this.vertices(row, color, light[k] ?? 1));
    for (let k = 1; k < rows.length; k++) {
      const lo = rows[k - 1], hi = rows[k];
      const a = light[k - 1] ?? 1, b = light[k] ?? 1;
      for (let i = 0; i < (wrap ? n : n - 1); i++) {
        const j = (i + 1) % n;
        if (this.smooth) {
          const l = bases[k - 1], h = bases[k];
          this.indices.push(l + i, l + j, h + j, l + i, h + j, h + i);
        } else {
          this.face([lo[i], lo[j], hi[j], hi[i]], color, [a, a, b, b]);
        }
      }
    }
  }

  mesh(name, map = null) {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3));
    geometry.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
    geometry.setIndex(this.indices);
    geometry.computeVertexNormals();
    const material = new T.MeshStandardMaterial({ map, vertexColors: true, roughness: this.smooth ? .86 : .97 });
    const mesh = new T.Mesh(geometry, material);
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
}

function rectangle(x, y, z, w, d) {
  return [[x - w, y, z + d], [x + w, y, z + d], [x + w, y, z - d], [x - w, y, z - d]];
}

function chamfered(x, y, z, r) {
  return [[-.79, 1], [.79, 1], [1, .79], [1, -.79], [.79, -1], [-.79, -1], [-1, -.79], [-1, .79]]
    .map(([u, v]) => [x + u * r, y, z + v * r]);
}

// Clip each course against both the springing of the arch and the soffit
// of the string course. The projecting arch moulding hides the chord ends.
function clip(points, distance) {
  const result = [];
  points.forEach((a, i) => {
    const b = points[(i + 1) % points.length];
    const keep = distance(...a) >= 0;
    if (keep) result.push(a);
    if (keep === (distance(...b) >= 0)) return;
    const at = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    let lo = 0, hi = 1;
    for (let j = 0; j < 13; j++) {
      const t = (lo + hi) * .5;
      if ((distance(...at(t)) >= 0) === keep) lo = t;
      else hi = t;
    }
    result.push(at((lo + hi) * .5));
  });
  return result;
}

// Broad rain streaks run down several stones. Bake their colour into a
// sparse surface grid so it survives packing with the shared stone texture.
function weatheredFace(stone, face, color, rand) {
  const moss = new T.Color(0x969973);
  function tint([x, y]) {
    const bleed = .5 + .16 * Math.sin(x * 4.3 + y) + .15 * Math.sin(x * 11 - y * .8) + .12 * Math.sin(x * 16 + y * 5);
    const wet = .59 + .41 * T.MathUtils.smoothstep(y - .24 * bleed, .03, .68);
    const shadow = 1 - .27 * T.MathUtils.smoothstep(y - crown(x), -.65, -.18);
    const stain = T.MathUtils.smoothstep(bleed + .21 * rand() - .09 * y, .58, .88);
    return new T.Color(color).lerp(moss, stain * .73).multiplyScalar(
      wet * shadow * (1.065 - .32 * bleed + .16 * (rand() - .5))
    );
  }
  if (face.length !== 4) {
    stone.face(face, face.map(tint));
    return;
  }
  const [a, b, c, d] = face;
  const mix = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t);
  const points = [];
  for (let i = 0; i <= 3; i++) {
    const l = mix(a, d, i / 3), r = mix(b, c, i / 3);
    for (let j = 0; j <= 5; j++) points.push(mix(l, r, j / 5));
  }
  const first = stone.vertices(points, points.map(tint), 1, 0, 1);
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 5; j++) {
      const v = first + i * 6 + j;
      stone.indices.push(v, v + 1, v + 7, v, v + 7, v + 6);
    }
  }
}

function masonry(stone, side, rand) {
  const cuts = [.069, .48, .905, 1.36, 1.77, 2.22, 2.622, 3.055, 3.42, 3.84, 4.225, 4.62, 5.06];
  const palette = [0xc5d5ec, 0xc2d3df, 0xd1dceb, 0xcbd8df, 0xb9cbda, 0xcdd5dc];
  for (let row = 1; row < cuts.length; row++) {
    const y0 = cuts[row - 1] + .008, y1 = cuts[row] - .008;
    let left = -HALF_LENGTH;
    while (left < HALF_LENGTH) {
      const width = left === -HALF_LENGTH && row % 2 ? .54 : .75 + rand() * .52;
      const right = left + width > HALF_LENGTH - .32 ? HALF_LENGTH : left + width;
      const a = left + .009, b = right - .009;
      left = right;
      let corners = [[a, y0], [b, y0], [b, y1], [a, y1]];
      corners = clip(corners, (x, y) => crown(x) - .15 - y);
      corners = clip(corners, (x, y) => Math.hypot(x, y) - 4.663);
      // Discard slivers before subdividing, preserving distinct packed vertices.
      corners = corners.filter(([x, y], i) => {
        const next = corners[(i + 1) % corners.length];
        return Math.hypot(x - next[0], y - next[1]) > .008;
      });
      if (corners.length < 3) continue;
      if (side < 0) corners.reverse();
      const cx = corners.reduce((sum, p) => sum + p[0], 0) / corners.length;
      const cy = corners.reduce((sum, p) => sum + p[1], 0) / corners.length;
      const depth = 1.717 + rand() * .029;
      const block = (z, bevel) => corners.map(([x, y]) => [
        x + (cx - x) * bevel, y + (cy - y) * bevel * 1.63, side * z
      ]);
      const face = block(depth, .036 + rand() * .024);
      for (const point of face) {
        const weather = Math.sin(point[0] * 31.4 + point[1] * 9.3);
        point[0] += weather * .013;
        point[1] += weather * .009;
      }
      // Neighbouring blocks come from different beds. Keep one tone per
      // stone across the bevel and the weathered front.
      const value = 1.08 + .18 * Math.sin(34.7 * cx + 17.21 * cy);
      const color = new T.Color(palette[Math.floor(rand() * palette.length)]).multiplyScalar(value);
      const damp = row === 1 ? .61 : .92;
      const joint = .61 + .095 * Math.cos(11.4 * cx + 29.3 * cy);
      stone.loft([block(1.66, 0), block(depth - .017, 0), face], color, [.31, damp * joint, damp]);
      weatheredFace(stone, face, color, rand);
      if (corners.length !== 4 || cy > 2.6 || rand() > .43 || Math.hypot(cx, cy) < 5.2) continue;
      // Small colonies of lichen follow damp bed joints, away from the crown.
      const seed = rand() < .5 ? a + .136 : b - .136;
      for (let i = 0; i < 7; i++) {
        const x = T.MathUtils.clamp(seed + (rand() - .5) * .37, a + .056, b - .056);
        const y = y0 + .051 + .266 * rand() ** 2;
        if (y > crown(x) - .32) continue;
        const radius = Math.min(.012 + .052 * rand(), .7 * (x - a), .7 * (b - x), .78 * (y - y0));
        const z = side * (depth + .002 + i * .0007);
        const patch = Array.from({ length: 10 }, (_, j) => {
          const t = side * j * 2 * PI / 10, r = radius * (.37 + rand() * .94);
          return [x + r * Math.cos(t), y + r * Math.sin(t) * .81, z];
        });
        const ochre = new T.Color(i % 2 ? 0xb5b891 : 0xaaa679);
        const colors = patch.map(() => ochre.clone().lerp(new T.Color(color), .34 + rand() * .66));
        const start = stone.vertices([[x, y, z], ...patch], [ochre, ...colors], damp * (.8 + .23 * rand()), 0, 1);
        for (let j = 0; j < 10; j++) stone.indices.push(start, start + j + 1, start + (j + 1) % 10 + 1);
      }
    }
  }
}

function archPoint(angle, radius, z) {
  return [radius * Math.sin(angle), radius * Math.cos(angle), z];
}

function blossom(stone, x, y, z, side, r) {
  const ring = (scale, depth, petals) => Array.from({ length: 30 }, (_, i) => {
    const t = side * i * PI / 15;
    const size = r * (scale + petals * Math.sin(t * 5));
    return [x + size * Math.cos(t), y + size * Math.sin(t), z + side * depth * r];
  });
  const bud = ring(.18, .278, 0);
  stone.loft([ring(1, 0, 0), ring(.91, .11, 0), ring(.83, .13, 0), ring(.75, .035, 0)], GRANITE, [.58, .99, 1, .62]);
  stone.loft([ring(.6, .026, .16), ring(.52, .145, .14), bud], GRANITE, [.67, .96, .73]);
  stone.face(bud, GRANITE);
}

function arch(stone, snow, rand) {
  const count = 37;
  const angle = i => PI * (i / count - .5);
  const points = Array.from({ length: count + 1 }, (_, i) => archPoint(angle(i), RADIUS + .055, 0));
  for (let i = 1; i <= 20; i++) {
    const x = RADIUS + .055 + (HALF_LENGTH - RADIUS - .055) * i / 20;
    points.unshift([-x, 0]);
    points.push([x, 0]);
  }
  for (let i = 1; i < points.length; i++) {
    const [a, ay] = points[i - 1], [b, by] = points[i];
    const topA = crown(a) - .12, topB = crown(b) - .12;
    for (const s of SIDES) {
      const z = 1.674 * s;
      const face = [[a, ay, z], [b, by, z], [b, topB, z], [a, topA, z]];
      stone.face(s > 0 ? face : face.reverse(), MORTAR, .67);
    }
    stone.face([[a, ay, -1.674], [b, by, -1.674], [b, by, 1.674], [a, ay, 1.674]], MORTAR, .5);
    stone.face([[a, topA, 1.674], [b, topB, 1.674], [b, topB, -1.674], [a, topA, -1.674]], MORTAR);
  }

  for (const s of SIDES) {
    masonry(stone, s, rand);
    const x = HALF_LENGTH * s;
    stone.face([[x, .045, 1.72 * s], [x, .045, -1.72 * s], [x, .84, -1.72 * s], [x, .84, 1.72 * s]], ASHLAR);
    const rows = [[-.55, 1.8], [.06, 1.8], [.103, 1.776], [.124, 1.75]].map(([y, d]) =>
      rectangle(s * 8.13, y, 0, 3.87, d));
    stone.loft(rows, RECESS, [.22, .48, .85, .76]);
    stone.face(rows.at(-1), RECESS);
  }

  for (let i = 0; i < count; i++) {
    const a = angle(i), b = angle(i + 1);
    const key = i === (count - 1) / 2;
    const zCuts = i % 2 ? [-1.76, -1.238, -.39, .49, 1.31, 1.76] : [-1.76, -.86, -.033, .85, 1.76];
    for (let j = 1; j < zCuts.length; j++) {
      const u = zCuts[j - 1], v = zCuts[j];
      const panel = (r, gap) => [
        archPoint(a + gap / r, r, u + gap), archPoint(b - gap / r, r, u + gap),
        archPoint(b - gap / r, r, v - gap), archPoint(a + gap / r, r, v - gap)
      ];
      const face = panel(RADIUS, .018);
      const ao = z => .42 + .42 * (z / 1.76) ** 2;
      stone.loft([panel(4.37, .006), panel(4.313, .006), face], ASHLAR, [.17, .36, .63]);
      stone.face(face, ASHLAR, [ao(u), ao(u), ao(v), ao(v)]);
    }
    for (const s of SIDES) {
      const front = (inner, outer, z, gap) => {
        const points = [archPoint(a + gap, inner, z * s), archPoint(b - gap, inner, z * s),
          archPoint(b - gap, outer, z * s), archPoint(a + gap, outer, z * s)];
        return s > 0 ? points : points.reverse();
      };
      const depth = key ? 1.85 : 1.81 + rand() * .009;
      const tone = key ? GRANITE : [0xcacfd3, ASHLAR, 0xdbe6f2, 0xcedce8][i % 4];
      const face = front(4.302, 4.735, depth, .006);
      stone.face(front(4.293, 4.41, 1.68, 0), MORTAR, .52);
      stone.loft([front(4.288, 4.764, 1.662, .001), front(4.288, 4.764, depth - .019, .0014), face], tone, [.29, .59, .93]);
      stone.face(face, tone, .84 + rand() * .15);
      for (const [r, w, z] of [[4.31, .052, 1.839], [4.719, .074, 1.848]]) {
        const lip = front(r + .012, r + w - .012, z, .002);
        stone.loft([front(r, r + w, 1.745, .0008), front(r, r + w, z - .015, .0008), lip], GRANITE, [.59, .82, 1]);
        stone.face(lip, GRANITE);
      }
      if (key) blossom(stone, 0, 4.536, depth * s, s, .149);
      if (Math.abs((a + b) / 2) < 1.09 && rand() > .15) {
        const drift = t => {
          const thickness = .023 + rand() * .015;
          const cross = [[4.78, 1.708], [4.793 + thickness, 1.736], [4.79 + thickness * .8, 1.816], [4.782, 1.842]];
          const row = cross.map(([r, z]) => archPoint(t, r, s * z));
          return s > 0 ? row : row.reverse();
        };
        snow.loft([drift(a), drift((a + b) * .5), drift(b)], SNOW, [.69, .85, .73], false);
      }
    }
  }
}

function stairs(stone, snow, rand, settled) {
  for (let i = -FLIGHT_STEPS; i <= FLIGHT_STEPS; i++) {
    const left = Math.max(-HALF_LENGTH, (i - .5) * TREAD);
    const right = Math.min(HALF_LENGTH, (i + .5) * TREAD);
    const mid = (left + right) / 2;
    const height = riser(mid);
    const seams = [-1.53, -.49 + .19 * (i % 2), .51 + .19 * (i % 2), 1.53];
    for (let k = 1; k < seams.length; k++) {
      const z = (seams[k] + seams[k - 1]) * .5;
      const width = (right - left) * .5, depth = (seams[k] - seams[k - 1]) * .5;
      const slab = (inset, offset) => rectangle(mid, height - offset, z, width - inset, depth - inset);
      const cap = slab(.01, .009);
      const color = rand() < .4 ? ASHLAR : GRANITE;
      stone.loft([slab(.002, .255), slab(.002, .042), cap], color, [.49, .82, .98]);
      stone.face(cap, color, .74);
    }

    // The worn track winds through the centre. Sample the same wind field
    // on adjoining treads, so the drift continues over the front edge.
    function cover(x, z) {
      const lane = z - .19 * Math.sin(x * .88 + 1.1) - .1 * Math.sin(2.19 * x);
      const curl = .31 * Math.cos(1.71*x + 1.34*z) + .18 * Math.sin(4.49*x - 3.14*z);
      const crust = .012 * Math.sin(9.41*x + 6.2*z) + .009 * Math.cos(16.8*z - 2.1*x);
      const drift = Math.min(1, Math.abs(lane) * .82 + curl);
      return height - .033 + .083 * drift + .058 * (Math.abs(z) / 1.48) ** 4 + crust;
    }
    const rows = [];
    for (let k = 0; k <= 20; k++) {
      const z = 1.48 * (k / 10 - 1);
      const a = left + .006 + (i <= 0 ? rand() * .021 : 0);
      const b = right - .006 - (i >= 0 ? rand() * .021 : 0);
      rows.push([[b, height - .053, z], [b - .023, cover(b, z) - .005, z],
        [mid, cover(mid,z), z], [a + .023, cover(a,z) - .005, z], [a, height - .053, z]]);
    }
    // Signed depth lets the same seeded wind that uncovers bark and
    // bluestone eat into the last few millimetres on the stair.
    const deck = bridgeLevel(height - .009);
    for (const [k, row] of rows.entries()) {
      const tint = new T.Color(SNOW).multiplyScalar(.994 - .26 * (Math.abs(k - 10) / 10) ** 4);
      for (const [j, [x, y, z]] of row.entries()) {
        const top = bridgeLevel(y);
        const p = settled.point(x, top, z, tint, top - deck, .014);
        if (j && k) settled.quad(p-6, p-5, p, p-1);
      }
    }
    for (let j = 0; j < 3; j++) {
      const x = mid + (rand() - .5) * .087;
      const z = (rand() < .5 ? 1 : -1) * 1.33 * Math.sqrt(rand());
      const y = Math.max(height - .009, cover(x,z)) + .005;
      const theta = rand() * 2 * PI, r = .012 + rand() * .013;
      const petal = [[-1, 0], [-.36, .56], [.38, .63], [.96, .3], [.82, 0], [1, -.26], [.33, -.62], [-.46, -.49]];
      snow.face(petal.map(([u, v]) => [x + r * (u * Math.cos(theta) - v * Math.sin(theta)),
        y + r * .25 * v * v, z + r * (u * Math.sin(theta) + v * Math.cos(theta))]),
      rand() > .36 ? 0xfcb7c3 : 0xe98ba2);
    }
  }
}

function post(stone, snow, x, z, rand) {
  const y = crown(x);
  const profile = [
    [-.077, .18, .52], [.095, .18, .89], [.131, .144, 1], [.15, .144, .71], [.168, .126, .68],
    [.872, .121, .96], [.9, .135, 1], [.939, .135, .85], [.957, .117, .68],
    [.989, .117, .7], [1.01, .153, .9], [1.054, .153, 1], [1.082, .117, .87]
  ];
  const shaft = profile.map(([dy, r]) => chamfered(x, y + dy, z, r));
  stone.loft(shaft, GRANITE, profile.map(p => p[2]));
  stone.face(shaft.at(-1), GRANITE);
  const circle = (dy, r, wave = 0) => Array.from({ length: 16 }, (_, i) => {
    const t = i * PI / 8;
    const radius = r + wave * Math.cos(8 * t);
    return [x + radius * Math.sin(t), y + dy, z + radius * Math.cos(t)];
  });
  const bud = [[1.069, .122], [1.11, .143, .006], [1.155, .151, .008], [1.206, .131, .008], [1.248, .086]];
  stone.loft(bud.map(p => circle(...p)), GRANITE, [.56, .75, .99, .98, .84]);
  const top = 1.305 + .02 * rand();
  const cap = [circle(1.211, .108), circle(1.236, .128), circle(1.257, .121), circle(1.287, .091), circle(top, .038)];
  for (const row of cap) for (const p of row) {
    p[1] += (rand() - .5) * .014 + .015 * Math.sin(3.1*x) * (p[0]-x) / .128;
  }
  snow.loft(cap, SNOW, [.64, .83, .97, 1, 1]);
  snow.face(cap.at(-1), SNOW);
}

// Raised frames on both sides of the lower rail, following the deck camber.
function frame(stone, a, b, z, side) {
  const border = (inset, depth) => {
    const l = a + inset, r = b - inset, lo = .158 + inset, hi = .372 - inset;
    const c = .037;
    const corners = [[l + c, lo], [r - c, lo], [r, lo + c], [r, hi - c], [r - c, hi], [l + c, hi], [l, hi - c], [l, lo + c]];
    const points = corners.map(([x, dy]) => [x, crown(x) + dy, z + side * depth]);
    return side > 0 ? points : points.reverse();
  };
  stone.loft([border(0, .082), border(.011, .101), border(.029, .101), border(.042, .082)], GRANITE, [.62, 1, .93, .62]);
}

// Carved cloud scrolls coil away from a five-petal rosette. The relief
// follows the bridge camber; only the inner, near rails need fine carving.
function scrolls(stone, left, right, z, side) {
  const mid = (left + right) / 2;
  const half = (right - left) / 2 - .071;
  blossom(stone, mid, crown(mid) + .266, z + .083*side, side, .068);
  for (const dir of SIDES) {
    const rows = [];
    for (let j = 0; j <= 23; j++) {
      const t = j / 23;
      const a = 7.3*t - 1.62;
      const x = mid + dir*(.064 + (half-.135)*Math.min(1, 2.3*t) + .063*(1-t)*Math.cos(a));
      const dy = .265 + .058*(1-.66*t)*Math.sin(a);
      const radius = .012 + .009*Math.sin(PI*t);
      const at = (height, extrude) => [x, crown(x)+dy+height, z+side*extrude];
      rows.push([at(-radius,.083),at(-radius*.46,.103),at(radius*.48,.103),at(radius,.083)]);
    }
    stone.loft(rows, GRANITE, [], false);
  }
}

function balustrade(stone, snow, side, rand) {
  const z = RAIL_Z * side;
  const posts = [-11.76, -9.67, -7.58, -5.49, -3.4, -1.26, 1.26, 3.4, 5.49, 7.58, 9.67, 11.76];
  for (const x of posts) post(stone, snow, x, z, rand);

  function beam(a, b, section, color, segments) {
    const contour = section.map(([dy, r]) => [dy, -r]).concat(section.slice().reverse());
    const rows = Array.from({ length: segments + 1 }, (_, k) => {
      const x = a + (b - a) * k / segments;
      return contour.map(([dy, dz]) => [x, crown(x) + dy, z + dz]);
    });
    stone.loft(rows, color);
    stone.face(rows[0].reverse(), color, .69);
    stone.face(rows.at(-1), color, .69);
  }

  const sill = [[-.228, .157], [-.205, .192], [-.189, .224], [-.093, .224], [-.074, .24],
    [-.038, .24], [-.017, .203], [.058, .203], [.077, .174]];
  for (let i = -12; i < 12; i++) beam(i + .003, i + .997, sill, i % 3 ? ASHLAR : GRANITE, 2);

  function snowLine(a, b, y, width, offset, amount) {
    const rows = Array.from({ length: 13 }, (_, k) => {
      const x = a + (b - a) * k / 12;
      const h = crown(x) + y, d = width + .01 * rand(), rise = amount * (.83 + .65 * rand() + .18 * Math.cos(6.7 * x));
      return [[-d, -.014], [-.94 * d, rise * .43], [-d * .5, rise * .94], [d * .34, rise],
        [.89 * d, rise * .71], [d, -.011]].map(([dz, dy]) => [x, h + dy, z + offset + dz]);
    });
    snow.loft(rows, SNOW, [], false);
  }
  for (let i = 1; i < posts.length; i++) {
    const a = posts[i - 1], b = posts[i], mid = .5 * (a + b);
    const sections = Math.abs(mid) < 4 || Math.abs(mid) > 10 ? 5 : 2;
    beam(a, b, [[.045, .146], [.119, .146], [.144, .084], [.382, .084],
      [.397, .12], [.438, .12], [.454, .106]], ASHLAR, sections);
    beam(a, b, [[.777, .085], [.793, .108], [.824, .108], [.842, .094],
      [.92, .094], [.942, .111], [.969, .111], [.987, .087]], GRANITE, sections);
    snowLine(a + .08, b - .08, .986, .119, .002, .082);
    snowLine(a + .1, b - .1, .453, .115, 0, .04);
    snowLine(a + .13, b - .13, .071, .053, .151 * side, .046);
    for (const s of SIDES) {
      frame(stone, a + .165, mid - .049, z, s);
      frame(stone, mid + .049, b - .165, z, s);
    }
    if (Math.abs(mid) < 5) {
      scrolls(stone, a + .165, mid - .049, z, -side);
      scrolls(stone, mid + .049, b - .165, z, -side);
    }
    // Cloud-shaped brackets soften the two pierced openings in every bay.
    for (const x of [a + .112, mid, b - .112]) {
      const prop = [[.43, .117], [.488, .095], [.526, .059], [.665, .057],
        [.708, .074], [.743, .109], [.785, .19], [.806, .19]];
      const ribs = prop.map(([dy, r]) => rectangle(x, dy, z, r, .078).map(([px, h, pz]) => [px, crown(px) + h, pz]));
      stone.loft(ribs, GRANITE, [.66, .93, .78, .95, .92, .98, .72, .54]);
    }
    if (Math.abs(mid) < 3) {
      for (const s of SIDES) blossom(stone, mid, crown(mid) + .267, z + .087 * s, s, .091);
    }
  }
}

export function buildBridge(scene, stoneMap, settled) {
  let seed = 49291;
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const stone = new Surface(), snow = new Surface(true);
  arch(stone, snow, rand);
  stairs(stone, snow, rand, settled);
  // A railing fits in a 16-bit index buffer on its own. Keep the snow
  // continuous across the bridge, including the caps on both railings.
  for (const side of SIDES) {
    const railing = new Surface();
    balustrade(railing, snow, side, rand);
    scene.add(railing.mesh('长春桥 · 栏杆', stoneMap));
  }
  scene.add(stone.mesh('长春桥 · 青石', stoneMap), snow.mesh('长春桥 · 积雪'));
}
