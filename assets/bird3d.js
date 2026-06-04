/* =========================================================
   VELTRION STUDIO — Real-time 3D golden hummingbird
   Three.js · flies through every section, scroll-driven.

   - Loads assets/bird-model.glb if present (your AI model);
     otherwise builds a procedural gold hummingbird as fallback.
   - Director (script.js) positions it via setScreen(fx, fy, z, ...)
     where fx/fy are viewport fractions (0..1) and z is world depth.
   Exposes: initBird3D(canvas) -> { setScreen, screenToWorld, setActive, resize }
   ========================================================= */

import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";

export function initBird3D(canvas) {
  if (!canvas) return null;

  const clampf = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  /* ---------- Renderer ---------- */
  const renderer = new THREE.WebGLRenderer({
    canvas, antialias: true, alpha: true, powerPreference: "high-performance"
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  /* ---------- Scene + camera ---------- */
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(
    32, window.innerWidth / window.innerHeight, 0.1, 100
  );
  camera.position.set(0, 0, 7);
  camera.lookAt(0, 0, 0);

  /* ---------- Environment + lights ---------- */
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const key = new THREE.DirectionalLight(0xfff0d6, 3.4); key.position.set(-4, 5, 6); scene.add(key);
  const rim = new THREE.DirectionalLight(0xfff7e6, 2.6); rim.position.set(5, 2, -6); scene.add(rim);
  scene.add(new THREE.HemisphereLight(0xffe9c2, 0x1a140a, 0.5));
  const sparkle = new THREE.PointLight(0xffd27a, 12, 14, 2); sparkle.position.set(1.5, 1.2, 3); scene.add(sparkle);

  /* ---------- Bird root ---------- */
  const bird = new THREE.Group();
  scene.add(bird);

  let mixer = null;          // animation mixer if the GLB has clips
  let procWings = null;      // { L, R, base } for procedural flap
  let usingModel = false;
  const allMats = [];        // for opacity fades
  const flapShaders = [];    // injected vertex-flap shaders (for rig-less models)

  /* ---------- Materials (procedural fallback) ---------- */
  const gold = new THREE.MeshPhysicalMaterial({
    color: 0xE6A93A, metalness: 1, roughness: 0.26, clearcoat: 0.7,
    clearcoatRoughness: 0.28, envMapIntensity: 1.6, emissive: 0x2a1900, emissiveIntensity: 0.35
  });
  const goldWing = new THREE.MeshPhysicalMaterial({
    color: 0xF0BC52, metalness: 1, roughness: 0.34, clearcoat: 0.5, clearcoatRoughness: 0.4,
    envMapIntensity: 1.7, emissive: 0x2a1900, emissiveIntensity: 0.4, side: THREE.DoubleSide
  });
  const onyx = new THREE.MeshPhysicalMaterial({ color: 0x0a0a0c, metalness: 0.2, roughness: 0.15, clearcoat: 1 });

  function buildProceduralBird() {
    const g = new THREE.Group();

    const bodyGeo = new THREE.SphereGeometry(0.42, 48, 36); bodyGeo.scale(0.6, 0.62, 1.05);
    g.add(new THREE.Mesh(bodyGeo, gold));

    const headGeo = new THREE.SphereGeometry(0.3, 40, 30); headGeo.scale(0.95, 0.92, 0.95);
    const head = new THREE.Mesh(headGeo, gold); head.position.set(0, 0.1, 0.55); g.add(head);

    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.95, 18), gold);
    beak.rotation.x = Math.PI / 2; beak.position.set(0, 0.08, 1.18); g.add(beak);

    const eyeGeo = new THREE.SphereGeometry(0.05, 20, 16);
    const eyeL = new THREE.Mesh(eyeGeo, onyx); eyeL.position.set(-0.16, 0.17, 0.72);
    const eyeR = eyeL.clone(); eyeR.position.x = 0.16; g.add(eyeL, eyeR);

    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.bezierCurveTo(0.15, 0.55, 1.0, 1.05, 2.05, 0.78);
    wingShape.bezierCurveTo(2.30, 0.66, 1.85, 0.30, 1.30, 0.20);
    wingShape.bezierCurveTo(0.70, 0.10, 0.28, -0.06, 0.0, 0.0);
    const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.05, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.035, bevelSegments: 2
    });
    wingGeo.translate(0, 0, -0.025);
    const mkWing = (side) => {
      const pivot = new THREE.Group();
      pivot.position.set(0.12 * side, 0.16, 0.04);
      pivot.rotation.y = -0.30 * side;
      pivot.rotation.x = -0.22;
      const mesh = new THREE.Mesh(wingGeo, goldWing); mesh.scale.set(side, 1, 1);
      pivot.add(mesh); g.add(pivot); return pivot;
    };
    const wingR = mkWing(1), wingL = mkWing(-1);
    procWings = { L: wingL, R: wingR, base: 0.55 };

    const tail = new THREE.Group();
    const tailBlade = new THREE.ExtrudeGeometry((() => {
      const s = new THREE.Shape(); s.moveTo(0, 0);
      s.bezierCurveTo(0.07, 0.35, 0.08, 1.0, 0.0, 1.35);
      s.bezierCurveTo(-0.08, 1.0, -0.07, 0.35, 0, 0); return s;
    })(), { depth: 0.035, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.02, bevelSegments: 1 });
    for (let i = -2; i <= 2; i++) {
      const b = new THREE.Mesh(tailBlade, goldWing); b.rotation.x = Math.PI; b.rotation.z = i * 0.18; tail.add(b);
    }
    tail.position.set(0, 0.02, -0.78); tail.rotation.x = -0.55; g.add(tail);
    g.userData.tail = tail;

    allMats.push(gold, goldWing, onyx);
    return g;
  }

  /* Start with procedural bird; swap for GLB if it loads */
  let proc = buildProceduralBird();
  bird.add(proc);

  /* ---------- Try to load the user's GLB model (Draco-compressed) ---------- */
  const loader = new GLTFLoader();
  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath("https://www.gstatic.com/draco/v1/decoders/");
  loader.setDRACOLoader(dracoLoader);
  loader.load(
    "assets/bird-model.glb",
    (gltf) => {
      const model = gltf.scene;

      // Auto-fit: center + scale so the longest dimension ≈ 2.4 world units
      const box = new THREE.Box3().setFromObject(model);
      const size = new THREE.Vector3(); box.getSize(size);
      const center = new THREE.Vector3(); box.getCenter(center);
      const maxDim = Math.max(size.x, size.y, size.z) || 1;
      const s = 2.4 / maxDim;
      model.scale.setScalar(s);
      model.position.sub(center.multiplyScalar(s));

      // Collect materials for fading + inject a vertex-shader wing flap
      // (the model has no rig, so we bend the wingtips procedurally on the GPU).
      allMats.length = 0;   // drop procedural mats from the fade list
      model.traverse((o) => {
        if (o.isMesh && o.material) {
          o.frustumCulled = false;
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          mats.forEach((m) => {
            m.envMapIntensity = 1.5;
            m.transparent = true;       // enable section fade-in/out
            m.onBeforeCompile = (shader) => {
              shader.uniforms.uTime = { value: 0 };
              shader.vertexShader =
                "uniform float uTime;\n" +
                shader.vertexShader.replace(
                  "#include <begin_vertex>",
                  `#include <begin_vertex>
                   float _span = abs(position.x);
                   float _wing = smoothstep(0.24, 0.72, _span);   // outer wing region
                   float _beat = sin(uTime * 58.0);               // ~9 flaps/sec — hummingbird-fast
                   transformed.y += _beat * 0.30 * _wing;          // flap up/down (big arc)
                   transformed.z += _beat * 0.07 * _wing * sign(position.z);`
                );
              flapShaders.push(shader);
            };
            m.needsUpdate = true;
            allMats.push(m);
          });
        }
      });

      // Swap procedural → model. Bake base orientation so the bird faces +X
      // (screen-right) when its flight-yaw is 0. (This model faces +Z at its own 0.)
      bird.remove(proc);
      proc = null; procWings = null;
      const wrap = new THREE.Group();
      wrap.rotation.y = Math.PI / 2;   // model +Z beak → world +X
      wrap.add(model); bird.add(wrap);
      usingModel = true;

      // Play animations if present (wing flap etc.)
      if (gltf.animations && gltf.animations.length) {
        mixer = new THREE.AnimationMixer(model);
        gltf.animations.forEach((clip) => mixer.clipAction(clip).play());
      }
      console.info("[bird3d] Loaded custom model (assets/bird-model.glb).",
        gltf.animations.length, "animation(s).");
    },
    undefined,
    () => {
      // No model file — keep the procedural bird silently.
      console.info("[bird3d] No assets/bird-model.glb found — using procedural bird. Drop a .glb there to swap.");
    }
  );

  allMats.forEach((m) => (m.transparent = true));
  function setOpacity(o) { allMats.forEach((m) => { m.transparent = true; m.opacity = o; }); }

  const BASE_SCALE = 0.4;   // overall size trim — real-hummingbird scale

  /* ---------- Golden spark trail (GPU points, additive) ---------- */
  const TRAIL_N = 180;
  const tPos = new Float32Array(TRAIL_N * 3);
  const tA = new Float32Array(TRAIL_N);
  const tS = new Float32Array(TRAIL_N);
  const tLife = new Float32Array(TRAIL_N);
  const tVel = new Float32Array(TRAIL_N * 3);
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute("position", new THREE.BufferAttribute(tPos, 3));
  trailGeo.setAttribute("aA", new THREE.BufferAttribute(tA, 1));
  trailGeo.setAttribute("aS", new THREE.BufferAttribute(tS, 1));
  const trailMat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(0xffcf6a) } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute float aA; attribute float aS; varying float vA;
      void main(){ vA = aA; vec4 mv = modelViewMatrix * vec4(position,1.0);
        gl_PointSize = clamp(aS * (70.0 / -mv.z), 1.0, 26.0); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `
      uniform vec3 uColor; varying float vA;
      void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d);
        float a = smoothstep(0.5, 0.0, r) * vA;
        vec3 c = mix(uColor, vec3(1.0,0.96,0.85), smoothstep(0.35,0.0,r));
        gl_FragColor = vec4(c, a); }`
  });
  const trail = new THREE.Points(trailGeo, trailMat);
  trail.frustumCulled = false;
  scene.add(trail);
  let spHead = 0;
  function emitSparks(n, alpha) {
    for (let e = 0; e < n; e++) {
      const i = spHead; spHead = (spHead + 1) % TRAIL_N;
      tPos[i*3]   = bird.position.x + (Math.random() - 0.5) * 0.18;
      tPos[i*3+1] = bird.position.y + (Math.random() - 0.5) * 0.18;
      tPos[i*3+2] = bird.position.z + (Math.random() - 0.5) * 0.18;
      tVel[i*3]   = (Math.random() - 0.5) * 0.01;
      tVel[i*3+1] = (Math.random() - 0.5) * 0.01 - 0.004;
      tVel[i*3+2] = (Math.random() - 0.5) * 0.01;
      tLife[i] = 1; tS[i] = Math.random() * 0.8 + 0.5;
    }
  }
  function updateSparks(dt) {
    for (let i = 0; i < TRAIL_N; i++) {
      if (tLife[i] > 0) {
        tLife[i] -= dt * 2.4;
        tPos[i*3]   += tVel[i*3];
        tPos[i*3+1] += tVel[i*3+1];
        tPos[i*3+2] += tVel[i*3+2];
        tA[i] = Math.max(0, tLife[i]) * 0.5;
      } else tA[i] = 0;
    }
    trailGeo.attributes.position.needsUpdate = true;
    trailGeo.attributes.aA.needsUpdate = true;
    trailGeo.attributes.aS.needsUpdate = true;
  }

  /* ---------- screen-fraction → world helper ---------- */
  // Places a point at viewport fraction (fx, fy) on the plane at world depth z.
  function screenToWorld(fx, fy, z) {
    const dist = camera.position.z - z;
    const vH = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * dist;
    const vW = vH * camera.aspect;
    return { x: (fx - 0.5) * vW, y: (0.5 - fy) * vH };
  }

  /* ---------- Target state + easing ---------- */
  const cur = { x: 0, y: 0.5, z: -10, yaw: 0, scale: 1, alpha: 0 };
  const tgt = { x: 0, y: 0.5, z: -10, yaw: 0, scale: 1, alpha: 0 };
  let yawAuto = true;              // derive facing from travel unless told otherwise
  let prevX = 0, bank = 0, faceRight = true;

  // setScreen(fx, fy, z, { yaw, scale, alpha })
  function setScreen(fx, fy, z, o = {}) {
    const w = screenToWorld(fx, fy, z);
    tgt.x = w.x; tgt.y = w.y; tgt.z = z;
    tgt.scale = o.scale != null ? o.scale : 1;
    tgt.alpha = o.alpha != null ? o.alpha : 1;
    if (o.yaw != null) { tgt.yaw = o.yaw; yawAuto = false; } else { yawAuto = true; }
    if (rafId === null) frame();
  }

  /* ---------- Render loop ---------- */
  const clock = new THREE.Clock();
  let active = true, rafId = null;

  function frame() {
    rafId = requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;

    // ease toward target
    cur.x += (tgt.x - cur.x) * 0.10;
    cur.y += (tgt.y - cur.y) * 0.10;
    cur.z += (tgt.z - cur.z) * 0.10;
    cur.scale += (tgt.scale - cur.scale) * 0.10;
    cur.alpha += (tgt.alpha - cur.alpha) * 0.12;

    // facing convention: yaw 0 = +X (screen-right), π = -X (left), -π/2 = toward camera.
    const vx = cur.x - prevX; prevX = cur.x;
    // shortest-path approach toward a target angle (avoids 360° spins)
    const approachAngle = (target, rate) => {
      let d = target - cur.yaw;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      cur.yaw += d * rate;
    };
    if (yawAuto) {
      if (Math.abs(vx) > 0.0008) faceRight = vx >= 0;     // commit facing on real motion
      const target = faceRight ? -0.35 : (Math.PI + 0.35); // slight 3/4 toward camera
      approachAngle(target, 0.09);
    } else {
      approachAngle(tgt.yaw, 0.09);
    }
    // bank into horizontal motion
    bank += (clampf(-vx * 1.2, -0.4, 0.4) - bank) * 0.1;

    bird.position.set(cur.x, cur.y, cur.z);
    bird.rotation.set(-0.05 + Math.sin(t * 2) * 0.02, cur.yaw, bank + Math.sin(t * 1.7) * 0.03);
    bird.scale.setScalar(cur.scale * BASE_SCALE);
    setOpacity(clampf(cur.alpha, 0, 1));

    // golden spark trail — emit while visible, always update so they fade out cleanly
    if (cur.alpha > 0.3) emitSparks(1, cur.alpha);
    updateSparks(dt);

    // wing motion
    if (mixer) {
      mixer.update(dt);                       // baked animation, if the model has one
    } else if (procWings) {
      const flap = Math.sin(t * 26), amp = 0.5;
      procWings.R.rotation.z = procWings.base + flap * amp;
      procWings.L.rotation.z = -(procWings.base + flap * amp);
      if (proc?.userData?.tail) proc.userData.tail.rotation.z = Math.sin(t * 1.4) * 0.06;
    }
    // rig-less model: drive the injected vertex-flap shader
    for (let i = 0; i < flapShaders.length; i++) flapShaders[i].uniforms.uTime.value = t;

    sparkle.position.set(bird.position.x + 1.2, bird.position.y + 1.0, bird.position.z + 1.5);
    renderer.render(scene, camera);

    if (!active && cur.alpha < 0.02 && Math.abs(tgt.x - cur.x) < 0.01) {
      cancelAnimationFrame(rafId); rafId = null;
    }
  }
  frame();

  /* ---------- API ---------- */
  function setActive(v) { active = v; if (v && rafId === null) frame(); }
  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    camera.aspect = w / h; camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  }
  window.addEventListener("resize", resize, { passive: true });

  return { setScreen, screenToWorld, setActive, resize, _bird: bird };
}
