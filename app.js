(() => {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ========================================================================
     0. EXACT CONTENT-BOX FIT FOR MONUMENTAL HERO WORDMARK (ZERO CLIPPING)
     ======================================================================== */
  const monument = document.querySelector('[data-monument]');
  const fitMonument = () => {
    if (!monument) return;
    const parent = monument.parentElement;
    if (!parent) return;
    const avail = parent.clientWidth;
    if (!avail) return;
    monument.style.width = 'max-content';
    monument.style.fontSize = '100px';
    const measured = monument.getBoundingClientRect().width;
    if (measured > 0) {
      const fitted = Math.floor((avail / measured) * 100 * 0.99);
      monument.style.fontSize = `${Math.max(44, fitted)}px`;
    }
    monument.style.width = '';
  };
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(fitMonument);
  }
  window.addEventListener('resize', fitMonument, { passive: true });
  fitMonument();

  /* ========================================================================
     1. MOBILE MENU
     ======================================================================== */
  const toggle = document.querySelector('.nav__toggle');
  const menu = document.getElementById('mobile-menu');
  if (toggle && menu) {
    const closeMenu = () => {
      menu.hidden = true;
      toggle.setAttribute('aria-expanded', 'false');
      toggle.textContent = '菜单';
    };
    toggle.addEventListener('click', () => {
      const opening = menu.hidden;
      menu.hidden = !opening;
      toggle.setAttribute('aria-expanded', String(opening));
      toggle.textContent = opening ? '关闭' : '菜单';
    });
    menu.querySelectorAll('a').forEach((a) => a.addEventListener('click', closeMenu));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !menu.hidden) closeMenu();
    });
  }

  /* ========================================================================
     2. SCROLL REVEAL (ONCE, SAFE FALLBACK)
     ======================================================================== */
  const revealEls = [...document.querySelectorAll('[data-reveal]')];
  if (revealEls.length) {
    if (reduceMotion.matches || !('IntersectionObserver' in window)) {
      revealEls.forEach((el) => el.classList.add('is-in'));
    } else {
      const io = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-in');
              io.unobserve(entry.target);
            }
          }
        },
        { rootMargin: '0px 0px -8% 0px', threshold: 0.05 }
      );
      revealEls.forEach((el) => io.observe(el));
    }
  }

  /* ========================================================================
     3. TITLE TORN AT THE SEAM + FOOTER SCALING WORDMARK (SCROLL-LINKED)
     ======================================================================== */
  const seamPlates = [...document.querySelectorAll('[data-seam]')].map((el) => ({
    el,
    leftImg: el.querySelector('.seam-plate__pane--left img'),
    rightImg: el.querySelector('.seam-plate__pane--right img'),
    leftHalf: el.querySelector('.seam-plate__half--left'),
    rightHalf: el.querySelector('.seam-plate__half--right')
  }));
  const footerWordmark = document.querySelector('[data-footer-wordmark]');
  const footerEl = document.querySelector('.footer');

  let scrollQueued = false;
  const updateScrollScenes = () => {
    scrollQueued = false;
    if (reduceMotion.matches) return;

    const vh = window.innerHeight || 900;

    for (const plate of seamPlates) {
      const rect = plate.el.getBoundingClientRect();
      // normalized progress: -1 when entering from bottom, 0 when centered, +1 when leaving top
      const centerOffset = (rect.top + rect.height * 0.5 - vh * 0.5) / vh;
      const p = Math.max(-1, Math.min(1, centerOffset));

      // Dead-zone snap right around center so the torn title locks razor-sharp when centered
      const paneShift = p * 9.5;
      const dead = 0.16;
      const absP = Math.abs(p);
      const tearNorm = absP <= dead ? 0 : Math.sign(p) * ((absP - dead) / (1 - dead));
      const titleShift = tearNorm * 28;

      if (plate.leftImg) plate.leftImg.style.transform = `translate3d(0, ${(-paneShift).toFixed(2)}%, 0)`;
      if (plate.rightImg) plate.rightImg.style.transform = `translate3d(0, ${(paneShift).toFixed(2)}%, 0)`;
      if (plate.leftHalf) plate.leftHalf.style.transform = `translate3d(0, ${(-titleShift).toFixed(1)}px, 0)`;
      if (plate.rightHalf) plate.rightHalf.style.transform = `translate3d(0, ${(titleShift).toFixed(1)}px, 0)`;
    }

    if (footerWordmark && footerEl) {
      const docHeight = document.documentElement.scrollHeight;
      const maxScroll = Math.max(1, docHeight - vh);
      const nearEnd = Math.max(0, Math.min(1, (window.scrollY - (maxScroll - vh * 0.85)) / (vh * 0.85)));
      const s = 0.94 + nearEnd * 0.06;
      footerWordmark.style.transform = `scale(${s.toFixed(4)})`;
    }
  };

  const requestScrollUpdate = () => {
    if (!scrollQueued) {
      scrollQueued = true;
      requestAnimationFrame(updateScrollScenes);
    }
  };

  window.addEventListener('scroll', requestScrollUpdate, { passive: true });
  window.addEventListener('resize', requestScrollUpdate, { passive: true });
  updateScrollScenes();

  /* ========================================================================
     4. POSTER LIST ACCORDION (PUBLICATIONS)
     ======================================================================== */
  document.querySelectorAll('.poster-row').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = btn.closest('.poster-item');
      const panel = item && item.querySelector('.poster-panel');
      if (!panel) return;
      const next = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', String(next));
      panel.hidden = !next;
    });
  });

  /* ========================================================================
     5. LIVE INTERACTIVE THING: HAND-DRAWN MICROKERNEL SANDBOX PLATE
     ======================================================================== */
  const canvas = document.getElementById('sandbox-canvas');
  const stage = document.getElementById('plate-stage');
  const titleEl = document.getElementById('sandbox-title');
  const descEl = document.getElementById('sandbox-desc');
  const statEl = document.getElementById('sandbox-stat');
  const pulseBtn = document.getElementById('sandbox-pulse');
  const resetBtn = document.getElementById('sandbox-reset');
  const tabBtns = [...document.querySelectorAll('.tab[data-mode]')];

  const MODES = {
    'agent-kernel': {
      title: '万级智能体实时干预',
      desc: '点击左侧手绘画板任意位置，向运行中的“赛博 ZJU”微内核世界投放环境事件，观察智能体群体的路径重组与局部汇聚。',
      labelNodes: '活跃节点',
      labelMetric: '运行时干预',
      unitMetric: '次',
      count: 46
    },
    openhospital: {
      title: '本体诊疗博弈演化',
      desc: '外环为独立人格 AI 患者，内环为多学科 AI 医生。点击画板注入疑难病例，触发实时会诊轨迹与数据自演化循环。',
      labelNodes: '医患智能体',
      labelMetric: '博弈演进',
      unitMetric: '轮',
      count: 34
    },
    scrag: {
      title: 'GPU 单细胞向量检索',
      desc: '画板上的点簇代表跨组织单细胞表达图谱。点击任意细胞位置发起高通量向量检索，以金墨射线锁定近邻参考并标出新细胞型。',
      labelNodes: '细胞图谱',
      labelMetric: '向量检索',
      unitMetric: '次',
      count: 68
    }
  };

  if (canvas && stage) {
    const ctx = canvas.getContext('2d');
    let mode = 'agent-kernel';
    let width = 560;
    let height = 560;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let agents = [];
    let ripples = [];
    let arcs = [];
    let tick = 0;
    let interventions = 0;
    let inView = true;
    let rafId = null;

    // Deterministic hand-drawn wobble stroke helper (subtle fountain-pen ink feel)
    const inkLine = (x1, y1, x2, y2, alpha, lw) => {
      const mx = (x1 + x2) * 0.5 + Math.sin(x1 * 0.05 + y2 * 0.05) * 3.5;
      const my = (y1 + y2) * 0.5 + Math.cos(y1 * 0.05 - x2 * 0.05) * 3.5;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(mx, my, x2, y2);
      ctx.strokeStyle = `rgba(244, 217, 108, ${alpha})`;
      ctx.lineWidth = lw;
      ctx.stroke();
    };

    const inkCircle = (cx, cy, r, alpha, lw) => {
      ctx.beginPath();
      const steps = 28;
      for (let i = 0; i <= steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const jitter = Math.sin(a * 5 + cx * 0.03) * 0.9 + Math.cos(a * 3 - cy * 0.02) * 0.7;
        const rr = Math.max(1, r + jitter);
        const x = cx + Math.cos(a) * rr;
        const y = cy + Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.strokeStyle = `rgba(244, 217, 108, ${alpha})`;
      ctx.lineWidth = lw;
      ctx.stroke();
    };

    const updateStat = () => {
      const m = MODES[mode];
      if (statEl) {
        statEl.textContent = `${m.labelNodes} ${agents.length} · 仿真步 ${tick} · ${m.labelMetric} ${interventions} ${m.unitMetric}`;
      }
    };

    const seedAgents = () => {
      agents = [];
      ripples = [];
      arcs = [];
      tick = 0;
      interventions = 0;
      const count = MODES[mode].count;
      const cx = width * 0.5;
      const cy = height * 0.5;

      if (mode === 'agent-kernel') {
        for (let i = 0; i < count; i++) {
          const angle = (i / count) * Math.PI * 2 + (i % 5) * 0.3;
          const radius = (0.14 + (i % 7) * 0.048) * Math.min(width, height);
          agents.push({
            x: cx + Math.cos(angle) * radius,
            y: cy + Math.sin(angle) * radius,
            vx: Math.cos(angle + 1.4) * 0.55,
            vy: Math.sin(angle + 1.4) * 0.55,
            r: i % 6 === 0 ? 4.4 : 2.8,
            kind: i % 6 === 0 ? 'hub' : 'agent',
            trail: [],
            phase: i * 0.7
          });
        }
      } else if (mode === 'openhospital') {
        const doctors = 10;
        for (let i = 0; i < count; i++) {
          const isDoc = i < doctors;
          const ringR = isDoc ? Math.min(width, height) * 0.19 : Math.min(width, height) * 0.36;
          const a = ((isDoc ? i / doctors : (i - doctors) / (count - doctors)) * Math.PI * 2);
          agents.push({
            x: cx + Math.cos(a) * ringR,
            y: cy + Math.sin(a) * ringR,
            baseAngle: a,
            ringR,
            speed: isDoc ? 0.0042 : -0.0028,
            vx: 0,
            vy: 0,
            r: isDoc ? 5.2 : 3.2,
            kind: isDoc ? 'doctor' : 'patient',
            trail: [],
            phase: i
          });
        }
      } else {
        // scRAG: 4 distinct single-cell clusters + 6 novel outlier cells
        const centers = [
          [0.31, 0.34],
          [0.69, 0.33],
          [0.34, 0.68],
          [0.67, 0.67]
        ];
        for (let i = 0; i < count; i++) {
          const isNovel = i >= count - 6;
          const c = centers[i % centers.length];
          const spread = isNovel ? 0.16 : 0.095;
          const a = (i * 2.39996) % (Math.PI * 2);
          const d = ((i * 17) % 100) / 100 * spread * Math.min(width, height);
          const bx = (isNovel ? 0.5 : c[0]) * width + Math.cos(a) * d;
          const by = (isNovel ? 0.5 : c[1]) * height + Math.sin(a) * d;
          agents.push({
            x: bx,
            y: by,
            hx: bx,
            hy: by,
            vx: 0,
            vy: 0,
            r: isNovel ? 4.6 : 3.0,
            kind: isNovel ? 'novel' : 'cell',
            cluster: i % centers.length,
            lit: 0,
            phase: i * 0.5
          });
        }
      }
      updateStat();
    };

    const triggerIntervention = (px, py) => {
      interventions += 1;
      ripples.push({ x: px, y: py, r: 8, maxR: Math.min(width, height) * 0.42, alpha: 0.92 });

      if (mode === 'agent-kernel') {
        for (const a of agents) {
          const dx = px - a.x;
          const dy = py - a.y;
          const dist = Math.hypot(dx, dy) || 1;
          if (dist < width * 0.45) {
            // Pull gently into swirling consensus around the intervention point
            a.vx += (dx / dist) * 1.15 - (dy / dist) * 0.55;
            a.vy += (dy / dist) * 1.15 + (dx / dist) * 0.55;
          }
        }
      } else if (mode === 'openhospital') {
        // Connect nearest 4 patients to nearest 3 doctors with curved consultation ink arcs
        const sorted = [...agents].sort((a, b) => Math.hypot(a.x - px, a.y - py) - Math.hypot(b.x - px, b.y - py));
        const docs = sorted.filter((a) => a.kind === 'doctor').slice(0, 3);
        const pats = sorted.filter((a) => a.kind === 'patient').slice(0, 4);
        for (const p of pats) {
          const d = docs[Math.floor(Math.random() * docs.length)];
          if (d) arcs.push({ x1: p.x, y1: p.y, x2: d.x, y2: d.y, life: 1 });
        }
      } else {
        // scRAG: draw GPU top-K vector search rays to 8 nearest cells
        const ranked = [...agents].sort((a, b) => Math.hypot(a.x - px, a.y - py) - Math.hypot(b.x - px, b.y - py));
        ranked.slice(0, 9).forEach((cell) => {
          cell.lit = 1;
          arcs.push({ x1: px, y1: py, x2: cell.x, y2: cell.y, life: 1 });
        });
      }
      updateStat();
      if (reduceMotion.matches) drawFrame(false);
    };

    const drawFrame = (advance = true) => {
      ctx.clearRect(0, 0, width, height);
      const cx = width * 0.5;
      const cy = height * 0.5;

      // Subtle hand-drawn drafting rings (part of the instrument plate)
      inkCircle(cx, cy, Math.min(width, height) * 0.22, 0.18, 1);
      inkCircle(cx, cy, Math.min(width, height) * 0.36, 0.14, 1);

      if (advance) tick += 1;

      if (mode === 'agent-kernel') {
        for (const a of agents) {
          if (advance) {
            // Soft boundary attraction to keep agents gracefully inside the circular field
            const dx = cx - a.x;
            const dy = cy - a.y;
            const dist = Math.hypot(dx, dy);
            const maxR = Math.min(width, height) * 0.41;
            if (dist > maxR) {
              a.vx += (dx / dist) * 0.14;
              a.vy += (dy / dist) * 0.14;
            }
            a.vx += Math.sin(tick * 0.015 + a.phase) * 0.025;
            a.vy += Math.cos(tick * 0.013 + a.phase) * 0.025;
            const speed = Math.hypot(a.vx, a.vy);
            if (speed > 1.7) {
              a.vx = (a.vx / speed) * 1.7;
              a.vy = (a.vy / speed) * 1.7;
            }
            a.x += a.vx;
            a.y += a.vy;
            a.vx *= 0.988;
            a.vy *= 0.988;
            a.trail.push([a.x, a.y]);
            if (a.trail.length > 10) a.trail.shift();
          }
        }
        // Proximity connections
        const linkDist = Math.min(width, height) * 0.145;
        for (let i = 0; i < agents.length; i++) {
          for (let j = i + 1; j < agents.length; j++) {
            const d = Math.hypot(agents[i].x - agents[j].x, agents[i].y - agents[j].y);
            if (d < linkDist) {
              inkLine(agents[i].x, agents[i].y, agents[j].x, agents[j].y, (1 - d / linkDist) * 0.42, 0.9);
            }
          }
        }
        // Trails + drawn ink dots
        for (const a of agents) {
          if (a.trail.length > 1) {
            ctx.beginPath();
            a.trail.forEach(([tx, ty], idx) => (idx === 0 ? ctx.moveTo(tx, ty) : ctx.lineTo(tx, ty)));
            ctx.strokeStyle = 'rgba(244, 217, 108, 0.22)';
            ctx.lineWidth = 1;
            ctx.stroke();
          }
          ctx.beginPath();
          ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
          ctx.fillStyle = a.kind === 'hub' ? '#fbf1be' : '#f4d96c';
          ctx.fill();
          if (a.kind === 'hub') inkCircle(a.x, a.y, a.r + 4.5, 0.55, 1);
        }
      } else if (mode === 'openhospital') {
        for (const a of agents) {
          if (advance) {
            a.baseAngle += a.speed;
            const wobble = Math.sin(tick * 0.02 + a.phase) * 7;
            a.x = cx + Math.cos(a.baseAngle) * (a.ringR + wobble);
            a.y = cy + Math.sin(a.baseAngle) * (a.ringR + wobble);
          }
        }
        // Spontaneous clinical handoffs
        if (advance && tick % 45 === 0) {
          const docs = agents.filter((a) => a.kind === 'doctor');
          const pats = agents.filter((a) => a.kind === 'patient');
          const d = docs[tick % docs.length];
          const p = pats[(tick * 3) % pats.length];
          if (d && p) arcs.push({ x1: p.x, y1: p.y, x2: d.x, y2: d.y, life: 0.9 });
        }
        for (const a of agents) {
          ctx.beginPath();
          ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
          if (a.kind === 'doctor') {
            ctx.fillStyle = '#fbf1be';
            ctx.fill();
            inkCircle(a.x, a.y, a.r + 5, 0.5, 1);
          } else {
            ctx.fillStyle = '#f4d96c';
            ctx.fill();
          }
        }
      } else {
        // scRAG clusters
        for (const a of agents) {
          if (advance) {
            a.x = a.hx + Math.sin(tick * 0.018 + a.phase) * 3.5;
            a.y = a.hy + Math.cos(tick * 0.015 + a.phase) * 3.5;
            a.lit = Math.max(0, a.lit - 0.012);
          }
          ctx.beginPath();
          ctx.arc(a.x, a.y, a.r + a.lit * 2.5, 0, Math.PI * 2);
          ctx.fillStyle = a.kind === 'novel' || a.lit > 0.2 ? '#fbf1be' : 'rgba(244, 217, 108, 0.78)';
          ctx.fill();
          if (a.kind === 'novel' || a.lit > 0.15) {
            inkCircle(a.x, a.y, a.r + 5.5, 0.45 + a.lit * 0.4, 1);
          }
        }
      }

      // Active consultation / retrieval arcs
      for (let i = arcs.length - 1; i >= 0; i--) {
        const arc = arcs[i];
        inkLine(arc.x1, arc.y1, arc.x2, arc.y2, arc.life * 0.82, 1.45);
        if (advance) {
          arc.life -= 0.014;
          if (arc.life <= 0) arcs.splice(i, 1);
        }
      }

      // Hand-drawn ink ripples
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        inkCircle(rp.x, rp.y, rp.r, rp.alpha, 1.5);
        inkCircle(rp.x, rp.y, rp.r * 0.62, rp.alpha * 0.55, 1);
        if (advance) {
          rp.r += 2.8;
          rp.alpha *= 0.962;
          if (rp.r > rp.maxR || rp.alpha < 0.04) ripples.splice(i, 1);
        }
      }

      if (advance && tick % 20 === 0) updateStat();
    };

    const loop = () => {
      if (inView && !reduceMotion.matches) {
        drawFrame(true);
      }
      rafId = requestAnimationFrame(loop);
    };

    const resize = () => {
      const rect = stage.getBoundingClientRect();
      width = Math.max(260, Math.round(rect.width));
      height = Math.max(260, Math.round(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seedAgents();
      drawFrame(false);
    };

    const switchMode = (nextMode) => {
      if (!MODES[nextMode]) return;
      mode = nextMode;
      tabBtns.forEach((b) => {
        const active = b.dataset.mode === nextMode;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', String(active));
      });
      if (titleEl) titleEl.textContent = MODES[nextMode].title;
      if (descEl) descEl.textContent = MODES[nextMode].desc;
      seedAgents();
      drawFrame(false);
    };

    tabBtns.forEach((b) => b.addEventListener('click', () => switchMode(b.dataset.mode)));

    document.querySelectorAll('[data-jump-mode]').forEach((a) => {
      a.addEventListener('click', () => switchMode(a.dataset.jumpMode));
    });

    stage.addEventListener('pointerdown', (e) => {
      const rect = stage.getBoundingClientRect();
      triggerIntervention(e.clientX - rect.left, e.clientY - rect.top);
    });

    if (pulseBtn) {
      pulseBtn.addEventListener('click', () => {
        const angle = (interventions * 2.1 + 0.5) % (Math.PI * 2);
        const rad = Math.min(width, height) * 0.22;
        triggerIntervention(width * 0.5 + Math.cos(angle) * rad, height * 0.5 + Math.sin(angle) * rad);
      });
    }
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        seedAgents();
        drawFrame(false);
      });
    }

    if ('IntersectionObserver' in window) {
      const vis = new IntersectionObserver(
        (entries) => {
          inView = entries[0] ? entries[0].isIntersecting : true;
        },
        { threshold: 0.05 }
      );
      vis.observe(stage);
    }

    window.addEventListener('resize', resize);
    resize();
    if (!reduceMotion.matches) rafId = requestAnimationFrame(loop);
    reduceMotion.addEventListener('change', () => {
      if (reduceMotion.matches && rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
        drawFrame(false);
      } else if (!reduceMotion.matches && !rafId) {
        rafId = requestAnimationFrame(loop);
      }
    });
  }
})();
