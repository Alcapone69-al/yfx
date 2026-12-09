// Camião da Trans CCM: cavalo mecânico de capô longo (como os Freightliner da frota), semi-reboque de plataforma
// e quatro tipos de carga tirados das fotos reais (paletes, tanques, lona, caixas).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const HALF = Math.PI / 2;
const BLUE = '#0000FE';

// ---------------------------------------------------------------- utilitários
export function canvasTex(w, h, draw, aniso = 8, srgb = true) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  return t;
}
export function drawContain(g, img, x, y, w, h) {
  const r = Math.min(w / img.width, h / img.height);
  const dw = img.width * r, dh = img.height * r;
  g.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}
const rb = (w, h, d, r = 0.04, seg = 3) => new RoundedBoxGeometry(w, h, d, seg, Math.max(0.001, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3)));
const cyl = (r, h, seg = 24, r2 = r) => new THREE.CylinderGeometry(r, r2, h, seg);
const both = (fn) => { fn(1); fn(-1); };

// junta geometrias por material → poucas chamadas de desenho
function kit() {
  const bucket = new Map();
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const put = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sc = one) => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.clearGroups();
    g.applyMatrix4(m4.compose(v.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), sc));
    if (!bucket.has(mat)) bucket.set(mat, []);
    bucket.get(mat).push(g);
  };
  const flush = (group, { shadow = true, noShadow = [] } = {}) => {
    for (const [mat, geos] of bucket) {
      const mesh = new THREE.Mesh(mergeGeometries(geos, false), mat);
      mesh.castShadow = shadow && !noShadow.includes(mat);
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    bucket.clear();
  };
  return { put, flush };
}

// perfil 2D → sólido extrudido em z, centrado (com bisel para apanhar reflexos)
function extrude(build, depth, bevel = 0.06, curve = 20) {
  const s = new THREE.Shape();
  build(s);
  const g = new THREE.ExtrudeGeometry(s, { depth: depth - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 5, curveSegments: curve });
  g.translate(0, 0, -(depth - 2 * bevel) / 2);
  g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------- materiais partilhados
export function materials() {
  const P = (o) => new THREE.MeshPhysicalMaterial(o);
  const S = (o) => new THREE.MeshStandardMaterial(o);
  return {
    white: P({ color: '#e7e9ec', roughness: 0.3, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.06 }),
    blueCab: P({ color: '#1f4fd6', roughness: 0.28, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05 }),
    trailer: P({ color: '#1838b8', roughness: 0.42, metalness: 0.25, clearcoat: 0.4, clearcoatRoughness: 0.2 }),
    glass: P({ color: '#05080d', roughness: 0.03, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0, envMapIntensity: 1.6 }),
    chrome: S({ color: '#ffffff', roughness: 0.07, metalness: 1 }),
    alu: S({ color: '#c9ced6', roughness: 0.26, metalness: 1 }),
    plate: S({ color: '#aeb4bd', roughness: 0.4, metalness: 1 }),
    plastic: S({ color: '#1b1d21', roughness: 0.6, metalness: 0 }),
    plasticDS: S({ color: '#1b1d21', roughness: 0.6, metalness: 0, side: THREE.DoubleSide }),
    chassis: S({ color: '#202329', roughness: 0.55, metalness: 0.45 }),
    deck: S({ color: '#4a3d33', roughness: 0.85, metalness: 0.05 }),
    led: S({ color: '#000', emissive: '#f2f6ff', emissiveIntensity: 2 }),
    red: S({ color: '#220303', emissive: '#ff1f14', emissiveIntensity: 1 }),
    amber: S({ color: '#201002', emissive: '#ff9c1a', emissiveIntensity: 1 }),
  };
}

// ---------------------------------------------------------------- rodas (instanciadas)
function wheels(list, R, mats) {
  const tireProfile = [[0.3, -0.15], [0.46, -0.156], [0.505, -0.148], [0.524, -0.125], [0.531, -0.07], [0.531, 0.07], [0.524, 0.125], [0.505, 0.148], [0.46, 0.156], [0.3, 0.15]]
    .map(([r, y]) => new THREE.Vector2(r * R / 0.53, y));
  const tireGeo = new THREE.LatheGeometry(tireProfile, 64).rotateX(HALF);
  const tread = canvasTex(1024, 256, (g, w, h) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1e1e1e';
    for (const v of [0.4, 0.5, 0.6]) g.fillRect(0, h * v - 3, w, 6);
    for (let x = 0; x < w; x += 16) { g.fillRect(x, h * 0.33, 4, h * 0.07); g.fillRect(x + 8, h * 0.6, 4, h * 0.07); }
  }, 4, false);
  const rubber = new THREE.MeshStandardMaterial({ color: '#121314', roughness: 0.9, metalness: 0, bumpMap: tread, bumpScale: 2 });
  const rimProfile = [[0.0, 0.1], [0.12, 0.1], [0.16, 0.085], [0.24, 0.08], [0.27, 0.12], [0.3, 0.14], [0.305, 0.12], [0.3, -0.13]].map(([r, y]) => new THREE.Vector2(r * R / 0.53, y));
  const rimGeo = new THREE.LatheGeometry(rimProfile, 48).rotateX(HALF);
  const hubParts = [cyl(0.1, 0.07, 24).rotateX(HALF).translate(0, 0, 0.13), cyl(0.06, 0.09, 20, 0.02).rotateX(HALF).translate(0, 0, 0.2)];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    hubParts.push(cyl(0.017, 0.045, 6).rotateX(HALF).translate(Math.cos(a) * 0.15, Math.sin(a) * 0.15, 0.115));
  }
  const hubGeo = mergeGeometries(hubParts.map((g) => g.toNonIndexed()));
  const tires = new THREE.InstancedMesh(tireGeo, rubber, list.length);
  const rims = new THREE.InstancedMesh(rimGeo, mats.alu, list.length);
  const hubs = new THREE.InstancedMesh(hubGeo, mats.chrome, list.length);
  const meshes = [tires, rims, hubs];
  meshes.forEach((m) => { m.castShadow = true; m.receiveShadow = true; });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), qs = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
  let angle = 0;
  const place = () => {
    list.forEach(([x, z, s], i) => {
      qs.setFromEuler(e.set(0, s > 0 ? 0 : Math.PI, 0));
      q.setFromEuler(e.set(0, 0, -angle * s));
      m4.compose(p.set(x, R, z), qs.multiply(q), one);
      tires.setMatrixAt(i, m4); rims.setMatrixAt(i, m4); hubs.setMatrixAt(i, m4);
    });
    meshes.forEach((m) => { m.instanceMatrix.needsUpdate = true; });
  };
  place();
  meshes.forEach((m) => m.computeBoundingSphere());
  return { meshes, spin(d) { angle += d / R; place(); } };
}

// ---------------------------------------------------------------- cavalo mecânico (frente em +x)
// perfil lateral da cabina + cama (tejadilho médio com defletor)
const cabProfile = (s) => {
  s.moveTo(2.26, 1.0);
  s.lineTo(2.26, 2.27);
  s.lineTo(1.74, 3.25);
  s.quadraticCurveTo(1.64, 3.37, 1.4, 3.38);
  s.lineTo(0.78, 3.4);
  s.bezierCurveTo(0.25, 3.42, -0.05, 3.98, -0.62, 4.06);
  s.lineTo(-1.04, 4.08);
  s.quadraticCurveTo(-1.14, 4.08, -1.14, 3.96);
  s.lineTo(-1.14, 1.0);
  s.lineTo(2.26, 1.0);
};
const CAB_W = 2.36;

export function buildTractor({ M, logoFlat, model = null, aniso = 8, texW = 2048, paint = 'white', livery = true, visor = 'logo' }) {
  const group = new THREE.Group();
  const { put, flush } = kit();
  const body = paint === 'white' ? M.white : M.blueCab;

  if (model) {
    // modelo feito no Blender (assets/tractor.glb): materiais trocados pelos PBR do site, pelo nome
    const map = { M_Paint: body, M_Chrome: M.chrome, M_Alu: M.alu, M_Plate: M.plate, M_Glass: M.glass, M_Plastic: M.plasticDS,
      M_Chassis: M.chassis, M_Led: M.led, M_Amber: M.amber, M_Red: M.red };
    const m = model.clone(true);
    m.traverse((o) => { if (o.isMesh) { o.material = map[o.material.name] || o.material; o.castShadow = o.receiveShadow = true; } });
    group.add(m);
  } else {
  // cabina + cama (alternativa sem o modelo)
  put(extrude(cabProfile, CAB_W, 0.09), body);
  // capô (centro) e guarda-lamas
  put(extrude((s) => {
    s.moveTo(2.2, 1.02); s.lineTo(2.2, 2.27);
    s.quadraticCurveTo(3.7, 2.27, 4.44, 1.99);
    s.lineTo(4.5, 1.9); s.lineTo(4.5, 1.02); s.lineTo(2.2, 1.02);
  }, 1.4, 0.08), body);
  const fender = extrude((s) => {
    s.moveTo(2.26, 0.86); s.lineTo(2.9, 0.86);
    s.absarc(3.55, 0.55, 0.72, Math.PI - 0.445, 0.445, true);
    s.lineTo(4.56, 0.86); s.lineTo(4.56, 1.36);
    s.quadraticCurveTo(4.56, 1.74, 4.18, 1.8);
    s.lineTo(2.26, 2.1); s.lineTo(2.26, 0.86);
  }, 0.54, 0.07, 28);
  both((s) => put(fender, body, 0, 0, s * 0.93));
  // grelha cromada (grande, à americana)
  put(rb(0.1, 1.02, 1.22, 0.06, 4), M.chrome, 4.53, 1.45, 0);
  put(rb(0.06, 0.88, 1.06, 0.03), M.plastic, 4.56, 1.45, 0);
  for (let i = 0; i < 8; i++) put(rb(0.04, 0.035, 1.02, 0.012), M.chrome, 4.585, 1.06 + i * 0.112, 0);
  put(rb(0.04, 0.05, 0.34, 0.02), M.chrome, 4.6, 1.99, 0); // emblema
  // para-choques prateado
  put(rb(0.36, 0.42, 2.52, 0.09, 4), M.alu, 4.68, 0.72, 0);
  put(rb(0.28, 0.14, 2.3, 0.04), M.plastic, 4.62, 0.45, 0);
  both((s) => {
    // faróis recuados nos guarda-lamas
    put(rb(0.38, 0.24, 0.42, 0.07), M.chrome, 4.38, 1.5, s * 0.92, 0, s * 0.18, -0.12);
    put(rb(0.36, 0.2, 0.38, 0.06), M.glass, 4.42, 1.5, s * 0.92, 0, s * 0.18, -0.12);
    put(rb(0.04, 0.06, 0.26, 0.02), M.led, 4.58, 1.52, s * 0.9);
    put(rb(0.04, 0.05, 0.1, 0.015), M.amber, 4.54, 1.38, s * 1.07);
    put(cyl(0.06, 0.04, 18), M.led, 4.87, 0.72, s * 0.95, 0, 0, HALF); // nevoeiro
    // espelhos do capô e espelhos grandes na porta
    put(cyl(0.012, 0.5, 6), M.chrome, 4.05, 2.32, s * 0.98, s * 0.7, 0, 0);
    put(new THREE.SphereGeometry(0.09, 14, 10).scale(0.5, 1, 1), M.plastic, 4.05, 2.46, s * 1.16);
    put(cyl(0.018, 0.62, 8), M.chrome, 2.05, 2.62, s * 1.38, HALF, 0, 0);
    put(cyl(0.018, 0.62, 8), M.chrome, 2.05, 3.3, s * 1.38, HALF, 0, 0);
    put(rb(0.12, 0.72, 0.22, 0.05), M.plastic, 2.05, 2.96, s * 1.68);
    put(rb(0.03, 0.66, 0.18, 0.04), M.glass, 2.12, 2.96, s * 1.68);
    // vidro lateral da porta
    put(extrude((sh) => {
      sh.moveTo(1.3, 2.42); sh.lineTo(2.1, 2.42); sh.lineTo(1.72, 3.14); sh.lineTo(1.3, 3.14); sh.lineTo(1.3, 2.42);
    }, 0.03, 0.01), M.glass, 0, 0, s * 1.19);
    // puxador, degraus, depósitos de alumínio
    put(rb(0.2, 0.04, 0.03, 0.012), M.chrome, 1.42, 2.3, s * 1.2);
    put(cyl(0.35, 1.7, 32), M.alu, 0.62, 0.76, s * 1.02, 0, 0, HALF);
    for (const x of [-0.18, 1.42]) put(cyl(0.357, 0.06, 32), M.chassis, x, 0.76, s * 1.02, 0, 0, HALF);
    put(rb(1.5, 0.04, 0.36, 0.01), M.plate, 0.62, 1.13, s * 1.04);
    put(rb(1.5, 0.04, 0.3, 0.01), M.plate, 0.62, 0.5, s * 1.13);
    // defletores laterais atrás da cama
    put(rb(0.32, 2.7, 0.04, 0.02), body, -1.26, 2.6, s * 1.15, 0, s * 0.12, 0);
    // guarda-lamas de trás e palas
    put(new THREE.CylinderGeometry(0.62, 0.62, 0.66, 28, 1, true, -HALF, Math.PI), M.plasticDS, -2.62, 0.58, s * 0.93, HALF, 0, 0);
    put(rb(1.95, 0.05, 0.66, 0.02), M.plastic, -2.62, 1.21, s * 0.93);
    put(rb(0.03, 0.62, 0.6, 0.02), M.plastic, -3.82, 0.66, s * 0.93);
    put(rb(8.3, 0.3, 0.12, 0.02), M.chassis, 0.2, 0.98, s * 0.46);
    put(rb(0.03, 0.12, 0.3, 0.02), M.red, -3.95, 1.0, s * 0.75);
  });
  // para-brisas dividido, pala de sol, luzes de tejadilho
  const ws = Math.atan2(0.52, 0.98);
  put(rb(0.04, 1.06, 2.12, 0.03), M.glass, 2.02, 2.77, 0, 0, 0, ws);
  put(rb(0.05, 1.08, 0.05, 0.02), M.plastic, 2.03, 2.77, 0, 0, 0, ws);
  put(rb(0.5, 0.1, 2.32, 0.05), body, 1.78, 3.38, 0, 0, 0, -0.18);
  for (let i = -2; i <= 2; i++) put(rb(0.04, 0.04, 0.1, 0.014), M.amber, 2.02, 3.33, i * 0.4);
  put(rb(1.4, 0.5, 2.2, 0.05), M.chassis, 1.1, 0.88, 0);     // base da cabina
  put(cyl(0.58, 0.1, 32), M.chassis, -2.62, 1.29, 0);        // quinta roda
  put(rb(1.0, 0.5, 0.5, 0.05), M.plastic, -0.6, 0.78, 0.0);  // caixa de baterias
  flush(group);
  }

  // ===== grafismos: pintura da Trans CCM na cama (onda azul + cinzenta), logótipo e contactos na porta
  const X0 = -1.2, X1 = 2.32, Y0 = 0.94, Y1 = 4.14;
  const dw = X1 - X0, dh = Y1 - Y0;
  const th = Math.round(texW * dh / dw);
  const sideTex = (dir) => canvasTex(texW, th, (g, w, h) => {
    const U = (x) => (dir > 0 ? (x - X0) : (X1 - x)) / dw * w, V = (y) => (Y1 - y) / dh * h;
    // recorte pelo perfil da cabina (os grafismos não saem da chapa)
    g.save();
    const sh = new THREE.Shape(); cabProfile(sh);
    const pts = sh.getPoints(40);
    g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(U(p.x), V(p.y)) : g.moveTo(U(p.x), V(p.y)))); g.closePath(); g.clip();
    const bz = (p0, p1, p2, p3, n = 120) => Array.from({ length: n + 1 }, (_, i) => {
      const t = i / n, u = 1 - t;
      return [u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]];
    });
    const ribbon = (pts2, width) => {
      const L = [], R = [];
      for (let i = 0; i < pts2.length; i++) {
        const a = pts2[Math.max(0, i - 1)], b = pts2[Math.min(pts2.length - 1, i + 1)];
        let tx = U(b[0]) - U(a[0]), ty = V(b[1]) - V(a[1]); const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
        const wv = width(i / (pts2.length - 1)) / 2;
        const px = U(pts2[i][0]), py = V(pts2[i][1]);
        L.push([px - ty * wv, py + tx * wv]); R.push([px + ty * wv, py - tx * wv]);
      }
      g.beginPath(); g.moveTo(...L[0]); for (const q of L) g.lineTo(...q); for (const q of R.reverse()) g.lineTo(...q); g.closePath(); g.fill();
    };
    if (livery) {
      // onda azul grande: nasce no topo de trás da cama e desce para a frente (como nos camiões reais)
      const k = w / dw;
      g.fillStyle = '#9aa0a8';
      ribbon(bz([-1.25, 3.55], [-0.85, 3.0], [-0.95, 1.7], [-1.05, 0.92]), (t) => k * 0.2 * Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.9)));
      const grd = g.createLinearGradient(U(-1.2), 0, U(0.2), 0); grd.addColorStop(0, '#0710d8'); grd.addColorStop(1, BLUE);
      g.fillStyle = grd;
      ribbon(bz([-1.2, 4.12], [-0.15, 3.65], [-0.6, 1.7], [-0.3, 0.92]), (t) => k * 0.95 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.94)), 0.75) * (1 - t * 0.45));
      g.fillStyle = '#7c828b';
      ribbon(bz([-0.62, 4.06], [0.25, 3.5], [-0.12, 1.75], [0.12, 0.92]), (t) => k * 0.045 * Math.sin(Math.PI * t));
      // logótipo oficial (plano) entre a porta e a onda
      const lx0 = 0.02, lx1 = 1.2;
      const lw = (lx1 - lx0) * k, lh = lw * logoFlat.height / logoFlat.width;
      const cx = (U(lx0) + U(lx1)) / 2;
      g.drawImage(logoFlat, cx - lw / 2, V(2.95), lw, lh);
      // contactos pintados na porta (tal como na foto do camião)
      g.fillStyle = '#0c2a9e'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const tx = (U(1.32) + U(2.12)) / 2;
      const fs = k * 0.062;
      g.font = `800 ${fs}px Saira, system-ui, sans-serif`;
      ['CELL: 87 07 31 213 / 87 30 69 190', 'Av. da Matola nº 1078 R/C', 'MAPUTO - MOÇAMBIQUE', 'NUIT: 400 209 588']
        .forEach((t2, i) => g.fillText(t2, tx, V(1.78 - i * 0.085)));
    }
    // não pintar sobre o bisel arredondado da chapa (7,5 cm a toda a volta)
    g.globalCompositeOperation = 'destination-out';
    g.lineWidth = 2 * 0.08 * (w / dw); g.lineJoin = 'round';
    g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(U(p.x), V(p.y)) : g.moveTo(U(p.x), V(p.y)))); g.closePath(); g.stroke();
    g.globalCompositeOperation = 'source-over';
    // juntas da porta
    g.strokeStyle = 'rgba(20,24,30,.55)'; g.lineWidth = Math.max(2, w / 900);
    g.beginPath(); g.moveTo(U(1.24), V(1.04)); g.lineTo(U(1.24), V(3.2)); g.lineTo(U(1.72), V(3.2));
    g.moveTo(U(1.24), V(1.04)); g.lineTo(U(2.22), V(1.04)); g.lineTo(U(2.22), V(2.26)); g.stroke();
    g.restore();
  }, aniso);
  const decalMat = (t) => new THREE.MeshPhysicalMaterial({ map: t, transparent: true, roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.05, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const geo = new THREE.PlaneGeometry(dw, dh);
  const L = new THREE.Mesh(geo, decalMat(sideTex(1)));
  L.position.set((X0 + X1) / 2, (Y0 + Y1) / 2, CAB_W / 2 + 0.004);
  const Rr = new THREE.Mesh(geo, decalMat(sideTex(-1)));
  Rr.position.set((X0 + X1) / 2, (Y0 + Y1) / 2, -CAB_W / 2 - 0.004); Rr.rotation.y = Math.PI;
  group.add(L, Rr);
  // pala de sol com o nome (como nas fotos: "TRANS CCM" em azul)
  if (visor) {
    const vt = canvasTex(1024, 128, (g, w, h) => {
      g.fillStyle = paint === 'white' ? '#f3f4f6' : '#1f4fd6'; g.fillRect(0, 0, w, h);
      if (visor === 'logo') drawContain(g, logoFlat, w * 0.22, h * 0.12, w * 0.56, h * 0.76);
      else { g.fillStyle = '#fff'; g.font = '800 70px Saira, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(visor, w / 2, h / 2 + 4); }
    }, aniso);
    const vg = new THREE.PlaneGeometry(model ? 1.9 : 2.2, model ? 0.075 : 0.1, 24, 1);
    if (model) { // a pala do modelo é curva: x recua para as pontas
      const p = vg.attributes.position;
      for (let i = 0; i < p.count; i++) { const z = -p.getX(i); p.setZ(i, -0.06 * (z / 1.18) ** 2); }
      vg.computeVertexNormals();
    }
    const v = new THREE.Mesh(vg, new THREE.MeshPhysicalMaterial({ map: vt, roughness: 0.3, clearcoat: 1, polygonOffset: true, polygonOffsetFactor: -2 }));
    v.rotation.set(0, HALF, 0); // virada para a frente
    if (model) v.position.set(2.006, 3.402, 0); else v.position.set(2.035, 3.36, 0);
    group.add(v);
  }
  // matrícula
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.11), new THREE.MeshStandardMaterial({ map: canvasTex(512, 108, (g, w, h) => {
    g.fillStyle = '#f7f7f2'; g.fillRect(0, 0, w, h); g.strokeStyle = '#111'; g.lineWidth = 6; g.strokeRect(5, 5, w - 10, h - 10);
    g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 64px Saira, sans-serif'; g.fillText('TRANS CCM', w / 2, h / 2 + 4);
  }), roughness: 0.4 }));
  if (model) plate.position.set(4.928, 0.7, 0); else plate.position.set(4.865, 0.74, 0);
  plate.rotation.y = HALF;
  group.add(plate);

  // rodas: eixo da frente + tandem
  const list = [];
  both((s) => { list.push([3.55, s * 1.0, s]); for (const x of [-1.98, -3.26]) for (const z of [0.72, 1.03]) list.push([x, s * z, s]); });
  const W = wheels(list, 0.53, M);
  W.meshes.forEach((m) => group.add(m));

  // sombra de contacto
  group.add(contactShadow(9.5, 3.6, 0.4, 0.82));
  return { group, spin: W.spin };
}

function contactShadow(len, wid, x, opacity) {
  const tex = canvasTex(512, 128, (g, w, h) => {
    g.shadowColor = 'rgba(0,0,0,0.95)'; g.shadowBlur = 30; g.shadowOffsetX = w;
    g.fillStyle = '#000'; g.fillRect(-w + 40, 34, w - 80, h - 68);
  }, 2);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(len, wid).rotateX(-HALF), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity }));
  m.position.set(x, 0.025, 0);
  m.renderOrder = 1;
  return m;
}

// ---------------------------------------------------------------- semi-reboque de plataforma (chassis azul)
export const DECK = { x0: -1.45, x1: -13.75, y: 1.53, w: 2.48 };
export function buildTrailer({ M }) {
  const group = new THREE.Group();
  const { put, flush } = kit();
  const len = DECK.x0 - DECK.x1, cx = (DECK.x0 + DECK.x1) / 2;
  put(rb(len, 0.12, DECK.w, 0.03), M.deck, cx, DECK.y - 0.06, 0);
  both((s) => {
    put(rb(len, 0.24, 0.09, 0.02), M.trailer, cx, DECK.y - 0.13, s * 1.235);  // longarina exterior
    put(rb(len - 0.4, 0.5, 0.1, 0.02), M.trailer, cx - 0.2, 1.12, s * 0.48);   // vigas principais
    for (let x = DECK.x0 - 0.5; x > DECK.x1 + 0.2; x -= 1.02) put(rb(0.09, 0.2, 0.06, 0.01), M.chassis, x, DECK.y - 0.2, s * 1.29); // olhais das cintas
    put(rb(0.13, 0.98, 0.13, 0.02), M.chassis, -4.6, 0.62, s * 0.86);          // patas de apoio
    put(rb(0.3, 0.05, 0.3, 0.01), M.chassis, -4.6, 0.12, s * 0.86);
    put(rb(3.9, 0.05, 0.64, 0.02), M.plastic, -12.1, 1.16, s * 0.98);           // guarda-lamas
    put(rb(0.03, 0.6, 0.58, 0.02), M.plastic, -13.92, 0.66, s * 0.98);
    for (const x of [-3, -6, -9]) put(rb(0.09, 0.05, 0.02, 0.01), M.amber, x, DECK.y - 0.15, s * 1.285);
    put(rb(0.03, 0.12, 0.34, 0.02), M.red, -13.79, 1.2, s * 0.98);
    put(rb(0.03, 0.12, 0.12, 0.02), M.amber, -13.79, 1.2, s * 0.68);
    // cabeceira (anteparo da frente)
    put(rb(0.1, 1.3, 0.1, 0.02), M.trailer, DECK.x0 + 0.05, DECK.y + 0.65, s * 1.17);
  });
  put(rb(0.1, 0.1, DECK.w, 0.02), M.trailer, DECK.x0 + 0.05, DECK.y + 1.28, 0);
  for (let i = 0; i < 5; i++) put(rb(0.04, 0.06, DECK.w - 0.2, 0.01), M.alu, DECK.x0 + 0.05, DECK.y + 0.18 + i * 0.22, 0);
  put(rb(12.1, 0.12, 0.7, 0.02), M.chassis, cx - 0.3, 0.84, 0);
  put(rb(0.12, 0.22, 2.4, 0.03), M.chassis, -13.82, 1.2, 0);
  put(rb(0.14, 0.14, 2.3, 0.03), M.alu, -13.76, 0.56, 0);
  flush(group);
  const list = [];
  both((s) => { for (const x of [-10.8, -12.05, -13.3]) for (const z of [0.72, 1.03]) list.push([x, s * z, s]); });
  const W = wheels(list, 0.5, M);
  W.meshes.forEach((m) => group.add(m));
  group.add(contactShadow(13.5, 3.4, -7.6, 0.75));
  return { group, spin: W.spin };
}

// ---------------------------------------------------------------- cargas (das fotos reais)
export function buildCargo({ M, aniso }) {
  const sets = [];
  const top = DECK.y;
  const strapMat = new THREE.MeshStandardMaterial({ color: '#e8a21a', roughness: 0.7 });

  // 0 · paletes filmadas (sacos brancos e vermelhos, como na foto)
  {
    const g = new THREE.Group();
    const wrap = canvasTex(512, 512, (c, w, h) => {
      c.fillStyle = '#e9e9ec'; c.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 64) {
        c.fillStyle = '#f6f6f8'; c.fillRect(0, y + 4, w, 52);
        c.fillStyle = 'rgba(200,30,40,.75)'; c.fillRect(0, y + 22, w, 9);
        c.fillStyle = 'rgba(30,40,160,.35)'; c.fillRect(w * 0.1, y + 36, w * 0.35, 6);
        c.fillStyle = 'rgba(0,0,0,.08)'; c.fillRect(0, y + 56, w, 8);
      }
      for (let x = 0; x < w; x += 128) { c.fillStyle = 'rgba(0,0,0,.05)'; c.fillRect(x, 0, 3, h); }
    }, aniso);
    const film = new THREE.MeshPhysicalMaterial({ map: wrap, roughness: 0.32, clearcoat: 0.9, clearcoatRoughness: 0.18 });
    const wood = new THREE.MeshStandardMaterial({ color: '#8a6b47', roughness: 0.9 });
    const stack = rb(1.12, 1.5, 1.12, 0.05);
    const pal = rb(1.14, 0.14, 1.14, 0.01);
    const n = 20, stacks = new THREE.InstancedMesh(stack, film, n), pals = new THREE.InstancedMesh(pal, wood, n);
    const m4 = new THREE.Matrix4();
    let i = 0;
    for (let k = 0; k < 10; k++) for (const z of [-0.6, 0.6]) {
      const x = DECK.x0 - 0.75 - k * 1.2;
      m4.makeTranslation(x, top + 0.07, z); pals.setMatrixAt(i, m4);
      m4.makeTranslation(x, top + 0.14 + 0.75, z); stacks.setMatrixAt(i, m4); i++;
    }
    [stacks, pals].forEach((m) => { m.castShadow = m.receiveShadow = true; g.add(m); });
    for (let k = 0; k < 5; k++) g.add(strap(DECK.x0 - 1.35 - k * 2.4, top + 1.64, 2.58, strapMat));
    sets.push(g);
  }
  // 1 · tanques industriais (dois cilindros brancos, um com lona azul)
  {
    const g = new THREE.Group();
    const tankMat = new THREE.MeshPhysicalMaterial({ color: '#f1f2f0', roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.1 });
    const tarpBlue = new THREE.MeshStandardMaterial({ color: '#1747c4', roughness: 0.75, side: THREE.DoubleSide });
    const saddle = new THREE.MeshStandardMaterial({ color: '#6b4f33', roughness: 0.9 });
    const { put, flush } = kit();
    const R = 1.0, L = 5.2;
    for (const [x, tarp] of [[-4.45, true], [-10.45, false]]) {
      put(cyl(R, L, 48), tankMat, x, top + 0.22 + R, 0, 0, 0, HALF);
      both((s) => put(new THREE.SphereGeometry(R, 40, 18, 0, Math.PI * 2, 0, HALF).scale(1, 0.34, 1), tankMat, x + s * L / 2, top + 0.22 + R, 0, 0, 0, -s * HALF));
      for (const dx of [-1.6, 1.6]) put(rb(0.32, 0.28, 2.0, 0.03), saddle, x + dx, top + 0.14, 0);
      if (tarp) put(new THREE.CylinderGeometry(R + 0.04, R + 0.06, L * 0.5, 40, 1, true, 0, Math.PI * 1.2), tarpBlue, x - L * 0.2, top + 0.22 + R, 0, 0, 0, HALF);
      for (const dx of [-1.2, 1.2]) put(new THREE.TorusGeometry(R + 0.02, 0.025, 6, 48, Math.PI), strapMat, x + dx, top + 0.22 + R, 0, 0, HALF, 0);
    }
    flush(g);
    sets.push(g);
  }
  // 2 · carga coberta com lona e cordas (verde-oliva, como na foto do camião de lado)
  {
    const g = new THREE.Group();
    const tex = canvasTex(1024, 512, (c, w, h) => {
      c.fillStyle = '#3f4a3a'; c.fillRect(0, 0, w, h);
      const img = c.getImageData(0, 0, w, h);
      for (let i = 0; i < img.data.length; i += 4) { const n = (Math.random() - 0.5) * 18; img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n; }
      c.putImageData(img, 0, 0);
      c.strokeStyle = 'rgba(30,140,140,.75)'; c.lineWidth = 4;
      for (let x = -h; x < w + h; x += 70) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + h, h); c.stroke(); c.beginPath(); c.moveTo(x + h, 0); c.lineTo(x, h); c.stroke(); }
      c.fillStyle = 'rgba(0,0,0,.18)';
      for (let x = 0; x < w; x += 128) c.fillRect(x, 0, 20, h);
    }, aniso);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(3, 1);
    const tarp = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92 });
    const body = new THREE.Mesh(rb(11.9, 2.3, 2.5, 0.55, 6), tarp);
    body.position.set((DECK.x0 + DECK.x1) / 2 - 0.05, top + 1.15, 0);
    body.scale.set(1, 1, 1);
    body.castShadow = body.receiveShadow = true;
    g.add(body);
    for (let k = 0; k < 7; k++) g.add(strap(DECK.x0 - 0.9 - k * 1.85, top + 2.31, 2.6, strapMat));
    sets.push(g);
  }
  // 3 · caixas de madeira com marcações
  {
    const g = new THREE.Group();
    const crate = canvasTex(512, 256, (c, w, h) => {
      c.fillStyle = '#c9a46a'; c.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 6) { c.fillStyle = `rgba(110,70,30,${0.04 + Math.random() * 0.06})`; c.fillRect(0, y, w, 2); }
      c.strokeStyle = '#8c6a3c'; c.lineWidth = 10; c.strokeRect(5, 5, w - 10, h - 10);
      c.fillStyle = '#e0562b'; c.fillRect(22, 22, 120, 40);
      c.fillStyle = '#fff'; c.font = '800 30px Saira, sans-serif'; c.textBaseline = 'middle'; c.fillText('BOX 1/2', 30, 43);
      c.fillStyle = '#222'; c.font = '700 24px Saira, sans-serif'; c.fillText('FRÁGIL  ↑↑', 22, 100);
      c.fillRect(w - 110, h - 90, 80, 60); c.fillStyle = '#c9a46a'; c.fillRect(w - 100, h - 80, 60, 40);
    }, aniso);
    const mat = new THREE.MeshStandardMaterial({ map: crate, roughness: 0.82 });
    const { put, flush } = kit();
    const specs = [];
    for (let k = 0; k < 5; k++) {
      const x = DECK.x0 - 1.25 - k * 2.4;
      specs.push([x, 0.62, 2.25, 1.15, 0]);
      if (k !== 2) specs.push([x - 0.05, 0.62 + 1.17, 2.25, 1.15, 0, 0.9]);
    }
    for (const [x, y, l, h, z, sc = 1] of specs) put(rb(l * sc, h * sc, 2.0, 0.03), mat, x, top + y, z);
    flush(g);
    for (let k = 0; k < 5; k++) g.add(strap(DECK.x0 - 1.25 - k * 2.4, top + (k === 2 ? 1.21 : 2.36), 2.1, strapMat));
    sets.push(g);
  }

  const group = new THREE.Group();
  sets.forEach((s, i) => { s.userData.base = 0; s.visible = i === 0; group.add(s); });
  return { group, sets };
}

function strap(x, y, w, mat) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.02, w), mat);
  m.position.set(x, y, 0);
  m.castShadow = true;
  return m;
}
