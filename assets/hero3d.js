/* =========================================================
   VELTRION STUDIO — Liquid-metal hero centerpiece
   A floating black-chrome morphing form with crimson reflections.
   Premium / cinematic / heavy — never playful.

   Three.js · noise vertex-displacement with recomputed normals,
   crimson studio environment, volumetric red light, bloom, particles.
   Mouse parallax + rotate-toward-cursor, hover glow, scroll zoom.
   Exposes: initHero3D(canvas) -> { setScroll, setActive, resize }
   ========================================================= */

import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";

export function initHero3D(canvas) {
  if (!canvas) return null;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isMobile = window.matchMedia("(max-width: 800px)").matches;
  const lerp = (a, b, t) => a + (b - a) * t;

  /* ---------- Renderer ---------- */
  const renderer = new THREE.WebGLRenderer({
    canvas, antialias: !isMobile, alpha: true, powerPreference: "high-performance"
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.0 : 1.4));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(0, 0, 6);

  /* ---------- Crimson studio environment (for chrome reflections) ---------- */
  // Equirectangular canvas: black with deep-red glows → reflects as crimson chrome.
  const envCanvas = document.createElement("canvas");
  envCanvas.width = 1024; envCanvas.height = 512;
  const ex = envCanvas.getContext("2d");
  ex.fillStyle = "#050505"; ex.fillRect(0, 0, 1024, 512);
  const glow = (x, y, r, col, a) => {
    const g = ex.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, "rgba(0,0,0,0)");
    ex.fillStyle = g; ex.fillRect(0, 0, 1024, 512);
  };
  glow(300, 150, 360, "255,42,42", 0.85);   // key crimson glow
  glow(760, 230, 300, "122,0,0", 0.9);       // deep red
  glow(540, 60, 240, "255,90,70", 0.5);      // hot rim near top
  glow(150, 430, 260, "60,0,0", 0.8);        // low ember
  const envTex = new THREE.CanvasTexture(envCanvas);
  envTex.mapping = THREE.EquirectangularReflectionMapping;
  envTex.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromEquirectangular(envTex);
  scene.environment = envRT.texture;

  /* ---------- Volumetric-ish red lights ---------- */
  const keyRed = new THREE.PointLight(0xff2a2a, 26, 22, 2); keyRed.position.set(3.5, 2.5, 4); scene.add(keyRed);
  const deepRed = new THREE.PointLight(0x7a0000, 22, 26, 2); deepRed.position.set(-4, -1.5, 3); scene.add(deepRed);
  const rim = new THREE.DirectionalLight(0xff4030, 1.4); rim.position.set(-2, 3, -5); scene.add(rim);
  scene.add(new THREE.AmbientLight(0x190303, 1.0));

  /* ---------- Liquid-metal blob ---------- */
  const detail = isMobile ? 40 : 72;        // sphere segments
  const geo = new THREE.SphereGeometry(1.35, detail, detail);

  const mat = new THREE.MeshPhysicalMaterial({
    color: 0x0a0a0c,            // black chrome
    metalness: 1.0,
    roughness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.18,
    envMapIntensity: 1.5,
    emissive: 0x2a0000,
    emissiveIntensity: 0.25
  });

  // Inject noise displacement + recomputed normals for correct chrome reflections.
  const NOISE = `
    vec4 permute(vec4 x){return mod(((x*34.0)+1.0)*x,289.0);}
    vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
    float snoise(vec3 v){
      const vec2 C=vec2(1.0/6.0,1.0/3.0); const vec4 D=vec4(0.0,0.5,1.0,2.0);
      vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
      vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.0-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
      vec3 x1=x0-i1+1.0*C.xxx; vec3 x2=x0-i2+2.0*C.xxx; vec3 x3=x0-1.0+3.0*C.xxx;
      i=mod(i,289.0);
      vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
      float n_=1.0/7.0; vec3 ns=n_*D.wyz-D.xzx;
      vec4 j=p-49.0*floor(p*ns.z*ns.z);
      vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.0*x_);
      vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.0-abs(x)-abs(y);
      vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
      vec4 s0=floor(b0)*2.0+1.0; vec4 s1=floor(b1)*2.0+1.0; vec4 sh=-step(h,vec4(0.0));
      vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
      vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
      vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
      p0*=norm.x; p1*=norm.y; p2*=norm.z; p3*=norm.w;
      vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0); m=m*m;
      return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
    }
    float fbm(vec3 p){ return snoise(p)*0.6 + snoise(p*2.1)*0.3 + snoise(p*4.3)*0.12; }
  `;
  const uniforms = { uTime: { value: 0 }, uAmp: { value: 0.34 }, uHover: { value: 0 } };
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uAmp = uniforms.uAmp;
    shader.uniforms.uHover = uniforms.uHover;
    shader.vertexShader =
      "uniform float uTime; uniform float uAmp; uniform float uHover;\n" + NOISE +
      `\nvec3 _displace(vec3 p){
         float slow = uTime*0.18;
         float d = fbm(p*1.05 + vec3(0.0, slow, 0.0));
         float ripple = snoise(p*3.4 - vec3(slow*1.4)) * 0.18;
         float amp = uAmp * (1.0 + uHover*0.5);
         return p + normalize(p) * (d*amp + ripple*amp*0.6);
       }\n` +
      shader.vertexShader
        .replace("#include <beginnormal_vertex>", `
          vec3 _p = position;
          vec3 _t1 = normalize(cross(normal, vec3(0.0,1.0,0.0) + vec3(0.001)));
          vec3 _t2 = normalize(cross(normal, _t1));
          float _e = 0.012;
          vec3 _dp = _displace(_p);
          vec3 _da = _displace(_p + _t1*_e);
          vec3 _db = _displace(_p + _t2*_e);
          vec3 objectNormal = normalize(cross(_da - _dp, _db - _dp));
          #ifdef USE_TANGENT
            vec3 objectTangent = vec3( tangent.xyz );
          #endif
        `)
        .replace("#include <begin_vertex>", `
          vec3 transformed = _dp;
        `);
  };

  const blob = new THREE.Mesh(geo, mat);
  scene.add(blob);

  /* ---------- Soft floating particles (red embers) ---------- */
  const P = isMobile ? 60 : 120;
  const pPos = new Float32Array(P * 3);
  for (let i = 0; i < P; i++) {
    pPos[i*3] = (Math.random() - 0.5) * 12;
    pPos[i*3+1] = (Math.random() - 0.5) * 8;
    pPos[i*3+2] = (Math.random() - 0.5) * 6 - 1;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
  const pMat = new THREE.PointsMaterial({
    color: 0xff3030, size: isMobile ? 0.05 : 0.04, transparent: true, opacity: 0.5,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true
  });
  const particles = new THREE.Points(pGeo, pMat);
  scene.add(particles);

  /* ---------- Bloom ---------- */
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth * 0.6, window.innerHeight * 0.6), // half-ish res = cheaper
    isMobile ? 0.5 : 0.7,   // strength
    0.5,                    // radius
    0.72                    // threshold (only bright red highlights bloom)
  );
  composer.addPass(bloom);
  const useBloom = !reduced;

  /* ---------- Interaction state ---------- */
  let mx = 0, my = 0;          // normalized mouse (-1..1)
  let tmx = 0, tmy = 0;
  let hover = 0, tHover = 0;
  let scrollP = 0;             // 0..1 hero progress (for zoom)

  const onMove = (e) => {
    const r = canvas.getBoundingClientRect();
    tmx = ((e.clientX - r.left) / r.width) * 2 - 1;
    tmy = ((e.clientY - r.top) / r.height) * 2 - 1;
  };
  window.addEventListener("pointermove", onMove, { passive: true });
  canvas.parentElement?.addEventListener("pointerenter", () => { tHover = 1; });
  canvas.parentElement?.addEventListener("pointerleave", () => { tHover = 0; });

  const setScroll = (p) => { scrollP = Math.min(1, Math.max(0, p)); };

  /* ---------- Render loop ---------- */
  const clock = new THREE.Clock();
  let active = true, rafId = null;

  const frame = () => {
    rafId = requestAnimationFrame(frame);
    const t = clock.getElapsedTime();
    uniforms.uTime.value = t;

    // breathing — slow scale pulse + amplitude pulse
    const breathe = 1 + Math.sin(t * 0.5) * 0.025;
    uniforms.uAmp.value = 0.30 + Math.sin(t * 0.4) * 0.05;

    // ease interaction
    mx = lerp(mx, tmx, 0.05); my = lerp(my, tmy, 0.05);
    hover = lerp(hover, tHover, 0.06);
    uniforms.uHover.value = hover;

    // rotate toward cursor (heavy / slow), plus a constant slow turn
    blob.rotation.y = lerp(blob.rotation.y, mx * 0.6 + t * 0.04, 0.04);
    blob.rotation.x = lerp(blob.rotation.x, my * 0.4, 0.04);
    blob.scale.setScalar(breathe);

    // camera parallax + cinematic scroll zoom (dolly in slowly)
    camera.position.x = lerp(camera.position.x, mx * 0.5, 0.04);
    camera.position.y = lerp(camera.position.y, -my * 0.35, 0.04);
    camera.position.z = lerp(camera.position.z, 6 - scrollP * 1.6, 0.05);
    camera.lookAt(0, 0, 0);

    // hover → brighter reflections + glow
    mat.envMapIntensity = 1.4 + hover * 0.9;
    mat.emissiveIntensity = 0.22 + hover * 0.35;
    bloom.strength = (isMobile ? 0.5 : 0.7) + hover * 0.4;

    particles.rotation.y = t * 0.02;

    if (useBloom) composer.render(); else renderer.render(scene, camera);

    if (!active) { cancelAnimationFrame(rafId); rafId = null; }
  };
  if (!reduced) frame();
  else renderer.render(scene, camera);

  /* ---------- API ---------- */
  const resize = () => {
    const w = window.innerWidth, h = window.innerHeight;
    camera.aspect = w / h; camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
  };
  window.addEventListener("resize", resize, { passive: true });
  const setActive = (v) => { active = v; if (v && rafId === null && !reduced) frame(); };

  return { setScroll, setActive, resize, _blob: blob };
}
