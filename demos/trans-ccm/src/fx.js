// Passe final: vinheta, grão de filme e aberração cromática muito leve nas bordas (canalização reaproveitada da YFX).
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
