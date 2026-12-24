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

  document.querySelectorAll('.wechat-copy').forEach(btn => {
    let resetTimer;
    btn.addEventListener('click', () => {
      const text = btn.dataset.copy;
      if (!text) return;
      const label = btn.querySelector('span');
      const finish = () => {
        if (!label) return;
        clearTimeout(resetTimer);
        label.textContent = document.documentElement.lang === 'en' ? 'Copied' : '已复制';
        resetTimer = setTimeout(() => { label.textContent = text; }, 1600);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(finish, finish);
      } else {
        finish();
      }
    });
  });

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
     Hand-Drawn Margin Aviary:
     - Left margin box:  Zhejiang University Qiushi Eagle (求是鹰)
     - Right margin box: Shanghai University White Seagull (海鸥)
     Each bird flies forward-only with a bespoke 6-frame hand-drawn pen-and-ink
     watercolor wingbeat animation strictly confined inside its side box.
     ======================================================================== */
  const canvas = document.getElementById('margin-sky');
  const mainEl = document.querySelector('main.measure');
  const frontispieceEl = document.querySelector('.frontispiece');

  if (canvas && mainEl) {
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const MIN_VIEWPORT = 1180;
      const MIN_GUTTER = 110;
      const FRAME_COUNT = 6;
      const FRAME_SIZE = 280;
      const GLIDE_FRAME = 2; // Outstretched serene soaring frame
      const TAU = Math.PI * 2;
      const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
      const lerp = (a, b, t) => a + (b - a) * t;

      // Expressive hand-drawn wingbeat timing (snappy downstroke, buoyant upstroke) + subtle lift bob
      const FRAME_DURS = [0.115, 0.095, 0.095, 0.110, 0.105, 0.105];
      const FRAME_BOB = [1.8, 0.4, -0.5, -2.5, -1.0, 0.9];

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
      let bounds = { leftEdge: 0, rightEdge: 0, frontRight: 0 };

      const ripples = [];
      let motes = [];

      function loadSprite(src) {
        const img = new Image();
        img.decoding = 'async';
        img.src = src;
        img.addEventListener('load', () => {
          if (active) render();
        });
        return img;
      }

      const birds = [
        {
          id: 'zju-eagle',
          side: 'left',
          sprite: loadSprite('assets/art/zju-eagle-frames.webp?v=birds-1'),
          trailColor: 'rgba(156, 117, 60, 0.40)',
          sizeRatio: 0.55,
          maxSize: 156,
          minSize: 74,
          size: 124,
          tempo: 1.02,          // noble eagle wingbeat rhythm (~0.64s/stroke)
          phaseX: 0.35,
          phaseY: 0.65,
          thetaX: 0.35,
          thetaY: 0.65,
          freqY: 0.076,         // gentle diagonal soaring tacks (climb angle ~28-35 deg, never elevator drop)
          x: 0,
          y: 0,
          vx: 34,
          vy: -18,
          facing: 1,            // +1 facing right, -1 facing left (always matches vx direction!)
          targetFacing: 1,
          pitch: -0.18,
          frame: 1,
          frameTimer: 0,
          glideTimer: 0,
          beatsLeft: 3,
          boost: 0,
          trailTimer: 0,
          trail: []
        },
        {
          id: 'shu-seagull',
          side: 'right',
          sprite: loadSprite('assets/art/shu-seagull-frames.webp?v=birds-1'),
          trailColor: 'rgba(25, 46, 69, 0.28)',
          sizeRatio: 0.54,
          maxSize: 142,
          minSize: 64,
          size: 102,
          tempo: 0.88,          // nimbler coastal seagull wingbeat (~0.55s/stroke)
          phaseX: 2.75,
          phaseY: -0.75,
          thetaX: 2.75,
          thetaY: -0.75,
          freqY: 0.084,
          x: 0,
          y: 0,
          vx: -30,
          vy: -14,
          facing: -1,
          targetFacing: -1,
          pitch: -0.15,
          frame: GLIDE_FRAME,
          frameTimer: 0,
          glideTimer: 0.8,
          beatsLeft: 2,
          boost: 0,
          trailTimer: 0,
          trail: []
        }
      ];

      function measureCorridors() {
        const rect = mainEl.getBoundingClientRect();
        const frontRect = frontispieceEl ? frontispieceEl.getBoundingClientRect() : null;
        bounds.leftEdge = rect.left;
        bounds.rightEdge = rect.right;
        // Keep right margin boundary rock-steady so the seagull never touches the castle artwork
        bounds.frontRight = frontRect ? Math.max(rect.right, frontRect.right) : rect.right;

        const leftGutter = bounds.leftEdge;
        const rightGutter = width - bounds.frontRight;
        return Math.min(leftGutter, rightGutter) >= MIN_GUTTER && width >= MIN_VIEWPORT;
      }

      // Rectangular side-margin flight box for each bird (strictly never flies out)
      function getBox(side) {
        const padOuter = 8;
        const padInner = 8;
        const padTop = 18;
        const padBottom = 18;
        if (side === 'left') {
          const left = padOuter;
          const right = Math.max(left + 80, bounds.leftEdge - padInner);
          return { left, right, top: padTop, bottom: Math.max(padTop + 160, height - padBottom) };
        }
        const left = Math.min(width - 88, bounds.frontRight + padInner);
        const right = Math.max(left + 80, width - padOuter);
        return { left, right, top: padTop, bottom: Math.max(padTop + 160, height - padBottom) };
      }

      function boxAlpha(px, py, side) {
        const box = getBox(side);
        if (px < box.left || px > box.right || py < box.top || py > box.bottom) return 0;
        const dx = Math.min(px - box.left, box.right - px);
        const dy = Math.min(py - box.top, box.bottom - py);
        return clamp(dx / 12, 0, 1) * clamp(dy / 12, 0, 1);
      }

      function updateSizes() {
        for (const bird of birds) {
          const box = getBox(bird.side);
          const boxW = box.right - box.left;
          const boxH = box.bottom - box.top;
          const fit = Math.min(boxW * bird.sizeRatio, boxH * 0.24, bird.maxSize);
          bird.size = clamp(fit, bird.minSize, bird.maxSize);
        }
      }

      function safeBounds(bird) {
        const box = getBox(bird.side);
        const half = bird.size * 0.48 + 4;
        const midX = (box.left + box.right) * 0.5;
        const midY = (box.top + box.bottom) * 0.5;
        return {
          box,
          minX: Math.min(midX, box.left + half),
          maxX: Math.max(midX, box.right - half),
          minY: Math.min(midY, box.top + half),
          maxY: Math.max(midY, box.bottom - half)
        };
      }

      function patrolRadii(bird) {
        const lim = safeBounds(bird);
        const cx = (lim.minX + lim.maxX) * 0.5;
        const cy = (lim.minY + lim.maxY) * 0.5;
        const rx = Math.max(0, (lim.maxX - lim.minX) * 0.5);
        const ry = Math.max(24, (lim.maxY - lim.minY) * 0.5);
        return { lim, cx, cy, rx, ry };
      }

      function computePatrolPoint(bird, thetaX, thetaY) {
        const { cx, cy, rx, ry } = patrolRadii(bird);
        // Natural diagonal soaring tacks across the rectangular box (true climb/glide slope ~28-36 deg)
        const x = cx + Math.sin(thetaX) * rx * 0.96;
        const y = cy
          + Math.sin(thetaY) * ry * 0.84
          + Math.cos(thetaY * 0.5 + bird.phaseX) * ry * 0.14;
        return { x, y };
      }

      function seedMotes() {
        const leftBox = getBox('left');
        const rightBox = getBox('right');
        const area = ((leftBox.right - leftBox.left) + (rightBox.right - rightBox.left)) * height;
        const count = clamp(Math.floor(area / 44000), 8, 18);
        motes = Array.from({ length: count }, (_, idx) => ({
          side: idx % 2 === 0 ? 'left' : 'right',
          u: 0.12 + Math.random() * 0.76,
          y: 28 + Math.random() * Math.max(100, height - 56),
          vy: 4 + Math.random() * 6,
          drift: 0.35 + Math.random() * 0.55,
          phase: Math.random() * TAU,
          star: idx % 3 === 0,
          r: idx % 3 === 0 ? 2.6 + Math.random() * 1.4 : 1.1 + Math.random() * 0.9
        }));
      }

      function initBirds() {
        for (const bird of birds) {
          const { lim, rx } = patrolRadii(bird);
          const rxEff = Math.max(18, rx);
          const omegaX = clamp(rxEff * 0.68, 28, 56) / rxEff;
          bird.thetaX = bird.phaseX;
          bird.thetaY = bird.phaseY;
          const p0 = computePatrolPoint(bird, bird.thetaX, bird.thetaY);
          const p1 = computePatrolPoint(bird, bird.thetaX + omegaX * 0.08, bird.thetaY + bird.freqY * 0.08);
          bird.x = p0.x;
          bird.y = p0.y;
          bird.vx = (p1.x - p0.x) / 0.08;
          bird.vy = (p1.y - p0.y) / 0.08;
          bird.targetFacing = bird.vx >= 0 ? 1 : -1;
          bird.facing = bird.targetFacing;
          bird.pitch = clamp(Math.atan2(bird.vy, Math.max(Math.abs(bird.vx), 26)), -0.32, 0.26);
          bird.x = clamp(bird.x, lim.minX, lim.maxX);
          bird.y = clamp(bird.y, lim.minY, lim.maxY);
          bird.trail = [];
        }
      }

      function drawStar(x, y, r) {
        ctx.beginPath();
        ctx.moveTo(x, y - r);
        ctx.quadraticCurveTo(x, y, x + r * 0.82, y);
        ctx.quadraticCurveTo(x, y, x, y + r);
        ctx.quadraticCurveTo(x, y, x - r * 0.82, y);
        ctx.quadraticCurveTo(x, y, x, y - r);
        ctx.fill();
      }

      function drawBird(bird) {
        const box = getBox(bird.side);
        ctx.save();
        ctx.beginPath();
        ctx.rect(box.left, box.top, box.right - box.left, box.bottom - box.top);
        ctx.clip();

        // 1. Whisper-light storybook dotted ink flight trail behind the bird (matching hero owl trail)
        ctx.fillStyle = bird.trailColor;
        for (let i = 0; i < bird.trail.length; i++) {
          const pt = bird.trail[i];
          const life = clamp(1 - pt.age / pt.dur, 0, 1);
          const a = life * life * boxAlpha(pt.x, pt.y, bird.side) * 0.72;
          if (a < 0.02) continue;
          ctx.globalAlpha = a;
          ctx.beginPath();
          ctx.ellipse(pt.x, pt.y, 1.8, 1.05, pt.ang, 0, TAU);
          ctx.fill();
        }

        // 2. Hand-drawn 6-frame watercolor bird sprite (facing strictly forward along vx, pitched along climb/glide)
        if (bird.sprite.complete && bird.sprite.naturalWidth >= FRAME_SIZE * FRAME_COUNT) {
          const turnAmount = 1 - Math.abs(bird.facing);
          const sign = bird.facing >= 0 ? 1 : -1;
          // Graceful 3D banking foreshortening across turn apex without ever collapsing to 0 width
          const drawScaleX = sign * Math.max(0.32, Math.abs(bird.facing));
          const drawScaleY = 1 + turnAmount * 0.04;
          const bob = (FRAME_BOB[bird.frame] || 0) * (bird.size / 140);
          const sx = bird.frame * FRAME_SIZE;

          ctx.save();
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.globalAlpha = 0.96;
          ctx.translate(bird.x, bird.y + bob);
          ctx.scale(drawScaleX, drawScaleY);
          ctx.rotate(bird.pitch);
          ctx.drawImage(
            bird.sprite,
            sx, 0, FRAME_SIZE, FRAME_SIZE,
            -bird.size * 0.5, -bird.size * 0.5, bird.size, bird.size
          );
          ctx.restore();
        }

        ctx.restore();
        ctx.globalAlpha = 1;
      }

      function update(dt) {
        simTime += dt;
        scrollVelocity *= Math.pow(0.08, dt);

        for (const m of motes) {
          const box = getBox(m.side);
          m.y -= (m.vy + scrollVelocity * 0.05) * dt;
          if (m.y < box.top + 8) m.y = box.bottom - 8;
          if (m.y > box.bottom - 8) m.y = box.top + 8;
        }

        for (let i = ripples.length - 1; i >= 0; i--) {
          ripples[i].age += dt;
          if (ripples[i].age >= ripples[i].dur) ripples.splice(i, 1);
        }

        for (const bird of birds) {
          const { lim, rx } = patrolRadii(bird);
          const rxEff = Math.max(18, rx);
          const omegaX = clamp(rxEff * 0.68, 28, 56) / rxEff;
          const speedBoost = 1 + bird.boost * 0.25;
          bird.thetaX += omegaX * speedBoost * dt;
          bird.thetaY += bird.freqY * speedBoost * dt;

          const patrol = computePatrolPoint(bird, bird.thetaX, bird.thetaY);
          let targetX = patrol.x;
          let targetY = patrol.y + clamp(scrollVelocity * 0.14, -28, 28);

          // Gentle storybook avoidance if the quill cursor approaches closely
          if (pointer.active) {
            const dx = bird.x - pointer.x;
            const dy = bird.y - pointer.y;
            const dist = Math.hypot(dx, dy);
            if (dist > 1 && dist < 155) {
              const push = ((155 - dist) / 155) * 32;
              targetX += (dx / dist) * push;
              targetY += (dy / dist) * push;
              bird.boost = Math.min(1, bird.boost + dt * 1.5);
            }
          }

          targetX = clamp(targetX, lim.minX, lim.maxX);
          targetY = clamp(targetY, lim.minY, lim.maxY);

          const follow = 1 - Math.exp(-dt * 2.8);
          const nextX = clamp(lerp(bird.x, targetX, follow), lim.minX, lim.maxX);
          const nextY = clamp(lerp(bird.y, targetY, follow), lim.minY, lim.maxY);

          bird.vx = (nextX - bird.x) / Math.max(dt, 0.001);
          bird.vy = (nextY - bird.y) / Math.max(dt, 0.001);
          bird.x = nextX;
          bird.y = nextY;

          // Strictly forward-facing horizontal direction (NEVER flies backwards!)
          if (bird.vx > 0.8) bird.targetFacing = 1;
          else if (bird.vx < -0.8) bird.targetFacing = -1;
          bird.facing = lerp(bird.facing, bird.targetFacing, 1 - Math.exp(-dt * 11.0));

          // Natural aerodynamic climb / glide pitch aligned to true vertical slope
          const targetPitch = clamp(Math.atan2(bird.vy, Math.max(Math.abs(bird.vx), 26)), -0.32, 0.26);
          bird.pitch = lerp(bird.pitch, targetPitch, 1 - Math.exp(-dt * 5.2));

          // 6-frame hand-drawn wingbeat & gliding cadence
          bird.boost = Math.max(0, bird.boost - dt * 0.45);
          const climbing = bird.vy < -5;
          const turning = Math.abs(bird.facing) < 0.72;

          if (bird.glideTimer > 0 && !climbing && bird.boost < 0.2) {
            bird.glideTimer -= dt;
            bird.frame = GLIDE_FRAME;
          } else {
            bird.glideTimer = 0;
            const speedMul = (climbing ? 1.15 : 0.94) + bird.boost * 0.45;
            bird.frameTimer += dt * speedMul;
            const dur = FRAME_DURS[bird.frame] * bird.tempo;
            if (bird.frameTimer >= dur) {
              bird.frameTimer -= dur;
              bird.frame = (bird.frame + 1) % FRAME_COUNT;
              // Settle naturally onto the outstretched soaring frame between flap bursts when gliding/turning
              if (bird.frame === GLIDE_FRAME) {
                bird.beatsLeft--;
                if (bird.beatsLeft <= 0 && !climbing && bird.boost < 0.2) {
                  bird.glideTimer = turning ? 0.65 : 1.15 + Math.random() * 1.1;
                  bird.beatsLeft = 2 + Math.floor(Math.random() * 2);
                } else if (bird.beatsLeft <= 0) {
                  bird.beatsLeft = 2;
                }
              }
            }
          }

          // Dotted parchment flight trail behind tail, strictly inside box
          const box = lim.box;
          for (let i = bird.trail.length - 1; i >= 0; i--) {
            bird.trail[i].age += dt;
            if (bird.trail[i].age >= bird.trail[i].dur) bird.trail.splice(i, 1);
          }

          bird.trailTimer += dt;
          if (bird.trailTimer >= 0.14 && Math.hypot(bird.vx, bird.vy) > 10) {
            bird.trailTimer = 0;
            const sign = bird.facing >= 0 ? 1 : -1;
            const tailX = bird.x - sign * bird.size * 0.34 * Math.cos(bird.pitch);
            const tailY = bird.y - bird.size * 0.34 * Math.sin(bird.pitch) + bird.size * 0.04;
            if (tailX > box.left + 4 && tailX < box.right - 4 && tailY > box.top + 4 && tailY < box.bottom - 4) {
              bird.trail.push({
                x: tailX,
                y: tailY,
                ang: Math.atan2(bird.vy, bird.vx),
                age: 0,
                dur: 1.35
              });
              if (bird.trail.length > 10) bird.trail.shift();
            }
          }
        }
      }

      function render() {
        ctx.clearRect(0, 0, width, height);
        if (!active) return;

        // 1. Quiet storybook antique-brass starlight motes strictly inside left & right boxes
        for (const m of motes) {
          const box = getBox(m.side);
          const mx = box.left + 8 + m.u * Math.max(10, box.right - box.left - 16) + Math.sin(simTime * m.drift + m.phase) * 5;
          const a = boxAlpha(mx, m.y, m.side) * (m.star ? 0.34 : 0.22);
          if (a < 0.02) continue;
          ctx.globalAlpha = a;
          ctx.fillStyle = m.star ? '#9c753c' : '#62615e';
          if (m.star) {
            drawStar(mx, m.y, m.r);
          } else {
            ctx.beginPath();
            ctx.arc(mx, m.y, m.r, 0, TAU);
            ctx.fill();
          }
        }

        // 2. Soft watercolor ink ripple on margin click (strictly clipped to clicked box)
        for (const rp of ripples) {
          const box = getBox(rp.side);
          const p = clamp(rp.age / rp.dur, 0, 1);
          const ease = 1 - Math.pow(1 - p, 3);
          const rad = 10 + ease * 58;
          const a = (1 - p) * (1 - p) * 0.42;
          if (a < 0.015) continue;
          ctx.save();
          ctx.beginPath();
          ctx.rect(box.left, box.top, box.right - box.left, box.bottom - box.top);
          ctx.clip();
          ctx.globalAlpha = a;
          ctx.strokeStyle = rp.side === 'left' ? '#9c753c' : '#192e45';
          ctx.lineWidth = 1.2;
          ctx.setLineDash([3, 5]);
          ctx.beginPath();
          ctx.arc(rp.x, rp.y, rad, 0, TAU);
          ctx.stroke();
          ctx.restore();
        }

        // 3. Hand-drawn ZJU Qiushi Eagle (left) and SHU White Seagull (right)
        for (const bird of birds) {
          drawBird(bird);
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
          if (!wasActive || birds[0].x === 0) {
            initBirds();
          } else {
            for (const bird of birds) {
              const lim = safeBounds(bird);
              bird.x = clamp(bird.x, lim.minX, lim.maxX);
              bird.y = clamp(bird.y, lim.minY, lim.maxY);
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
        const clickedSide = inLeft ? 'left' : 'right';
        if (ripples.length >= 4) ripples.shift();
        ripples.push({ x: e.clientX, y: e.clientY, side: clickedSide, age: 0, dur: 0.95 });
        for (const bird of birds) {
          if (bird.side === clickedSide) {
            bird.boost = 1;
            bird.glideTimer = 0;
          }
        }
      }, { passive: true });

      document.addEventListener('visibilitychange', syncRunning);
      reducedQuery.addEventListener('change', syncRunning);

      resize();
    }
  }
})();
