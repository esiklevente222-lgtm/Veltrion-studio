/* =========================================================
   VELTRION STUDIO — Living atmospheric background
   Slow gold/ember "clouds" + drifting embers behind all content,
   so the whole page feels alive behind the writing (StringTune vibe,
   adapted to Veltrion's gold palette). Canvas 2D, performant.
   ========================================================= */

export function initAmbient(canvas) {
  if (!canvas) return null;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ctx = canvas.getContext("2d");
  let W = 0, H = 0;

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    canvas.style.width = W + "px"; canvas.style.height = H + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  window.addEventListener("resize", resize, { passive: true });

  /* Big soft "ember clouds" — drift slowly, parallax with scroll */
  const palette = [
    [233, 75, 43],    // signal red
    [230, 169, 58],   // gold
    [252, 213, 108],  // amber
    [120, 38, 18]     // deep ember
  ];
  const blobs = [];
  const BLOBS = 5;
  for (let i = 0; i < BLOBS; i++) {
    blobs.push({
      bx: Math.random(), by: Math.random(),
      r: 0.42 + Math.random() * 0.5,           // radius as fraction of viewport
      col: palette[i % palette.length],
      a: 0.05 + Math.random() * 0.06,          // base alpha (subtle)
      sx: (Math.random() - 0.5) * 0.6,         // drift speed
      sy: (Math.random() - 0.5) * 0.4,
      ph: Math.random() * Math.PI * 2,
      par: 0.04 + Math.random() * 0.08         // scroll parallax factor
    });
  }

  /* Floating embers (slow rising motes) */
  const embers = [];
  const EMBERS = reduced ? 0 : 46;
  const seedEmber = (init) => ({
    x: Math.random() * W,
    y: init ? Math.random() * H : H + 10,
    r: Math.random() * 1.6 + 0.4,
    vy: -(Math.random() * 0.25 + 0.06),
    vx: (Math.random() - 0.5) * 0.12,
    a: Math.random() * 0.5 + 0.15,
    tw: Math.random() * Math.PI * 2,            // twinkle phase
    warm: Math.random() > 0.5
  });
  for (let i = 0; i < EMBERS; i++) embers.push(seedEmber(true));

  /* Molten crimson "bleed" — wavy columns of red that flow DOWN the whole page,
     so the hero's liquid-metal continues through every section. */
  const drips = [];
  const DRIPS = reduced ? 0 : 5;
  const dripX = [0.05, 0.2, 0.5, 0.8, 0.95];   // mostly framing the edges + one centre
  for (let i = 0; i < DRIPS; i++) {
    drips.push({
      bx: dripX[i] ?? Math.random(),
      amp: 34 + Math.random() * 70,             // horizontal wave (px)
      freq: 0.0016 + Math.random() * 0.0026,    // wave frequency
      ph: Math.random() * Math.PI * 2,
      flow: 16 + Math.random() * 18,            // downward flow speed (px/s)
      seg: 20,                                  // glows per column
      space: 80 + Math.random() * 34,           // gap (tighter = more continuous river)
      rad: 88 + Math.random() * 52,             // glow radius (larger = fuller river)
      a: (i === 2 ? 0.16 : 0.30) + Math.random() * 0.08, // brighter; centre still a touch fainter
      gold: (i === 1 || i === 3)                // two GOLD rivers to match the golden bird
    });
  }

  let scrollY = 0;
  const setScroll = (y) => { scrollY = y; };

  let raf = null;
  const start = performance.now();
  const loop = (now) => {
    raf = requestAnimationFrame(loop);
    const t = (now - start) / 1000;
    ctx.clearRect(0, 0, W, H);

    /* ----- ember clouds ----- */
    ctx.globalCompositeOperation = "screen";
    for (const b of blobs) {
      const cx = (b.bx + Math.sin(t * 0.06 * b.sx + b.ph) * 0.18) * W;
      const cy = (b.by + Math.cos(t * 0.05 * b.sy + b.ph) * 0.14) * H
                 - (scrollY * b.par) % (H * 1.6);
      const rr = b.r * Math.max(W, H);
      // wrap vertically so clouds keep filling as you scroll
      for (const oy of [0, H * 1.6, -H * 1.6]) {
        const gy = cy + oy;
        if (gy < -rr || gy > H + rr) continue;
        const g = ctx.createRadialGradient(cx, gy, 0, cx, gy, rr);
        const [r, gr, bl] = b.col;
        const pulse = b.a * (0.7 + 0.3 * Math.sin(t * 0.4 + b.ph));
        g.addColorStop(0, `rgba(${r},${gr},${bl},${pulse})`);
        g.addColorStop(0.5, `rgba(${r},${gr},${bl},${pulse * 0.35})`);
        g.addColorStop(1, `rgba(${r},${gr},${bl},0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, gy, rr, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    /* ----- molten crimson bleed (flows down the page) ----- */
    for (const d of drips) {
      const flowOffset = (t * d.flow + scrollY * 0.28) % d.space;
      for (let i = -1; i < d.seg; i++) {
        const y = i * d.space + flowOffset;
        if (y < -d.rad || y > H + d.rad) continue;
        const x = d.bx * W + Math.sin(y * d.freq + d.ph + t * 0.18) * d.amp;
        const edgeFade = Math.min(1, Math.min(y, H - y) / 140 + 0.25);
        const a = d.a * edgeFade;
        const g = ctx.createRadialGradient(x, y, 0, x, y, d.rad);
        if (d.gold) {                                    // golden river (matches the bird)
          g.addColorStop(0,    `rgba(255,229,150,${a})`);
          g.addColorStop(0.28, `rgba(246,193,84,${a * 0.85})`);
          g.addColorStop(0.6,  `rgba(150,104,28,${a * 0.4})`);
          g.addColorStop(1,    "rgba(60,40,0,0)");
        } else {                                         // crimson molten river
          g.addColorStop(0,    `rgba(255,120,90,${a})`);
          g.addColorStop(0.28, `rgba(255,46,46,${a * 0.85})`);
          g.addColorStop(0.6,  `rgba(150,12,12,${a * 0.4})`);
          g.addColorStop(1,    "rgba(70,0,0,0)");
        }
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, d.rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    /* ----- embers ----- */
    for (const e of embers) {
      e.x += e.vx; e.y += e.vy; e.tw += 0.04;
      if (e.y < -10) { Object.assign(e, seedEmber(false)); }
      if (e.x < -10) e.x = W + 10; if (e.x > W + 10) e.x = -10;
      const twinkle = 0.6 + 0.4 * Math.sin(e.tw);
      const col = e.warm ? "255,210,120" : "255,180,90";
      const rr = e.r * 4;
      const g = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, rr);
      g.addColorStop(0, `rgba(${col},${e.a * twinkle})`);
      g.addColorStop(1, `rgba(${col},0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(e.x, e.y, rr, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalCompositeOperation = "source-over";
  };
  if (!reduced) raf = requestAnimationFrame(loop);

  return { setScroll, resize };
}
