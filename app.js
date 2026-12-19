(() => {
  'use strict';
  const langButton = document.querySelector('.language');
  const translations = [];
  for (const [key, attribute] of [['en', 'textContent'], ['alt', 'alt'], ['label', 'ariaLabel']]) {
    document.querySelectorAll(`[data-${key}]`).forEach(node => {
      translations.push({ node, attribute, zh: node[attribute], en: node.dataset[key] });
    });
  }

  // Keep rich text in the document so switching languages preserves links and emphasis.
  const paragraphs = document.querySelectorAll('.bio[lang], .resume-copy[lang]');
  function setLanguage(english) {
    document.documentElement.lang = english ? 'en' : 'zh-CN';
    paragraphs.forEach(node => { node.hidden = node.lang !== document.documentElement.lang; });
    for (const { node, attribute, zh, en } of translations) {
      node[attribute] = english ? en : zh;
    }
    langButton.hidden = false;
    langButton.textContent = english ? '中' : 'EN';
    langButton.lang = english ? 'zh-CN' : 'en';
    langButton.setAttribute('aria-label', english ? '切换到中文' : 'Switch to English');
  }

  if (langButton) {
    const sync = () => setLanguage(new URL(location.href).searchParams.get('lang') === 'en');
    sync();
    window.addEventListener('popstate', sync);
    langButton.addEventListener('click', () => {
      const english = document.documentElement.lang !== 'en';
      const next = new URL(location.href);
      if (english) next.searchParams.set('lang', 'en');
      else next.searchParams.delete('lang');
      if (next.protocol.startsWith('http')) history.replaceState(null, '', next);
      setLanguage(english);
    });
  }

  const repo = document.querySelector('#agent-kernel .repo-link');
  if (repo) {
    const stars = repo.querySelector('.repo-stars');
    const count = stars.querySelector('.star-count');
    const endpoint = 'https://api.github.com/repos' + new URL(repo.href).pathname;
    const interval = 90_000;
    let nextUpdate = 0;
    let timer;
    let pending = false;

    async function refreshStars() {
      clearTimeout(timer);
      if (document.hidden || pending) return;
      if (Date.now() < nextUpdate) {
        timer = setTimeout(refreshStars, nextUpdate - Date.now());
        return;
      }

      pending = true;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      nextUpdate = Date.now() + interval;
      try {
        const response = await fetch(endpoint, {
          credentials: 'omit', referrerPolicy: 'no-referrer', signal: controller.signal
        });
        if (response.status === 403 || response.status === 429) {
          const reset = response.headers.get('x-ratelimit-remaining') === '0'
            ? Number(response.headers.get('x-ratelimit-reset')) * 1000 : 0;
          const retry = Number(response.headers.get('retry-after')) * 1000;
          nextUpdate = Math.max(nextUpdate, reset || 0, Date.now() + (retry || 0));
          return;
        }
        if (!response.ok) return;
        const { stargazers_count: total } = await response.json();
        if (!Number.isSafeInteger(total) || total < 0) return;
        const formatted = total.toLocaleString('en-US');
        count.textContent = formatted;
        repo.setAttribute('aria-label', 'Agent-Kernel · GitHub · ' + formatted + ' Stars');
        stars.hidden = false;
      } catch {
        // Leave the repository link and any previously confirmed count intact.
      } finally {
        clearTimeout(timeout);
        pending = false;
        if (!document.hidden) timer = setTimeout(refreshStars, Math.max(0, nextUpdate - Date.now()));
      }
    }

    document.addEventListener('visibilitychange', refreshStars);
    window.addEventListener('pageshow', refreshStars);
    refreshStars();
  }

  const reducedQuery = matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
  if (!reducedQuery.matches && finePointer.matches) {
    const art = document.querySelector('.frontispiece');
    addEventListener('pointermove', e => {
      if (art) art.style.transform = `translate3d(${((e.clientX / innerWidth) - .5) * 3}px,${((e.clientY / innerHeight) - .5) * 2}px,0)`;
    }, { passive: true });
  }

  /* ========================================================================
     Geek-Style 3/4-Profile Articulated ASCII Soaring Eagles (Qiushi Eagles)
     Two bold, upright three-quarter soaring eagles woven from monospace code
     glyphs with articulated 3D flapping wings & crisp brass wing-spar accents,
     patrolling the left and right desktop parchment margins.
     ======================================================================== */
  const canvas = document.getElementById('margin-sky');
  const mainEl = document.querySelector('main.measure');
  const frontispieceEl = document.querySelector('.frontispiece');

  if (canvas && mainEl) {
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const MIN_VIEWPORT = 1180;
      const MIN_GUTTER = 110;
      const TAU = Math.PI * 2;
      const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
      const lerp = (a, b, t) => a + (b - a) * t;

      let width = 0;
      let height = 0;
      let dpr = 1;
      let active = false;
      let rafId = 0;
      let lastTs = 0;
      let simTime = 0;
      let scrollVelocity = 0;
      let lastScrollY = window.scrollY;
      let pointer = { x: -9999, y: -9999, active: false };
      let bounds = { leftEdge: 0, rightEdge: 0, frontRight: 0, frontBottom: 0 };

      const ripples = [];
      let motes = [];

      function hash(a, b) {
        const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
        return s - Math.floor(s);
      }

      // Sample one anatomical layer (body / far wing / near wing) into stable ASCII glyphs.
      // Base coordinate space: 420 x 320, center (210, 172), bird facing RIGHT (+X) and upright (-Y is UP).
      function sampleLayer(drawFn, scale, fontSize, pivotX, pivotY, maxReach, seed, isAccentFn) {
        const mw = 420;
        const mh = 320;
        const mask = document.createElement('canvas');
        mask.width = mw;
        mask.height = mh;
        const g = mask.getContext('2d', { willReadFrequently: true });
        drawFn(g);

        const pixels = g.getImageData(0, 0, mw, mh).data;
        const stepX = (fontSize * 0.62) / scale;
        const stepY = (fontSize * 0.88) / scale;
        const pts = [];

        for (let py = 2; py < mh - 2; py += stepY) {
          for (let px = 2; px < mw - 2; px += stepX) {
            const idx = 4 * (Math.floor(py) * mw + Math.floor(px));
            if (pixels[idx + 3] < 115) continue;
            const tone = pixels[idx];
            const r = hash(px + seed * 17, py + seed * 31);
            let charset;
            if (tone > 238) charset = '#MW@01';
            else if (tone > 205) charset = 'WM#%018';
            else if (tone > 158) charset = '/\\X+=01x';
            else charset = 'rx+/:·~';

            const lx = (px - pivotX) * scale;
            const ly = (py - pivotY) * scale;
            const u = clamp(Math.hypot(px - pivotX, py - pivotY) / maxReach, 0, 1);

            pts.push({
              lx,
              ly,
              u,
              ch: charset[Math.floor(r * charset.length)],
              accent: isAccentFn ? isAccentFn(px, py, tone) : false,
              alpha: tone > 232 ? 1.18 : tone > 195 ? 0.90 + r * 0.18 : 0.56 + r * 0.28
            });
          }
        }
        return pts;
      }

      function buildEagleModel(size, seed) {
        const scale = size / 400;
        const fontSize = clamp(size / 27.5, 6.6, 9.6);
        const cx = 210;
        const cy = 172;

        // Layer 1: Far (back) arched wing pivoting from upper shoulder (224, 152)
        const farPivot = { x: 224, y: 152 };
        const farWing = sampleLayer(g => {
          // Sweeping far wing arch
          g.fillStyle = 'rgb(148,148,148)';
          g.beginPath();
          g.moveTo(212, 160);
          g.bezierCurveTo(222, 114, 244, 70, 286, 36);
          g.bezierCurveTo(318, 22, 344, 30, 356, 48);
          g.bezierCurveTo(324, 76, 294, 108, 268, 140);
          g.quadraticCurveTo(246, 158, 218, 166);
          g.closePath();
          g.fill();

          // Leading crest & 5 sharp slotted primary blades sweeping up-right
          g.fillStyle = 'rgb(205,205,205)';
          g.beginPath();
          g.moveTo(214, 156);
          g.bezierCurveTo(224, 112, 246, 70, 286, 36);
          g.quadraticCurveTo(310, 32, 324, 48);
          g.bezierCurveTo(286, 78, 256, 112, 232, 148);
          g.closePath();
          g.fill();

          const tips = [
            [284, 38, 340, 12],
            [298, 44, 364, 22],
            [308, 54, 378, 38],
            [312, 68, 376, 58],
            [308, 82, 360, 80]
          ];
          g.strokeStyle = 'rgb(214,214,214)';
          g.lineCap = 'round';
          for (let i = 0; i < tips.length; i++) {
            const [x0, y0, x1, y1] = tips[i];
            g.lineWidth = 10 - i * 0.8;
            g.beginPath();
            g.moveTo(x0, y0);
            g.quadraticCurveTo((x0 + x1) * 0.5 + 8, (y0 + y1) * 0.5 - 6, x1, y1);
            g.stroke();
          }
        }, scale, fontSize, farPivot.x, farPivot.y, 175, seed + 1, null);

        // Layer 2: Fierce raptor torso, hooked profile head, folded talons & splayed wedge tail
        const body = sampleLayer(g => {
          // Bold splayed eagle wedge tail
          g.fillStyle = 'rgb(176,176,176)';
          g.beginPath();
          g.moveTo(156, 184);
          g.lineTo(68, 198);
          g.lineTo(54, 218);
          g.lineTo(74, 238);
          g.lineTo(106, 244);
          g.lineTo(164, 206);
          g.closePath();
          g.fill();

          // Darker terminal tail feather band
          g.fillStyle = 'rgb(232,232,232)';
          g.beginPath();
          g.moveTo(96, 194);
          g.lineTo(68, 198);
          g.lineTo(54, 218);
          g.lineTo(74, 238);
          g.lineTo(106, 244);
          g.lineTo(120, 234);
          g.lineTo(86, 216);
          g.closePath();
          g.fill();

          // Sleek muscular raptor body & chest
          g.fillStyle = 'rgb(228,228,228)';
          g.beginPath();
          g.moveTo(272, 146);
          g.bezierCurveTo(256, 178, 224, 204, 152, 204);
          g.bezierCurveTo(158, 178, 182, 152, 222, 142);
          g.quadraticCurveTo(252, 136, 272, 146);
          g.closePath();
          g.fill();

          // Fierce eagle head & sharp hooked raptor beak
          g.fillStyle = 'rgb(248,248,248)';
          g.beginPath();
          g.moveTo(252, 142);
          g.bezierCurveTo(272, 124, 298, 118, 316, 128);
          // Sharp hooked beak curving fiercely down
          g.quadraticCurveTo(334, 134, 336, 150);
          g.quadraticCurveTo(322, 144, 312, 146);
          g.bezierCurveTo(298, 156, 278, 162, 258, 162);
          g.closePath();
          g.fill();
        }, scale, fontSize, cx, cy, 160, seed + 2, (px, py) => px > 312 && py < 154);

        // Layer 3: Sweeping foreground (near) wing pivoting from main shoulder (212, 166)
        const nearPivot = { x: 212, y: 166 };
        const nearWing = sampleLayer(g => {
          // Huge sweeping raptor foreground wing arching back & high-left
          g.fillStyle = 'rgb(176,176,176)';
          g.beginPath();
          g.moveTo(222, 164);
          g.bezierCurveTo(188, 116, 140, 62, 76, 30);
          g.bezierCurveTo(54, 40, 44, 66, 54, 96);
          g.bezierCurveTo(78, 132, 122, 162, 176, 176);
          g.quadraticCurveTo(202, 182, 222, 164);
          g.closePath();
          g.fill();

          // Dense covert ridge along sweeping leading edge
          g.fillStyle = 'rgb(232,232,232)';
          g.beginPath();
          g.moveTo(220, 160);
          g.bezierCurveTo(188, 114, 140, 62, 76, 30);
          g.quadraticCurveTo(64, 48, 72, 72);
          g.bezierCurveTo(116, 98, 160, 132, 202, 166);
          g.closePath();
          g.fill();

          // Six razor-sharp slotted primary wingtip feathers fanning out fiercely
          const tips = [
            [82, 34, 24, 10],
            [70, 48, 10, 32],
            [62, 64, 6, 58],
            [60, 82, 10, 84],
            [64, 98, 20, 108],
            [74, 114, 38, 128]
          ];
          g.strokeStyle = 'rgb(238,238,238)';
          g.lineCap = 'round';
          for (let i = 0; i < tips.length; i++) {
            const [x0, y0, x1, y1] = tips[i];
            g.lineWidth = 11.5 - i * 0.8;
            g.beginPath();
            g.moveTo(x0, y0);
            g.quadraticCurveTo((x0 + x1) * 0.5 - 6, (y0 + y1) * 0.5 - 7, x1, y1);
            g.stroke();
          }
        }, scale, fontSize, nearPivot.x, nearPivot.y, 215, seed + 3, (px, py) => px < 42 && py < 75);

        return {
          size,
          scale,
          fontSize,
          cx,
          cy,
          farPivot: { x: (farPivot.x - cx) * scale, y: (farPivot.y - cy) * scale },
          nearPivot: { x: (nearPivot.x - cx) * scale, y: (nearPivot.y - cy) * scale },
          farWing,
          body,
          nearWing,
          eye: { x: (302 - cx) * scale, y: (134 - cy) * scale },
          tail: { x: (64 - cx) * scale, y: (218 - cy) * scale },
          nearSpars: [
            { x: (212 - nearPivot.x) * scale, y: (162 - nearPivot.y) * scale, u: 0.02 },
            { x: (144 - nearPivot.x) * scale, y: (76 - nearPivot.y) * scale, u: 0.54 },
            { x: (24 - nearPivot.x) * scale, y: (14 - nearPivot.y) * scale, u: 0.98 }
          ],
          farSpars: [
            { x: (224 - farPivot.x) * scale, y: (152 - farPivot.y) * scale, u: 0.02 },
            { x: (268 - farPivot.x) * scale, y: (68 - farPivot.y) * scale, u: 0.56 },
            { x: (342 - farPivot.x) * scale, y: (16 - farPivot.y) * scale, u: 0.98 }
          ]
        };
      }

      const PALETTES = {
        navy: {
          glyph: '#192e45',
          farGlyph: '#334a62',
          accent: '#9c753c',
          eye: '#893c41',
          wire: 'rgba(156, 117, 60, 0.42)',
          trail: 'rgba(25, 46, 69, 0.34)'
        },
        bronze: {
          glyph: '#463022',
          farGlyph: '#6b4e38',
          accent: '#893c41',
          eye: '#9c753c',
          wire: 'rgba(137, 60, 65, 0.36)',
          trail: 'rgba(156, 117, 60, 0.34)'
        }
      };

      const eagles = [
        {
          side: 'left',
          dir: 1, // faces right/inward, heroic upright 3/4 profile
          palette: PALETTES.navy,
          orbitFreqY: 0.21,
          orbitFreqX: 0.42,
          phase: 0.65,
          cycleLen: 10.6,
          cycleOffset: 1.0,
          scaleRatio: 1.0,
          seed: 1,
          model: null,
          x: 0,
          y: 0,
          vx: 0,
          vy: 0,
          pitch: -0.14,
          flap: 0,
          tipLag: 0,
          boost: 0,
          trail: []
        },
        {
          side: 'right',
          dir: -1, // faces left/inward, heroic upright 3/4 profile
          palette: PALETTES.bronze,
          orbitFreqY: 0.175,
          orbitFreqX: 0.35,
          phase: 3.45,
          cycleLen: 12.4,
          cycleOffset: 5.5,
          scaleRatio: 0.92,
          seed: 2,
          model: null,
          x: 0,
          y: 0,
          vx: 0,
          vy: 0,
          pitch: 0.1,
          flap: 0,
          tipLag: 0,
          boost: 0,
          trail: []
        }
      ];

      function measureCorridors() {
        const rect = mainEl.getBoundingClientRect();
        const frontRect = frontispieceEl ? frontispieceEl.getBoundingClientRect() : null;
        bounds.leftEdge = rect.left;
        bounds.rightEdge = rect.right;
        bounds.frontRight = frontRect && frontRect.bottom > 0 && frontRect.top < height
          ? Math.max(rect.right, frontRect.right)
          : rect.right;
        bounds.frontBottom = frontRect ? frontRect.bottom + 24 : 0;

        const leftGutter = bounds.leftEdge;
        const rightGutter = width - bounds.rightEdge;
        return Math.min(leftGutter, rightGutter) >= MIN_GUTTER && width >= MIN_VIEWPORT;
      }

      // Bold & razor-sharp in the parchment margins; softly fades if a big wingtip approaches prose
      function shade(px, py) {
        const nearFront = py < bounds.frontBottom && bounds.frontBottom > 0;
        const rightContent = nearFront ? bounds.frontRight : bounds.rightEdge;
        const distFromContent = px < width * 0.5 ? bounds.leftEdge - px : px - rightContent;
        const distFromEdge = Math.min(px, width - px);
        const distY = Math.min(py, height - py);
        const innerFade = clamp((distFromContent - 2) / 30, 0, 1);
        const outerFade = clamp(distFromEdge / 12, 0, 1);
        const vertFade = clamp(distY / 18, 0, 1);
        return (0.04 + 0.74 * innerFade) * outerFade * vertFade;
      }

      function rebuildModels() {
        const gutter = Math.min(bounds.leftEdge, width - bounds.rightEdge);
        // Generous, commanding eagle size (~145px at 1280px, ~210px at 1440px, ~265px at 1680px)
        const baseSize = clamp(gutter * 0.92, 145, 275);
        for (const eagle of eagles) {
          eagle.model = buildEagleModel(baseSize * eagle.scaleRatio, eagle.seed);
        }
      }

      function seedMotes() {
        const gutter = Math.min(bounds.leftEdge, width - bounds.rightEdge);
        const count = clamp(Math.floor((gutter * 2 * height) / 26000), 14, 34);
        const pool = ['·', ':', '0', '1', '+', '✦'];
        motes = Array.from({ length: count }, (_, idx) => ({
          side: idx % 2 === 0 ? 'left' : 'right',
          u: 0.08 + Math.random() * 0.82,
          y: Math.random() * height,
          vy: 5 + Math.random() * 9,
          drift: 0.35 + Math.random() * 0.65,
          phase: Math.random() * TAU,
          ch: pool[idx % pool.length]
        }));
      }

      function computeEagleTarget(eagle, t) {
        const vSpan = height * 0.58;
        const centerY = eagle.side === 'left' ? height * 0.46 : height * 0.56;
        const y = centerY + Math.sin(t * eagle.orbitFreqY + eagle.phase) * (vSpan * 0.5)
          + Math.sin(t * eagle.orbitFreqY * 2.0 + eagle.phase) * 14;

        const nearFront = eagle.side === 'right' && y < bounds.frontBottom && bounds.frontBottom > 0;
        const leftBound = eagle.side === 'left' ? 14 : (nearFront ? bounds.frontRight : bounds.rightEdge) + 10;
        const rightBound = eagle.side === 'left' ? bounds.leftEdge - 10 : width - 14;
        const corridor = Math.max(70, rightBound - leftBound);
        const midX = eagle.side === 'left'
          ? leftBound + corridor * 0.44
          : leftBound + corridor * 0.56;
        const ampX = corridor * 0.18;

        const x = midX + Math.sin(t * eagle.orbitFreqX + eagle.phase * 1.35) * ampX;
        return { x, y, minX: leftBound + 28, maxX: rightBound - 28 };
      }

      function initEagles() {
        for (const eagle of eagles) {
          const p0 = computeEagleTarget(eagle, simTime);
          eagle.x = p0.x;
          eagle.y = p0.y;
          eagle.vx = 0;
          eagle.vy = 0;
          eagle.pitch = eagle.side === 'left' ? -0.14 : -0.10;
          eagle.flap = 0.12;
          eagle.tipLag = 0.06;
          eagle.trail = [];
        }
      }

      function transformPoint(eagle, lx, ly) {
        const d = eagle.dir;
        const cosP = Math.cos(eagle.pitch);
        const sinP = Math.sin(eagle.pitch);
        const rx = lx * cosP - ly * sinP;
        const ry = lx * sinP + ly * cosP;
        return {
          px: eagle.x + d * rx,
          py: eagle.y + ry
        };
      }

      function drawWingLayer(eagle, pts, pivot, angle, squashY, tipDrop, color, alphaMult, accentColor) {
        const cosA = Math.cos(angle);
        const sinA = Math.sin(angle);
        for (let i = 0; i < pts.length; i++) {
          const q = pts[i];
          const flex = q.u * q.u;
          // Rotate wing around shoulder joint + dynamic primary feather tip lag
          const rx = q.lx * cosA - q.ly * sinA;
          const ry = (q.lx * sinA + q.ly * cosA) * squashY + tipDrop * flex;
          const { px, py } = transformPoint(eagle, pivot.x + rx, pivot.y + ry);
          const a = shade(px, py) * q.alpha * alphaMult;
          if (a < 0.025) continue;
          ctx.globalAlpha = clamp(a, 0, 0.94);
          ctx.fillStyle = q.accent ? accentColor : color;
          ctx.fillText(q.ch, px, py);
        }
      }

      function drawSpar(eagle, spars, pivot, angle, squashY, tipDrop, strokeColor) {
        const cosA = Math.cos(angle);
        const sinA = Math.sin(angle);
        const mapped = spars.map(sp => {
          const flex = sp.u * sp.u;
          const rx = sp.x * cosA - sp.y * sinA;
          const ry = (sp.x * sinA + sp.y * cosA) * squashY + tipDrop * flex;
          return transformPoint(eagle, pivot.x + rx, pivot.y + ry);
        });
        const midA = shade(mapped[1].px, mapped[1].py) * 0.85;
        if (midA <= 0.03) return;
        ctx.save();
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 1.1;
        ctx.lineCap = 'round';
        ctx.globalAlpha = midA;
        ctx.beginPath();
        ctx.moveTo(mapped[0].px, mapped[0].py);
        ctx.quadraticCurveTo(mapped[1].px, mapped[1].py, mapped[2].px, mapped[2].py);
        ctx.stroke();
        ctx.restore();
      }

      function drawEagle(eagle) {
        const model = eagle.model;
        if (!model) return;
        const pal = eagle.palette;

        // 1. Geek airstream glyph wake peeling off the tail
        if (eagle.trail.length > 2) {
          ctx.font = `600 ${Math.max(8, Math.round(model.fontSize * 0.96))}px ui-monospace, "SF Mono", Menlo, Consolas, monospace`;
          ctx.fillStyle = pal.trail;
          for (let i = 0; i < eagle.trail.length; i++) {
            const pt = eagle.trail[i];
            const ageT = (i + 1) / eagle.trail.length;
            const a = ageT * ageT * shade(pt.x, pt.y) * 0.72;
            if (a < 0.02) continue;
            ctx.globalAlpha = a;
            ctx.fillText(pt.ch, pt.x, pt.y);
          }
        }

        // Articulated 3D perspective wingbeat kinematics:
        // Keep the heroic V-arch silhouette crisp and open through the entire wingbeat
        const flap = eagle.flap;
        const lag = eagle.tipLag;
        const nearAngle = -0.10 - 0.22 * flap;
        const nearSquash = 1.0 - 0.20 * Math.max(0, flap);
        const nearTipDrop = model.size * (0.10 * flap + 0.07 * lag);

        const farAngle = 0.08 + 0.20 * flap;
        const farSquash = 1.0 - 0.16 * Math.max(0, flap);
        const farTipDrop = model.size * (0.08 * flap + 0.05 * lag);

        // Subtle aerodynamic body heave counteracting the wing downstroke
        const heaveY = -model.size * 0.028 * flap;

        ctx.font = `700 ${model.fontSize.toFixed(1)}px ui-monospace, "SF Mono", Menlo, Consolas, monospace`;

        // 2. Far wing (slightly softer slate tone for unmistakable 3D depth)
        drawWingLayer(
          eagle,
          model.farWing,
          { x: model.farPivot.x, y: model.farPivot.y + heaveY },
          farAngle,
          farSquash,
          farTipDrop,
          pal.farGlyph,
          0.82,
          pal.accent
        );
        drawSpar(
          eagle,
          model.farSpars,
          { x: model.farPivot.x, y: model.farPivot.y + heaveY },
          farAngle,
          farSquash,
          farTipDrop,
          pal.wire
        );

        // 3. Torso, fierce hooked raptor head & splayed wedge tail
        for (let i = 0; i < model.body.length; i++) {
          const q = model.body[i];
          const tailBob = q.lx < -model.size * 0.14 ? model.size * 0.022 * lag * q.u : 0;
          const { px, py } = transformPoint(eagle, q.lx, q.ly + heaveY + tailBob);
          const a = shade(px, py) * q.alpha;
          if (a < 0.025) continue;
          ctx.globalAlpha = clamp(a, 0, 0.96);
          ctx.fillStyle = q.accent ? pal.accent : pal.glyph;
          ctx.fillText(q.ch, px, py);
        }

        // 4. Sweeping foreground near wing + sharp brass leading wing-spar
        drawWingLayer(
          eagle,
          model.nearWing,
          { x: model.nearPivot.x, y: model.nearPivot.y + heaveY },
          nearAngle,
          nearSquash,
          nearTipDrop,
          pal.glyph,
          1.0,
          pal.accent
        );
        drawSpar(
          eagle,
          model.nearSpars,
          { x: model.nearPivot.x, y: model.nearPivot.y + heaveY },
          nearAngle,
          nearSquash,
          nearTipDrop,
          pal.wire
        );

        // 5. Fierce raptor eye glint
        const eyePos = transformPoint(eagle, model.eye.x, model.eye.y + heaveY);
        const eyeA = shade(eyePos.px, eyePos.py) * 1.2;
        if (eyeA > 0.04) {
          ctx.globalAlpha = clamp(eyeA, 0, 0.96);
          ctx.fillStyle = pal.eye;
          ctx.beginPath();
          ctx.arc(eyePos.px, eyePos.py, Math.max(2.0, model.size * 0.011), 0, TAU);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      function update(dt) {
        simTime += dt;
        scrollVelocity *= Math.pow(0.08, dt);

        for (const m of motes) {
          m.y -= (m.vy + scrollVelocity * 0.07) * dt;
          if (m.y < -14) m.y = height + 14;
          if (m.y > height + 14) m.y = -14;
        }

        for (let i = ripples.length - 1; i >= 0; i--) {
          ripples[i].age += dt;
          if (ripples[i].age >= ripples[i].dur) ripples.splice(i, 1);
        }

        for (const eagle of eagles) {
          const target = computeEagleTarget(eagle, simTime);
          let tx = target.x;
          let ty = target.y + clamp(scrollVelocity * 0.14, -26, 26);

          if (pointer.active) {
            const dx = eagle.x - pointer.x;
            const dy = eagle.y - pointer.y;
            const dist = Math.hypot(dx, dy);
            if (dist > 1 && dist < 185) {
              const push = ((185 - dist) / 185) * 40;
              tx += (dx / dist) * push;
              ty += (dy / dist) * push;
              eagle.boost = Math.min(1, eagle.boost + dt * 1.6);
            }
          }

          tx = clamp(tx, target.minX, target.maxX);
          ty = clamp(ty, 74, height - 74);

          const follow = 1 - Math.exp(-dt * 2.3);
          const nextX = lerp(eagle.x, tx, follow);
          const nextY = lerp(eagle.y, ty, follow);

          eagle.vx = (nextX - eagle.x) / Math.max(dt, 0.001);
          eagle.vy = (nextY - eagle.y) / Math.max(dt, 0.001);
          eagle.x = nextX;
          eagle.y = nextY;

          // Keep eagle always heroic and upright; gently pitch nose-up on climbs and stoop on descents
          const targetPitch = clamp((eagle.vy / 150) * 0.34 - 0.08, -0.34, 0.24);
          eagle.pitch = lerp(eagle.pitch, targetPitch, 1 - Math.exp(-dt * 3.5));

          // Powerful wingbeat bursts -> majestic soaring thermal glides
          eagle.boost = Math.max(0, eagle.boost - dt * 0.42);
          const u = ((simTime + eagle.cycleOffset) % eagle.cycleLen) / eagle.cycleLen;
          let beatAmp = 0;
          let beatPhase = simTime * 4.4 + eagle.phase;
          if (u < 0.38) {
            const local = u / 0.38;
            beatAmp = Math.sin(local * Math.PI);
            beatPhase = local * 3 * TAU;
          }
          const combinedAmp = clamp(Math.max(beatAmp, eagle.boost * 0.92), 0, 1);
          const glideTrim = Math.sin(simTime * 0.85 + eagle.phase) * 0.11;
          eagle.flap = glideTrim + Math.sin(beatPhase) * combinedAmp * 0.95;
          eagle.tipLag = Math.sin(beatPhase - 0.62) * combinedAmp * 0.98;

          // Trailing geek airstream glyphs off the tail
          if (eagle.model) {
            const tailPt = transformPoint(eagle, eagle.model.tail.x, eagle.model.tail.y);
            const prevPt = eagle.trail[eagle.trail.length - 1];
            if (!prevPt || Math.hypot(tailPt.px - prevPt.x, tailPt.py - prevPt.y) > 14) {
              const wakeChars = ['·', ':', '0', '1', '~', '°'];
              eagle.trail.push({
                x: tailPt.px + (Math.random() - 0.5) * 6,
                y: tailPt.py + (Math.random() - 0.5) * 6,
                ch: wakeChars[(eagle.trail.length + eagle.seed) % wakeChars.length]
              });
              if (eagle.trail.length > 20) eagle.trail.shift();
            }
          }
        }
      }

      function render() {
        ctx.clearRect(0, 0, width, height);
        if (!active) return;

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        // 1. Quiet parchment-margin floating code & star motes
        ctx.font = '600 10px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
        for (const m of motes) {
          const left = m.side === 'left';
          const nearFront = !left && m.y < bounds.frontBottom && bounds.frontBottom > 0;
          const minX = left ? 16 : (nearFront ? bounds.frontRight : bounds.rightEdge) + 16;
          const maxX = left ? bounds.leftEdge - 16 : width - 16;
          if (maxX <= minX) continue;
          const mx = minX + m.u * (maxX - minX) + Math.sin(simTime * m.drift + m.phase) * 7;
          const a = shade(mx, m.y) * 0.42;
          if (a < 0.02) continue;
          ctx.globalAlpha = a;
          ctx.fillStyle = m.ch === '✦' ? '#9c753c' : '#394451';
          ctx.fillText(m.ch, mx, m.y);
        }

        // 2. Geek ASCII-ring click ripples in the parchment margins
        ctx.font = '600 10px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
        for (const rp of ripples) {
          const p = clamp(rp.age / rp.dur, 0, 1);
          const ease = 1 - Math.pow(1 - p, 3);
          const rad = 12 + ease * 82;
          const a = (1 - p) * (1 - p) * 0.54;
          const ringChars = '·:01+✦';
          for (let j = 0; j < 28; j++) {
            const ang = rp.rot + (TAU * j) / 28 + ease * 0.2;
            const rx = rp.x + Math.cos(ang) * rad;
            const ry = rp.y + Math.sin(ang) * rad * 0.78;
            const ra = a * shade(rx, ry) * 1.3;
            if (ra < 0.02) continue;
            ctx.globalAlpha = clamp(ra, 0, 0.74);
            ctx.fillStyle = j % 7 === 0 ? '#893c41' : '#9c753c';
            ctx.fillText(ringChars[j % ringChars.length], rx, ry);
          }
        }

        // 3. Two large heroic 3/4-profile ASCII Qiushi Eagles
        for (const eagle of eagles) {
          drawEagle(eagle);
        }
        ctx.globalAlpha = 1;
      }

      function tick(now) {
        rafId = 0;
        if (!active || reducedQuery.matches || document.hidden) return;
        const dt = lastTs ? Math.min(0.05, (now - lastTs) / 1000) : 0.016;
        lastTs = now;
        measureCorridors();
        update(dt);
        render();
        rafId = requestAnimationFrame(tick);
      }

      function syncRunning() {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
        lastTs = 0;
        if (!active) {
          ctx.clearRect(0, 0, width, height);
          return;
        }
        render();
        if (!reducedQuery.matches && !document.hidden) {
          rafId = requestAnimationFrame(tick);
        }
      }

      function resize() {
        width = window.innerWidth;
        height = window.innerHeight;
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const wasActive = active;
        active = measureCorridors();
        if (active) {
          rebuildModels();
          seedMotes();
          if (!wasActive || eagles[0].x === 0) initEagles();
        }
        syncRunning();
      }

      window.addEventListener('resize', resize, { passive: true });
      window.addEventListener('scroll', () => {
        const y = window.scrollY;
        scrollVelocity = clamp(scrollVelocity + (y - lastScrollY) * 0.45, -120, 120);
        lastScrollY = y;
        if (active) {
          measureCorridors();
          if (reducedQuery.matches) render();
        }
      }, { passive: true });

      window.addEventListener('pointermove', e => {
        pointer.x = e.clientX;
        pointer.y = e.clientY;
        pointer.active = true;
      }, { passive: true });

      window.addEventListener('pointerleave', () => {
        pointer.active = false;
      });

      window.addEventListener('pointerdown', e => {
        if (!active || reducedQuery.matches || e.button !== 0) return;
        if (e.target.closest('a, button, summary, input, textarea')) return;
        const inLeft = e.clientX < bounds.leftEdge;
        const inRight = e.clientX > bounds.rightEdge;
        if (!inLeft && !inRight) return;
        if (ripples.length >= 4) ripples.shift();
        ripples.push({ x: e.clientX, y: e.clientY, age: 0, dur: 0.95, rot: Math.random() * TAU });
        for (const eagle of eagles) {
          if (Math.hypot(eagle.x - e.clientX, eagle.y - e.clientY) < 320) {
            eagle.boost = 1;
          }
        }
      }, { passive: true });

      document.addEventListener('visibilitychange', syncRunning);
      reducedQuery.addEventListener('change', syncRunning);

      resize();
    }
  }
})();
