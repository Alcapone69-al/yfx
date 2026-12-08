// Efeitos de atmosfera: feixes de luz volumétricos, poeira, estrelas, luzes da cidade e passe final (vinheta + grão).
import * as THREE from 'three';

// Cone de luz "volumétrico" barato: brilho maior no eixo e no topo, bordas suaves.
export function volumeCone({ length, radius, color, opacity = 0.1 }) {
  const geo = new THREE.CylinderGeometry(0.02, radius, length, 64, 24, true);
  geo.translate(0, -length / 2, 0); // ápice na origem, cone a descer pelo eixo -y
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { color: { value: new THREE.Color(color) }, opacity: { value: opacity }, len: { value: length }, time: { value: 0 } },
    vertexShader: `varying vec3 vN; varying vec3 vV; varying float vH; varying vec3 vP;
      uniform float len;
      void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0);
        vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vH = -position.y / len; vP = position;
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 color; uniform float opacity; uniform float time; varying vec3 vN; varying vec3 vV; varying float vH; varying vec3 vP;
      float hash(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719))) * 43758.5453); }
      void main(){
        float edge = pow(abs(dot(normalize(vN), normalize(vV))), 2.2);
        float fall = pow(1.0 - clamp(vH,0.0,1.0), 1.6) * smoothstep(0.0, 0.06, vH);
        float wisps = 0.78 + 0.22 * sin(vP.y * 0.9 + time * 0.6 + sin(vP.x * 1.7 + time * 0.3) * 2.0);
        float a = opacity * edge * fall * wisps;
        a += (hash(vP + time) - 0.5) * 0.004; // dithering contra faixas
        gl_FragColor = vec4(color * a, a);
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 5;
  mesh.frustumCulled = false;
  // aponta o eixo -y do cone para um alvo
  mesh.aim = (from, to) => {
    mesh.position.copy(from);
    const dir = new THREE.Vector3().subVectors(to, from).normalize();
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
  };
  return mesh;
}

function softDot() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const DOT = softDot();

// Poeira a flutuar no feixe de luz do estúdio
export function dust(count, box) {
  const pos = new Float32Array(count * 3), seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = THREE.MathUtils.lerp(box[0], box[3], Math.random());
    pos[i * 3 + 1] = THREE.MathUtils.lerp(box[1], box[4], Math.random());
    pos[i * 3 + 2] = THREE.MathUtils.lerp(box[2], box[5], Math.random());
    seed[i] = Math.random() * 100;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { map: { value: DOT }, time: { value: 0 }, opacity: { value: 0.6 }, scale: { value: 1 } },
    vertexShader: `attribute float seed; uniform float time; uniform float scale; varying float vA;
      void main(){ vec3 p = position;
        p.x += sin(time * 0.11 + seed) * 0.6; p.y += sin(time * 0.07 + seed * 1.7) * 0.5; p.z += cos(time * 0.09 + seed * 0.6) * 0.6;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vA = 0.35 + 0.65 * (0.5 + 0.5 * sin(time * 0.8 + seed * 3.0));
        gl_PointSize = scale * (1.4 + fract(seed) * 2.6) * (22.0 / -mv.z);
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D map; uniform float opacity; varying float vA;
      void main(){ vec4 t = texture2D(map, gl_PointCoord); float a = t.a * opacity * vA; gl_FragColor = vec4(vec3(0.85,0.92,1.0) * a, a); }`,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.renderOrder = 6;
  return pts;
}

// Estrelas (filhas do céu, seguem a câmara)
export function stars(count, radius) {
  const pos = new Float32Array(count * 3), col = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const u = Math.random(), v = Math.random() * 0.92 + 0.08;
    const th = u * Math.PI * 2, y = Math.pow(v, 0.7);
    const r = Math.sqrt(1 - y * y);
    pos.set([Math.cos(th) * r * radius, y * radius, Math.sin(th) * r * radius], i * 3);
    const b = 0.5 + Math.random() * 0.5;
    col.set([b * (0.85 + Math.random() * 0.15), b * 0.92, b], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({ size: 1.7, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, fog: false, map: DOT });
  const p = new THREE.Points(geo, mat);
  p.frustumCulled = false;
  return p;
}

// Luzes de cidades no horizonte
export function horizonLights(count) {
  const pos = new Float32Array(count * 3), col = new Float32Array(count * 3);
  const clusters = Array.from({ length: 9 }, () => ({ a: Math.random() * Math.PI * 2, d: 150 + Math.random() * 40, w: 0.05 + Math.random() * 0.12 }));
  for (let i = 0; i < count; i++) {
    const c = clusters[i % clusters.length];
    const a = c.a + (Math.random() - 0.5) * c.w * 2;
    const d = c.d + (Math.random() - 0.5) * 12;
    pos.set([Math.cos(a) * d, 0.4 + Math.random() * Math.random() * 6, Math.sin(a) * d], i * 3);
    const warm = Math.random() < 0.7;
    col.set(warm ? [1, 0.72, 0.42] : [0.8, 0.9, 1], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({ size: 2.4, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, fog: false, map: DOT, blending: THREE.AdditiveBlending });
  const p = new THREE.Points(geo, mat);
  p.frustumCulled = false;
  return p;
}

// Passe final: vinheta, grão de filme e aberração cromática muito leve nas bordas
export const FinalShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, vignette: { value: 0.22 }, grain: { value: 0.028 }, ca: { value: 0.0 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, ca; varying vec2 vUv;
    float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      vec2 d = vUv - 0.5; float r2 = dot(d, d);
      vec2 off = d * r2 * ca * 40.0;
      vec4 c = texture2D(tDiffuse, vUv);
      c.r = texture2D(tDiffuse, vUv + off).r; c.b = texture2D(tDiffuse, vUv - off).b;
      c.rgb *= 1.0 - vignette * smoothstep(0.08, 0.62, r2 * 1.6);
      float n = rnd(vUv * 1024.0 + fract(time * 7.13) * 91.7) - 0.5;
      c.rgb += n * grain;
      gl_FragColor = c;
    }`,
};
