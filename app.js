(() => {
  'use strict';
  const langButton = document.querySelector('.language');
  const translations = [];
  for (const [key, attribute] of [['en', 'textContent'], ['alt', 'alt'], ['label', 'ariaLabel']]) {
    document.querySelectorAll(`[data-${key}]`).forEach(node => {
      translations.push({ node, attribute, zh: node[attribute], en: node.dataset[key] });
    });
  }

  let syncSkyToggleText = null;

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
    if (syncSkyToggleText) syncSkyToggleText();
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
     Margin Soaring Eagles (Qiushi & Academy Eagles) + Quill Ink Ripples
     Runs only in desktop parchment gutters (>= 1180px), strictly clear of
     prose and the frontispiece artwork, pauses off-tab or on user toggle.
     ======================================================================== */
  const canvas = document.getElementById('margin-sky');
  const toggleBtn = document.getElementById('sky-toggle');
  const toggleLabel = toggleBtn ? toggleBtn.querySelector('.sky-toggle-text') : null;
  const mainEl = document.querySelector('main.measure');
  const frontispieceEl = document.querySelector('.frontispiece');

  if (canvas && mainEl) {
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const STORAGE_KEY = 'baconroot-sky-paused';
      const MIN_VIEWPORT = 1180;
      const MIN_LANE = 96;
      const TAU = Math.PI * 2;
      const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
      const lerp = (a, b, t) => a + (b - a) * t;

      let storedPaused = null;
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw === '1') storedPaused = true;
        else if (raw === '0') storedPaused = false;
      } catch {}

      let paused = storedPaused !== null ? storedPaused : reducedQuery.matches;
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
      let bounds = { leftMax: 0, rightMin: 0, rightFrontMaxY: 0, rightHeroMin: 0 };

      const ripples = [];
      let motes = [];

      const PALETTES = {
        navy: {
          wingWash: 'rgba(28, 50, 74, 0.14)',
          covertWash: 'rgba(25, 46, 69, 0.24)',
          primaryWash: 'rgba(25, 46, 69, 0.34)',
          bodyFill: 'rgba(28, 48, 70, 0.48)',
          headFill: 'rgba(243, 236, 218, 0.94)',
          tailWash: 'rgba(35, 58, 82, 0.22)',
          tailBand: 'rgba(25, 46, 69, 0.40)',
          ink: 'rgba(25, 46, 69, 0.70)',
          inkSoft: 'rgba(25, 46, 69, 0.34)',
          brass: 'rgba(156, 117, 60, 0.78)',
          trail: 'rgba(156, 117, 60, 0.36)'
        },
        umber: {
          wingWash: 'rgba(122, 88, 54, 0.14)',
          covertWash: 'rgba(98, 69, 42, 0.24)',
          primaryWash: 'rgba(82, 57, 36, 0.32)',
          bodyFill: 'rgba(88, 61, 38, 0.44)',
          headFill: 'rgba(246, 239, 222, 0.94)',
          tailWash: 'rgba(126, 92, 58, 0.22)',
          tailBand: 'rgba(137, 60, 65, 0.34)',
          ink: 'rgba(66, 46, 30, 0.66)',
          inkSoft: 'rgba(96, 68, 44, 0.32)',
          brass: 'rgba(156, 117, 60, 0.76)',
          trail: 'rgba(156, 117, 60, 0.32)'
        }
      };

      const eagles = [
        {
          side: 'left',
          palette: PALETTES.navy,
          orbitFreqY: 0.22,
          orbitFreqX: 0.44,
          phase: 0.45,
          cycleLen: 11.4,
          cycleOffset: 1.2,
          scaleRatio: 1.0,
          x: 0,
          y: 0,
          vx: 0,
          vy: -1,
          heading: -Math.PI * 0.42,
          bank: 0,
          flap: 0,
          tipLag: 0,
          boost: 0,
          trail: []
        },
        {
          side: 'right',
          palette: PALETTES.umber,
          orbitFreqY: 0.185,
          orbitFreqX: 0.37,
          phase: 3.35,
          cycleLen: 13.6,
          cycleOffset: 6.4,
          scaleRatio: 0.90,
          x: 0,
          y: 0,
          vx: 0,
          vy: 1,
          heading: Math.PI * 0.56,
          bank: 0,
          flap: 0,
          tipLag: 0,
          boost: 0,
          trail: []
        }
      ];

      syncSkyToggleText = () => {
        if (!toggleBtn || !toggleLabel) return;
        const en = document.documentElement.lang === 'en';
        toggleBtn.setAttribute('aria-pressed', String(paused));
        if (paused) {
          toggleLabel.textContent = en ? 'Resume eagles' : '放飞双鹰';
          toggleBtn.setAttribute('aria-label', en ? 'Resume margin eagles animation' : '恢复两侧飞鹰动效');
        } else {
          toggleLabel.textContent = en ? 'Pause eagles' : '暂停飞鹰';
          toggleBtn.setAttribute('aria-label', en ? 'Pause margin eagles animation' : '暂停两侧飞鹰动效');
        }
      };

      function measureCorridors() {
        const rect = mainEl.getBoundingClientRect();
        const frontRect = frontispieceEl ? frontispieceEl.getBoundingClientRect() : null;
        const leftGutter = rect.left;
        const rightGutter = width - rect.right;
        const frontOverhang = frontRect && frontRect.bottom > 0 && frontRect.top < height
          ? Math.max(0, frontRect.right - rect.right)
          : 0;

        bounds.leftMax = Math.max(0, leftGutter - 22);
        bounds.rightMin = rect.right + 22;
        bounds.rightHeroMin = rect.right + frontOverhang + 22;
        bounds.rightFrontMaxY = frontRect ? frontRect.bottom + 26 : 0;

        const rightClear = width - Math.max(bounds.rightMin, frontOverhang > 0 ? bounds.rightHeroMin : bounds.rightMin);
        return Math.min(bounds.leftMax, rightClear) >= MIN_LANE && width >= MIN_VIEWPORT;
      }

      function getSafeLane(side, yPos) {
        const outerPad = Math.max(22, Math.min(44, width * 0.02));
        if (side === 'left') {
          const minX = outerPad;
          const maxX = Math.max(minX + 10, bounds.leftMax);
          return { minX, maxX, span: maxX - minX };
        }
        const nearFrontispiece = yPos < bounds.rightFrontMaxY && bounds.rightFrontMaxY > 0;
        const minX = nearFrontispiece ? bounds.rightHeroMin : bounds.rightMin;
        const maxX = Math.max(minX + 10, width - outerPad);
        return { minX, maxX, span: maxX - minX };
      }

      function seedMotes() {
        const count = Math.min(26, Math.max(10, Math.floor((bounds.leftMax * 2 * height) / 34000)));
        motes = Array.from({ length: count }, (_, idx) => {
          const left = idx % 2 === 0;
          const lane = getSafeLane(left ? 'left' : 'right', height * 0.5);
          return {
            side: left ? 'left' : 'right',
            u: Math.random(),
            y: Math.random() * height,
            vy: 5 + Math.random() * 8,
            drift: 0.4 + Math.random() * 0.7,
            phase: Math.random() * TAU,
            size: 1.1 + Math.random() * 1.4,
            star: idx % 5 === 0
          };
        });
      }

      function marginFade(x, y, side) {
        const lane = getSafeLane(side, y);
        const distContent = side === 'left' ? lane.maxX - x : x - lane.minX;
        const distEdge = side === 'left' ? x : width - x;
        const distY = Math.min(y, height - y);
        const contentAlpha = clamp(distContent / 34, 0, 1);
        const edgeAlpha = clamp(distEdge / 26, 0, 1);
        const vertAlpha = clamp(distY / 36, 0, 1);
        return contentAlpha * edgeAlpha * vertAlpha;
      }

      function drawFourPointStar(x, y, r, color, alpha) {
        if (alpha <= 0.01) return;
        ctx.save();
        ctx.translate(x, y);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(0, -r);
        ctx.quadraticCurveTo(r * 0.16, -r * 0.16, r, 0);
        ctx.quadraticCurveTo(r * 0.16, r * 0.16, 0, r);
        ctx.quadraticCurveTo(-r * 0.16, r * 0.16, -r, 0);
        ctx.quadraticCurveTo(-r * 0.16, -r * 0.16, 0, -r);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      function drawWing(side, flap, tipLag, bankScale, pal) {
        const s = side; // -1 left wing, +1 right wing
        // Natural aerodynamic foreshortening & sweep during downstroke/upstroke
        const span = Math.max(0.48, bankScale * (1.0 - Math.abs(flap) * 0.17));
        const wristFwd = 0.08 * flap;
        const tipBack = -0.17 * flap - 0.12 * tipLag;
        const arch = -0.04 * tipLag;

        const shX = 0.16, shY = s * 0.065;
        const wristX = 0.29 + wristFwd, wristY = s * (0.48 * span);
        const handX = 0.14 + tipBack * 0.55, handY = s * (0.76 * span);
        const rootBackX = -0.20, rootBackY = s * 0.09;

        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // 1. Sculpted sweeping inner + mid wing silhouette (classic broad eagle wing)
        ctx.beginPath();
        ctx.moveTo(shX, shY);
        ctx.bezierCurveTo(0.27, s * 0.20 * span, wristX + 0.04, s * 0.35 * span, wristX, wristY);
        ctx.bezierCurveTo(wristX - 0.05, s * 0.60 * span, handX + 0.08, s * 0.70 * span, handX, handY);
        // Smooth S-curved secondary trailing edge with delicate scalloped feather hints
        ctx.bezierCurveTo(handX - 0.18, s * 0.72 * span, -0.05 + tipBack * 0.35, s * 0.61 * span, -0.11 + tipBack * 0.25, s * 0.52 * span);
        ctx.quadraticCurveTo(-0.19 + tipBack * 0.15, s * 0.41 * span, -0.16, s * 0.31 * span);
        ctx.quadraticCurveTo(-0.23, s * 0.21 * span, -0.18, s * 0.14 * span);
        ctx.quadraticCurveTo(-0.22, s * 0.10 * span, rootBackX, rootBackY);
        ctx.closePath();
        ctx.fillStyle = pal.wingWash;
        ctx.fill();

        // 2. Layered upper-wing covert watercolor wash (darker warm shoulder & leading-edge depth)
        ctx.beginPath();
        ctx.moveTo(shX, shY);
        ctx.bezierCurveTo(0.27, s * 0.20 * span, wristX + 0.03, s * 0.35 * span, wristX, wristY);
        ctx.quadraticCurveTo(handX + 0.03, s * 0.64 * span, handX - 0.07, s * 0.65 * span);
        ctx.bezierCurveTo(0.06, s * 0.48 * span, 0.03, s * 0.26 * span, -0.03, s * 0.10);
        ctx.closePath();
        ctx.fillStyle = pal.covertWash;
        ctx.fill();

        // 3. Five gracefully swept, curved slotted primary wingtip feathers (organic eagle "fingers")
        // All primaries curve smoothly aft with narrow calligraphic tips instead of rigid spokes
        const primaries = [
          { bx: 0.17, by: 0.67, tx: 0.06, ty: 1.07, ctrlX: 0.20, ctrlY: 0.90, w: 0.040 },
          { bx: 0.12, by: 0.69, tx: -0.05, ty: 1.12, ctrlX: 0.11, ctrlY: 0.93, w: 0.042 },
          { bx: 0.07, by: 0.69, tx: -0.15, ty: 1.08, ctrlX: 0.02, ctrlY: 0.91, w: 0.041 },
          { bx: 0.02, by: 0.66, tx: -0.23, ty: 0.99, ctrlX: -0.06, ctrlY: 0.85, w: 0.039 },
          { bx: -0.03, by: 0.62, tx: -0.28, ty: 0.87, ctrlX: -0.13, ctrlY: 0.77, w: 0.037 }
        ];

        for (let i = 0; i < primaries.length; i++) {
          const p = primaries[i];
          const lagFactor = 0.6 + i * 0.12;
          const bx = p.bx + tipBack * 0.45;
          const by = s * (p.by * span);
          const cx = p.ctrlX + tipBack * 0.72 + arch;
          const cy = s * (p.ctrlY * span);
          const tx = p.tx + tipBack * lagFactor + arch * 1.4;
          const ty = s * (p.ty * span);

          // Calligraphic curved feather blade
          const dx = tx - bx;
          const dy = ty - by;
          const len = Math.hypot(dx, dy) || 1;
          const nx = (-dy / len) * p.w * 0.5;
          const ny = (dx / len) * p.w * 0.5;

          ctx.beginPath();
          ctx.moveTo(bx - nx * 0.85, by - ny * 0.85);
          ctx.quadraticCurveTo(cx - nx * 0.9, cy - ny * 0.9, tx, ty);
          ctx.quadraticCurveTo(cx + nx * 0.75, cy + ny * 0.75, bx + nx * 0.85, by + ny * 0.85);
          ctx.closePath();
          ctx.fillStyle = pal.primaryWash;
          ctx.fill();
          ctx.strokeStyle = pal.ink;
          ctx.lineWidth = 0.013;
          ctx.stroke();

          // Fine central quill shaft
          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.quadraticCurveTo(cx, cy, tx, ty);
          ctx.strokeStyle = pal.inkSoft;
          ctx.lineWidth = 0.007;
          ctx.stroke();
        }

        // 4. Crisp fountain-pen leading-edge & trailing-edge contours
        ctx.beginPath();
        ctx.moveTo(shX, shY);
        ctx.bezierCurveTo(0.27, s * 0.20 * span, wristX + 0.04, s * 0.35 * span, wristX, wristY);
        ctx.bezierCurveTo(wristX - 0.05, s * 0.60 * span, handX + 0.08, s * 0.70 * span, handX, handY);
        ctx.strokeStyle = pal.ink;
        ctx.lineWidth = 0.020;
        ctx.stroke();

        // Trailing contour
        ctx.beginPath();
        ctx.moveTo(-0.08 + tipBack * 0.25, s * 0.55 * span);
        ctx.quadraticCurveTo(-0.18 + tipBack * 0.12, s * 0.42 * span, -0.16, s * 0.31 * span);
        ctx.quadraticCurveTo(-0.23, s * 0.21 * span, -0.18, s * 0.14 * span);
        ctx.quadraticCurveTo(-0.22, s * 0.10 * span, rootBackX, rootBackY);
        ctx.strokeStyle = pal.inkSoft;
        ctx.lineWidth = 0.013;
        ctx.stroke();

        // Warm antique-brass highlight along the leading-edge shoulder
        ctx.beginPath();
        ctx.moveTo(shX + 0.02, shY + s * 0.02);
        ctx.quadraticCurveTo(0.26, s * 0.25 * span, wristX - 0.01, wristY - s * 0.02);
        ctx.strokeStyle = pal.brass;
        ctx.lineWidth = 0.012;
        ctx.stroke();

        // Layered covert arc + subtle secondary feather-vane ink lines
        ctx.beginPath();
        ctx.moveTo(0.02, s * 0.12);
        ctx.quadraticCurveTo(0.09, s * 0.36 * span, 0.03 + tipBack * 0.25, s * 0.60 * span);
        ctx.strokeStyle = pal.inkSoft;
        ctx.lineWidth = 0.009;
        ctx.stroke();

        for (let k = 1; k <= 5; k++) {
          const u = k / 6;
          const x0 = lerp(0.06, wristX - 0.10, u);
          const y0 = lerp(s * 0.12, s * 0.52 * span, u);
          const x1 = lerp(rootBackX + 0.02, -0.12 + tipBack * 0.22, u);
          const y1 = lerp(rootBackY + s * 0.03, s * 0.56 * span, u);
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.quadraticCurveTo((x0 + x1) * 0.5 + 0.03, (y0 + y1) * 0.5, x1, y1);
          ctx.stroke();
        }
      }

      function drawEagle(eagle, alpha) {
        if (alpha <= 0.01) return;
        const lane = getSafeLane(eagle.side, eagle.y);
        const radius = clamp(lane.span * 0.32 * eagle.scaleRatio, 29, 58);
        const pal = eagle.palette;

        // 1. Whisper-thin dashed brass flight trail (matching the frontispiece owl trail)
        if (eagle.trail.length > 3) {
          ctx.save();
          ctx.lineCap = 'round';
          for (let i = 1; i < eagle.trail.length; i++) {
            if (i % 2 === 1) continue;
            const p0 = eagle.trail[i - 1];
            const p1 = eagle.trail[i];
            const ageT = i / eagle.trail.length;
            const segAlpha = ageT * ageT * 0.62 * marginFade(p1.x, p1.y, eagle.side) * alpha;
            if (segAlpha < 0.015) continue;
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.strokeStyle = pal.trail;
            ctx.globalAlpha = segAlpha;
            ctx.lineWidth = 1.2;
            ctx.stroke();
          }
          ctx.restore();
        }

        // 2. Articulated watercolor & ink eagle body
        ctx.save();
        ctx.translate(eagle.x, eagle.y);
        ctx.rotate(eagle.heading);
        ctx.scale(radius, radius);
        ctx.globalAlpha = alpha;

        // Bank foreshortens the inner wing and lengthens the outer wing
        const leftScale = Math.cos(eagle.bank) * (1 - Math.sin(eagle.bank) * 0.22);
        const rightScale = Math.cos(eagle.bank) * (1 + Math.sin(eagle.bank) * 0.22);

        // Graceful fanned wedge tail (5 overlapping feathers with darker terminal band)
        ctx.save();
        ctx.rotate(-eagle.bank * 0.35);
        for (let i = -2; i <= 2; i++) {
          const ang = i * 0.145;
          const tailLen = 0.50 - Math.abs(i) * 0.032;
          const tx = -0.20 - Math.cos(ang) * tailLen;
          const ty = Math.sin(ang) * tailLen;
          const spreadW = 0.044;
          ctx.beginPath();
          ctx.moveTo(-0.20, i * 0.016);
          ctx.quadraticCurveTo(-0.35, ty * 0.55 - spreadW, tx, ty - spreadW * 0.55);
          ctx.quadraticCurveTo(tx - 0.035, ty, tx, ty + spreadW * 0.55);
          ctx.quadraticCurveTo(-0.35, ty * 0.55 + spreadW, -0.20, i * 0.016 + 0.012);
          ctx.closePath();
          ctx.fillStyle = Math.abs(i) <= 1 ? pal.tailBand : pal.tailWash;
          ctx.fill();
          ctx.strokeStyle = pal.ink;
          ctx.lineWidth = 0.012;
          ctx.stroke();
        }
        ctx.restore();

        // Draw lower/far wing first based on bank direction for depth
        if (eagle.bank >= 0) {
          drawWing(-1, eagle.flap, eagle.tipLag, leftScale, pal);
          drawWing(1, eagle.flap, eagle.tipLag, rightScale, pal);
        } else {
          drawWing(1, eagle.flap, eagle.tipLag, rightScale, pal);
          drawWing(-1, eagle.flap, eagle.tipLag, leftScale, pal);
        }

        // Sculpted torso
        ctx.beginPath();
        ctx.moveTo(0.32, 0);
        ctx.bezierCurveTo(0.24, -0.095, -0.02, -0.115, -0.23, -0.048);
        ctx.quadraticCurveTo(-0.27, 0, -0.23, 0.048);
        ctx.bezierCurveTo(-0.02, 0.115, 0.24, 0.095, 0.32, 0);
        ctx.closePath();
        ctx.fillStyle = pal.bodyFill;
        ctx.fill();
        ctx.strokeStyle = pal.ink;
        ctx.lineWidth = 0.017;
        ctx.stroke();

        // Proud head & sunlit parchment crown
        ctx.beginPath();
        ctx.moveTo(0.24, -0.056);
        ctx.bezierCurveTo(0.34, -0.068, 0.42, -0.038, 0.44, 0);
        ctx.bezierCurveTo(0.42, 0.038, 0.34, 0.068, 0.24, 0.056);
        ctx.closePath();
        ctx.fillStyle = pal.headFill;
        ctx.fill();
        ctx.strokeStyle = pal.ink;
        ctx.lineWidth = 0.015;
        ctx.stroke();

        // Hooked antique-brass eagle beak
        ctx.beginPath();
        ctx.moveTo(0.42, -0.023);
        ctx.quadraticCurveTo(0.51, -0.01, 0.525, 0.022);
        ctx.quadraticCurveTo(0.46, 0.024, 0.42, 0.021);
        ctx.closePath();
        ctx.fillStyle = pal.brass;
        ctx.fill();
        ctx.strokeStyle = pal.ink;
        ctx.lineWidth = 0.012;
        ctx.stroke();

        ctx.restore();
      }

      function computeEagleTarget(eagle, t) {
        const verticalSpan = height * 0.64;
        const centerY = eagle.side === 'left' ? height * 0.49 : height * 0.54;
        const y = centerY + Math.sin(t * eagle.orbitFreqY + eagle.phase) * (verticalSpan * 0.5)
          + Math.sin(t * eagle.orbitFreqY * 2.1 + eagle.phase) * 14;

        const lane = getSafeLane(eagle.side, y);
        const halfWing = clamp(lane.span * 0.32 * eagle.scaleRatio, 29, 58) * 1.14;
        const usableMin = Math.min(lane.maxX - 8, lane.minX + halfWing);
        const usableMax = Math.max(usableMin, lane.maxX - halfWing);
        const midX = (usableMin + usableMax) * 0.5;
        const ampX = (usableMax - usableMin) * 0.44;

        const x = midX + Math.sin(t * eagle.orbitFreqX + eagle.phase * 1.4) * ampX;
        return { x, y, usableMin, usableMax };
      }

      function initEagles() {
        for (const eagle of eagles) {
          const p0 = computeEagleTarget(eagle, simTime);
          const p1 = computeEagleTarget(eagle, simTime + 0.08);
          eagle.x = p0.x;
          eagle.y = p0.y;
          eagle.vx = (p1.x - p0.x) / 0.08;
          eagle.vy = (p1.y - p0.y) / 0.08;
          eagle.heading = Math.atan2(eagle.vy, eagle.vx);
          eagle.bank = 0;
          eagle.flap = 0.1;
          eagle.tipLag = 0.05;
          eagle.trail = [];
        }
      }

      function update(dt) {
        simTime += dt;
        scrollVelocity *= Math.pow(0.08, dt);

        // Update parchment margin dust motes
        for (const m of motes) {
          m.y -= (m.vy + scrollVelocity * 0.08) * dt;
          if (m.y < -12) m.y = height + 12;
          if (m.y > height + 12) m.y = -12;
        }

        // Update quill ink click ripples
        for (let i = ripples.length - 1; i >= 0; i--) {
          ripples[i].age += dt;
          if (ripples[i].age >= ripples[i].dur) ripples.splice(i, 1);
        }

        // Update both soaring eagles
        for (const eagle of eagles) {
          const target = computeEagleTarget(eagle, simTime);
          let tx = target.x;
          let ty = target.y + clamp(scrollVelocity * 0.14, -26, 26);

          // Gentle dignified thermal avoidance if the quill cursor approaches closely
          if (pointer.active) {
            const dx = eagle.x - pointer.x;
            const dy = eagle.y - pointer.y;
            const dist = Math.hypot(dx, dy);
            if (dist > 1 && dist < 150) {
              const push = ((150 - dist) / 150) * 32;
              tx += (dx / dist) * push;
              ty += (dy / dist) * push;
              eagle.boost = Math.min(1, eagle.boost + dt * 1.4);
            }
          }

          tx = clamp(tx, target.usableMin, target.usableMax);
          ty = clamp(ty, 54, height - 54);

          const prevVx = eagle.vx;
          const prevVy = eagle.vy;
          const follow = 1 - Math.exp(-dt * 2.4);
          const nextX = lerp(eagle.x, tx, follow);
          const nextY = lerp(eagle.y, ty, follow);

          eagle.vx = (nextX - eagle.x) / Math.max(dt, 0.001);
          eagle.vy = (nextY - eagle.y) / Math.max(dt, 0.001);
          eagle.x = nextX;
          eagle.y = nextY;

          const speed = Math.hypot(eagle.vx, eagle.vy);
          if (speed > 1.2) {
            const targetHeading = Math.atan2(eagle.vy, eagle.vx);
            let diff = targetHeading - eagle.heading;
            while (diff > Math.PI) diff -= TAU;
            while (diff < -Math.PI) diff += TAU;
            eagle.heading += diff * (1 - Math.exp(-dt * 4.5));

            // Natural aerodynamic banking into turns
            const cross = (prevVx * eagle.vy - prevVy * eagle.vx) / Math.max(speed * speed, 80);
            const targetBank = clamp(diff * 0.65 + cross * 0.25, -0.44, 0.44);
            eagle.bank = lerp(eagle.bank, targetBank, 1 - Math.exp(-dt * 3.8));
          }

          // Naturalistic wingbeat burst -> majestic soaring thermal glide cycle
          eagle.boost = Math.max(0, eagle.boost - dt * 0.42);
          const u = ((simTime + eagle.cycleOffset) % eagle.cycleLen) / eagle.cycleLen;
          let beatAmp = 0;
          let beatPhase = simTime * 4.8 + eagle.phase;
          if (u < 0.34) {
            const local = u / 0.34;
            beatAmp = Math.sin(local * Math.PI);
            beatPhase = local * 3 * TAU;
          }
          const combinedAmp = clamp(Math.max(beatAmp, eagle.boost * 0.85), 0, 1);
          const glideTrim = Math.sin(simTime * 0.9 + eagle.phase) * 0.08;
          eagle.flap = glideTrim + Math.sin(beatPhase) * combinedAmp * 0.92;
          eagle.tipLag = Math.sin(beatPhase - 0.65) * combinedAmp * 0.96;

          // Record dashed brass flight path from tail position
          const tailX = eagle.x - Math.cos(eagle.heading) * 18;
          const tailY = eagle.y - Math.sin(eagle.heading) * 18;
          const prevPt = eagle.trail[eagle.trail.length - 1];
          if (!prevPt || Math.hypot(tailX - prevPt.x, tailY - prevPt.y) > 9) {
            eagle.trail.push({ x: tailX, y: tailY });
            if (eagle.trail.length > 26) eagle.trail.shift();
          }
        }
      }

      function render() {
        ctx.clearRect(0, 0, width, height);
        if (!active) return;

        // 1. Quiet parchment gold motes in outer margins only
        for (const m of motes) {
          const lane = getSafeLane(m.side, m.y);
          const mx = lane.minX + m.u * lane.span + Math.sin(simTime * m.drift + m.phase) * 8;
          const a = marginFade(mx, m.y, m.side) * 0.34;
          if (a <= 0.015) continue;
          if (m.star) {
            drawFourPointStar(mx, m.y, m.size * 2.1, '#9c753c', a * 0.9);
          } else {
            ctx.fillStyle = `rgba(156, 117, 60, ${a.toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(mx, m.y, m.size, 0, TAU);
            ctx.fill();
          }
        }

        // 2. Quill click ink-flourish ripples
        for (const rp of ripples) {
          const p = clamp(rp.age / rp.dur, 0, 1);
          const ease = 1 - Math.pow(1 - p, 3);
          const rad = 10 + ease * 46;
          const a = (1 - p) * (1 - p) * 0.45;
          ctx.save();
          ctx.strokeStyle = `rgba(156, 117, 60, ${a.toFixed(3)})`;
          ctx.lineWidth = 1.1;
          ctx.setLineDash([3, 5]);
          ctx.beginPath();
          ctx.arc(rp.x, rp.y, rad, 0, TAU);
          ctx.stroke();
          ctx.setLineDash([]);
          for (let k = 0; k < 4; k++) {
            const ang = rp.rot + k * (TAU / 4) + ease * 0.35;
            drawFourPointStar(
              rp.x + Math.cos(ang) * (rad + 4),
              rp.y + Math.sin(ang) * (rad + 4),
              3.2 * (1 - p * 0.5),
              '#893c41',
              a * 1.1
            );
          }
          ctx.restore();
        }

        // 3. Two soaring hand-drawn watercolor eagles
        for (const eagle of eagles) {
          const a = paused ? 0.58 : 0.92;
          drawEagle(eagle, a * marginFade(eagle.x, eagle.y, eagle.side));
        }
      }

      function tick(now) {
        rafId = 0;
        if (!active || paused || document.hidden) return;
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
        syncSkyToggleText();
        if (!active) {
          ctx.clearRect(0, 0, width, height);
          if (toggleBtn) toggleBtn.hidden = true;
          return;
        }
        if (toggleBtn) toggleBtn.hidden = false;
        render();
        if (!paused && !document.hidden) {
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
          seedMotes();
          if (!wasActive || eagles[0].x === 0) initEagles();
        }
        syncRunning();
      }

      if (toggleBtn) {
        toggleBtn.addEventListener('click', () => {
          paused = !paused;
          try { localStorage.setItem(STORAGE_KEY, paused ? '1' : '0'); } catch {}
          syncRunning();
        });
      }

      window.addEventListener('resize', resize, { passive: true });
      window.addEventListener('scroll', () => {
        const y = window.scrollY;
        scrollVelocity = clamp(scrollVelocity + (y - lastScrollY) * 0.45, -120, 120);
        lastScrollY = y;
        if (active) {
          measureCorridors();
          if (paused) render();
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
        if (!active || paused || e.button !== 0) return;
        if (e.target.closest('a, button, summary, input, textarea')) return;
        const inLeft = e.clientX < bounds.leftMax;
        const inRight = e.clientX > bounds.rightMin;
        if (!inLeft && !inRight) return;
        if (ripples.length >= 4) ripples.shift();
        ripples.push({ x: e.clientX, y: e.clientY, age: 0, dur: 0.9, rot: Math.random() * TAU });
        for (const eagle of eagles) {
          if (Math.hypot(eagle.x - e.clientX, eagle.y - e.clientY) < 280) {
            eagle.boost = 1;
          }
        }
      }, { passive: true });

      document.addEventListener('visibilitychange', syncRunning);
      reducedQuery.addEventListener('change', () => {
        if (storedPaused === null) {
          paused = reducedQuery.matches;
          syncRunning();
        }
      });

      resize();
    }
  }
})();
