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
     Geek-Style Top-Down Spread-Wing Soaring Eagles (Qiushi Golden Eagles)
     Precision 48x15 tonal silhouette sampled from a bespoke top-down Golden
     Eagle illustration, rendered in crisp monospace code glyphs with dynamic
     aerodynamic wing flex, banking turns, and twin wingtip airflow wakes.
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

      // Exact 48x15 tonal density map (0='.', 1..9=darkness) of a top-down soaring Golden Eagle.
      // Aspect ratio: wingspan / length = 2.428, head straight up (-Y), fanned tail down (+Y).
      const EAGLE_MAP = [
        '.......................22.......................',
        '.22.4522...............66...............1254.22.',
        '..13565454765411......2772......11456744446531..',
        '.2255642675766666453245335422546756676663464522.',
        '265466554576776567678666565886765677675445664562',
        '.6546656554567777677766656676756676654555676456.',
        '..47587455466666777777655677877766666455478564..',
        '......587676665656577875578766657665675685......',
        '..........3677877777887767887777888763..........',
        '..............12243323877832344221..............',
        '....................16765761....................',
        '....................44555544....................',
        '...................8734345478...................',
        '...................2888678882...................',
        '.....................157751.....................'
      ];
      const MAP_COLS = 48;
      const MAP_ROWS = EAGLE_MAP.length;
      const MAP_ASPECT = 2.428;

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

      function buildGlyphSet(seed) {
        const glyphs = [];
        for (let r = 0; r < MAP_ROWS; r++) {
          const row = EAGLE_MAP[r];
          for (let c = 0; c < MAP_COLS; c++) {
            const chRaw = row[c];
            if (chRaw === '.') continue;
            const lvl = Number(chRaw);
            // Normalized coordinates: nx in [-1, 1] across wingspan, ny in [-0.5, 0.5] head-to-tail
            const nx = ((c + 0.5) / MAP_COLS) * 2 - 1;
            const ny = (r + 0.5) / MAP_ROWS - 0.5;
            const absX = Math.abs(nx);
            const isWing = absX > 0.13 && ny < 0.24;
            const isTail = ny >= 0.22 && absX <= 0.24;
            const spanU = isWing ? clamp((absX - 0.12) / 0.88, 0, 1) : 0;
            const side = nx < 0 ? -1 : 1;

            const h = hash(c + seed * 19, r + seed * 37);
            let pool;
            if (lvl >= 8) pool = '#MW@8';
            else if (lvl >= 6) pool = 'MW%01#8';
            else if (lvl >= 4) pool = '01/\\X+=';
            else if (lvl >= 2) pool = ':+;x·~';
            else pool = '·:';

            // Accent beak tip & sunlit golden nape collar
            const isBeak = r <= 1 && absX < 0.08;
            const isNape = r === 3 && absX < 0.10;
            const ch = isBeak ? '^' : pool[Math.floor(h * pool.length)];
            const alpha = isBeak
              ? 1.15
              : lvl >= 7
                ? 0.92 + h * 0.16
                : lvl >= 4
                  ? 0.68 + h * 0.20
                  : 0.44 + h * 0.22;

            glyphs.push({
              nx,
              ny,
              spanU,
              side,
              isWing,
              isTail,
              accent: isBeak || isNape,
              ch,
              alpha
            });
          }
        }
        return glyphs;
      }

      const PALETTES = {
        navy: {
          glyph: '#192e45',
          accent: '#9c753c',
          wire: 'rgba(156, 117, 60, 0.30)',
          wake: 'rgba(25, 46, 69, 0.32)'
        },
        bronze: {
          glyph: '#3f2b1e',
          accent: '#893c41',
          wire: 'rgba(137, 60, 65, 0.26)',
          wake: 'rgba(156, 117, 60, 0.34)'
        }
      };

      const eagles = [
        {
          side: 'left',
          palette: PALETTES.navy,
          glyphs: buildGlyphSet(1),
          freqX: 0.41,
          freqY: 0.24,
          phaseX: 0.3,
          phaseY: 0.55,
          cycleLen: 10.4,
          cycleOffset: 1.4,
          scaleRatio: 1.0,
          wingspan: 184,
          x: 0,
          y: 0,
          vx: 0,
          vy: -24,
          heading: 0,           // always upright (-Y nose), gently banking into sweeps
          bank: 0,
          flap: 0,
          tipLag: 0,
          boost: 0,
          wakeTimer: 0,
          wakeIdx: 0,
          leftWake: [],
          rightWake: []
        },
        {
          side: 'right',
          palette: PALETTES.bronze,
          glyphs: buildGlyphSet(2),
          freqX: 0.35,
          freqY: 0.205,
          phaseX: 2.4,
          phaseY: -0.85,
          cycleLen: 12.2,
          cycleOffset: 5.8,
          scaleRatio: 0.96,
          wingspan: 170,
          x: 0,
          y: 0,
          vx: 0,
          vy: 18,
          heading: 0,
          bank: 0,
          flap: 0,
          tipLag: 0,
          boost: 0,
          wakeTimer: 0,
          wakeIdx: 0,
          leftWake: [],
          rightWake: []
        }
      ];

      function measureCorridors() {
        const rect = mainEl.getBoundingClientRect();
        const frontRect = frontispieceEl ? frontispieceEl.getBoundingClientRect() : null;
        bounds.leftEdge = rect.left;
        bounds.rightEdge = rect.right;
        // Keep right corridor wall rock-steady across scrolling (never overlaps castle vignette)
        bounds.frontRight = frontRect ? Math.max(rect.right, frontRect.right) : rect.right;
        bounds.frontBottom = frontRect ? frontRect.bottom + 20 : 0;

        const leftGutter = bounds.leftEdge;
        const rightGutter = width - bounds.frontRight;
        return Math.min(leftGutter, rightGutter) >= MIN_GUTTER && width >= MIN_VIEWPORT;
      }

      // Rectangular side-margin flight box for each eagle (never leaves this rectangle)
      function getBox(side) {
        const padOuter = 8;
        const padInner = 8;
        const padTop = 18;
        const padBottom = 18;
        if (side === 'left') {
          const left = padOuter;
          const right = Math.max(left + 80, bounds.leftEdge - padInner);
          return { left, right, top: padTop, bottom: Math.max(padTop + 140, height - padBottom) };
        }
        const left = Math.min(width - 88, bounds.frontRight + padInner);
        const right = Math.max(left + 80, width - padOuter);
        return { left, right, top: padTop, bottom: Math.max(padTop + 140, height - padBottom) };
      }

      // Full crisp contrast inside the rectangular box; strictly 0 outside the box
      function shade(px, py, side) {
        const box = getBox(side);
        if (px < box.left || px > box.right || py < box.top || py > box.bottom) return 0;
        const distX = Math.min(px - box.left, box.right - px);
        const distY = Math.min(py - box.top, box.bottom - py);
        const fx = clamp(distX / 10, 0, 1);
        const fy = clamp(distY / 10, 0, 1);
        return 0.82 * fx * fy;
      }

      function fontSizeFor(wingspan) {
        // Match monospace advance (~0.62em) to column pitch so glyphs stay razor-sharp with zero overlap
        return clamp(wingspan / (MAP_COLS * 0.62), 3.6, 10.6);
      }

      function updateSizes() {
        for (const eagle of eagles) {
          const box = getBox(eagle.side);
          const boxW = box.right - box.left;
          const boxH = box.bottom - box.top;
          // Commanding top-down wingspan that fits comfortably inside its own rectangular box with weave room
          const maxSpan = Math.min(boxW * 0.80, boxH * 0.36, 252);
          eagle.wingspan = clamp(maxSpan * eagle.scaleRatio, 76, 252);
        }
      }

      function seedMotes() {
        const leftBox = getBox('left');
        const rightBox = getBox('right');
        const area = ((leftBox.right - leftBox.left) + (rightBox.right - rightBox.left)) * height;
        const count = clamp(Math.floor(area / 28000), 14, 32);
        const pool = ['·', ':', '0', '1', '+', '✦'];
        motes = Array.from({ length: count }, (_, idx) => ({
          side: idx % 2 === 0 ? 'left' : 'right',
          u: 0.08 + Math.random() * 0.84,
          y: 26 + Math.random() * Math.max(100, height - 52),
          vy: 5 + Math.random() * 8,
          drift: 0.35 + Math.random() * 0.65,
          phase: Math.random() * TAU,
          ch: pool[idx % pool.length]
        }));
      }

      // Compute exact safe center limits inside the box for the eagle's current heading
      function safeCenterBounds(eagle, headingOverride) {
        const box = getBox(eagle.side);
        const fs = fontSizeFor(eagle.wingspan);
        const glyphPad = fs * 0.65 + 4;
        const halfW = eagle.wingspan * 0.51;
        const halfH = (eagle.wingspan / MAP_ASPECT) * 0.54;
        const h = headingOverride !== undefined ? headingOverride : eagle.heading;
        const c = Math.abs(Math.cos(h));
        const s = Math.abs(Math.sin(h));
        const extX = c * halfW + s * halfH + glyphPad;
        const extY = s * halfW + c * halfH + glyphPad + 4;
        const midX = (box.left + box.right) * 0.5;
        const midY = (box.top + box.bottom) * 0.5;
        return {
          box,
          minX: Math.min(midX, box.left + extX),
          maxX: Math.max(midX, box.right - extX),
          minY: Math.min(midY, box.top + extY),
          maxY: Math.max(midY, box.bottom - extY)
        };
      }

      function computePatrolPoint(eagle, t) {
        // Reserve full safe clearance at max bank tilt (0.22 rad) so the eagle glides smoothly inside its box
        const lim = safeCenterBounds(eagle, 0.22);
        const cx = (lim.minX + lim.maxX) * 0.5;
        const cy = (lim.minY + lim.maxY) * 0.5;
        const rx = Math.max(0, (lim.maxX - lim.minX) * 0.5);
        const ry = Math.max(20, (lim.maxY - lim.minY) * 0.5);

        const x = cx
          + Math.sin(t * eagle.freqX + eagle.phaseX) * rx * 0.84
          + Math.cos(t * eagle.freqX * 0.53 + eagle.phaseY) * rx * 0.16;
        const y = cy
          + Math.sin(t * eagle.freqY + eagle.phaseY) * ry * 0.86
          + Math.sin(t * eagle.freqY * 0.5 + eagle.phaseX) * ry * 0.14;
        return { x, y };
      }

      function initEagles() {
        for (const eagle of eagles) {
          const p0 = computePatrolPoint(eagle, simTime);
          const p1 = computePatrolPoint(eagle, simTime + 0.08);
          eagle.x = p0.x;
          eagle.y = p0.y;
          eagle.vx = (p1.x - p0.x) / 0.08;
          eagle.vy = (p1.y - p0.y) / 0.08;
          eagle.heading = clamp(eagle.vx * 0.011, -0.22, 0.22);
          const lim = safeCenterBounds(eagle);
          eagle.x = clamp(eagle.x, lim.minX, lim.maxX);
          eagle.y = clamp(eagle.y, lim.minY, lim.maxY);
          eagle.bank = clamp(eagle.heading * 1.15, -0.28, 0.28);
          eagle.flap = 0.08;
          eagle.tipLag = 0.04;
          eagle.wakeTimer = 0;
          eagle.leftWake = [];
          eagle.rightWake = [];
        }
      }

      function projectPoint(eagle, nx, ny, isWing, isTail, side, spanU) {
        const halfW = eagle.wingspan * 0.5;
        const bodyH = eagle.wingspan / MAP_ASPECT;
        let lx = nx * halfW;
        let ly = ny * bodyH;

        if (isWing) {
          const flex = spanU * spanU;
          const bankScale = Math.cos(eagle.bank) * (1 - side * Math.sin(eagle.bank) * 0.22);
          // Overhead downstroke foreshortens wingspan slightly and sweeps primary tips aft with lag
          const flapPull = 1 - 0.16 * Math.max(0, eagle.flap) * Math.pow(spanU, 1.5);
          lx = lx * bankScale * flapPull;
          ly = ly + halfW * (0.13 * eagle.flap * flex + 0.085 * eagle.tipLag * flex * spanU);
        } else if (isTail) {
          lx += eagle.bank * ny * bodyH * 0.24;
        }

        const cosH = Math.cos(eagle.heading);
        const sinH = Math.sin(eagle.heading);
        return {
          px: eagle.x + lx * cosH - ly * sinH,
          py: eagle.y + lx * sinH + ly * cosH
        };
      }

      function drawWake(wake, fontSize, color, side) {
        if (wake.length === 0) return;
        ctx.font = `600 ${Math.max(6.8, fontSize * 0.92).toFixed(1)}px ui-monospace, "SF Mono", Menlo, Consolas, monospace`;
        ctx.fillStyle = color;
        for (let i = 0; i < wake.length; i++) {
          const pt = wake[i];
          const life = clamp(1 - pt.age / pt.dur, 0, 1);
          const a = life * life * shade(pt.x, pt.y, side) * 0.58;
          if (a < 0.02) continue;
          ctx.globalAlpha = a;
          ctx.fillText(pt.ch, pt.x, pt.y);
        }
      }

      function drawEagle(eagle) {
        const box = getBox(eagle.side);
        const pal = eagle.palette;
        const fontSize = fontSizeFor(eagle.wingspan);

        ctx.save();
        ctx.beginPath();
        ctx.rect(box.left, box.top, box.right - box.left, box.bottom - box.top);
        ctx.clip();

        // 1. Twin aerodynamic wingtip code-vortex trails (always streaming aft in the updraft)
        drawWake(eagle.leftWake, fontSize, pal.wake, eagle.side);
        drawWake(eagle.rightWake, fontSize, pal.wake, eagle.side);

        // 2. Whisper-thin antique-brass vector leading edge arc (geek technical drafting accent)
        ctx.save();
        ctx.strokeStyle = pal.wire;
        ctx.lineWidth = 1.0;
        ctx.lineCap = 'round';
        for (const s of [-1, 1]) {
          const sh = projectPoint(eagle, s * 0.14, -0.18, true, false, s, 0.03);
          const wr = projectPoint(eagle, s * 0.56, -0.26, true, false, s, 0.50);
          const tp = projectPoint(eagle, s * 0.96, -0.34, true, false, s, 0.96);
          const a = shade(wr.px, wr.py, eagle.side) * 0.78;
          if (a > 0.03) {
            ctx.globalAlpha = a;
            ctx.beginPath();
            ctx.moveTo(sh.px, sh.py);
            ctx.quadraticCurveTo(wr.px, wr.py, tp.px, tp.py);
            ctx.stroke();
          }
        }
        ctx.restore();

        // 3. Precision top-down spread-wing ASCII Golden Eagle
        ctx.font = `700 ${fontSize.toFixed(1)}px ui-monospace, "SF Mono", Menlo, Consolas, monospace`;
        const glyphs = eagle.glyphs;
        for (let i = 0; i < glyphs.length; i++) {
          const q = glyphs[i];
          const { px, py } = projectPoint(eagle, q.nx, q.ny, q.isWing, q.isTail, q.side, q.spanU);
          const a = shade(px, py, eagle.side) * q.alpha;
          if (a < 0.025) continue;
          ctx.globalAlpha = clamp(a, 0, 0.96);
          ctx.fillStyle = q.accent ? pal.accent : pal.glyph;
          ctx.fillText(q.ch, px, py);
        }

        ctx.restore();
        ctx.globalAlpha = 1;
      }

      function update(dt) {
        simTime += dt;
        scrollVelocity *= Math.pow(0.08, dt);

        for (const m of motes) {
          const box = getBox(m.side);
          m.y -= (m.vy + scrollVelocity * 0.06) * dt;
          if (m.y < box.top + 8) m.y = box.bottom - 8;
          if (m.y > box.bottom - 8) m.y = box.top + 8;
        }

        for (let i = ripples.length - 1; i >= 0; i--) {
          ripples[i].age += dt;
          if (ripples[i].age >= ripples[i].dur) ripples.splice(i, 1);
        }

        const wakeChars = ['·', ':', '0', '1', '~'];

        for (const eagle of eagles) {
          const patrol = computePatrolPoint(eagle, simTime);
          let targetX = patrol.x;
          let targetY = patrol.y + clamp(scrollVelocity * 0.14, -28, 28);

          // Dignified thermal veer if the quill cursor approaches closely (clamped inside box)
          if (pointer.active) {
            const dx = eagle.x - pointer.x;
            const dy = eagle.y - pointer.y;
            const dist = Math.hypot(dx, dy);
            if (dist > 1 && dist < 165) {
              const push = ((165 - dist) / 165) * 30;
              targetX += (dx / dist) * push;
              targetY += (dy / dist) * push;
              eagle.boost = Math.min(1, eagle.boost + dt * 1.4);
            }
          }

          const lim = safeCenterBounds(eagle);
          targetX = clamp(targetX, lim.minX, lim.maxX);
          targetY = clamp(targetY, lim.minY, lim.maxY);

          const follow = 1 - Math.exp(-dt * 2.4);
          const nextX = clamp(lerp(eagle.x, targetX, follow), lim.minX, lim.maxX);
          const nextY = clamp(lerp(eagle.y, targetY, follow), lim.minY, lim.maxY);

          eagle.vx = (nextX - eagle.x) / Math.max(dt, 0.001);
          eagle.vy = (nextY - eagle.y) / Math.max(dt, 0.001);
          eagle.x = nextX;
          eagle.y = nextY;

          // Keep eagle always heroically upright, banking smoothly into horizontal weaves
          const targetHeading = clamp(eagle.vx * 0.011, -0.22, 0.22);
          eagle.heading = lerp(eagle.heading, targetHeading, 1 - Math.exp(-dt * 4.2));
          const targetBank = clamp(targetHeading * 1.25, -0.32, 0.32);
          eagle.bank = lerp(eagle.bank, targetBank, 1 - Math.exp(-dt * 3.6));

          // Re-clamp after heading update so wingtips NEVER cross the rectangular box edge
          const finalLim = safeCenterBounds(eagle);
          eagle.x = clamp(eagle.x, finalLim.minX, finalLim.maxX);
          eagle.y = clamp(eagle.y, finalLim.minY, finalLim.maxY);

          // Stronger raptor wingbeats while climbing upward; broad regal glide while riding the updraft down
          eagle.boost = Math.max(0, eagle.boost - dt * 0.42);
          const u = ((simTime + eagle.cycleOffset) % eagle.cycleLen) / eagle.cycleLen;
          let beatAmp = 0;
          let beatPhase = simTime * 4.4 + eagle.phaseX;
          if (u < 0.38) {
            const local = u / 0.38;
            beatAmp = Math.sin(local * Math.PI);
            beatPhase = local * 3 * TAU;
          }
          const climbEffort = clamp(-eagle.vy / 56, 0, 0.65);
          const combinedAmp = clamp(Math.max(beatAmp * (0.50 + climbEffort * 0.78), eagle.boost * 0.92), 0, 1);
          const glideTrim = Math.sin(simTime * 0.9 + eagle.phaseX) * 0.07;
          eagle.flap = glideTrim + Math.sin(beatPhase) * combinedAmp * 0.94;
          eagle.tipLag = Math.sin(beatPhase - 0.65) * combinedAmp * 0.96;

          // Advect twin wingtip wakes downward in the ridge slipstream (always trailing aft inside the box)
          const box = finalLim.box;
          const wakeWind = 46;
          for (const wake of [eagle.leftWake, eagle.rightWake]) {
            for (let i = wake.length - 1; i >= 0; i--) {
              const pt = wake[i];
              pt.age += dt;
              pt.y += wakeWind * dt;
              pt.x += Math.sin(simTime * 2.2 + i) * 3.5 * dt;
              if (pt.age >= pt.dur || pt.y > box.bottom) wake.splice(i, 1);
            }
          }

          eagle.wakeTimer += dt;
          if (eagle.wakeTimer >= 0.095) {
            eagle.wakeTimer = 0;
            const lt = projectPoint(eagle, -0.94, -0.22, true, false, -1, 0.96);
            const rt = projectPoint(eagle, 0.94, -0.22, true, false, 1, 0.96);
            eagle.wakeIdx = (eagle.wakeIdx + 1) % wakeChars.length;
            eagle.leftWake.push({ x: lt.px, y: lt.py, ch: wakeChars[eagle.wakeIdx], age: 0, dur: 1.25 });
            eagle.rightWake.push({ x: rt.px, y: rt.py, ch: wakeChars[(eagle.wakeIdx + 2) % wakeChars.length], age: 0, dur: 1.25 });
            if (eagle.leftWake.length > 15) eagle.leftWake.shift();
            if (eagle.rightWake.length > 15) eagle.rightWake.shift();
          }
        }
      }

      function render() {
        ctx.clearRect(0, 0, width, height);
        if (!active) return;

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        // 1. Quiet parchment-margin floating code & star motes (strictly inside each box)
        ctx.font = '600 10px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
        for (const m of motes) {
          const box = getBox(m.side);
          const mx = box.left + 8 + m.u * Math.max(10, box.right - box.left - 16) + Math.sin(simTime * m.drift + m.phase) * 6;
          const a = shade(mx, m.y, m.side) * 0.44;
          if (a < 0.02) continue;
          ctx.globalAlpha = a;
          ctx.fillStyle = m.ch === '✦' ? '#9c753c' : '#394451';
          ctx.fillText(m.ch, mx, m.y);
        }

        // 2. Geek ASCII-star click ripples (clipped cleanly to the clicked margin box)
        ctx.font = '600 10px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
        for (const rp of ripples) {
          const p = clamp(rp.age / rp.dur, 0, 1);
          const ease = 1 - Math.pow(1 - p, 3);
          const rad = 12 + ease * 72;
          const a = (1 - p) * (1 - p) * 0.56;
          const ringChars = '·:01+✦';
          for (let j = 0; j < 28; j++) {
            const ang = rp.rot + (TAU * j) / 28 + ease * 0.2;
            const rx = rp.x + Math.cos(ang) * rad;
            const ry = rp.y + Math.sin(ang) * rad * 0.78;
            const ra = a * shade(rx, ry, rp.side) * 1.25;
            if (ra < 0.02) continue;
            ctx.globalAlpha = clamp(ra, 0, 0.74);
            ctx.fillStyle = j % 7 === 0 ? '#893c41' : '#9c753c';
            ctx.fillText(ringChars[j % ringChars.length], rx, ry);
          }
        }

        // 3. Two large top-down spread-wing ASCII Golden Eagles patrolling inside their boxes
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
          updateSizes();
          seedMotes();
          if (!wasActive || eagles[0].x === 0) {
            initEagles();
          } else {
            for (const eagle of eagles) {
              const lim = safeCenterBounds(eagle);
              eagle.x = clamp(eagle.x, lim.minX, lim.maxX);
              eagle.y = clamp(eagle.y, lim.minY, lim.maxY);
            }
          }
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
        const leftBox = getBox('left');
        const rightBox = getBox('right');
        const inLeft = e.clientX >= leftBox.left && e.clientX <= leftBox.right;
        const inRight = e.clientX >= rightBox.left && e.clientX <= rightBox.right;
        if (!inLeft && !inRight) return;
        if (ripples.length >= 4) ripples.shift();
        ripples.push({ x: e.clientX, y: e.clientY, side: inLeft ? 'left' : 'right', age: 0, dur: 0.95, rot: Math.random() * TAU });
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
