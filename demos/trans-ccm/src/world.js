// Mundo da Trans CCM: céu com hora do dia (manhã → pôr do sol), parque de terra vermelha e a EN1.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
const ni = (g) => (g.index ? g.toNonIndexed() : g);
// copa de árvore: esfera irregular com normais suaves e cor mais escura por baixo
const C1 = new THREE.Color('#1f3d1a'), C2 = new THREE.Color('#5b8a3a'), cc = new THREE.Color();
export function blob(r, x, y, z, seed = 1, sy = 0.8) {
  let g = new THREE.IcosahedronGeometry(r, 3);
  g.deleteAttribute('normal'); g.deleteAttribute('uv');
  g = mergeVertices(g);
  const p = g.attributes.position, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
    const n = Math.sin(vx * 2.1 + seed) * Math.cos(vz * 1.9 + seed * 2.0) * 0.5 + Math.sin(vy * 3.3 + vx * 1.7 + seed * 3.1) * 0.35 + Math.sin((vx + vz) * 5.1 + seed) * 0.15;
    const k = 1 + n * 0.22;
    p.setXYZ(i, vx * k, vy * k * sy, vz * k);
    const h = (vy / r + 1) / 2;
    cc.copy(C1).lerp(C2, Math.min(1, Math.max(0, h * 0.9 + n * 0.25 + 0.05)));
    col.set([cc.r, cc.g, cc.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  g.translate(x, y, z);
  return g.toNonIndexed();
}
const leafMat = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
import { canvasTex, HALF } from './truck.js';

// ---------------------------------------------------------------- hora do dia
// paragens: manhã, meio do dia, fim de tarde, pôr do sol
const STOPS = [
  { zen: '#2f74e6', hor: '#cfe6ff', sun: '#fff3df', el: 26, az: 40, key: 3.2, hemi: 1.0, haze: '#d6e8ff' },
  { zen: '#1f5fdc', hor: '#dcecff', sun: '#fffaf0', el: 58, az: 120, key: 3.6, hemi: 1.05, haze: '#dbeafd' },
  { zen: '#2c57c6', hor: '#ffd6a8', sun: '#ffd29a', el: 16, az: 205, key: 3.0, hemi: 0.8, haze: '#f6d9bb' },
  { zen: '#28306e', hor: '#ff9a62', sun: '#ff8a48', el: 4, az: 232, key: 2.1, hemi: 0.55, haze: '#e8a37e' },
];
const cA = new THREE.Color(), cB = new THREE.Color();
export function timeOfDay(t) {
  const x = Math.min(0.9999, Math.max(0, t)) * (STOPS.length - 1);
  const i = Math.floor(x), u = x - i, a = STOPS[i], b = STOPS[i + 1];
  const mix = (k) => cA.set(a[k]).lerp(cB.set(b[k]), u).clone();
  const el = THREE.MathUtils.degToRad(a.el + (b.el - a.el) * u), az = THREE.MathUtils.degToRad(a.az + (b.az - a.az) * u);
  return {
    zen: mix('zen'), hor: mix('hor'), sun: mix('sun'), haze: mix('haze'),
    dir: new THREE.Vector3(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)),
    key: a.key + (b.key - a.key) * u, hemi: a.hemi + (b.hemi - a.hemi) * u,
  };
}

export function makeSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      zen: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunCol: { value: new THREE.Color() },
      sunDir: { value: new THREE.Vector3(0, 1, 0) }, time: { value: 0 }, drift: { value: 0 },
      hill: { value: new THREE.Color('#3d4a3a') }, ground: { value: new THREE.Color('#9a5a3b') },
    },
    vertexShader: `varying vec3 vDir; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vDir = w.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec3 zen, hor, sunCol, sunDir, hill, ground; uniform float time, drift; varying vec3 vDir;
      float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p){ float a = 0.5, s = 0.0; for(int i=0;i<5;i++){ s += a*vn(p); p *= 2.03; a *= 0.5; } return s; }
      void main(){
        vec3 d = normalize(vDir); float h = d.y;
        vec3 col = mix(hor, zen, pow(smoothstep(-0.02, 0.6, h), 0.65));
        float sd = max(dot(d, normalize(sunDir)), 0.0);
        col += sunCol * (pow(sd, 6.0) * 0.28 + pow(sd, 64.0) * 0.6);
        col += sunCol * smoothstep(0.9993, 0.9997, sd) * 3.0;
        // nuvens (cúmulos de tempo seco, como nas fotos)
        if (h > 0.0) {
          vec2 uv = d.xz / (h + 0.12) * 1.3 + vec2(drift, drift * 0.3);
          float c = fbm(uv * 0.9);
          float cov = smoothstep(0.52, 0.78, c) * smoothstep(0.0, 0.12, h);
          vec3 cc = mix(vec3(1.0), hor * 1.05, 0.35) + sunCol * pow(sd, 3.0) * 0.4;
          col = mix(col, cc, cov * 0.8);
        }
        // savana no horizonte: colinas e copas de árvores
        float az = atan(d.z, d.x);
        float ridge = 0.012 + 0.02 * abs(sin(az * 2.1) + 0.5 * sin(az * 5.3 + 1.1)) + 0.012 * vn(vec2(az * 40.0, 0.0));
        float far = step(h, ridge) * step(-0.01, h);
        col = mix(col, mix(hill, hor, 0.45), far);
        col = mix(ground, col, smoothstep(-0.03, 0.0, h));
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 48, 24), mat);
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  return sky;
}

// ambiente para os reflexos na pintura e nos cromados (céu claro, horizonte luminoso, chão vermelho)
export function makeEnvScene() {
  const s = new THREE.Scene();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `varying vec3 vP; void main(){ vec3 d = normalize(vP); float h = d.y;
      vec3 sky = mix(vec3(0.95,1.05,1.2), vec3(0.25,0.42,0.9), smoothstep(0.0, 0.7, h));
      vec3 grd = mix(vec3(0.55,0.32,0.2), vec3(0.3,0.18,0.12), smoothstep(0.0, -0.5, h));
      vec3 c = h > 0.0 ? sky : grd;
      c += vec3(1.6,1.5,1.4) * smoothstep(0.03, 0.0, abs(h - 0.02)) * 0.5;
      gl_FragColor = vec4(c, 1.0); }`,
  }));
  s.add(dome);
  const sun = new THREE.Mesh(new THREE.SphereGeometry(3, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 4.7, 4.2) }));
  sun.position.set(20, 30, 25);
  s.add(sun);
  return s;
}

// ---------------------------------------------------------------- chão de terra vermelha (com marcas de pneus)
export function makeGround(aniso) {
  const tex = canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#b06c47'; g.fillRect(0, 0, w, h);
    const img = g.getImageData(0, 0, w, h);
    for (let i = 0; i < img.data.length; i += 4) {
      const n = (Math.random() - 0.5) * 30;
      img.data[i] += n; img.data[i + 1] += n * 0.8; img.data[i + 2] += n * 0.7;
    }
    g.putImageData(img, 0, 0);
    for (let i = 0; i < 260; i++) { // manchas
      const x = Math.random() * w, y = Math.random() * h, r = 20 + Math.random() * 90;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      const dark = Math.random() < 0.5;
      gr.addColorStop(0, dark ? 'rgba(90,45,25,.18)' : 'rgba(225,160,120,.16)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    g.strokeStyle = 'rgba(80,40,22,.16)'; g.lineWidth = 3; // trilhos de pneus
    for (let k = 0; k < 7; k++) {
      const y0 = Math.random() * h;
      for (const off of [0, 14, 60, 74]) { g.beginPath(); g.moveTo(0, y0 + off); g.bezierCurveTo(w * 0.3, y0 + off + 40, w * 0.6, y0 + off - 40, w, y0 + off); g.stroke(); }
    }
    for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '60,30,15' : '230,190,150'},.35)`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  }, aniso);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(26, 26);
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.96, metalness: 0, color: '#ffffff' });
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(260, 64), mat);
  mesh.rotation.x = -HALF;
  mesh.receiveShadow = true;
  return { mesh, tex };
}

// ---------------------------------------------------------------- parque (muro de betão e mangueiras, como nas fotos)
export function makeYard() {
  const group = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ color: '#cfc9bf', roughness: 0.9 });
  const wallGeo = [];
  for (let i = 0; i < 9; i++) wallGeo.push(new THREE.BoxGeometry(6, 2.6, 0.22).translate(-26 + i * 6.02, 1.3, -14));
  for (let i = 0; i < 6; i++) wallGeo.push(new THREE.BoxGeometry(0.22, 2.6, 6).translate(-28, 1.3, -11 + i * 6.02));
  for (let i = 0; i < 12; i++) wallGeo.push(new THREE.BoxGeometry(0.4, 2.9, 0.4).translate(-26 + i * 4.5 - 3, 1.45, -14));
  const wall = new THREE.Mesh(mergeGeometries(wallGeo.map(ni)), wallMat);
  wall.castShadow = wall.receiveShadow = true;
  group.add(wall);
  // mangueiras: copas feitas de várias esferas
  const leaf = leafMat();
  const bark = new THREE.MeshStandardMaterial({ color: '#4b3a2c', roughness: 1 });
  const trees = [[-22, -23, 1.25], [-8, -25, 1.05], [7, -22, 1.3], [20, -26, 1.0], [-34, -6, 1.1], [32, -30, 1.15]];
  const crowns = [], trunks = [];
  trees.forEach(([x, z, s], ti) => {
    trunks.push(ni(new THREE.CylinderGeometry(0.32 * s, 0.5 * s, 4.4 * s, 8).translate(x, 2.2 * s, z)));
    for (let k = 0; k < 6; k++) {
      const a = k * 2.4 + ti, r = (2.2 + (k % 3) * 0.6) * s;
      crowns.push(blob(r, x + Math.cos(a) * 1.8 * s, (5.6 + (k % 3) * 1.0) * s, z + Math.sin(a) * 1.5 * s, ti * 7 + k, 0.78));
    }
  });
  const crown = new THREE.Mesh(mergeGeometries(crowns), leaf);
  const trunk = new THREE.Mesh(mergeGeometries(trunks), bark);
  crown.castShadow = trunk.castShadow = true;
  group.add(crown, trunk);
  // poste de eletricidade e um contentor ao fundo
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 9, 8).translate(14, 4.5, -16), bark);
  const box = new THREE.Mesh(new THREE.BoxGeometry(6, 2.6, 2.44).translate(-15, 1.3, -11.5), new THREE.MeshStandardMaterial({ color: '#b0442c', roughness: 0.7, metalness: 0.3 }));
  pole.castShadow = box.castShadow = true; box.receiveShadow = true;
  group.add(pole, box);
  return group;
}

// ---------------------------------------------------------------- EN1: asfalto, bermas de terra, palmeiras, postes e marcos
export function makeRoad(aniso) {
  const group = new THREE.Group();
  const asphalt = canvasTex(1024, 512, (g, w, h) => {
    g.fillStyle = '#3b3a39'; g.fillRect(0, 0, w, h);
    const img = g.getImageData(0, 0, w, h);
    for (let i = 0; i < img.data.length; i += 4) { const n = (Math.random() - 0.5) * 30; img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n; }
    g.putImageData(img, 0, 0);
    g.fillStyle = 'rgba(0,0,0,.18)';
    for (const c of [0.34, 0.66]) g.fillRect(0, h * (c - 0.06), w, h * 0.12); // trilhos dos pneus
    for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(20,20,20,.25)'; g.fillRect(Math.random() * w, Math.random() * h, 30 + Math.random() * 80, 3 + Math.random() * 6); } // remendos
    g.fillStyle = '#eceae2';
    g.fillRect(0, h * 0.06, w, h * 0.016); g.fillRect(0, h * 0.924, w, h * 0.016);
    g.fillRect(0, h * 0.492, w * 0.45, h * 0.016);
  }, aniso);
  asphalt.wrapS = THREE.RepeatWrapping;
  asphalt.repeat.set(30, 1);
  const roadMat = new THREE.MeshStandardMaterial({ map: asphalt, roughness: 0.9, transparent: true, opacity: 0 });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(420, 8.6), roadMat);
  road.rotation.x = -HALF; road.position.set(-30, 0.02, 1.9);
  road.receiveShadow = true;
  group.add(road);

  // palmeiras (tronco curvo + folhas em plano com transparência)
  const frond = canvasTex(512, 128, (g, w, h) => {
    g.translate(0, h / 2);
    g.strokeStyle = '#5b6b2a'; g.lineWidth = 6; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(w * 0.5, -h * 0.18, w, h * 0.12); g.stroke();
    for (let i = 4; i < 60; i++) {
      const t = i / 60, x = w * t, y = -h * 0.18 * 4 * t * (1 - t) + h * 0.12 * t * t;
      const L = h * 0.48 * Math.sin(Math.PI * Math.min(1, t * 1.2));
      g.strokeStyle = i % 2 ? '#3f6b2a' : '#557f33'; g.lineWidth = 4;
      for (const s of [1, -1]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + L * 0.5, y + s * L); g.stroke(); }
    }
  }, aniso);
  const frondMat = new THREE.MeshStandardMaterial({ map: frond, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9, transparent: false });
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#7a6a55', roughness: 1 });
  const trunkParts = [], frondParts = [];
  const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.2, 4, 0), new THREE.Vector3(1.1, 8.5, 0.3));
  trunkParts.push(new THREE.TubeGeometry(curve, 16, 0.2, 7, false));
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2;
    const p = new THREE.PlaneGeometry(4.2, 1.05).translate(2.1, 0, 0).rotateX(HALF * 0.0);
    p.rotateZ(-0.35 - (k % 3) * 0.15); p.rotateY(a); p.translate(1.1, 8.5, 0.3);
    frondParts.push(p);
  }
  const palmTrunk = mergeGeometries(trunkParts.map(ni));
  const palmFronds = mergeGeometries(frondParts.map(ni));
  const NP = 16;
  const trunks = new THREE.InstancedMesh(palmTrunk, trunkMat, NP);
  const fronds = new THREE.InstancedMesh(palmFronds, frondMat, NP);
  // árvores de copa (cajueiros/mangueiras) e arbustos
  const leaf = leafMat();
  const bushParts = [0, 1, 2, 3].map((k) => blob(1.7 + (k % 2) * 0.5, Math.cos(k * 1.7) * 1.4, 3.4 + (k % 2) * 0.7, Math.sin(k * 1.7) * 1.2, k * 3.3, 0.8));
  const trunkB = ni(new THREE.CylinderGeometry(0.22, 0.32, 3, 6).translate(0, 1.5, 0));
  trunkB.setAttribute('color', new THREE.BufferAttribute(new Float32Array(trunkB.attributes.position.count * 3).fill(0.22), 3));
  trunkB.deleteAttribute('uv');
  const bushGeo = mergeGeometries(bushParts.concat([trunkB]));
  const NB = 18;
  const bushes = new THREE.InstancedMesh(bushGeo, leaf, NB);
  // postes de madeira com fios
  const wood = new THREE.MeshStandardMaterial({ color: '#5a4636', roughness: 1 });
  const poleGeo = mergeGeometries([ni(new THREE.CylinderGeometry(0.11, 0.15, 8, 7).translate(0, 4, 0)), ni(new THREE.BoxGeometry(0.12, 0.12, 1.6).translate(0, 7.6, 0))]);
  const NPo = 10, SPo = 36;
  const poles = new THREE.InstancedMesh(poleGeo, wood, NPo);
  const wireMat = new THREE.MeshBasicMaterial({ color: '#2a2a2a', transparent: true, opacity: 0 });
  const wires = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 4).rotateZ(HALF), wireMat, NPo * 2);
  // marcos quilométricos (brancos com topo vermelho)
  const stoneGeo = new THREE.BoxGeometry(0.16, 0.7, 0.36).translate(0, 0.35, 0);
  const capGeo = new THREE.BoxGeometry(0.17, 0.2, 0.37).translate(0, 0.62, 0);
  const NK = 8, SK = 45;
  const stones = new THREE.InstancedMesh(stoneGeo, new THREE.MeshStandardMaterial({ color: '#f0eee8', roughness: 0.7 }), NK);
  const caps = new THREE.InstancedMesh(capGeo, new THREE.MeshStandardMaterial({ color: '#c8231c', roughness: 0.6 }), NK);
  // delineadores (postes brancos com refletor)
  const ND = 24, SD = 18;
  const delin = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 1.0, 0.1).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: '#f4f4f0', roughness: 0.5 }), ND * 2);
  const all = [trunks, fronds, bushes, poles, wires, stones, caps, delin];
  all.forEach((m) => { m.frustumCulled = false; m.castShadow = m !== wires; m.receiveShadow = true; group.add(m); });
  const fade = [roadMat, frondMat, trunkMat, leaf, wood, wireMat, stones.material, caps.material, delin.material];
  fade.forEach((m) => { m.transparent = true; m.opacity = 0; });
  frondMat.alphaTest = 0.5;

  const rnd = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
  const palms = Array.from({ length: NP }, (_, i) => ({ x: -200 + i * 26 + rnd(i, 1) * 10, z: (rnd(i, 2) < 0.5 ? -1 : 1) * (9 + rnd(i, 3) * 16) + 1.9, s: 0.8 + rnd(i, 4) * 0.45, r: rnd(i, 5) * 6 }));
  const bush = Array.from({ length: NB }, (_, i) => ({ x: -200 + i * 22 + rnd(i, 6) * 12, z: (rnd(i, 7) < 0.5 ? -1 : 1) * (12 + rnd(i, 8) * 26) + 1.9, s: 0.7 + rnd(i, 9) * 0.9, r: rnd(i, 10) * 6 }));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  const wrap = (x, L, off) => ((x % L) + L) % L + off;
  const update = (dist) => {
    const LP = NP * 26;
    palms.forEach((p, i) => {
      const x = wrap(p.x - dist, LP, -230);
      m4.compose(v.set(x, 0, p.z), q.setFromEuler(e.set(0, p.r, 0)), sc.setScalar(p.s));
      trunks.setMatrixAt(i, m4); fronds.setMatrixAt(i, m4);
    });
    const LB = NB * 22;
    bush.forEach((b, i) => { m4.compose(v.set(wrap(b.x - dist, LB, -230), 0, b.z), q.setFromEuler(e.set(0, b.r, 0)), sc.setScalar(b.s)); bushes.setMatrixAt(i, m4); });
    const LPo = NPo * SPo;
    const px = [];
    for (let i = 0; i < NPo; i++) { const x = wrap(i * SPo - dist, LPo, -230); px.push(x); m4.makeTranslation(x, 0, -6.2); poles.setMatrixAt(i, m4); }
    for (let i = 0; i < NPo; i++) {
      const a = px[i], b = px.find((x) => x > a && x - a < SPo + 1) ?? a + SPo;
      for (const [k, dz] of [[0, -0.6], [1, 0.6]]) {
        m4.compose(v.set((a + b) / 2, 7.55, -6.2 + dz), q.identity(), sc.set(b - a, 1, 1));
        wires.setMatrixAt(i * 2 + k, m4);
      }
    }
    const LK = NK * SK;
    for (let i = 0; i < NK; i++) { const x = wrap(i * SK - dist, LK, -230); m4.makeTranslation(x, 0, -3.1); stones.setMatrixAt(i, m4); caps.setMatrixAt(i, m4); }
    const LD = ND * SD;
    for (let i = 0; i < ND; i++) { const x = wrap(i * SD - dist, LD, -230); m4.makeTranslation(x, 0, -2.85); delin.setMatrixAt(i * 2, m4); m4.makeTranslation(x + 9, 0, 6.7); delin.setMatrixAt(i * 2 + 1, m4); }
    all.forEach((m) => { m.instanceMatrix.needsUpdate = true; });
    asphalt.offset.x = dist / 14;
  };
  update(0);
  const setOpacity = (n) => {
    group.visible = n > 0.003;
    fade.forEach((m) => { m.opacity = n; m.depthWrite = n > 0.5; });
    frondMat.alphaTest = Math.max(0.02, 0.5 * n);
  };
  return { group, update, setOpacity };
}
