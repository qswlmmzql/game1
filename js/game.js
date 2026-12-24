(function () {
  'use strict';

  /* =========================================================
     SETUP
     ========================================================= */
  const DATA = window.BUDO_DATA;
  const DEFAULTS = DATA.DEFAULTS;
  const THEMES = DATA.THEMES;
  const MOBS = DATA.MOBS;
  const BOSSES = DATA.BOSSES;
  const OBSTACLE_SETS = DATA.OBSTACLES;
  const POSTS = DATA.POSTS;
  const audio = new window.GameAudio();
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);

  const TAU = Math.PI * 2;
  const FONT_D = '"HuangYou", "Microsoft YaHei", "PingFang SC", sans-serif';
  const FONT_B = '"MaShan", "KaiTi", "STKaiti", serif';
  const WORLD = { W: 1600, H: 1000, ARENA: { x: 52, y: 52, w: 1496, h: 896 } };
  const PLAYER_SPAWN = { x: 800, y: 800 };
  const BOSS_SPAWN = { x: 800, y: 452 };
  const STORAGE_KEY = 'dafen-budokai-v1';
  const MUTE_KEY = 'dafen-budokai-muted';
  const PIPS = ['壹', '贰', '叁', '肆', '伍'];

  const CFG = {
    playerSpeed: 270,
    playerR: 15,
    hurtInvuln: 1.15,
    bulletSpeed: 1080,
    bulletDmg: 7,
    bulletLife: 1.02,
    magSize: 16,
    fireInterval: 0.135,
    reloadTime: 0.95,
    rapidInterval: 0.074,
    rapidTime: 7,
    dashSpeed: 670,
    dashTime: 0.17,
    dashCooldown: 1.3,
    dashInvuln: 0.32,
    bossR: 36,
    contactDmg: 10,
    contactCooldown: 1.15,
    dashDmgDefault: 22,
    crashDamage: 36,
    stunTime: 2.1,
    stunMult: 1.6,
    scoreBossDmg: 10,
    scoreMob: 70,
    scoreCrash: 160,
    scorePickup: 60,
    mobDmgMul: 1.55,
    maxAdds: 5,
    pickupHeal: 26,
  };

  const dom = {
    hud: $('hud'), hpNum: $('hp-num'), hpFill: $('hp-fill'), hpMeter: document.querySelector('.hp-meter'),
    dashFill: $('dash-fill'), dashState: $('dash-state'),
    ammoRow: $('ammo-row'), ammoFill: $('ammo-fill'), ammoNum: $('ammo-num'), ammoMax: $('ammo-max'), ammoState: $('ammo-state'),
    rapidBadge: $('rapid-badge'), rapidTime: $('rapid-time'),
    bossHud: $('boss-hud'), mobObjective: $('mob-objective'), bossObjective: $('boss-objective'),
    mobCount: $('mob-count'), mobFill: $('mob-fill'), bossName: $('boss-name'), bossState: $('boss-state'),
    bossPips: $('boss-pips'), bossFormNum: $('boss-form-num'), bossFormTotal: $('boss-form-total'), bossFill: $('boss-fill'),
    hudLevelLabel: $('hud-level-label'), timeNum: $('time-num'), scoreNum: $('score-num'),
    btnSoundHud: $('btn-sound-hud'), btnPause: $('btn-pause'),
    callout: $('callout'), calloutKicker: $('callout-kicker'), calloutTitle: $('callout-title'), calloutSub: $('callout-sub'),
    toast: $('toast'), bossArrow: $('boss-arrow'), bossArrowLabel: $('boss-arrow-label'), hudHint: $('hud-hint'),
    touchDash: $('touch-dash'), touchDashFill: $('touch-dash-fill'), stickMove: $('stick-move'), stickAim: $('stick-aim'),
    menuScreen: $('menu-screen'), btnStart: $('btn-start'), btnStartLabel: $('btn-start-label'), btnSoundMenu: $('btn-sound-menu'),
    menuProgress: $('menu-progress'), rosterGrid: $('roster-grid'), rosterProgress: $('roster-progress'), rosterGrade: $('roster-grade'),
    menuToast: $('menu-toast'),
    pauseScreen: $('pause-screen'), pauseSub: $('pause-sub'), pauseProgress: $('pause-progress'), pauseTime: $('pause-time'),
    btnResume: $('btn-resume'), btnRestart: $('btn-restart'), btnQuit: $('btn-quit'),
    resultScreen: $('result-screen'), resultCard: $('result-card'), resultKicker: $('result-kicker'), resultTitle: $('result-title'),
    resultSub: $('result-sub'), resultRankLabel: $('result-rank-label'), resultRank: $('result-rank'), resultRankNote: $('result-rank-note'),
    resultRecordNote: $('result-record-note'), resultTime: $('result-time'), resultAcc: $('result-acc'), resultHp: $('result-hp'),
    resultScore: $('result-score'), btnNext: $('btn-next'), btnNextLabel: $('btn-next-label'), btnRetry: $('btn-retry'),
    btnRoster: $('btn-roster'), resultImg: $('result-img'), resultStamp: $('result-stamp'),
    fxHurt: $('fx-hurt'), fxDanger: $('fx-danger'),
  };

  /* =========================================================
     STATE
     ========================================================= */
  let W = window.innerWidth, H = window.innerHeight, DPR = 1, zoom = 1;
  let lastFrame = 0, realTime = 0, gameState = 'menu', booted = false, touchMode = false;
  const IMG = {};
  let groundCanvas = null;
  let theme = THEMES.roof, menuTheme = THEMES.roof;
  let levelIndex = 0, levelDef = BOSSES[0];
  let obstacles = [];
  let player = null, boss = null;
  let mobs = [], pbullets = [], ebullets = [], hazards = [], pickups = [], particles = [], timeouts = [];
  let cam = { x: 800, y: 560 };
  let shake = 0, hurtFlash = 0, hitMarker = 0, dmgAccum = 0, dmgTimer = 0, lastSlamSfx = 0;
  let score = 0, elapsed = 0, shots = 0, kills = 0, hits = 0, goal = 6, mobsSpawned = 0, formBreaks = 0;
  let phase = 'mobs', bossIntroT = 0, spawnTimer = 0, midDrop = false, lastEmergencyKill = 0, hintTimer = 0, formCount = 3;
  let calloutTimer = 0, toastT = 0, toastGap = 0, toastQueue = [];
  let pending = null, resultPrimary = null, resultMode = 'clear';
  let calloutOn = false;
  let progress = { unlocked: 1, records: {} };
  let menuToastT = 0, menuToastGap = 0, menuToastQueue = [];
  let debugEvents = [];

  const keys = new Set();
  const input = {
    mouseX: window.innerWidth * 0.62, mouseY: window.innerHeight * 0.36, shoot: false,
    joyX: 0, joyY: 0, aimX: 0, aimY: 0, leftActive: false, rightActive: false,
  };
  const stickState = {
    move: { el: dom.stickMove, knob: dom.stickMove.querySelector('.stick-knob'), pointerId: null, cx: 0, cy: 0 },
    aim: { el: dom.stickAim, knob: dom.stickAim.querySelector('.stick-knob'), pointerId: null, cx: 0, cy: 0 },
  };

  /* =========================================================
     UTILS
     ========================================================= */
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const rand = (a, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
  const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
  const pad2 = (n) => String(n).padStart(2, '0');
  const fmtTime = (t) => `${pad2(Math.floor(t / 60))}:${pad2(Math.floor(t % 60))}`;
  const fmtScore = (n) => Math.round(n).toLocaleString('en-US');
  const fontD = (px) => `400 ${Math.round(px)}px ${FONT_D}`;
  const fontB = (px) => `400 ${Math.round(px)}px ${FONT_B}`;
  const ahead = (x, y, ang, d) => ({ x: x + Math.cos(ang) * d, y: y + Math.sin(ang) * d });

  function rr(g, x, y, w, h, r) {
    const rad = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    g.beginPath();
    g.moveTo(x + rad, y);
    g.arcTo(x + w, y, x + w, y + h, rad);
    g.arcTo(x + w, y + h, x, y + h, rad);
    g.arcTo(x, y + h, x, y, rad);
    g.arcTo(x, y, x + w, y, rad);
    g.closePath();
  }

  function starPath(g, x, y, outer, inner, points, rot) {
    g.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const r = i % 2 === 0 ? outer : inner;
      const a = rot + (i * Math.PI) / points - Math.PI / 2;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath();
  }

  function roundRectPath(g, x, y, w, h, r) {
    rr(g, x, y, w, h, r);
  }

  function clampToArena(ent, r) {
    const a = WORLD.ARENA;
    ent.x = clamp(ent.x, a.x + r, a.x + a.w - r);
    ent.y = clamp(ent.y, a.y + r, a.y + a.h - r);
  }

  function resolveObstacles(ent, r) {
    let touched = false;
    for (const o of obstacles) {
      const dx = ent.x - o.x, dy = ent.y - o.y;
      const min = o.r + r;
      const d2 = dx * dx + dy * dy;
      if (d2 < min * min) {
        const d = Math.sqrt(d2) || 0.001;
        const nx = d2 > 0.01 ? dx / d : 1;
        const ny = d2 > 0.01 ? dy / d : 0;
        ent.x = o.x + nx * min;
        ent.y = o.y + ny * min;
        touched = true;
      }
    }
    return touched;
  }

  function hitsObstacle(x, y, pad) {
    for (const o of obstacles) {
      const dx = x - o.x, dy = y - o.y;
      const rr2 = o.r + (pad || 0);
      if (dx * dx + dy * dy < rr2 * rr2) return o;
    }
    return null;
  }

  function worldToScreen(wx, wy) {
    return { x: (wx - cam.x) * zoom + W / 2, y: (wy - cam.y) * zoom + H / 2 };
  }

  function screenToWorld(sx, sy) {
    return { x: (sx - W / 2) / zoom + cam.x, y: (sy - H / 2) / zoom + cam.y };
  }

  function fitSprite(img, maxW, maxH) {
    const iw = (img && (img.naturalWidth || img.width)) || maxW;
    const ih = (img && (img.naturalHeight || img.height)) || maxH;
    const sc = Math.min(maxW / iw, maxH / ih);
    return { w: Math.max(1, iw * sc), h: Math.max(1, ih * sc) };
  }

  function timeSinceLastSfx(now) {
    if (now - lastSlamSfx < 0.06) return true;
    lastSlamSfx = now;
    return false;
  }

  /* =========================================================
     STORAGE
     ========================================================= */
  function loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (!data) return;
      progress = {
        unlocked: clamp(Number(data.unlocked) || 1, 1, 10),
        records: data.records && typeof data.records === 'object' ? data.records : {},
      };
    } catch (err) { progress = { unlocked: 1, records: {} }; }
  }

  function saveProgress() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(progress)); } catch (err) { /* ignore */ }
  }

  function getRecord(level) {
    const r = progress.records[String(level)];
    return r && isFinite(r.score) ? r : null;
  }

  function getNextLevel() {
    for (let i = 1; i <= 10; i++) {
      if (!getRecord(i)) return i;
    }
    return 1;
  }

  function anyCleared() {
    for (let i = 1; i <= 10; i++) if (getRecord(i)) return true;
    return false;
  }

  function openLevelCount() {
    let c = 0;
    for (let i = 1; i <= 10; i++) if (getRecord(i)) c++;
    return c;
  }

  function overallGrade() {
    const pts = { S: 4, A: 3, B: 2, C: 0, D: 0 };
    let sum = 0;
    for (let i = 1; i <= 10; i++) {
      const r = getRecord(i);
      if (!r) return { ready: false, grade: '—' };
      sum += pts[r.rank] || 2;
    }
    const avg = sum / 10;
    return { ready: true, grade: avg >= 3.6 ? 'S' : avg >= 2.7 ? 'A' : avg >= 1.9 ? 'B' : 'C' };
  }

  function loadMuted() {
    try { audio.muted = localStorage.getItem(MUTE_KEY) === '1'; } catch (err) { audio.muted = false; }
  }

  function saveMuted() {
    try { localStorage.setItem(MUTE_KEY, audio.muted ? '1' : '0'); } catch (err) { /* ignore */ }
  }

  /* =========================================================
     AUDIO UI + CALLOUTS
     ========================================================= */
  function updateSoundUi() {
    document.body.classList.toggle('muted', audio.muted);
    [dom.btnSoundMenu, dom.btnSoundHud].forEach((btn) => {
      if (!btn) return;
      btn.setAttribute('aria-label', audio.muted ? '开启声音' : '关闭声音');
      btn.title = audio.muted ? '声音：关 (M)' : '声音：开 (M)';
    });
  }

  function toggleMute() {
    audio.init();
    audio.setMuted(!audio.muted);
    saveMuted();
    updateSoundUi();
    if (!audio.muted) audio.uiClick();
  }

  function showCallout(kicker, title, sub, tone, duration) {
    dom.calloutKicker.textContent = kicker;
    dom.calloutTitle.textContent = title;
    dom.calloutSub.textContent = sub || '';
    dom.callout.className = 'callout show ' + (tone || '');
    calloutTimer = duration == null ? 1.8 : duration;
    calloutOn = true;
    document.body.classList.toggle('callout-on', true);
    updateBossArrow();
  }

  function hideCallout() {
    calloutTimer = 0;
    calloutOn = false;
    document.body.classList.remove('callout-on');
    dom.callout.classList.remove('show');
  }

  function toast(text, tone, duration) {
    toastQueue.push({ text, tone: tone || '', dur: duration == null ? 1.7 : duration });
    if (toastQueue.length > 5) toastQueue.shift();
  }

  function updateToastQueue(dt) {
    if (toastT > 0) {
      toastT -= dt;
      if (toastT <= 0) {
        dom.toast.classList.remove('show');
        toastGap = 0.16;
      }
    } else if (toastGap > 0) {
      toastGap -= dt;
    } else if (toastQueue.length) {
      const n = toastQueue.shift();
      dom.toast.textContent = n.text;
      dom.toast.className = 'toast show ' + n.tone;
      toastT = n.dur;
    }
  }

  function menuToast(text, tone) {
    menuToastQueue.push({ text, tone: tone || '', dur: 1.7 });
    if (menuToastQueue.length > 3) menuToastQueue.shift();
  }

  function updateMenuToast(dt) {
    if (gameState !== 'menu') {
      dom.menuToast.classList.remove('show');
      menuToastT = 0;
      menuToastGap = 0;
      return;
    }
    if (menuToastT > 0) {
      menuToastT -= dt;
      if (menuToastT <= 0) {
        dom.menuToast.classList.remove('show');
        menuToastGap = 0.16;
      }
    } else if (menuToastGap > 0) {
      menuToastGap -= dt;
    } else if (menuToastQueue.length) {
      const n = menuToastQueue.shift();
      dom.menuToast.textContent = n.text;
      dom.menuToast.className = 'menu-toast show ' + n.tone;
      menuToastT = n.dur;
    }
  }

  /* =========================================================
     FX / PARTICLES
     ========================================================= */
  function addParticle(p) {
    if (particles.length > 620) particles.splice(0, 50);
    p.life = p.life == null ? 0.5 : p.life;
    p.maxLife = p.maxLife == null ? p.life : p.maxLife;
    p.vx = p.vx || 0;
    p.vy = p.vy || 0;
    p.size = p.size == null ? 3 : p.size;
    p.type = p.type || 'dot';
    p.color = p.color || '243,231,205';
    p.drag = p.drag == null ? 2.4 : p.drag;
    p.grav = p.grav || 0;
    p.rot = p.rot || 0;
    p.vr = p.vr || 0;
    p.grow = p.grow || 0;
    p.lw = p.lw || 3;
    p.alpha = p.alpha == null ? 1 : p.alpha;
    particles.push(p);
    return p;
  }

  function spawnRing(x, y, radius, color, lw, life, grow, alpha) {
    addParticle({ x, y, type: 'ring', size: radius, color, lw, life, maxLife: life, grow: grow || 0, drag: 0, alpha: alpha == null ? 1 : alpha });
  }

  function spawnText(x, y, text, color, size, fontKind) {
    addParticle({ x, y, type: 'text', text, color: color || '255,224,150', size: size || 24, font: fontKind || 'display', vx: rand(-14, 14), vy: -56, life: 0.82, drag: 3.0 });
  }

  function spawnBurst(x, y, count, opts) {
    const o = opts || {};
    const colors = o.colors || ['255,224,150', '243,231,205', '255,140,90'];
    const spMin = o.spMin == null ? 60 : o.spMin;
    const spMax = o.spMax == null ? 280 : o.spMax;
    for (let i = 0; i < count; i++) {
      const a = o.dir != null ? o.dir + rand(-(o.spread || 0.7), o.spread || 0.7) : rand(TAU);
      const sp = rand(spMin, spMax);
      addParticle({
        x: x + rand(-3, 3), y: y + rand(-3, 3), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: rand(o.lifeMin == null ? 0.22 : o.lifeMin, o.lifeMax == null ? 0.55 : o.lifeMax),
        size: rand(o.sizeMin || 1.4, o.sizeMax || 3.4), color: colors[(Math.random() * colors.length) | 0],
        type: o.type || (Math.random() < 0.45 ? 'spark' : 'dot'), drag: o.drag == null ? 2.8 : o.drag, grav: o.grav || 0,
      });
    }
  }

  function spawnDust(x, y, count, color) {
    for (let i = 0; i < count; i++) {
      const a = rand(TAU);
      const sp = rand(20, 90);
      addParticle({ x: x + rand(-8, 8), y: y + rand(-4, 4), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.5 - 10, life: rand(0.28, 0.55), size: rand(4, 9), color: color || '130,160,160', type: 'dot', drag: 3.5 });
    }
  }

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      const drag = Math.exp(-p.drag * dt);
      p.vx *= drag;
      p.vy = p.vy * drag + p.grav * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
    }
  }

  function schedule(delay, fn) {
    timeouts.push({ t: Math.max(0, delay), fn });
  }

  function updateTimeouts(dt) {
    if (!timeouts.length) return;
    const due = [];
    for (let i = timeouts.length - 1; i >= 0; i--) {
      timeouts[i].t -= dt;
      if (timeouts[i].t <= 0) {
        due.push(timeouts[i]);
        timeouts.splice(i, 1);
      }
    }
    due.sort((a, b) => a.t - b.t);
    for (const q of due) {
      if (gameState === 'playing') q.fn();
    }
  }

  function clearEnemyProjectiles() {
    ebullets.length = 0;
    hazards.length = 0;
    timeouts.length = 0;
  }

  /* =========================================================
     GROUND
     ========================================================= */
  function hazardStrip(g, x, y, w, h, rgb, alpha) {
    g.save();
    g.beginPath(); g.rect(x, y, w, h); g.clip();
    g.fillStyle = `rgba(${rgb},${alpha})`;
    g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(6,16,20,.82)';
    const step = 18;
    for (let i = -h - step; i < w + h + step; i += step) {
      g.beginPath();
      g.moveTo(x + i, y + h); g.lineTo(x + i + step * 0.5, y + h);
      g.lineTo(x + i + step * 0.5 + h, y); g.lineTo(x + i + h, y);
      g.closePath(); g.fill();
    }
    g.restore();
  }

  function buildGround(th) {
    const cv = document.createElement('canvas');
    cv.width = WORLD.W; cv.height = WORLD.H;
    const g = cv.getContext('2d');
    const p = th.prop;

    g.fillStyle = '#050c10';
    g.fillRect(0, 0, WORLD.W, WORLD.H);

    g.save();
    rr(g, 30, 30, WORLD.W - 60, WORLD.H - 60, 28);
    g.clip();
    const base = g.createLinearGradient(0, 0, WORLD.W, WORLD.H);
    base.addColorStop(0, th.bg1);
    base.addColorStop(0.5, th.floor);
    base.addColorStop(1, th.bg2);
    g.fillStyle = base;
    g.fillRect(0, 0, WORLD.W, WORLD.H);

    // ambient colour pools
    const pools = [
      [350, 320, 560, `rgba(${th.hotRgb},.11)`],
      [1230, 300, 560, `rgba(${th.coolRgb},.08)`],
      [1200, 760, 540, `rgba(${th.accentRgb},.10)`],
      [600, 780, 500, `rgba(${th.coolRgb},.06)`],
      [800, 500, 520, `rgba(${th.accentRgb},.05)`],
    ];
    for (const q of pools) {
      const rg = g.createRadialGradient(q[0], q[1], 0, q[0], q[1], q[2]);
      rg.addColorStop(0, q[3]);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg;
      g.fillRect(q[0] - q[2], q[1] - q[2], q[2] * 2, q[2] * 2);
    }

    drawPattern(g, th, p);

    // speckles / paper bits
    for (let i = 0; i < 1300; i++) {
      const x = rand(34, WORLD.W - 34), y = rand(34, WORLD.H - 34);
      const kind = Math.random(), size = rand(0.7, 2.3);
      if (kind < 0.42) g.fillStyle = `rgba(0,0,0,${rand(0.07, 0.17)})`;
      else if (kind < 0.76) g.fillStyle = `rgba(243,231,205,${rand(0.025, 0.06)})`;
      else if (kind < 0.92) g.fillStyle = `rgba(${th.accentRgb},${rand(0.05, 0.12)})`;
      else g.fillStyle = `rgba(${th.hotRgb},${rand(0.05, 0.11)})`;
      g.fillRect(x, y, size, size);
    }

    // big faded floor glyph
    g.save();
    g.globalAlpha = 0.055;
    g.fillStyle = th.accent;
    g.font = fontD(430);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(th.glyph, 800, 520);
    g.restore();
    g.restore();

    // boundary wall
    g.lineJoin = 'round';
    g.strokeStyle = '#061014';
    g.lineWidth = 46;
    rr(g, 30, 30, WORLD.W - 60, WORLD.H - 60, 28);
    g.stroke();
    g.strokeStyle = 'rgba(243,231,205,.2)';
    g.lineWidth = 3;
    rr(g, 52, 52, WORLD.W - 104, WORLD.H - 104, 20);
    g.stroke();
    g.strokeStyle = `rgba(${th.accentRgb},.42)`;
    g.lineWidth = 2;
    rr(g, 57, 57, WORLD.W - 114, WORLD.H - 114, 17);
    g.stroke();
    hazardStrip(g, 235, 27, 150, 13, th.accentRgb, .45);
    hazardStrip(g, 1150, 27, 150, 13, th.accentRgb, .45);
    hazardStrip(g, 235, WORLD.H - 40, 150, 13, th.accentRgb, .45);
    hazardStrip(g, 1150, WORLD.H - 40, 150, 13, th.accentRgb, .45);
    hazardStrip(g, 27, 410, 13, 160, th.hotRgb, .42);
    hazardStrip(g, WORLD.W - 40, 410, 13, 160, th.hotRgb, .42);

    groundCanvas = cv;
  }

  function drawPattern(g, th, p) {
    const pat = th.pattern;
    if (pat === 'roof') {
      const tile = 84;
      g.strokeStyle = 'rgba(176,232,226,.05)';
      g.lineWidth = 1.4;
      for (let x = 30; x <= WORLD.W - 30; x += tile) { g.beginPath(); g.moveTo(x, 30); g.lineTo(x, WORLD.H - 30); g.stroke(); }
      for (let y = 30; y <= WORLD.H - 30; y += tile) { g.beginPath(); g.moveTo(30, y); g.lineTo(WORLD.W - 30, y); g.stroke(); }
      g.strokeStyle = 'rgba(176,232,226,.075)';
      g.lineWidth = 2;
      for (let x = 30; x <= WORLD.W - 30; x += tile * 2) { g.beginPath(); g.moveTo(x, 30); g.lineTo(x, WORLD.H - 30); g.stroke(); }
      for (let y = 30; y <= WORLD.H - 30; y += tile * 2) { g.beginPath(); g.moveTo(30, y); g.lineTo(WORLD.W - 30, y); g.stroke(); }
      const puddles = [[620, 640, 170, 48, -0.16], [1010, 400, 142, 40, 0.24], [300, 560, 120, 34, -0.1], [1300, 830, 118, 32, 0.12], [900, 270, 128, 34, 0.04], [680, 888, 102, 26, -0.06]];
      for (const q of puddles) drawPuddle(g, q, th);
      g.save();
      g.strokeStyle = `rgba(${th.accentRgb},.11)`;
      g.lineWidth = 9; g.lineCap = 'round'; g.lineJoin = 'round';
      for (let i = 0; i < 3; i++) {
        const bx = 250 + i * 58, by = 600;
        g.beginPath(); g.moveTo(bx, by - 26); g.lineTo(bx + 30, by); g.lineTo(bx, by + 26); g.stroke();
      }
      g.restore();
    } else if (pat === 'planks') {
      const water = g.createLinearGradient(0, 0, WORLD.W, 0);
      water.addColorStop(0, '#0c4750'); water.addColorStop(0.5, '#0a3a44'); water.addColorStop(1, '#0c4750');
      g.fillStyle = water;
      g.fillRect(0, 0, WORLD.W, WORLD.H);
      // central wooden boardwalk
      const wx = 150, wy = 74, ww = WORLD.W - 300, wh = WORLD.H - 148;
      g.fillStyle = 'rgba(0,0,0,.35)';
      g.fillRect(wx - 10, wy - 8, ww + 24, wh + 24);
      const boardCols = ['#4d3726', '#553c29', '#483222', '#5a402c'];
      const bh = 58;
      for (let y = wy, i = 0; y < wy + wh; y += bh, i++) {
        g.fillStyle = boardCols[i % 4];
        g.fillRect(wx, y, ww, Math.min(bh, wy + wh - y));
        g.fillStyle = 'rgba(8,16,18,.5)';
        g.fillRect(wx, y, ww, 2.5);
        g.fillStyle = 'rgba(255,225,180,.06)';
        g.fillRect(wx, y + 3, ww, 1.5);
        for (let x = wx + 120 + (i % 2) * 70; x < wx + ww; x += 310) {
          g.fillStyle = 'rgba(8,16,18,.55)';
          g.fillRect(x, y + 2, 2.5, bh);
          g.fillStyle = 'rgba(255,225,180,.16)';
          g.beginPath(); g.arc(x + 16, y + 15, 2.2, 0, TAU); g.arc(x + 16, y + bh - 15, 2.2, 0, TAU); g.fill();
        }
      }
      g.strokeStyle = 'rgba(255,225,180,.22)';
      g.lineWidth = 4;
      g.strokeRect(wx, wy, ww, wh);
      // waves and foam on the water strips
      for (let side = 0; side < 2; side++) {
        const x0 = side === 0 ? 52 : WORLD.W - 104;
        g.save();
        g.strokeStyle = 'rgba(160,240,235,.22)';
        g.lineWidth = 2.5;
        for (let y = 100; y < WORLD.H - 80; y += 74) {
          g.beginPath();
          g.moveTo(x0 + 4, y);
          g.bezierCurveTo(x0 + 14, y - 10, x0 + 24, y - 10, x0 + 34, y);
          g.bezierCurveTo(x0 + 40, y + 6, x0 + 46, y + 6, x0 + 48, y);
          g.stroke();
        }
        g.restore();
      }
      // shells / buoys
      for (const q of [[880, 880], [700, 140], [1400, 760], [230, 250]]) {
        g.save();
        g.strokeStyle = 'rgba(255,225,180,.25)'; g.lineWidth = 2;
        g.beginPath(); g.arc(q[0], q[1], 12, 0, TAU); g.stroke();
        g.beginPath(); g.arc(q[0], q[1], 6, 0, TAU); g.stroke();
        g.restore();
      }
    } else if (pat === 'disco') {
      // checkered glossy dance floor
      const ts = 100;
      for (let y = 30, row = 0; y < 970; y += ts, row++) {
        for (let x = 30, col = 0; x < 1570; x += ts, col++) {
          g.fillStyle = (row + col) % 2 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.14)';
          g.fillRect(x, y, ts, ts);
        }
      }
      g.strokeStyle = 'rgba(56,232,255,.09)';
      g.lineWidth = 2;
      for (let x = 30; x <= 1570; x += ts) { g.beginPath(); g.moveTo(x, 30); g.lineTo(x, 970); g.stroke(); }
      for (let y = 30; y <= 970; y += ts) { g.beginPath(); g.moveTo(30, y); g.lineTo(1570, y); g.stroke(); }
      g.save();
      g.translate(800, 500);
      for (const r of [330, 280, 230]) {
        g.strokeStyle = r === 280 ? 'rgba(255,79,163,.16)' : 'rgba(56,232,255,.12)';
        g.lineWidth = r === 280 ? 10 : 3;
        g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke();
      }
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        g.fillStyle = i % 2 ? 'rgba(255,79,163,.32)' : 'rgba(56,232,255,.28)';
        g.beginPath(); g.arc(Math.cos(a) * 280, Math.sin(a) * 280, 13, 0, TAU); g.fill();
      }
      // light beams in the corners
      for (const q of [[240, 220], [1360, 220], [240, 780], [1360, 780]]) {
        const rg = g.createRadialGradient(q[0], q[1], 0, q[0], q[1], 230);
        rg.addColorStop(0, 'rgba(255,79,163,.18)'); rg.addColorStop(1, 'rgba(255,79,163,0)');
        g.fillStyle = rg; g.beginPath(); g.arc(q[0], q[1], 230, 0, TAU); g.fill();
      }
      g.restore();
      for (let i = 0; i < 80; i++) {
        const x = rand(60, 1540), y = rand(60, 940);
        g.fillStyle = Math.random() < 0.5 ? 'rgba(255,79,163,.22)' : 'rgba(56,232,255,.2)';
        g.fillRect(x, y, rand(2, 5), rand(2, 5));
      }
    } else if (pat === 'wood') {
      const bh = 56;
      const cols = ['#3a2518', '#432b1b', '#352116', '#472e1d'];
      for (let y = 30, i = 0; y < 970; y += bh, i++) {
        g.fillStyle = cols[i % 4];
        g.fillRect(30, y, 1540, bh);
        g.fillStyle = 'rgba(10,6,4,.5)';
        g.fillRect(30, y, 1540, 2.5);
        g.fillStyle = 'rgba(255,220,170,.05)';
        g.fillRect(30, y + 3, 1540, 1.5);
        for (let x = 120 + (i % 3) * 130; x < 1570; x += 380) {
          g.fillStyle = 'rgba(10,6,4,.55)'; g.fillRect(x, y + 2, 2.5, bh);
          g.beginPath(); g.ellipse(x + 30, y + bh * 0.5, 5, 2.5, 0.2, 0, TAU); g.fillStyle = 'rgba(18,10,6,.35)'; g.fill();
        }
      }
      // central rug
      g.save();
      g.translate(800, 520);
      g.fillStyle = 'rgba(229,107,111,.08)';
      g.beginPath(); g.ellipse(0, 0, 360, 230, 0, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(255,207,138,.18)'; g.lineWidth = 8; g.setLineDash([24, 16]);
      g.beginPath(); g.ellipse(0, 0, 330, 205, 0, 0, TAU); g.stroke();
      g.setLineDash([]);
      g.strokeStyle = 'rgba(229,107,111,.24)'; g.lineWidth = 4;
      g.beginPath(); g.ellipse(0, 0, 270, 165, 0, 0, TAU); g.stroke();
      g.restore();
      // paw prints
      for (let i = 0; i < 14; i++) {
        const x = rand(120, 1480), y = rand(110, 900), r = rand(9, 14);
        const a = rand(TAU);
        g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = 'rgba(255,207,138,.10)';
        g.beginPath(); g.ellipse(0, 0, r, r * 0.82, 0, 0, TAU); g.fill();
        for (let k = 0; k < 4; k++) { const aa = -0.9 + k * 0.6; g.beginPath(); g.arc(Math.cos(aa) * r * 1.25, Math.sin(aa) * r * 1.25, r * 0.32, 0, TAU); g.fill(); }
        g.restore();
      }
    } else if (pat === 'hex') {
      const s = 46, h = Math.sqrt(3) * s;
      g.strokeStyle = 'rgba(155,224,236,.075)';
      g.lineWidth = 1.6;
      for (let row = 0; row < 24; row++) {
        for (let col = -1; col < 24; col++) {
          const cx = col * s * 1.5, cy = row * h + (col % 2 ? h / 2 : 0);
          g.beginPath();
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * TAU;
            const px = cx + Math.cos(a) * s, py = cy + Math.sin(a) * s;
            if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
          }
          g.closePath(); g.stroke();
        }
      }
      g.save();
      g.strokeStyle = 'rgba(91,224,230,.16)'; g.lineWidth = 5;
      for (const q of [[420, 500], [800, 500], [1180, 500]]) {
        g.beginPath(); g.arc(q[0], q[1], 160, 0, TAU); g.stroke();
      }
      g.strokeStyle = 'rgba(255,139,77,.2)'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(610, 180); g.lineTo(990, 180); g.moveTo(610, 820); g.lineTo(990, 820); g.stroke();
      g.restore();
      for (const q of [[180, 170], [1420, 170], [180, 830], [1420, 830]]) {
        g.fillStyle = 'rgba(215,235,245,.12)';
        g.beginPath(); g.arc(q[0], q[1], 8, 0, TAU); g.fill();
      }
    } else if (pat === 'tatami') {
      const mw = 306, mh = 216;
      let row = 0;
      for (let y = 34; y < 966; y += mh, row++) {
        for (let x = (row % 2 ? -mw / 2 : 0) + 34; x < 1566; x += mw) {
          g.fillStyle = (row + Math.round(x / mw)) % 2 ? 'rgba(86,62,34,.42)' : 'rgba(64,47,27,.42)';
          g.fillRect(x + 4, y + 4, mw - 8, mh - 8);
          g.strokeStyle = 'rgba(20,12,8,.62)'; g.lineWidth = 4;
          g.strokeRect(x + 4, y + 4, mw - 8, mh - 8);
          g.strokeStyle = 'rgba(225,190,120,.10)'; g.lineWidth = 1.2;
          for (let yy = y + 16; yy < y + mh - 10; yy += 9) { g.beginPath(); g.moveTo(x + 10, yy); g.lineTo(x + mw - 10, yy); g.stroke(); }
        }
      }
      g.save();
      g.translate(800, 500);
      g.strokeStyle = 'rgba(217,70,46,.22)'; g.lineWidth = 10;
      g.beginPath(); g.arc(0, 0, 190, 0, TAU); g.stroke();
      g.strokeStyle = 'rgba(255,227,168,.13)'; g.lineWidth = 3;
      g.beginPath(); g.arc(0, 0, 214, 0, TAU); g.stroke();
      g.fillStyle = 'rgba(217,70,46,.13)';
      g.beginPath(); g.arc(0, 0, 165, 0, TAU); g.fill();
      g.restore();
    } else if (pat === 'clouds') {
      const blobs = [[300, 260, 220], [720, 540, 260], [1260, 700, 230], [1180, 260, 180], [430, 760, 190], [960, 160, 170]];
      for (const q of blobs) {
        for (let k = 0; k < 6; k++) {
          const bx = q[0] + rand(-q[2] * 0.55, q[2] * 0.55), by = q[1] + rand(-q[2] * 0.26, q[2] * 0.26), r = q[2] * rand(0.24, 0.42);
          const rg = g.createRadialGradient(bx, by, 0, bx, by, r);
          rg.addColorStop(0, 'rgba(150,170,255,.085)'); rg.addColorStop(1, 'rgba(150,170,255,0)');
          g.fillStyle = rg; g.beginPath(); g.arc(bx, by, r, 0, TAU); g.fill();
        }
      }
      g.save();
      g.strokeStyle = 'rgba(255,216,138,.16)'; g.lineWidth = 3; g.setLineDash([10, 16]);
      g.beginPath(); g.arc(800, 500, 300, 0, TAU); g.stroke();
      g.beginPath(); g.arc(800, 500, 230, 0, TAU); g.stroke();
      g.setLineDash([]);
      g.restore();
      for (let i = 0; i < 90; i++) {
        const x = rand(70, 1530), y = rand(70, 930), r = rand(1.2, 3.2);
        g.fillStyle = `rgba(255,230,170,${rand(0.15, 0.5)})`;
        g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
      }
    } else if (pat === 'star') {
      g.strokeStyle = 'rgba(103,232,255,.075)';
      g.lineWidth = 1.6;
      for (let x = 30; x <= 1570; x += 105) { g.beginPath(); g.moveTo(x, 30); g.lineTo(x, 970); g.stroke(); }
      for (let y = 30; y <= 970; y += 105) { g.beginPath(); g.moveTo(30, y); g.lineTo(1570, y); g.stroke(); }
      // deck panel seams with cut corners
      g.strokeStyle = 'rgba(255,211,110,.12)'; g.lineWidth = 3;
      for (const q of [[30, 30, 770, 470], [800, 30, 770, 470], [30, 500, 770, 470], [800, 500, 770, 470]]) g.strokeRect(q[0], q[1], q[2], q[3]);
      g.save();
      g.translate(800, 500);
      for (const r of [330, 250, 170]) {
        g.strokeStyle = r === 250 ? 'rgba(255,95,162,.16)' : 'rgba(103,232,255,.16)';
        g.lineWidth = r === 250 ? 8 : 2.5;
        g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke();
      }
      g.strokeStyle = 'rgba(255,211,110,.2)'; g.lineWidth = 6; g.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        const a = i * (TAU / 4) + 0.78;
        g.beginPath(); g.moveTo(Math.cos(a) * 90, Math.sin(a) * 90); g.lineTo(Math.cos(a) * 135, Math.sin(a) * 135); g.stroke();
      }
      g.restore();
      for (let i = 0; i < 130; i++) {
        g.fillStyle = `rgba(200,235,255,${rand(0.12, 0.5)})`;
        g.fillRect(rand(60, 1540), rand(60, 940), rand(1, 2.4), rand(1, 2.4));
      }
    } else if (pat === 'dream') {
      // soft starry carpet
      g.fillStyle = 'rgba(183,153,255,.035)';
      for (let y = 30; y < 970; y += 120) {
        for (let x = 30 + ((Math.round(y / 120) % 2) * 60); x < 1570; x += 120) g.fillRect(x, y, 1.5, 118);
      }
      g.save();
      g.translate(800, 510);
      const rg = g.createRadialGradient(0, 0, 40, 0, 0, 470);
      rg.addColorStop(0, 'rgba(183,153,255,.13)'); rg.addColorStop(0.7, 'rgba(183,153,255,.055)'); rg.addColorStop(1, 'rgba(183,153,255,0)');
      g.fillStyle = rg; g.beginPath(); g.arc(0, 0, 470, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(255,230,163,.18)'; g.lineWidth = 4; g.setLineDash([4, 14]);
      g.beginPath(); g.arc(0, 0, 390, 0, TAU); g.stroke();
      g.setLineDash([]);
      g.restore();
      // stars and moons
      for (let i = 0; i < 26; i++) {
        const x = rand(80, 1520), y = rand(80, 920), r = rand(5, 11), a = rand(TAU);
        g.fillStyle = i % 3 === 0 ? 'rgba(255,230,163,.2)' : 'rgba(183,153,255,.2)';
        if (i % 4 === 0) {
          g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
          g.fillStyle = th.floor; g.beginPath(); g.arc(x + r * 0.45, y - r * 0.3, r * 0.86, 0, TAU); g.fill();
        } else {
          starPath(g, x, y, r, r * 0.42, 5, a); g.fill();
        }
      }
    } else if (pat === 'tide') {
      // caustic ripples
      for (let row = 0; row < 8; row++) {
        g.save();
        g.strokeStyle = `rgba(124,245,255,${0.06 + (row % 2) * 0.025})`;
        g.lineWidth = 2.2;
        for (let x = 40; x < 1600; x += 118) {
          const y = 110 + row * 112 + Math.sin(x * 0.013 + row) * 26;
          g.beginPath();
          g.moveTo(x, y);
          g.bezierCurveTo(x + 26, y - 18, x + 48, y - 18, x + 72, y);
          g.bezierCurveTo(x + 84, y + 9, x + 98, y + 9, x + 108, y);
          g.stroke();
        }
        g.restore();
      }
      // tide pools
      for (const q of [[360, 640, 150, 48], [1240, 320, 138, 42], [1040, 760, 126, 40], [580, 250, 116, 36]]) {
        g.save();
        g.translate(q[0], q[1]);
        const rg = g.createRadialGradient(0, 0, 4, 0, 0, q[2]);
        rg.addColorStop(0, 'rgba(124,245,255,.16)'); rg.addColorStop(0.7, 'rgba(50,150,190,.09)'); rg.addColorStop(1, 'rgba(20,80,110,0)');
        g.fillStyle = rg; g.beginPath(); g.ellipse(0, 0, q[2], q[3], 0, 0, TAU); g.fill();
        g.strokeStyle = 'rgba(124,245,255,.2)'; g.lineWidth = 2.5;
        g.beginPath(); g.ellipse(0, 0, q[2] * 0.74, q[3] * 0.7, 0, -2.5, -1.2); g.stroke();
        g.restore();
      }
      // pearls and bubbles
      for (let i = 0; i < 34; i++) {
        const x = rand(70, 1530), y = rand(70, 930), r = rand(1.6, 4);
        g.strokeStyle = `rgba(190,250,255,${rand(0.14, 0.34)})`; g.lineWidth = 1.6;
        g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke();
      }
      // central altar ring
      g.save();
      g.translate(800, 505);
      g.strokeStyle = 'rgba(255,214,120,.2)'; g.lineWidth = 6;
      g.beginPath(); g.arc(0, 0, 280, 0, TAU); g.stroke();
      g.strokeStyle = 'rgba(124,245,255,.22)'; g.lineWidth = 3; g.setLineDash([16, 14]);
      g.beginPath(); g.arc(0, 0, 250, 0, TAU); g.stroke();
      g.setLineDash([]);
      g.restore();
    }
  }

  function drawPuddle(g, q, th) {
    g.save();
    g.translate(q[0], q[1]);
    g.rotate(q[4]);
    g.scale(1, q[3] / q[2]);
    const rg = g.createRadialGradient(-q[2] * 0.15, -q[3] * 0.1, 2, 0, 0, q[2]);
    rg.addColorStop(0, `rgba(${th.coolRgb},.2)`);
    rg.addColorStop(0.55, 'rgba(28,80,90,.12)');
    rg.addColorStop(1, 'rgba(20,60,70,0)');
    g.fillStyle = rg;
    g.beginPath(); g.arc(0, 0, q[2], 0, TAU); g.fill();
    g.strokeStyle = 'rgba(200,245,240,.14)';
    g.lineWidth = 3;
    g.beginPath(); g.arc(0, 0, q[2] * 0.74, -2.6, -1.4); g.stroke();
    g.restore();
  }

  /* =========================================================
     GLOWS / PROPS
     ========================================================= */
  function drawGlow(g, x, y, r, rgb, alpha) {
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, `rgba(${rgb},${alpha})`);
    grd.addColorStop(0.42, `rgba(${rgb},${alpha * 0.42})`);
    grd.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = grd;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  }

  function drawPostOrb(g, q, t, th) {
    const rgb = q.side === 0 ? th.accentRgb : th.hotRgb;
    const col = q.side === 0 ? th.accent : th.hot;
    const pulse = 0.85 + 0.15 * Math.sin(t * 2.6 + q.x * 0.03);
    g.save();
    g.fillStyle = '#071418';
    g.beginPath(); g.arc(q.x, q.y, 16, 0, TAU); g.fill();
    g.strokeStyle = `rgba(${rgb},.5)`;
    g.lineWidth = 2.5;
    g.beginPath(); g.arc(q.x, q.y, 16, 0, TAU); g.stroke();
    const rg = g.createRadialGradient(q.x - 3, q.y - 4, 1, q.x, q.y, 12);
    rg.addColorStop(0, '#fff6d8'); rg.addColorStop(0.5, col); rg.addColorStop(1, `rgba(${rgb},.7)`);
    g.fillStyle = rg;
    g.beginPath(); g.arc(q.x, q.y, 11 * pulse, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(20,12,8,.65)'; g.lineWidth = 2;
    g.beginPath(); g.arc(q.x, q.y, 11 * pulse, 0, TAU); g.stroke();
    g.restore();
  }

  function drawPillar(g, o, t, th) {
    const p = th.prop, r = o.r;
    g.save();
    g.fillStyle = 'rgba(0,0,0,.42)';
    g.beginPath(); g.ellipse(o.x + 11, o.y + 16, r * 0.96, r * 0.52, 0, 0, TAU); g.fill();
    g.fillStyle = 'rgba(0,0,0,.4)';
    g.beginPath(); g.ellipse(o.x, o.y + 8, r * 0.92, r * 0.5, 0, 0, TAU); g.fill();
    const rg = g.createRadialGradient(o.x - r * 0.34, o.y - r * 0.38, r * 0.1, o.x, o.y - 8, r * 1.08);
    rg.addColorStop(0, p.pillar);
    rg.addColorStop(0.68, p.pillar);
    rg.addColorStop(1, p.pillarDark);
    g.fillStyle = rg;
    g.beginPath(); g.ellipse(o.x, o.y - 8, r * 0.9, r * 0.78, 0, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(8,16,20,.65)'; g.lineWidth = 4;
    g.beginPath(); g.ellipse(o.x, o.y - 8, r * 0.9, r * 0.78, 0, 0, TAU); g.stroke();
    g.strokeStyle = `rgba(${th.accentRgb},.55)`; g.lineWidth = 3;
    g.beginPath(); g.ellipse(o.x, o.y - 8, r * 0.7, r * 0.58, 0, 0, TAU); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = 2;
    g.beginPath(); g.ellipse(o.x - r * 0.12, o.y - 13, r * 0.46, r * 0.35, 0, Math.PI * 0.9, Math.PI * 1.7); g.stroke();
    g.fillStyle = `rgba(255,246,225,.88)`;
    g.font = fontD(Math.round(r * 0.66));
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.save();
    g.translate(o.x, o.y - 8);
    g.rotate(Math.sin(t * 0.7 + o.x) * 0.03);
    g.fillText(th.glyph, 0, 3);
    g.restore();
    g.restore();
  }

  function drawCrateProp(g, o, t, th) {
    const p = th.prop, r = o.r, s = r * 1.56;
    g.save();
    g.translate(o.x, o.y + 2);
    g.rotate(((o.x + o.y) % 2 ? -1 : 1) * 0.09);
    g.fillStyle = 'rgba(0,0,0,.42)';
    g.fillRect(-s / 2 + 9, -s / 2 + 12, s, s);
    g.fillStyle = p.crateDark;
    g.fillRect(-s / 2, -s / 2, s, s);
    g.strokeStyle = 'rgba(8,14,16,.9)'; g.lineWidth = 4;
    g.strokeRect(-s / 2, -s / 2, s, s);
    g.fillStyle = p.crate;
    for (let i = 0; i < 4; i++) g.fillRect(-s / 2 + 5, -s / 2 + 5 + i * ((s - 10) / 4), s - 10, (s - 10) / 4 - 3);
    g.strokeStyle = 'rgba(20,12,8,.45)'; g.lineWidth = 2.2;
    for (let i = 1; i < 4; i++) {
      const yy = -s / 2 + (s * i) / 4;
      g.beginPath(); g.moveTo(-s / 2 + 5, yy); g.lineTo(s / 2 - 5, yy); g.stroke();
    }
    g.strokeStyle = 'rgba(20,12,8,.6)'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(-s / 2 + 6, -s / 2 + 6); g.lineTo(s / 2 - 6, s / 2 - 6); g.moveTo(s / 2 - 6, -s / 2 + 6); g.lineTo(-s / 2 + 6, s / 2 - 6); g.stroke();
    g.fillStyle = 'rgba(255,235,200,.08)'; g.fillRect(-s / 2 + 6, -s / 2 + 6, s - 12, 12);
    g.fillStyle = 'rgba(255,246,225,.72)';
    g.font = fontD(Math.round(s * 0.3));
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.save(); g.translate(s * 0.14, s * 0.18); g.rotate(-0.05); g.fillText(p.tag, 0, 0); g.restore();
    g.restore();
  }

  function drawLampProp(g, o, t, th) {
    const p = th.prop, r = o.r;
    const pulse = 0.9 + 0.1 * Math.sin(t * 2.8 + o.x * 0.02);
    g.save();
    g.fillStyle = 'rgba(0,0,0,.42)';
    g.beginPath(); g.ellipse(o.x + 7, o.y + 14, r * 0.9, r * 0.48, 0, 0, TAU); g.fill();
    // base
    const bg = g.createRadialGradient(o.x - r * 0.2, o.y - r * 0.2, 2, o.x, o.y, r);
    bg.addColorStop(0, p.pillar); bg.addColorStop(1, p.pillarDark);
    g.fillStyle = bg;
    g.beginPath(); g.arc(o.x, o.y, r * 0.82, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(8,16,20,.72)'; g.lineWidth = 4;
    g.beginPath(); g.arc(o.x, o.y, r * 0.82, 0, TAU); g.stroke();
    g.strokeStyle = `rgba(${th.accentRgb},.45)`; g.lineWidth = 2.5;
    g.beginPath(); g.arc(o.x, o.y, r * 0.66, 0, TAU); g.stroke();
    // glowing lantern
    const rr2 = r * 0.58 * pulse;
    const lg = g.createRadialGradient(o.x - r * 0.2, o.y - r * 0.24, 2, o.x, o.y, rr2);
    lg.addColorStop(0, '#fff8dc'); lg.addColorStop(0.35, p.lamp); lg.addColorStop(1, p.lampDark);
    g.fillStyle = lg;
    g.beginPath(); g.arc(o.x, o.y, rr2, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(20,12,8,.75)'; g.lineWidth = 3;
    g.beginPath(); g.arc(o.x, o.y, rr2, 0, TAU); g.stroke();
    g.strokeStyle = 'rgba(100,40,20,.35)'; g.lineWidth = 1.6;
    for (const k of [-0.5, 0, 0.5]) {
      g.beginPath(); g.ellipse(o.x + k * rr2, o.y, rr2 * (0.62 - Math.abs(k) * 0.35), rr2, 0, 0, TAU); g.stroke();
    }
    g.fillStyle = 'rgba(255,255,230,.75)';
    g.beginPath(); g.arc(o.x - rr2 * 0.25, o.y - rr2 * 0.28, rr2 * 0.16, 0, TAU); g.fill();
    g.restore();
  }

  function drawTableProp(g, o, t, th) {
    const p = th.prop, r = o.r;
    const cx = o.x, cy = o.y - 8;
    g.save();
    g.fillStyle = 'rgba(0,0,0,.42)';
    g.beginPath(); g.ellipse(cx + 10, o.y + 16, r * 1.02, r * 0.52, 0, 0, TAU); g.fill();
    g.save();
    g.translate(cx, cy);
    g.scale(1, 0.84);
    const wedges = 10, wedge = TAU / wedges;
    for (let i = 0; i < wedges; i++) {
      g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r * 0.94, i * wedge, (i + 1) * wedge); g.closePath();
      g.fillStyle = i % 2 ? p.tableAlt : p.table;
      g.fill();
    }
    g.strokeStyle = 'rgba(8,16,20,.35)'; g.lineWidth = 1.6;
    for (let i = 0; i < wedges; i++) { g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(i * wedge) * r * 0.94, Math.sin(i * wedge) * r * 0.94); g.stroke(); }
    const hl = g.createLinearGradient(-r, -r, r * 0.4, r * 0.5);
    hl.addColorStop(0, 'rgba(255,255,255,.22)'); hl.addColorStop(0.5, 'rgba(255,255,255,.02)'); hl.addColorStop(1, 'rgba(0,0,0,.2)');
    g.fillStyle = hl; g.beginPath(); g.arc(0, 0, r * 0.94, 0, TAU); g.fill();
    g.fillStyle = p.tableAlt;
    g.strokeStyle = 'rgba(8,16,20,.8)'; g.lineWidth = 3.5;
    g.beginPath(); g.arc(0, 0, r * 0.26, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = p.table;
    g.beginPath(); g.arc(0, 0, r * 0.1, 0, TAU); g.fill();
    g.restore();
    g.strokeStyle = 'rgba(8,16,20,.72)'; g.lineWidth = 4;
    g.beginPath(); g.ellipse(cx, cy, r * 0.94, r * 0.79, 0, 0, TAU); g.stroke();
    g.fillStyle = 'rgba(255,246,225,.92)';
    g.font = fontD(Math.round(r * 0.48));
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.save(); g.translate(cx, o.y + r * 0.3); g.rotate(Math.sin(t * 1.2 + o.x) * 0.04);
    g.fillText(p.tag, 0, 0);
    g.restore();
    g.restore();
  }

  function drawObstacle(g, o, t) {
    if (o.type === 'pillar') drawPillar(g, o, t, theme);
    else if (o.type === 'crate') drawCrateProp(g, o, t, theme);
    else if (o.type === 'lamp') drawLampProp(g, o, t, theme);
    else drawTableProp(g, o, t, theme);
  }

  function drawWorldGlows(g, t) {
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (const o of obstacles) {
      if (o.type === 'lamp') drawGlow(g, o.x, o.y, o.r * 3.9, theme.accentRgb, 0.3 + 0.06 * Math.sin(t * 2.4 + o.x * 0.01));
      else if (o.type === 'pillar') drawGlow(g, o.x, o.y - 8, o.r * 2.5, theme.accentRgb, 0.1 + 0.02 * Math.sin(t * 1.6 + o.x));
      else if (o.type === 'table') drawGlow(g, o.x, o.y - 10, o.r * 2.8, theme.hotRgb, 0.14 + 0.03 * Math.sin(t * 1.8 + o.y));
      else drawGlow(g, o.x, o.y, o.r * 2.3, theme.coolRgb, 0.07);
    }
    for (const q of POSTS) {
      drawGlow(g, q.x, q.y, 150, q.side === 0 ? theme.accentRgb : theme.hotRgb, 0.22 + 0.05 * Math.sin(t * 2.3 + q.x * 0.02));
    }
    if (gameState !== 'menu') {
      if (player && !player.dead) drawGlow(g, player.x, player.y, 92, player.rapid > 0 ? '255,170,85' : '55,199,179', 0.12 + 0.04 * Math.sin(t * 4));
      for (const pk of pickups) drawGlow(g, pk.x, pk.y - 10, 72, pk.type === 'heal' ? '55,199,179' : '255,120,68', 0.27 + 0.08 * Math.sin(t * 4 + pk.seed));
      if (boss && boss.state !== 'dead') {
        const c = bossHitCenter(boss);
        let rgb = theme.hotRgb, alpha = 0.25 + 0.05 * Math.sin(t * 4.2), rad = 185;
        if (boss.state === 'stunned') { rgb = '255,205,100'; alpha = 0.2; rad = 150; }
        else if (boss.state === 'spiral' || boss.state === 'cast') { rgb = theme.accentRgb; alpha = 0.28 + 0.08 * Math.sin(t * 16); rad = 200; }
        else if (boss.state === 'windDash' || boss.state === 'dash' || boss.state === 'slamWind') { rgb = '255,96,64'; alpha = 0.3 + 0.08 * Math.sin(t * 20); rad = 215; }
        drawGlow(g, c.x, c.y, rad, rgb, alpha);
      }
      for (const m of mobs) {
        if (m.spawnT > 0) continue;
        drawGlow(g, m.x, m.y - 10, m.w * 0.9 + 20, m.color, 0.1);
      }
    }
    g.restore();
  }

  /* =========================================================
     ENTITY SPRITES + HIT SHAPES
     ========================================================= */
  function mobSprite(key) {
    const def = MOBS[key];
    const img = IMG[def.sprite] || null;
    const fit = fitSprite(img, def.size * 1.16, def.size);
    return { img, w: fit.w, h: fit.h };
  }

  function bossHitCenter(b) {
    return { x: b.x, y: b.y + 16 - b.h * 0.48 };
  }

  function bossHitShape(b) {
    const c = bossHitCenter(b);
    return { x: c.x, y: c.y, rx: b.w * 0.37, ry: b.h * 0.43 };
  }

  function bossOrigin(b) {
    return { x: b.x, y: b.y + 14 - b.h * 0.45 };
  }

  function bossAimAngle(b) {
    const o = bossOrigin(b);
    return Math.atan2(player.y - o.y, player.x - o.x);
  }

  function bossSpriteFile(bossDef, form) {
    return `assets/bosses/${bossDef.level}/form${form + 1}.webp`;
  }

  function applyBossSprite(b, form) {
    const def = levelDef.forms[form];
    const img = IMG[bossSpriteFile(levelDef, form)] || null;
    const fit = fitSprite(img, 244, 300);
    b.form = form;
    b.img = img;
    b.w = fit.w;
    b.h = fit.h;
  }

  /* =========================================================
     PLAYER DRAWING
     ========================================================= */
  function drawPlayerBody(g, x, y, alpha, t) {
    const p = player;
    const moving = p.moving && p.dashT <= 0;
    const step = moving ? Math.sin(p.walkT) * 2.4 : 0;
    const bob = moving ? Math.abs(Math.sin(p.walkT)) * 1.1 : Math.sin(t * 2.3) * 0.6;
    g.save();
    g.globalAlpha = alpha;
    g.translate(x, y + 1 + bob);
    g.scale(1.07, 1.07);
    g.rotate(p.aim);
    const sway = Math.sin(p.walkT * 0.85 + t * 2.6) * 4.5;
    g.lineCap = 'round';
    g.strokeStyle = '#37c7b3'; g.lineWidth = 5.6;
    g.beginPath(); g.moveTo(-6, -5.5); g.quadraticCurveTo(-17, -10, -28, -5 + sway * 0.6); g.stroke();
    g.strokeStyle = '#1a8f86'; g.lineWidth = 2.2;
    g.beginPath(); g.moveTo(-8, -4.5); g.quadraticCurveTo(-17, -7.5, -25, -4 + sway * 0.55); g.stroke();
    g.fillStyle = '#091317'; g.strokeStyle = '#04090b'; g.lineWidth = 1.4;
    g.beginPath(); g.ellipse(-7 + step, -6.4, 6.4, 4.1, -0.15, 0, TAU); g.fill(); g.stroke();
    g.beginPath(); g.ellipse(-7 - step, 6.4, 6.4, 4.1, 0.15, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = '#f3e7cd'; g.strokeStyle = '#0a171b'; g.lineWidth = 2.2;
    g.beginPath(); g.ellipse(-1, 0, 14, 11, 0, 0, TAU); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(55,199,179,.9)'; g.lineWidth = 2.8;
    g.beginPath(); g.moveTo(-6.5, -8.8); g.quadraticCurveTo(-11.5, 0, -6.5, 8.8); g.stroke();
    g.save();
    g.translate(6, 4.4);
    g.fillStyle = '#162a2f'; g.strokeStyle = '#061013'; g.lineWidth = 1.6;
    rr(g, 0, -3.3, 27, 6.6, 2.6); g.fill(); g.stroke();
    g.fillStyle = '#37c7b3'; g.fillRect(22.5, -2.4, 4.2, 4.8);
    g.fillStyle = '#f0b43c'; g.fillRect(8, -3.2, 6, 1.7);
    g.fillStyle = '#0a171b'; rr(g, 2.5, 1.2, 5.6, 7.6, 1.8); g.fill();
    g.restore();
    g.fillStyle = '#f0c8a4'; g.strokeStyle = '#0a171b'; g.lineWidth = 1.8;
    g.beginPath(); g.arc(11.2, 5.2, 4.1, 0, TAU); g.fill(); g.stroke();
    g.beginPath(); g.arc(16.6, 0.7, 3.7, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = '#192326'; g.beginPath(); g.arc(2, 0, 9, 0, TAU); g.fill();
    g.strokeStyle = '#081114'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#f0c8a4'; g.beginPath(); g.ellipse(8.2, 0, 4.7, 5.6, 0, 0, TAU); g.fill();
    g.strokeStyle = '#0a171b'; g.lineWidth = 1.7; g.stroke();
    g.strokeStyle = '#37c7b3'; g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(3.2, -8.4); g.quadraticCurveTo(1.7, 0, 3.2, 8.4); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.2)'; g.beginPath(); g.ellipse(-1.2, -4.2, 3, 1.8, -0.6, 0, TAU); g.fill();
    g.restore();
  }

  function drawPlayer(g, t) {
    const p = player;
    if (!p || p.dead) return;
    if (p.invuln > 0 && p.dashT <= 0 && Math.floor(t * 24) % 2 === 0) return;
    g.save();
    g.fillStyle = 'rgba(0,0,0,.44)';
    g.beginPath(); g.ellipse(p.x + 1, p.y + 9, 16, 7.6, 0, 0, TAU); g.fill();
    g.restore();
    if (p.dashT > 0) {
      for (let k = 3; k >= 1; k--) drawPlayerBody(g, p.x - p.dashDirX * k * 15, p.y - p.dashDirY * k * 15, 0.15 - k * 0.03, t);
    }
    drawPlayerBody(g, p.x, p.y, 1, t);
    if (p.rapid > 0) {
      g.save();
      g.strokeStyle = `rgba(255,150,80,${0.3 + 0.2 * Math.sin(t * 14)})`;
      g.lineWidth = 2;
      g.beginPath(); g.arc(p.x, p.y + 2, 23 + Math.sin(t * 9) * 1.5, 0, TAU); g.stroke();
      g.restore();
    }
    if (p.reloading) {
      const prog = clamp(1 - p.reloadT / CFG.reloadTime, 0, 1);
      g.save();
      g.lineCap = 'round';
      g.strokeStyle = 'rgba(243,231,205,.24)'; g.lineWidth = 3.5;
      g.beginPath(); g.arc(p.x, p.y + 1, 27, 0, TAU); g.stroke();
      g.strokeStyle = 'rgba(240,180,60,.96)'; g.lineWidth = 3.5;
      g.beginPath(); g.arc(p.x, p.y + 1, 27, -Math.PI / 2, -Math.PI / 2 + TAU * prog); g.stroke();
      g.restore();
    }
  }

  /* =========================================================
     MOB DRAWING / LOGIC
     ========================================================= */
  function drawMob(g, m, t) {
    const img = m.img;
    const prog = clamp(1 - m.spawnT / 0.55, 0, 1);
    const alpha = m.spawnT > 0 ? prog : 1;
    const scale = m.spawnT > 0 ? 0.72 + 0.28 * prog : 1;
    const lift = (m.spawnT > 0 ? (1 - prog) * 12 : 0) + Math.abs(Math.sin(t * 4.2 + m.bob)) * 2.2;
    if (alpha <= 0.01) return;
    // shadow
    g.save();
    g.fillStyle = `rgba(0,0,0,${0.38 * alpha})`;
    g.beginPath(); g.ellipse(m.x + 2, m.y + 11, m.w * 0.3, Math.max(7, m.w * 0.11), 0, 0, TAU); g.fill();
    g.restore();
    if (!img) return;
    const flip = player && player.x < m.x ? -1 : 1;
    const tilt = m.state === 'dash' ? m.dashDirX * 0.16 : Math.sin(t * 3 + m.bob) * 0.025;
    g.save();
    g.globalAlpha = alpha;
    g.translate(m.x, m.y + 12 - lift);
    g.rotate(tilt);
    g.scale(flip * scale, scale);
    if (m.hitFlash > 0) g.filter = 'brightness(2.3) saturate(.55)';
    g.drawImage(img, -m.w / 2, -m.h, m.w, m.h);
    g.restore();
    if (m.hp < m.maxHp && m.spawnT <= 0) {
      const bw = Math.max(34, m.w * 0.52);
      const bx = m.x - bw / 2, by = m.y + 14 - m.h * 0.92 - 12;
      g.save();
      g.fillStyle = 'rgba(6,14,18,.72)';
      g.fillRect(bx - 1.5, by - 1.5, bw + 3, 7);
      g.fillStyle = `rgb(${m.color})`;
      g.fillRect(bx, by, bw * clamp(m.hp / m.maxHp, 0, 1), 4);
      g.restore();
    }
    if (m.state === 'shootWind' || m.state === 'wind') {
      g.save();
      g.translate(m.x, m.y + 12 - m.h - 12 - Math.abs(Math.sin(t * 18)) * 4);
      g.fillStyle = '#e0432e'; g.strokeStyle = '#f3e7cd'; g.lineWidth = 2.5;
      g.beginPath(); g.arc(0, 0, 12, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = '#f3e7cd'; g.font = fontD(19); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('!', 0, 1);
      g.restore();
    }
  }

  function mobHitCenter(m) {
    return { x: m.x, y: m.y + 10 - m.h * 0.42 };
  }

  function findMobSpawn(minDistPlayer) {
    const a = WORLD.ARENA;
    for (let n = 0; n < 90; n++) {
      const x = rand(a.x + 70, a.x + a.w - 70);
      const y = rand(a.y + 70, a.y + a.h - 70);
      if (dist(x, y, player.x, player.y) < (minDistPlayer || 270)) continue;
      if (hitsObstacle(x, y, 38)) continue;
      if (dist(x, y, BOSS_SPAWN.x, BOSS_SPAWN.y) < 110) continue;
      if (mobs.some((m) => dist(x, y, m.x, m.y) < 70)) continue;
      return { x, y };
    }
    return { x: rand(140, 1460), y: rand(130, 330) };
  }

  function spawnMob(typeKey, x, y, isAdd) {
    const def = MOBS[typeKey] || MOBS.crow;
    const sp = mobSprite(def.key);
    const lv = levelDef.level;
    const lvDmg = 1 + (lv - 1) * 0.03;
    const hp = Math.round(def.hp * (1 + (lv - 1) * 0.075));
    const dmg = Math.round(def.dmg * lvDmg);
    const speed = def.speed * (1 + (lv - 1) * 0.016);
    let shotCfg = null, shotKind = '';
    if (def.shot) {
      shotKind = 'crab';
      shotCfg = {
        interval: def.shot.interval, windup: def.shot.windup, speed: def.shot.speed,
        dmg: Math.round(def.shot.dmg * lvDmg), spread: 0.34, range: def.shot.range || 620, color: def.color,
      };
    } else if (def.spit) {
      shotKind = 'snake';
      shotCfg = {
        interval: def.spit.interval, windup: def.spit.windup, speed: def.spit.speed,
        dmg: Math.round(def.spit.dmg * lvDmg), spread: 0.36, range: def.spit.range || 540, color: def.color,
      };
    }
    const chargeCfg = def.charge || null;
    const m = {
      type: def.key, def, img: sp.img, w: sp.w, h: sp.h,
      x, y, r: def.r, hitR: Math.max(def.r, Math.min(sp.w, sp.h) * 0.34),
      hp, maxHp: hp, dmg, speed, spawnT: isAdd ? 0.42 : 0.55, isAdd: !!isAdd,
      bob: rand(TAU), hitFlash: 0, kx: 0, ky: 0, contactCd: 0.5,
      state: 'move', stateT: 0, chargeCd: rand(0.9, 2.2) + (isAdd ? 0.5 : 0), shotCd: shotCfg ? rand(0.5, 1.5) : 999,
      chargeCfg, shotCfg, shotKind,
      chargeDirX: 1, chargeDirY: 0, chargeSpeed: chargeCfg ? chargeCfg.speed : 560, chargeDmg: chargeCfg ? Math.round(chargeCfg.dmg * lvDmg) : dmg + 4,
      color: def.color,
    };
    mobs.push(m);
    return m;
  }

  function spawnMobAtOpen(typeKey, isAdd) {
    const sp = findMobSpawn(270);
    return spawnMob(typeKey, sp.x, sp.y, isAdd);
  }

  function updateMobSpawner(dt) {
    if (phase !== 'mobs') return;
    if (mobsSpawned >= goal) return;
    if (mobs.length >= levelDef.maxAlive) return;
    spawnTimer -= dt;
    if (spawnTimer > 0) return;
    const types = levelDef.mobs;
    const type = types[mobsSpawned % types.length];
    spawnMobAtOpen(type, false);
    mobsSpawned++;
    spawnTimer = rand(0.38, 0.62);
  }

  function startBossIntro() {
    if (phase !== 'mobs') return;
    phase = 'bossIntro';
    bossIntroT = 1.0;
    spawnTimer = 0;
    // remaining mobs leave in a puff
    for (const m of mobs) {
      spawnBurst(m.x, m.y - m.h * 0.4, 8, { spMin: 40, spMax: 180, lifeMin: 0.25, lifeMax: 0.5, sizeMin: 1.4, sizeMax: 3, colors: [m.color, '243,231,205'] });
      spawnRing(m.x, m.y - 6, 10, m.color, 2.5, 0.3, 26);
    }
    mobs.length = 0;
    ebullets.length = 0;
    hazards.length = 0;
    timeouts.length = 0;
    audio.warn();
    toast('清场完成，擂主登场！', 'gold', 1.7);
  }

  function spawnBoss() {
    const fd = levelDef.forms[0];
    boss = {
      x: BOSS_SPAWN.x, y: BOSS_SPAWN.y, r: CFG.bossR, form: 0, hp: fd.hp, maxHp: fd.hp,
      state: 'intro', introT: 1.35, transitionT: 0, hitFlash: 0, bob: 0, contactCd: 0.9,
      actionIndex: 0, gapT: 1.15, act: null, actType: '', pending: null,
      windT: 0, castT: 0, castTotal: 0.6, slamDone: false, slamRadius: 135, slamDmg: 21,
      dashT: 0, dashDirX: -1, dashDirY: 0, dashSpeed: 700, dashDmg: CFG.dashDmgDefault, dashDur: 0.52, dashTrackTail: 0.23, dashWidth: 74,
      channelT: 0, channelTick: 0, spiral: null, spiralAngle: 0, stunT: 0, deadT: 0,
      w: 200, h: 280, img: null, prevForm: 0, halfDrop: false,
    };
    applyBossSprite(boss, 0);
    phase = 'boss';
    formBreaks = 0;
    formCount = levelDef.forms.length;
    buildPips(formCount);
    dom.mobObjective.classList.add('hidden');
    dom.bossObjective.classList.remove('hidden');
    dom.bossHud.dataset.state = 'intro';
    dom.bossHud.className = 'boss-hud phase-1';
    audio.phase();
    shake = Math.max(shake, 8);
    spawnRing(boss.x, boss.y - 60, 40, theme.accentRgb, 7, 0.7, 280);
    spawnRing(boss.x, boss.y - 60, 24, '243,231,205', 4, 0.5, 160);
    spawnBurst(boss.x, boss.y - 100, 30, { spMin: 90, spMax: 390, lifeMin: 0.35, lifeMax: 0.8, sizeMin: 1.6, sizeMax: 4, colors: [theme.accentRgb, theme.hotRgb, '243,231,205'] });
    showCallout(`第 ${levelDef.level} 关 · ${levelDef.title}`, levelDef.name, `擂主登场 · 形态 1/${formCount} · ${levelDef.taunts[0]}`, 'danger', 1.9);
    if (player.hp < 85) spawnPickupAt('heal');
    syncHud();
  }

  function buildPips(n) {
    dom.bossPips.innerHTML = '';
    dom.bossPips.className = 'boss-pips' + (n >= 5 ? ' five' : '');
    for (let i = 0; i < n; i++) {
      const s = document.createElement('span');
      s.className = 'pip';
      s.dataset.pip = String(i + 1);
      s.textContent = PIPS[i] || String(i + 1);
      dom.bossPips.appendChild(s);
    }
  }

  function updateMobs(dt) {
    for (let i = mobs.length - 1; i >= 0; i--) {
      const m = mobs[i];
      if (m.spawnT > 0) {
        m.spawnT -= dt;
        continue;
      }
      m.hitFlash = Math.max(0, m.hitFlash - dt);
      m.contactCd = Math.max(0, m.contactCd - dt);
      m.chargeCd = Math.max(0, m.chargeCd - dt);
      m.shotCd = Math.max(0, m.shotCd - dt);
      m.bob += dt;

      m.x += m.kx * dt; m.y += m.ky * dt;
      const kd = Math.exp(-7.5 * dt);
      m.kx *= kd; m.ky *= kd;

      const dx = player.x - m.x, dy = player.y - m.y;
      const d = Math.hypot(dx, dy) || 0.001;
      const ux = dx / d, uy = dy / d;
      const shotCfg = m.shotCfg, chargeCfg = m.chargeCfg;
      const lv = levelDef.level;
      const lvDmg = 1 + (lv - 1) * 0.03;

      if (m.state === 'shootWind') {
        m.stateT -= dt;
        if (m.stateT <= 0) {
          m.state = 'move';
          if (shotCfg) {
            const n = m.shotKind === 'snake' ? (lv >= 8 ? 3 : 2) : (lv >= 9 ? 3 : 1);
            const ox = m.x, oy = m.y + 8 - m.h * 0.4;
            const ang = Math.atan2(player.y - oy, player.x - ox);
            for (let k = 0; k < n; k++) {
              const an = ang + (n === 1 ? 0 : (k / (n - 1) - 0.5) * shotCfg.spread);
              fireEBullet(ox + Math.cos(an) * 16, oy + Math.sin(an) * 16, an, shotCfg.speed, shotCfg.dmg, 7.5, shotCfg.color, 5.2);
            }
            spawnBurst(ox + ux * 12, oy, 4, { dir: ang, spread: 0.5, spMin: 40, spMax: 140, lifeMin: 0.1, lifeMax: 0.25, colors: [shotCfg.color, '255,240,210'] });
          }
        }
      } else if (m.state === 'wind') {
        m.stateT -= dt;
        const tail = chargeCfg ? (chargeCfg.trackTail == null ? 0.2 : chargeCfg.trackTail) : 0.2;
        if (m.stateT > tail) { m.chargeDirX = ux; m.chargeDirY = uy; }
        if (m.stateT <= 0) {
          m.state = 'dash';
          m.stateT = chargeCfg ? chargeCfg.dur : 0.45;
          m.contactCd = 0;
          spawnDust(m.x, m.y + 4, 5, m.color);
        }
      } else if (m.state === 'dash') {
        m.stateT -= dt;
        m.x += m.chargeDirX * m.chargeSpeed * dt;
        m.y += m.chargeDirY * m.chargeSpeed * dt;
        const cool = chargeCfg ? chargeCfg.cool : 2.6;
        if (m.x < WORLD.ARENA.x + m.r || m.x > WORLD.ARENA.x + WORLD.ARENA.w - m.r || m.y < WORLD.ARENA.y + m.r || m.y > WORLD.ARENA.y + WORLD.ARENA.h - m.r || hitsObstacle(m.x, m.y, m.r)) {
          clampToArena(m, m.r); resolveObstacles(m, m.r);
          m.state = 'move';
          m.chargeCd = cool + rand(-0.3, 0.6);
          m.kx -= m.chargeDirX * 180; m.ky -= m.chargeDirY * 180;
          spawnDust(m.x, m.y, 4, m.color);
        } else if (m.stateT <= 0) {
          m.state = 'move';
          m.chargeCd = cool + rand(-0.25, 0.55);
        }
        if (m.state === 'dash' && dist(m.x, m.y, player.x, player.y) < m.r + player.r + 8 && m.contactCd <= 0) {
          m.contactCd = 1.0;
          damagePlayer(m.chargeDmg, '冲撞');
          if (gameState !== 'playing') return;
          m.state = 'move';
          m.chargeCd = cool;
        }
      } else {
        if (shotCfg && m.shotCd <= 0 && d < shotCfg.range) {
          m.state = 'shootWind';
          m.stateT = shotCfg.windup;
          m.shotCd = shotCfg.interval + rand(-0.18, 0.35);
          continue;
        }
        const beh = m.def.behave;
        let vx = ux, vy = uy, speed = m.speed;
        if (beh === 'zigzag') {
          const a = Math.sin(m.bob * 5.6) * 0.66;
          const ca = Math.cos(a), sa = Math.sin(a);
          vx = ux * ca - uy * sa; vy = ux * sa + uy * ca;
        } else if (beh === 'shooter') {
          if (d > 310) { vx = ux; vy = uy; speed = m.speed * 1.15; }
          else if (d < 205) { vx = -ux; vy = -uy; speed = m.speed * 0.95; }
          else { const side = (Math.floor(m.bob) % 2 === 0) ? 1 : -1; vx = -uy * side * 0.85 + ux * 0.1; vy = ux * side * 0.85 + uy * 0.1; speed = m.speed * 0.85; }
        } else if (beh === 'charger') {
          if (chargeCfg && m.chargeCd <= 0 && d < chargeCfg.range && d > 90) {
            m.state = 'wind';
            m.stateT = chargeCfg.windup;
            m.chargeDirX = ux; m.chargeDirY = uy;
            m.chargeSpeed = chargeCfg.speed + (lv - 1) * 12;
            m.chargeDmg = Math.round(chargeCfg.dmg * lvDmg);
            continue;
          }
        }
        steerMove(m, m.r, vx, vy, speed, dt);
      }

      resolveObstacles(m, m.r);
      clampToArena(m, m.r);

      if (m.state !== 'wind' && m.contactCd <= 0) {
        if (dist(m.x, m.y, player.x, player.y) < m.r + player.r + 3) {
          m.contactCd = 0.95;
          damagePlayer(m.dmg, '近身');
          if (gameState !== 'playing') return;
        }
      }
    }
  }

  function steerMove(ent, r, nx, ny, speed, dt, avoidRange) {
    let vx = nx, vy = ny;
    const rangeAdd = avoidRange == null ? 46 : avoidRange;
    for (const o of obstacles) {
      const ox = ent.x - o.x, oy = ent.y - o.y;
      const d = Math.hypot(ox, oy) || 0.001;
      const clear = o.r + r;
      const range = clear + rangeAdd;
      if (d < range) {
        const t = clamp((range - d) / rangeAdd, 0, 1.4);
        const ux = ox / d, uy = oy / d;
        let tx = -uy, ty = ux;
        if (tx * nx + ty * ny < 0) { tx = -tx; ty = -ty; }
        vx += ux * t * 1.9 + tx * t * 1.85;
        vy += uy * t * 1.9 + ty * t * 1.85;
      }
    }
    const a = WORLD.ARENA, margin = 70;
    if (ent.x < a.x + margin) vx += ((a.x + margin - ent.x) / margin) * 1.3;
    if (ent.x > a.x + a.w - margin) vx -= ((ent.x - (a.x + a.w - margin)) / margin) * 1.3;
    if (ent.y < a.y + margin) vy += ((a.y + margin - ent.y) / margin) * 1.3;
    if (ent.y > a.y + a.h - margin) vy -= ((ent.y - (a.y + a.h - margin)) / margin) * 1.3;
    const l = Math.hypot(vx, vy) || 1;
    ent.x += (vx / l) * speed * dt;
    ent.y += (vy / l) * speed * dt;
  }

  function killMob(m) {
    const idx = mobs.indexOf(m);
    if (idx >= 0) mobs.splice(idx, 1);
    const cy = m.y + 8 - m.h * 0.4;
    score += CFG.scoreMob;
    spawnRing(m.x, cy, 10, m.color, 3.5, 0.36, 48);
    spawnBurst(m.x, cy, 12, { spMin: 70, spMax: 300, lifeMin: 0.25, lifeMax: 0.55, sizeMin: 1.5, sizeMax: 3.6, colors: [m.color, '243,231,205', '255,224,150'] });
    audio.mobDie();
    if (m.spawnT > 0) return;
    if (phase === 'mobs' && !m.isAdd) {
      kills++;
      if (!midDrop && kills >= Math.ceil(goal / 2)) {
        midDrop = true;
        spawnPickupAt(player.hp < 92 ? 'heal' : (Math.random() < 0.5 ? 'rapid' : 'heal'));
      }
      if (player.hp <= 50 && kills - lastEmergencyKill >= 3) {
        lastEmergencyKill = kills;
        const gain = Math.min(16, player.maxHp - player.hp);
        if (gain > 0) {
          player.hp += gain;
          spawnText(player.x, player.y - 38, '+' + gain + ' 体力', '120,235,210', 24);
          spawnRing(player.x, player.y, 16, '55,199,179', 3.5, 0.36, 44);
          toast('撑住！清场回复 +' + gain, 'teal', 1.5);
        }
      }
      if (kills >= goal) {
        startBossIntro();
      } else if (Math.random() < 0.065) {
        const type = player.hp < 72 ? 'heal' : (Math.random() < 0.3 ? 'rapid' : 'heal');
        spawnPickupAt(type, m.x, m.y);
      }
    } else if (m.isAdd) {
      if (Math.random() < 0.06) spawnPickupAt('heal', m.x, m.y);
    }
  }

  /* =========================================================
     ENEMY PROJECTILES / HAZARDS / PICKUPS
     ========================================================= */
  function fireEBullet(x, y, ang, speed, dmg, radius, color, life) {
    ebullets.push({
      x, y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed,
      r: radius || 8, dmg: dmg || 10, color: color || theme.bullet, life: life || 6, age: 0, kind: 'orb',
    });
  }

  function fireFan(P, baseAng, ox, oy) {
    const bursts = Math.max(1, P.bursts | 0);
    for (let b = 0; b < bursts; b++) {
      const delay = b * P.burstDelay;
      const run = () => {
        if (gameState !== 'playing') return;
        const n = Math.max(1, P.n | 0);
        for (let i = 0; i < n; i++) {
          const ang = baseAng + (n === 1 ? 0 : (i / (n - 1) - 0.5) * P.spread);
          fireEBullet(ox, oy, ang, P.speed, P.dmg, P.radius, P.color, P.life);
        }
        spawnBurst(ox, oy, 6, { dir: baseAng, spread: P.spread * 0.5, spMin: 80, spMax: 260, lifeMin: 0.1, lifeMax: 0.24, sizeMin: 1.4, sizeMax: 3.2, colors: [P.color, '255,240,210'] });
        spawnRing(ox, oy, 8, P.color, 3, 0.2, 20, 0.8);
        audio.bossShot();
      };
      if (delay <= 0) run(); else schedule(delay, run);
    }
  }

  function fireRingOnce(P, ox, oy, offset) {
    const n = Math.max(1, P.n | 0);
    for (let i = 0; i < n; i++) {
      const ang = offset + (i / n) * TAU;
      fireEBullet(ox, oy, ang, P.speed, P.dmg, P.radius, P.color, P.life);
    }
    spawnRing(ox, oy, 12, P.color, 3, 0.22, 24, 0.8);
    audio.bossShot();
  }

  function fireRing(P, baseAng, ox, oy) {
    const rings = Math.max(1, P.rings | 0);
    for (let r = 0; r < rings; r++) {
      const offset = baseAng + P.offset + r * (Math.PI / Math.max(1, P.n));
      const run = () => { if (gameState === 'playing') fireRingOnce(P, ox, oy, offset); };
      if (r === 0) run(); else schedule(r * P.ringDelay, run);
    }
  }

  function spawnRainZone(P) {
    if (!player) return;
    const a = WORLD.ARENA;
    const q = {
      x: clamp(player.x + rand(-26, 26), a.x + 46, a.x + a.w - 46),
      y: clamp(player.y + rand(-26, 26), a.y + 46, a.y + a.h - 46),
      r: P.radius, t: 0, delay: P.delay, dmg: P.dmg, color: P.color, kind: 'rain',
    };
    hazards.push(q);
    spawnRing(q.x, q.y, 6, P.color, 2.5, 0.25, q.r * 0.6, 0.6);
    audio.rainCast();
  }

  function updateHazards(dt) {
    for (let i = hazards.length - 1; i >= 0; i--) {
      const h = hazards[i];
      h.t += dt;
      if (h.t >= h.delay) {
        hazards.splice(i, 1);
        const went = h.t - h.delay;
        if (went > 0.12) { i++; continue; }
        // explode
        spawnRing(h.x, h.y, h.r * 0.3, h.color, 7, 0.32, h.r * 0.85);
        spawnRing(h.x, h.y, 14, '255,240,210', 4, 0.22, 60);
        spawnBurst(h.x, h.y, 16, { spMin: 70, spMax: 360, lifeMin: 0.22, lifeMax: 0.55, sizeMin: 1.6, sizeMax: 3.8, colors: [h.color, '255,150,90', '243,231,205'] });
        shake = Math.max(shake, 7);
        if (!timeSinceLastSfx(realTime)) audio.slam();
        if (dist(player.x, player.y, h.x, h.y) < h.r - 4) {
          damagePlayer(h.dmg, '落雷');
          if (gameState !== 'playing') return;
        }
      }
    }
  }

  function drawEbullets(g, t) {
    g.save();
    for (const b of ebullets) {
      const r = b.r;
      g.strokeStyle = `rgba(${b.color},.34)`;
      g.lineWidth = r * 1.1;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(b.x - b.vx * 0.032, b.y - b.vy * 0.032);
      g.lineTo(b.x, b.y);
      g.stroke();
      g.fillStyle = `rgba(${b.color},.2)`;
      g.beginPath(); g.arc(b.x, b.y, r * 2.05, 0, TAU); g.fill();
      g.fillStyle = `rgba(${b.color},.96)`;
      g.beginPath(); g.arc(b.x, b.y, r, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(10,18,22,.5)';
      g.lineWidth = 1.6;
      g.beginPath(); g.arc(b.x, b.y, r, 0, TAU); g.stroke();
      g.fillStyle = 'rgba(255,246,224,.92)';
      g.beginPath(); g.arc(b.x - r * 0.26, b.y - r * 0.28, r * 0.42, 0, TAU); g.fill();
      if (b.age < 0.14) {
        g.strokeStyle = `rgba(255,240,220,${(1 - b.age / 0.14) * 0.5})`;
        g.lineWidth = 2;
        g.beginPath(); g.arc(b.x, b.y, r + 8 * (1 - b.age / 0.14), 0, TAU); g.stroke();
      }
    }
    g.restore();
  }

  function drawHazards(g, t) {
    for (const h of hazards) {
      const prog = clamp(h.t / h.delay, 0, 1);
      g.save();
      const grd = g.createRadialGradient(h.x, h.y, h.r * 0.1, h.x, h.y, h.r);
      grd.addColorStop(0, `rgba(${h.color},${0.06 + 0.2 * prog})`);
      grd.addColorStop(0.82, `rgba(${h.color},${0.12 + 0.24 * prog})`);
      grd.addColorStop(1, `rgba(${h.color},0.03)`);
      g.fillStyle = grd;
      g.beginPath(); g.arc(h.x, h.y, h.r, 0, TAU); g.fill();
      g.strokeStyle = `rgba(255,222,190,${0.55 + 0.35 * Math.sin(t * 24)})`;
      g.lineWidth = 4;
      g.setLineDash([14, 9]);
      g.lineDashOffset = -t * 110;
      g.beginPath(); g.arc(h.x, h.y, h.r, 0, TAU); g.stroke();
      g.setLineDash([]);
      g.strokeStyle = `rgba(${h.color},.85)`;
      g.lineWidth = 3;
      g.beginPath(); g.arc(h.x, h.y, Math.max(6, h.r * prog), 0, TAU); g.stroke();
      g.fillStyle = 'rgba(255,240,210,.86)';
      starPath(g, h.x, h.y - 2, 9, 4, 4, t * 2.2);
      g.fill();
      g.restore();
    }
  }

  function findOpenSpotNear(cx, cy, minR, maxR) {
    const a = WORLD.ARENA;
    for (let n = 0; n < 60; n++) {
      const ang = rand(TAU), rr2 = rand(minR || 70, maxR || 220);
      const x = clamp(cx + Math.cos(ang) * rr2, a.x + 70, a.x + a.w - 70);
      const y = clamp(cy + Math.sin(ang) * rr2, a.y + 70, a.y + a.h - 70);
      if (hitsObstacle(x, y, 34)) continue;
      if (pickups.some((pk) => dist(x, y, pk.x, pk.y) < 56)) continue;
      return { x, y };
    }
    return { x: clamp(cx + 90, a.x + 70, a.x + a.w - 70), y: clamp(cy + 60, a.y + 70, a.y + a.h - 70) };
  }

  function spawnPickupAt(type, x, y) {
    let spot;
    if (x == null || y == null) spot = findOpenSpotNear(player.x, player.y, 70, 230);
    else spot = findOpenSpotNear(x, y, 10, 90);
    const pk = { x: spot.x, y: spot.y, type: type === 'rapid' ? 'rapid' : 'heal', t: 25, seed: rand(TAU) };
    pickups.push(pk);
    spawnRing(pk.x, pk.y, 10, pk.type === 'heal' ? '55,199,179' : '255,120,70', 3, 0.5, 44);
    return pk;
  }

  function applyPickup(pk) {
    const p = player;
    if (pk.type === 'heal') {
      const before = p.hp;
      p.hp = Math.min(p.maxHp, p.hp + CFG.pickupHeal);
      const gained = Math.round(p.hp - before);
      if (gained > 0) {
        spawnText(p.x, p.y - 38, '+' + gained + ' 体力', '120,235,210', 25);
        toast('凉茶下肚，体力 +' + gained, 'teal', 1.5);
      } else {
        spawnText(p.x, p.y - 38, '体力已满', '120,235,210', 23);
        toast('凉茶下肚，体力已经满了', 'teal', 1.4);
      }
      audio.pickup('heal');
      spawnRing(p.x, p.y - 4, 18, '55,199,179', 3.5, 0.4, 58);
    } else {
      p.rapid = CFG.rapidTime;
      spawnText(p.x, p.y - 38, '射速提升！', '255,184,94', 26);
      toast('辣椒上头，射速提升 7 秒！', 'hot', 1.7);
      audio.pickup('rapid');
      spawnRing(p.x, p.y - 4, 18, '255,130,76', 3.5, 0.4, 58);
    }
    score += CFG.scorePickup;
    spawnBurst(p.x, p.y, 10, { spMin: 50, spMax: 220, lifeMin: 0.25, lifeMax: 0.5, sizeMin: 1.4, sizeMax: 3.2, colors: pk.type === 'heal' ? ['55,199,179', '150,244,226', '243,231,205'] : ['255,130,76', '240,180,60', '255,228,164'] });
  }

  function updatePickups(dt) {
    for (let i = pickups.length - 1; i >= 0; i--) {
      const pk = pickups[i];
      pk.t -= dt;
      if (pk.t <= 0) { pickups.splice(i, 1); continue; }
      if (dist(player.x, player.y, pk.x, pk.y) < 34) {
        pickups.splice(i, 1);
        applyPickup(pk);
      }
    }
  }

  function drawPickups(g, t) {
    for (const pk of pickups) {
      const bob = Math.sin(t * 3.2 + pk.seed) * 3;
      const col = pk.type === 'heal' ? '55,199,179' : '255,120,70';
      const dark = pk.type === 'heal' ? '#0f7b70' : '#b9291f';
      const blink = pk.t < 4 ? (Math.floor(t * 8) % 2 === 0 ? 0.35 : 1) : 1;
      g.save();
      g.globalAlpha = blink;
      g.translate(pk.x, pk.y);
      g.strokeStyle = `rgba(${col},${0.5 + 0.25 * Math.sin(t * 4 + pk.seed)})`;
      g.lineWidth = 2.5; g.setLineDash([6, 5]); g.lineDashOffset = t * 16;
      g.beginPath(); g.ellipse(0, 10, 25, 10, 0, 0, TAU); g.stroke();
      g.setLineDash([]);
      g.fillStyle = 'rgba(0,0,0,.36)';
      g.beginPath(); g.ellipse(0, 10, 14, 6, 0, 0, TAU); g.fill();
      g.translate(0, bob - 12);
      g.fillStyle = dark; g.strokeStyle = '#0a171b'; g.lineWidth = 2.5;
      g.beginPath(); g.arc(0, 0, 19, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = '#f3e7cd'; g.beginPath(); g.arc(0, 0, 14.2, 0, TAU); g.fill();
      g.fillStyle = dark; g.font = fontD(23); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(pk.type === 'heal' ? '茶' : '辣', 0, 1.5);
      g.restore();
    }
  }

  /* =========================================================
     BOSS LOGIC
     ========================================================= */
  function bossFormGap(b) {
    return levelDef.forms[b.form].gap * 0.82;
  }

  function enhanceBossAction(P, type, b) {
    const f = b.form, lv = levelDef.level;
    if (type === 'fan') {
      P.n = Math.ceil(P.n * 1.35) + (f >= 1 ? 1 : 0);
      P.bursts = (P.bursts || 1) + (f >= 1 ? 1 : 0);
      P.spread = Math.min(Math.PI * 1.35, P.spread * 1.08);
      P.speed = Math.round(P.speed * 1.1);
      P.burstDelay = Math.max(0.1, P.burstDelay * 0.82);
      P.windup = Math.max(0.32, P.windup * 0.88);
      P.dmg = Math.round(P.dmg * 1.12);
      P.radius = (P.radius || 8) + 0.5;
    } else if (type === 'ring') {
      P.n = Math.ceil(P.n * 1.22) + Math.floor(f * 0.8);
      P.rings = Math.min(4, (P.rings || 1) + (f >= 1 ? 1 : 0) + (f >= 3 ? 1 : 0));
      P.ringDelay = Math.max(0.12, P.ringDelay * 0.78);
      P.speed = Math.round(P.speed * 1.1);
      P.windup = Math.max(0.34, P.windup * 0.88);
      P.dmg = Math.round(P.dmg * 1.12);
      P.radius = (P.radius || 8) + 0.5;
    } else if (type === 'spiral') {
      P.arms = (P.arms || 2) + (f >= 1 ? 1 : 0);
      P.interval = Math.max(0.05, P.interval * 0.82);
      P.dur = P.dur * 1.12;
      P.speed = Math.round(P.speed * 1.08);
      P.rot = P.rot * 1.12;
      P.windup = Math.max(0.34, P.windup * 0.88);
      P.dmg = Math.round(P.dmg * 1.1);
    } else if (type === 'dash') {
      P.windup = Math.max(0.38, P.windup * 0.86);
      P.speed = Math.round(P.speed * 1.1);
      P.dur = P.dur * 1.08;
      P.dmg = Math.round(P.dmg * 1.12);
      P.trackTail = Math.max(0.14, P.trackTail * 0.9);
      P.width = (P.width || 74) + 6;
    } else if (type === 'rain') {
      P.count = Math.ceil(P.count * 1.35) + 1;
      P.radius = Math.round(P.radius * 1.06);
      P.delay = Math.max(0.55, P.delay * 0.86);
      P.interval = Math.max(0.085, P.interval * 0.76);
      P.dmg = Math.round(P.dmg * 1.12);
      P.windup = Math.max(0.34, P.windup * 0.88);
    } else if (type === 'slam') {
      P.radius = Math.round(P.radius * 1.14);
      P.delay = Math.max(0.48, P.delay * 0.86);
      P.dmg = Math.round(P.dmg * 1.12);
      P.ringN = 10 + f * 3 + Math.floor(lv / 4);
      P.ringSpeed = 185 + f * 12 + lv * 3;
      P.ringDmg = Math.round(8 + f * 1.2 + lv * 0.25);
    } else if (type === 'summon') {
      P.count = (P.count | 0) + 1;
      P.windup = Math.max(0.3, P.windup * 0.88);
    }
    return P;
  }

  function startBossAction(b) {
    const fd = levelDef.forms[b.form];
    const act = fd.actions[b.actionIndex % fd.actions.length];
    b.actionIndex++;
    const P = Object.assign({}, DEFAULTS[act.type] || {}, act, { color: act.color || theme.bullet });
    enhanceBossAction(P, act.type, b);
    b.act = P;
    b.actType = act.type;
    const ang = bossAimAngle(b);
    if (act.type === 'dash') {
      b.state = 'windDash';
      b.windT = P.windup;
      b.castTotal = P.windup;
      b.dashSpeed = P.speed;
      b.dashDmg = P.dmg;
      b.dashDur = P.dur;
      b.dashWidth = P.width;
      b.dashTrackTail = P.trackTail;
      b.dashDirX = Math.cos(ang); b.dashDirY = Math.sin(ang);
      b.gapT = 0;
      audio.warn();
    } else if (act.type === 'slam') {
      b.state = 'slamWind';
      b.windT = P.delay;
      b.castTotal = P.delay;
      b.slamDone = false;
      b.gapT = 0;
      audio.warn();
    } else if (act.type === 'spiral') {
      b.state = 'cast';
      b.castT = P.windup;
      b.castTotal = P.windup;
      b.gapT = 0;
      audio.warn();
    } else {
      b.state = 'cast';
      b.castT = P.windup;
      b.castTotal = P.windup;
      b.gapT = 0;
      audio.warn();
    }
  }

  function resolveCast(b) {
    const P = b.act;
    if (!P) { b.state = 'chase'; b.gapT = bossFormGap(b); return; }
    const o = bossOrigin(b);
    const ang = bossAimAngle(b);
    if (b.actType === 'fan') {
      fireFan(P, ang, o.x, o.y);
      b.state = 'chase'; b.gapT = bossFormGap(b); b.act = null;
    } else if (b.actType === 'ring') {
      fireRing(P, ang, o.x, o.y);
      b.state = 'chase'; b.gapT = bossFormGap(b); b.act = null;
    } else if (b.actType === 'rain') {
      const count = Math.max(1, P.count | 0);
      for (let i = 0; i < count; i++) {
        const run = () => { if (gameState === 'playing') spawnRainZone(P); };
        if (i === 0) run(); else schedule(i * P.interval, run);
      }
      b.state = 'chase'; b.gapT = bossFormGap(b); b.act = null;
    } else if (b.actType === 'summon') {
      const adds = mobs.filter((m) => m.isAdd).length;
      const n = Math.max(0, Math.min(P.count | 0, CFG.maxAdds - adds));
      const types = levelDef.mobs;
      for (let i = 0; i < n; i++) {
        const a = (i / Math.max(1, n)) * TAU + rand(0.2, 0.9);
        const x = clamp(b.x + Math.cos(a) * rand(95, 135), WORLD.ARENA.x + 60, WORLD.ARENA.x + WORLD.ARENA.w - 60);
        const y = clamp(b.y + Math.sin(a) * rand(80, 110), WORLD.ARENA.y + 60, WORLD.ARENA.y + WORLD.ARENA.h - 60);
        const key = types[(i + b.form + levelDef.level) % types.length];
        const m = spawnMob(key, x, y, true);
        spawnRing(x, y, 12, m.color, 3, 0.45, 54);
        resolveObstacles(m, m.r);
      }
      if (n > 0) audio.summon();
      b.state = 'chase'; b.gapT = bossFormGap(b); b.act = null;
    } else if (b.actType === 'spiral') {
      b.state = 'spiral';
      b.channelT = P.dur;
      b.channelTick = 0;
      b.spiralAngle = ang;
      b.spiral = P;
      audio.spiralStart();
    } else {
      b.state = 'chase'; b.gapT = bossFormGap(b); b.act = null;
    }
  }

  function bossCrash() {
    const b = boss;
    if (!b || b.state !== 'dash' || gameState !== 'playing') return;
    b.dashT = 0;
    b.state = 'stunned';
    b.stunT = CFG.stunTime;
    b.contactCd = 0.95;
    score += CFG.scoreCrash;
    audio.crash();
    shake = Math.max(shake, 16);
    spawnRing(b.x, b.y - 10, 26, theme.accentRgb, 6, 0.5, 130);
    spawnRing(b.x, b.y - 10, 12, '255,236,200', 3, 0.32, 70);
    spawnBurst(b.x, b.y - 60, 20, { spMin: 90, spMax: 360, lifeMin: 0.3, lifeMax: 0.65, sizeMin: 1.6, sizeMax: 3.6, colors: [theme.accentRgb, '255,228,164', '243,231,205', theme.hotRgb] });
    spawnDust(b.x, b.y, 9, '160,150,130');
    spawnText(b.x, b.y - b.h * 0.9 - 20, '撞晕了！', '240,180,60', 34, 'brush');
    debugEvents.push({ t: +elapsed.toFixed(2), type: 'crash' });
    applyBossDamage(CFG.crashDamage, { self: true });
    if (gameState === 'playing' && boss && boss.state === 'stunned') toast('撞晕了！趁现在集火', 'gold', 1.7);
  }

  function startFormTransition(newForm) {
    const b = boss;
    const old = b.form;
    applyBossSprite(b, newForm);
    const fd = levelDef.forms[newForm];
    b.state = 'transition';
    b.transitionT = 2.05;
    b.hitFlash = 0;
    b.dashT = 0; b.castT = 0; b.windT = 0; b.channelT = 0; b.act = null;
    b.hp = fd.hp;
    b.maxHp = fd.hp;
    b.gapT = 1.0;
    b.actionIndex = 0;
    b.halfDrop = false;
    formBreaks++;
    score += 1200 + newForm * 250;
    shake = Math.max(shake, 14);
    audio.formBreak();
    clearEnemyProjectiles();
    for (const m of mobs) {
      spawnBurst(m.x, m.y - m.h * 0.4, 6, { spMin: 40, spMax: 180, lifeMin: 0.25, lifeMax: 0.5, sizes: 2, colors: [m.color, '243,231,205'] });
    }
    mobs.length = 0;
    spawnRing(b.x, b.y - 60, 40, theme.accentRgb, 7, 0.62, 300);
    spawnRing(b.x, b.y - 60, 20, '243,231,205', 4, 0.45, 170);
    spawnBurst(b.x, b.y - 90, 34, { spMin: 100, spMax: 430, lifeMin: 0.35, lifeMax: 0.8, sizeMin: 1.6, sizeMax: 4, colors: [theme.accentRgb, theme.hotRgb, '243,231,205', '255,220,150'] });
    // push the player away from the shockwave
    const dx = player.x - b.x, dy = player.y - b.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < 260) { player.kx += (dx / d) * 520; player.ky += (dy / d) * 520; }
    spawnPickupAt('heal');
    if (newForm >= 1) spawnPickupAt('rapid');
    const kick = `形态 ${newForm + 1}/${formCount} · ${levelDef.title}`;
    const tone = newForm >= formCount - 1 ? 'danger' : (newForm === 1 ? 'gold' : '');
    showCallout(kick, levelDef.taunts[newForm] || `形态 ${newForm + 1}`, `${levelDef.name} 换了个样子，小心新招式`, tone, 2.05);
    toast('趁擂主换形态，捡起补给继续打！', 'gold', 2.0);
  }

  function applyBossDamage(amount, opts) {
    const o = opts || {};
    const b = boss;
    if (!b || b.state === 'dead' || b.state === 'transition' || b.state === 'intro' || gameState !== 'playing') return 0;
    const mult = b.state === 'stunned' && !o.self ? CFG.stunMult : 1;
    const dmg = Math.min(b.hp, Math.max(1, Math.round(amount * mult)));
    b.hp = Math.max(0, b.hp - dmg);
    b.hitFlash = 0.09;
    score += dmg * CFG.scoreBossDmg;
    dmgAccum += dmg;
    dmgTimer = 0.16;
    if (b.hp > 0 && !b.halfDrop && b.hp <= b.maxHp * 0.5) {
      b.halfDrop = true;
      spawnPickupAt('heal');
    }
    if (b.hp <= 0) {
      flushDamageText();
      if (b.form < formCount - 1) startFormTransition(b.form + 1);
      else triggerLevelClear();
    }
    return dmg;
  }

  function flushDamageText() {
    if (dmgAccum <= 0 || !boss) return;
    const c = bossHitCenter(boss);
    const stunned = boss.state === 'stunned';
    spawnText(c.x + rand(-16, 16), c.y - boss.h * 0.34 + rand(-10, 10), '-' + Math.round(dmgAccum), stunned ? '255,212,110' : '255,228,164', stunned ? 30 : 25);
    dmgAccum = 0;
    dmgTimer = 0;
  }

  function updateBoss(dt) {
    const b = boss;
    if (!b) return;
    b.bob += dt;
    b.hitFlash = Math.max(0, b.hitFlash - dt);

    if (b.state === 'dead') {
      b.deadT += dt;
      return;
    }
    if (b.state === 'intro') {
      b.introT -= dt;
      if (b.introT <= 0) {
        b.state = 'chase';
        b.gapT = 0.78;
        b.contactCd = 0.8;
      }
      return;
    }
    if (b.state === 'transition') {
      b.transitionT -= dt;
      if (b.transitionT <= 0) {
        b.state = 'chase';
        b.gapT = 0.78;
        b.contactCd = 0.9;
        b.actionIndex = 0;
      }
      return;
    }
    b.contactCd = Math.max(0, b.contactCd - dt);
    const fd = levelDef.forms[b.form];
    const dx = player.x - b.x, dy = player.y - b.y;
    const d = Math.hypot(dx, dy) || 0.001;
    const ux = dx / d, uy = dy / d;

    if (b.state === 'chase') {
      b.gapT -= dt;
      // contact
      if (d < 84 && b.contactCd <= 0) {
        b.contactCd = CFG.contactCooldown;
        damagePlayer(CFG.contactDmg, '近身');
        if (gameState !== 'playing') return;
      }
      if (b.gapT <= 0) {
        startBossAction(b);
        return;
      }
      steerMove(b, b.r, ux, uy, fd.speed * 1.06, dt, 56);
      resolveObstacles(b, b.r);
      clampToArena(b, b.r);
      return;
    }

    if (b.state === 'cast') {
      b.castT -= dt;
      // face the player during windup
      const o = bossOrigin(b);
      const ang = Math.atan2(player.y - o.y, player.x - o.x);
      b.castAim = ang;
      if (b.castT <= 0) resolveCast(b);
      return;
    }

    if (b.state === 'spiral') {
      const P = b.spiral || b.act;
      if (!P) { b.state = 'chase'; b.gapT = bossFormGap(b); return; }
      b.channelT -= dt;
      b.channelTick -= dt;
      b.spiralAngle += P.rot * dt;
      let guard = 0;
      while (b.channelTick <= 0 && guard < 3) {
        const o = bossOrigin(b);
        const arms = Math.max(1, P.arms | 0);
        for (let k = 0; k < arms; k++) fireEBullet(o.x, o.y, b.spiralAngle + (k / arms) * TAU, P.speed, P.dmg, P.radius, P.color, P.life);
        b.channelTick += P.interval;
        guard++;
      }
      // slow drift toward/around player
      steerMove(b, b.r, ux * 0.7 - uy * 0.45, uy * 0.7 + ux * 0.45, Math.max(56, fd.speed * 0.48), dt, 56);
      resolveObstacles(b, b.r);
      clampToArena(b, b.r);
      if (b.channelT <= 0) {
        b.state = 'chase';
        b.gapT = bossFormGap(b);
        b.act = null;
        b.spiral = null;
      }
      return;
    }

    if (b.state === 'windDash') {
      b.windT -= dt;
      if (b.windT > b.dashTrackTail) {
        b.dashDirX = ux; b.dashDirY = uy;
      }
      if (b.windT <= 0) {
        b.state = 'dash';
        b.dashT = b.dashDur;
        b.contactCd = 0;
        audio.bossDash();
        shake = Math.max(shake, 7);
        spawnRing(b.x, b.y - 20, 24, theme.hotRgb, 5, 0.34, 70);
        spawnDust(b.x, b.y + 4, 8, '170,140,120');
      }
      return;
    }

    if (b.state === 'dash') {
      b.dashT -= dt;
      const sp = b.dashSpeed;
      b.x += b.dashDirX * sp * dt;
      b.y += b.dashDirY * sp * dt;
      if (Math.random() < 0.9) {
        addParticle({
          x: b.x + rand(-18, 18), y: b.y + rand(-8, 12),
          vx: -b.dashDirX * rand(40, 130) + rand(-30, 30), vy: -b.dashDirY * rand(40, 130) + rand(-30, 30),
          life: rand(0.24, 0.48), size: rand(3, 7.5), color: Math.random() < 0.55 ? theme.hotRgb : '160,150,130',
          type: Math.random() < 0.35 ? 'spark' : 'dot', drag: 3.0,
        });
      }
      const a = WORLD.ARENA;
      if (b.x < a.x + b.r || b.x > a.x + a.w - b.r || b.y < a.y + b.r || b.y > a.y + a.h - b.r) {
        clampToArena(b, b.r);
        bossCrash();
        return;
      }
      for (const o of obstacles) {
        const ox = b.x - o.x, oy = b.y - o.y;
        const min = o.r + b.r - 5;
        if (ox * ox + oy * oy < min * min) {
          const dd = Math.hypot(ox, oy) || 0.001;
          b.x = o.x + (ox / dd) * (o.r + b.r - 2);
          b.y = o.y + (oy / dd) * (o.r + b.r - 2);
          bossCrash();
          return;
        }
      }
      if (dist(player.x, player.y, b.x, b.y) < 74 && b.contactCd <= 0) {
        b.contactCd = 1.0;
        damagePlayer(b.dashDmg, '冲撞');
        if (gameState !== 'playing') return;
        b.state = 'chase';
        b.dashT = 0;
        b.gapT = bossFormGap(b) * 0.85;
        b.act = null;
        return;
      }
      if (b.dashT <= 0) {
        b.state = 'chase';
        b.gapT = bossFormGap(b) * 0.85 + rand(0, 0.15);
        b.act = null;
        spawnDust(b.x, b.y + 4, 5, '160,150,130');
        return;
      }
      return;
    }

    if (b.state === 'slamWind') {
      b.windT -= dt;
      if (!b.slamDone && b.windT <= 0) {
        b.slamDone = true;
        const P = b.act || DEFAULTS.slam;
        const R = P.radius || 135;
        audio.slam();
        shake = Math.max(shake, 12);
        spawnRing(b.x, b.y - 4, R - 16, theme.hotRgb, 9, 0.3, 30);
        spawnRing(b.x, b.y - 4, R * 0.55, '255,236,200', 5, 0.24, 32);
        spawnDust(b.x, b.y, 12, '180,160,130');
        for (let i = 0; i < 18; i++) {
          const an = (i / 18) * TAU + rand(-0.08, 0.08);
          addParticle({ x: b.x + Math.cos(an) * (R - 22), y: b.y - 4 + Math.sin(an) * (R - 22), vx: Math.cos(an) * rand(80, 210), vy: Math.sin(an) * rand(80, 210), life: rand(0.2, 0.42), size: rand(1.6, 3.4), color: Math.random() < 0.5 ? theme.accentRgb : theme.hotRgb, type: 'spark', drag: 3.0 });
        }
        if (dist(player.x, player.y, b.x, b.y - 4) < R + 2) {
          damagePlayer(P.dmg || 21, '震地');
          if (gameState !== 'playing') return;
        }
        if (P.ringN) {
          const o = bossOrigin(b);
          const off = rand(TAU);
          for (let i = 0; i < P.ringN; i++) fireEBullet(o.x, o.y, off + (i / P.ringN) * TAU, P.ringSpeed, P.ringDmg, 8, P.color || theme.bullet, 6);
          spawnRing(o.x, o.y, 22, P.color || theme.bullet, 3, 0.25, 44, 0.85);
          audio.bossShot();
        }
        b.state = 'chase';
        b.gapT = bossFormGap(b);
        b.act = null;
      }
      return;
    }

    if (b.state === 'stunned') {
      b.stunT -= dt;
      if (b.stunT <= 0) {
        b.state = 'chase';
        b.gapT = Math.max(b.gapT, 0.65);
        b.contactCd = Math.max(b.contactCd, 0.7);
        audio.stunEnd();
        spawnRing(b.x, b.y - 10, 24, theme.accentRgb, 3.5, 0.34, 60);
      }
      return;
    }
  }

  function triggerLevelClear() {
    if (gameState !== 'playing' || !boss) return;
    const b = boss;
    b.state = 'dead';
    b.deadT = 0;
    b.dashT = 0; b.castT = 0; b.windT = 0; b.channelT = 0;
    clearEnemyProjectiles();
    for (const m of mobs) {
      spawnBurst(m.x, m.y - m.h * 0.4, 8, { spMin: 40, spMax: 200, lifeMin: 0.25, lifeMax: 0.5, colors: [m.color, '243,231,205'] });
    }
    mobs.length = 0;
    score += 1500 + formCount * 300;
    gameState = 'ending';
    document.body.dataset.state = 'ending';
    pending = { type: 'clear', t: 1.45 };
    input.shoot = false; input.leftActive = input.rightActive = false;
    input.joyX = input.joyY = input.aimX = input.aimY = 0;
    resetStickVisual('move'); resetStickVisual('aim');
    keys.clear();
    shake = Math.max(shake, 18);
    audio.clearLevel();
    const final = levelIndex === BOSSES.length - 1;
    showCallout(final ? '十关全破' : '击破', final ? '总冠军！' : '擂主倒下！', final ? '十位擂主，全部打穿' : `${levelDef.name} 被请下擂台`, 'gold', 1.45);
    const o = bossHitCenter(b);
    spawnRing(o.x, o.y, 44, theme.accentRgb, 8, 0.8, 380);
    spawnRing(o.x, o.y, 26, '55,199,179', 5, 0.62, 250);
    spawnBurst(o.x, o.y, 52, { spMin: 110, spMax: 520, lifeMin: 0.45, lifeMax: 1.0, sizeMin: 1.8, sizeMax: 4.6, colors: [theme.accentRgb, theme.hotRgb, '243,231,205', '55,199,179', '255,228,164'] });
    for (let i = 0; i < 28; i++) {
      addParticle({
        x: o.x + rand(-80, 80), y: o.y + rand(-90, 90), vx: rand(-250, 250), vy: rand(-390, -90),
        life: rand(0.7, 1.5), size: rand(2.5, 5.5), color: [theme.accentRgb, '55,199,179', '224,67,46', '243,231,205'][(Math.random() * 4) | 0],
        type: 'confetti', drag: 1.7, grav: 520, rot: rand(TAU), vr: rand(-9, 9),
      });
    }
  }

  function startDefeat() {
    if (gameState !== 'playing') return;
    const p = player;
    p.dead = true;
    p.hp = 0;
    p.dashT = 0;
    gameState = 'ending';
    document.body.dataset.state = 'ending';
    pending = { type: 'fail', t: 1.15 };
    clearEnemyProjectiles();
    input.shoot = false; input.leftActive = input.rightActive = false;
    input.joyX = input.joyY = input.aimX = input.aimY = 0;
    resetStickVisual('move'); resetStickVisual('aim');
    keys.clear();
    hurtFlash = 1;
    shake = Math.max(shake, 18);
    audio.defeat();
    spawnRing(p.x, p.y, 14, '224,67,46', 5, 0.55, 90);
    spawnBurst(p.x, p.y, 26, { spMin: 80, spMax: 340, lifeMin: 0.35, lifeMax: 0.75, sizeMin: 1.6, sizeMax: 4, colors: ['224,67,46', '243,231,205', theme.accentRgb] });
    spawnDust(p.x, p.y + 4, 8, '160,150,130');
    hideBossArrow();
  }

  function damagePlayer(amount, label) {
    const p = player;
    if (gameState !== 'playing' || !p || p.dead || p.invuln > 0) return false;
    const dmg = Math.max(1, Math.round(amount));
    p.hp = Math.max(0, p.hp - dmg);
    p.invuln = CFG.hurtInvuln;
    let sx = p.x, sy = p.y + 80;
    if (boss) { sx = boss.x; sy = boss.y; }
    else {
      let best = 1e9;
      for (const m of mobs) { const dd = dist(p.x, p.y, m.x, m.y); if (dd < best) { best = dd; sx = m.x; sy = m.y; } }
    }
    const dx = p.x - sx, dy = p.y - sy;
    const d = Math.hypot(dx, dy) || 1;
    p.kx += (dx / d) * 470;
    p.ky += (dy / d) * 470;
    hurtFlash = Math.max(hurtFlash, 0.92);
    shake = Math.max(shake, 13);
    hitMarker = 0;
    audio.hurt();
    spawnText(p.x, p.y - 36, '-' + dmg, '255,118,86', 29);
    spawnRing(p.x, p.y, 14, '224,67,46', 4.5, 0.36, 42);
    spawnBurst(p.x, p.y, 12, { spMin: 70, spMax: 300, lifeMin: 0.25, lifeMax: 0.55, sizeMin: 1.6, sizeMax: 3.6, colors: ['255,118,86', '243,231,205', theme.accentRgb] });
    debugEvents.push({ t: +elapsed.toFixed(2), label: label || '', dmg, hp: Math.round(p.hp), boss: boss ? boss.hp : 0, bossState: boss ? boss.state : phase });
    if (debugEvents.length > 80) debugEvents.shift();
    if (p.hp <= 0) startDefeat();
    return true;
  }

  /* =========================================================
     PLAYER LOGIC
     ========================================================= */
  function createPlayer() {
    return {
      x: PLAYER_SPAWN.x, y: PLAYER_SPAWN.y, r: CFG.playerR, hp: 100, maxHp: 100,
      aim: -Math.PI / 2, walkT: 0, moving: false,
      dashT: 0, dashCd: 0, dashDirX: 1, dashDirY: 0, invuln: 0, rapid: 0, fireTimer: 0, recoil: 0,
      ammo: CFG.magSize, reloading: false, reloadT: 0,
      kx: 0, ky: 0, dead: false,
    };
  }

  function nearestTarget() {
    let best = null, bd = 1e9;
    if (boss && boss.state !== 'dead' && boss.state !== 'transition' && boss.state !== 'intro') {
      const c = bossHitCenter(boss);
      return { x: c.x, y: c.y, kind: 'boss' };
    }
    for (const m of mobs) {
      if (m.spawnT > 0) continue;
      const dd = dist(player.x, player.y, m.x, m.y);
      if (dd < bd) { bd = dd; best = { x: m.x, y: m.y + 8 - m.h * 0.4, kind: 'mob' }; }
    }
    if (best) return best;
    if (boss && boss.state !== 'dead') { const c = bossHitCenter(boss); return { x: c.x, y: c.y, kind: 'boss' }; }
    return null;
  }

  function readWish() {
    let mx = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) + input.joyX;
    let my = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) + input.joyY;
    const len = Math.hypot(mx, my);
    if (len > 1) { mx /= len; my /= len; }
    return { x: mx, y: my, len: Math.min(1, len) };
  }

  function updatePlayer(dt) {
    const p = player;
    if (!p || p.dead) return;
    if (touchMode) {
      const al = Math.hypot(input.aimX, input.aimY);
      if (input.rightActive && al > 0.22) p.aim = Math.atan2(input.aimY, input.aimX);
      else {
        const tg = nearestTarget();
        if (tg) p.aim = Math.atan2(tg.y - p.y, tg.x - p.x);
      }
    } else {
      const m = screenToWorld(input.mouseX, input.mouseY);
      p.aim = Math.atan2(m.y - p.y, m.x - p.x);
    }

    const wish = readWish();
    p.moving = wish.len > 0.06;
    if (p.dashT > 0) {
      p.dashT -= dt;
      p.x += p.dashDirX * CFG.dashSpeed * dt;
      p.y += p.dashDirY * CFG.dashSpeed * dt;
      p.walkT += dt * 24;
      if (Math.random() < 0.75) {
        addParticle({
          x: p.x - p.dashDirX * 12 + rand(-4, 4), y: p.y - p.dashDirY * 12 + rand(-4, 4),
          vx: -p.dashDirX * rand(20, 70), vy: -p.dashDirY * rand(20, 70) - 8,
          life: rand(0.2, 0.4), size: rand(3, 6.5), color: '55,199,179', type: 'dot', drag: 3.2,
        });
      }
    } else {
      p.x += wish.x * CFG.playerSpeed * dt;
      p.y += wish.y * CFG.playerSpeed * dt;
      if (p.moving) p.walkT += dt * 9.6 * (0.62 + 0.38 * wish.len);
    }

    p.x += p.kx * dt; p.y += p.ky * dt;
    const kd = Math.exp(-7.5 * dt);
    p.kx *= kd; p.ky *= kd;
    p.dashCd = Math.max(0, p.dashCd - dt);
    p.invuln = Math.max(0, p.invuln - dt);
    p.recoil = Math.max(0, p.recoil - dt * 9);
    if (p.rapid > 0) {
      p.rapid = Math.max(0, p.rapid - dt);
      if (p.rapid === 0) toast('辣椒劲儿过了', '', 1.1);
    }
    resolveObstacles(p, p.r);
    if (boss && boss.state !== 'dead') {
      const dx = p.x - boss.x, dy = p.y - boss.y;
      const min = p.r + boss.r;
      const d = Math.hypot(dx, dy) || 0.001;
      if (d < min) { p.x = boss.x + (dx / d) * min; p.y = boss.y + (dy / d) * min; }
    }
    for (const m of mobs) {
      if (m.spawnT > 0) continue;
      const dx = p.x - m.x, dy = p.y - m.y;
      const min = p.r + m.r + 2;
      const d = Math.hypot(dx, dy) || 0.001;
      if (d < min) { p.x = m.x + (dx / d) * min; p.y = m.y + (dy / d) * min; }
    }
    clampToArena(p, p.r);
  }

  function tryDash() {
    if (gameState !== 'playing' || !player || player.dead || player.dashCd > 0) return;
    const w = readWish();
    let dx = w.x, dy = w.y;
    if (w.len < 0.15) { dx = Math.cos(player.aim); dy = Math.sin(player.aim); }
    else { const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; }
    player.dashDirX = dx; player.dashDirY = dy;
    player.dashT = CFG.dashTime;
    player.dashCd = CFG.dashCooldown;
    player.invuln = Math.max(player.invuln, CFG.dashInvuln);
    audio.dodge();
    spawnRing(player.x, player.y + 2, 12, '55,199,179', 3.2, 0.3, 34);
    spawnDust(player.x, player.y + 6, 5, '95,190,180');
    shake = Math.max(shake, 2.4);
  }

  function shootOne() {
    const p = player;
    const spread = (Math.random() - 0.5) * 0.036 + (p.rapid > 0 ? (Math.random() - 0.5) * 0.022 : 0);
    const ang = p.aim + spread;
    const mx = p.x + Math.cos(p.aim) * 30 + Math.cos(p.aim + Math.PI / 2) * 4.4;
    const my = p.y + Math.sin(p.aim) * 30 + Math.sin(p.aim + Math.PI / 2) * 4.4;
    pbullets.push({ x: mx, y: my, vx: Math.cos(ang) * CFG.bulletSpeed, vy: Math.sin(ang) * CFG.bulletSpeed, life: CFG.bulletLife, ang, rapid: p.rapid > 0 });
    shots++;
    p.recoil = 1;
    const col = p.rapid > 0 ? '255,180,96' : '150,244,226';
    spawnBurst(mx, my, 3, { dir: p.aim, spread: 0.42, spMin: 90, spMax: 310, lifeMin: 0.06, lifeMax: 0.16, sizeMin: 1.2, sizeMax: 2.6, colors: [col, '255,244,214'], drag: 3.2 });
    addParticle({ x: mx, y: my, life: 0.07, size: 5.5, color: '255,240,200', type: 'dot', drag: 0, alpha: 0.8 });
    audio.shoot();
  }

  function startReload() {
    const p = player;
    if (!p || p.dead || p.reloading || p.ammo >= CFG.magSize) return;
    p.reloading = true;
    p.reloadT = CFG.reloadTime;
    p.fireTimer = 0;
    audio.reloadStart();
  }

  function updateShooting(dt) {
    const p = player;
    if (!p || p.dead) return;
    if (p.reloading) {
      p.reloadT -= dt;
      if (p.reloadT <= 0) {
        p.reloading = false;
        p.reloadT = 0;
        p.ammo = CFG.magSize;
        p.fireTimer = 0;
        audio.reloadDone();
        spawnRing(p.x, p.y + 2, 16, '240,180,60', 3, 0.28, 30);
      }
      return;
    }
    const firing = gameState === 'playing' && (touchMode ? input.rightActive : input.shoot);
    if (!firing) { p.fireTimer = Math.min(0, p.fireTimer); return; }
    p.fireTimer -= dt;
    let guard = 0;
    while (p.fireTimer <= 0 && guard < 2) {
      if (p.ammo <= 0) { startReload(); break; }
      shootOne();
      p.ammo--;
      p.fireTimer += p.rapid > 0 ? CFG.rapidInterval : CFG.fireInterval;
      guard++;
      if (p.ammo <= 0) { startReload(); break; }
    }
  }

  function hitBossAt(x, y) {
    const b = boss;
    if (!b || b.state === 'dead') return false;
    const s = bossHitShape(b);
    const dx = (x - s.x) / (s.rx * 1.05), dy = (y - s.y) / (s.ry * 1.05);
    return dx * dx + dy * dy <= 1;
  }

  function updatePBullets(dt) {
    for (let i = pbullets.length - 1; i >= 0; i--) {
      const b = pbullets[i];
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      let gone = false;
      if (b.life <= 0 || b.x < -60 || b.x > WORLD.W + 60 || b.y < -60 || b.y > WORLD.H + 60) gone = true;
      if (!gone) {
        const o = hitsObstacle(b.x, b.y, 2);
        if (o) {
          spawnBurst(b.x, b.y, 4, { dir: Math.atan2(-b.vy, -b.vx), spread: 1.1, spMin: 40, spMax: 190, lifeMin: 0.12, lifeMax: 0.3, sizeMin: 1.2, sizeMax: 2.8, colors: [theme.accentRgb, '255,170,90', '243,231,205'] });
          gone = true;
        }
      }
      if (!gone) {
        for (let k = mobs.length - 1; k >= 0; k--) {
          const m = mobs[k];
          if (m.spawnT > 0) continue;
          const c = mobHitCenter(m);
          const rr2 = m.hitR + 3;
          if (dist(b.x, b.y, c.x, c.y) < rr2) {
            gone = true;
            m.hp -= CFG.bulletDmg * CFG.mobDmgMul;
            m.hitFlash = 0.09;
            hits++;
            hitMarker = 0.16;
            spawnBurst(b.x, b.y, 4, { dir: Math.atan2(-b.vy, -b.vx), spread: 1.0, spMin: 70, spMax: 260, lifeMin: 0.12, lifeMax: 0.3, sizeMin: 1.2, sizeMax: 2.8, colors: ['255,224,150', '243,231,205', m.color] });
            audio.hit();
            if (m.hp <= 0) killMob(m);
            break;
          }
        }
      }
      if (!gone && boss && boss.state !== 'dead' && hitBossAt(b.x, b.y)) {
        gone = true;
        const bs = boss;
        if (bs.state === 'transition' || bs.state === 'intro') {
          spawnBurst(b.x, b.y, 3, { spMin: 30, spMax: 130, lifeMin: 0.12, lifeMax: 0.26, sizeMin: 1, sizeMax: 2.2, colors: ['243,231,205', '160,190,190'] });
          audio.deflect();
        } else {
          hits++;
          hitMarker = 0.16;
          spawnBurst(b.x, b.y, 5, { dir: Math.atan2(-b.vy, -b.vx), spread: 1.0, spMin: 80, spMax: 300, lifeMin: 0.14, lifeMax: 0.34, sizeMin: 1.3, sizeMax: 3, colors: ['255,224,150', '243,231,205', theme.hotRgb] });
          spawnRing(b.x, b.y, 4, '255,236,190', 2.4, 0.16, 16, 0.9);
          audio.hit();
          pbullets.splice(i, 1);
          applyBossDamage(CFG.bulletDmg, { source: 'bullet' });
          if (gameState !== 'playing') return;
          continue;
        }
      }
      if (gone) pbullets.splice(i, 1);
    }
  }

  function updateEBullets(dt) {
    for (let i = ebullets.length - 1; i >= 0; i--) {
      const b = ebullets[i];
      b.age += dt;
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      let gone = b.life <= 0 || b.x < -40 || b.x > WORLD.W + 40 || b.y < -40 || b.y > WORLD.H + 40;
      if (!gone && hitsObstacle(b.x, b.y, -2)) gone = true;
      if (!gone && player && !player.dead) {
        if (dist(b.x, b.y, player.x, player.y) < b.r + player.r - 4) {
          gone = true;
          damagePlayer(b.dmg, '弹幕');
          if (gameState !== 'playing') return;
        }
      }
      if (gone) ebullets.splice(i, 1);
    }
  }

  /* =========================================================
     BULLET / FX DRAWING (WORLD)
     ========================================================= */
  function drawPBullets(g) {
    g.save();
    g.lineCap = 'round';
    for (const b of pbullets) {
      const cos = Math.cos(b.ang), sin = Math.sin(b.ang);
      const len = b.rapid ? 30 : 26;
      const rgb = b.rapid ? '255,170,85' : '100,236,216';
      g.strokeStyle = `rgba(${rgb},.45)`; g.lineWidth = b.rapid ? 8 : 7;
      g.beginPath(); g.moveTo(b.x - cos * len, b.y - sin * len); g.lineTo(b.x, b.y); g.stroke();
      g.strokeStyle = 'rgba(255,246,222,.96)'; g.lineWidth = 2.4;
      g.beginPath(); g.moveTo(b.x - cos * len * 0.82, b.y - sin * len * 0.82); g.lineTo(b.x, b.y); g.stroke();
      g.fillStyle = '#fff8e6';
      g.beginPath(); g.arc(b.x, b.y, 2.8, 0, TAU); g.fill();
    }
    g.restore();
  }

  function drawParticles(g) {
    for (const p of particles) {
      const k = clamp(p.life / p.maxLife, 0, 1);
      if (p.type === 'spark') {
        g.strokeStyle = `rgba(${p.color},${k})`;
        g.lineWidth = Math.max(1, p.size * 0.8);
        g.lineCap = 'round';
        g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03); g.stroke();
      } else if (p.type === 'dot') {
        g.fillStyle = `rgba(${p.color},${k * p.alpha})`;
        g.beginPath(); g.arc(p.x, p.y, Math.max(0.4, p.size * (0.45 + 0.55 * k)), 0, TAU); g.fill();
      } else if (p.type === 'ring') {
        const e = 1 - k;
        g.strokeStyle = `rgba(${p.color},${k * p.alpha})`;
        g.lineWidth = Math.max(0.6, p.lw * k);
        g.beginPath(); g.arc(p.x, p.y, p.size + p.grow * e, 0, TAU); g.stroke();
      } else if (p.type === 'confetti') {
        g.save(); g.globalAlpha = Math.min(1, k * 1.8); g.translate(p.x, p.y); g.rotate(p.rot);
        g.fillStyle = `rgb(${p.color})`; g.fillRect(-p.size, -p.size * 0.4, p.size * 2, p.size * 0.8); g.restore();
      } else if (p.type === 'text') {
        g.save();
        g.globalAlpha = Math.min(1, k * 2.6);
        g.font = p.font === 'brush' ? fontB(p.size) : fontD(p.size);
        g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
        g.lineWidth = Math.max(4, p.size * 0.22);
        g.strokeStyle = 'rgba(7,19,23,.78)'; g.strokeText(p.text, p.x, p.y);
        g.fillStyle = `rgb(${p.color})`; g.fillText(p.text, p.x, p.y);
        g.restore();
      }
    }
  }

  function drawAlert(g, x, y, text) {
    g.save();
    g.translate(x, y);
    g.rotate(Math.sin(realTime * 14) * 0.06);
    g.fillStyle = '#e0432e'; g.strokeStyle = '#f3e7cd'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(-8, 14); g.lineTo(0, 29); g.lineTo(8, 14); g.closePath(); g.fill();
    g.beginPath(); g.arc(0, 0, 21, 0, TAU); g.fillStyle = '#e0432e'; g.fill();
    g.strokeStyle = '#f3e7cd'; g.lineWidth = 3.5; g.stroke();
    g.fillStyle = '#f3e7cd'; g.font = fontD(30); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 0, 1);
    g.restore();
  }

  function drawBoss(g, t) {
    const b = boss;
    if (!b) return;
    const deadAlpha = b.state === 'dead' ? clamp(1 - b.deadT / 1.2, 0, 1) : 1;
    const shadowR = clamp(b.w * 0.33, 32, 76);
    g.save();
    g.fillStyle = `rgba(0,0,0,${0.52 * deadAlpha})`;
    g.beginPath(); g.ellipse(b.x + 5, b.y + 12, shadowR, 22, 0, 0, TAU); g.fill();
    g.restore();
    if (!b.img || deadAlpha <= 0) return;
    let lift = 0, tilt = 0, alpha = deadAlpha;
    const flip = player && player.x > b.x ? -1 : 1;
    if (b.state === 'dead') {
      lift = Math.min(b.deadT, 0.9) * 16;
      tilt = -flip * Math.min(b.deadT, 0.9) * 0.55;
    } else if (b.state === 'chase') {
      lift = Math.abs(Math.sin(b.bob * 6.2)) * 3.2;
      tilt = Math.sin(b.bob * 3.1) * 0.018;
    } else if (b.state === 'stunned') {
      lift = -4;
      tilt = Math.sin(t * 12.5) * 0.055;
    } else if (b.state === 'windDash' || b.state === 'slamWind' || b.state === 'cast') {
      const prog = 1 - clamp((b.windT || b.castT) / (b.castTotal || 0.6), 0, 1);
      lift = -3 + Math.sin(t * 42) * 1.8 * prog;
      tilt = Math.sin(t * 36) * 0.016 * prog;
    } else if (b.state === 'dash') {
      lift = 2; tilt = b.dashDirX * 0.16;
    } else if (b.state === 'spiral') {
      tilt = Math.sin(t * 26) * 0.03; lift = 1;
    } else if (b.state === 'transition') {
      alpha *= 0.68 + 0.28 * Math.sin(t * 24);
      tilt = Math.sin(t * 46) * 0.022;
    } else if (b.state === 'intro') {
      const p = clamp(1 - b.introT / 1.35, 0, 1);
      alpha *= clamp(p * 2, 0, 1);
      lift = (1 - p) * 16;
    }
    g.save();
    const shakeX = b.state === 'stunned' ? Math.sin(t * 34) * 2.2 : 0;
    g.translate(b.x + shakeX, b.y + 16 - lift);
    g.rotate(tilt);
    g.globalAlpha = alpha;
    g.scale(flip, 1);
    if (b.hitFlash > 0) g.filter = 'brightness(2.35) saturate(.55)';
    g.drawImage(b.img, -b.w / 2, -b.h, b.w, b.h);
    g.restore();

    if (b.state === 'stunned') {
      const cy = b.y + 16 - b.h - 14 + Math.sin(t * 5) * 4;
      for (let i = 0; i < 4; i++) {
        const a = t * 4.9 + i * (TAU / 4);
        const sx = b.x + Math.cos(a) * Math.min(46, b.w * 0.32);
        const sy = cy + Math.sin(a) * 10;
        g.save(); starPath(g, sx, sy, 8.5, 3.6, 5, t * 2 + i); g.fillStyle = '#f0b43c'; g.strokeStyle = '#0a171b'; g.lineWidth = 2.2; g.fill(); g.stroke(); g.restore();
      }
    }
    if (b.state === 'windDash') drawAlert(g, b.x, b.y + 16 - b.h - 28 - Math.abs(Math.sin(t * 18)) * 6, '!');
    else if (b.state === 'slamWind') drawAlert(g, b.x, b.y + 16 - b.h - 28 - Math.abs(Math.sin(t * 20)) * 5, '危');
    else if (b.state === 'cast' && b.actType === 'rain') drawAlert(g, b.x, b.y + 16 - b.h - 28 - Math.abs(Math.sin(t * 20)) * 5, '雨');
    else if (b.state === 'cast' && (b.actType === 'fan' || b.actType === 'ring' || b.actType === 'summon')) {
      g.save();
      g.strokeStyle = `rgba(${theme.accentRgb},${0.45 + 0.3 * Math.sin(t * 22)})`;
      g.lineWidth = 4;
      g.setLineDash([10, 8]);
      g.lineDashOffset = -t * 60;
      g.beginPath(); g.arc(b.x, b.y - 4, 46 + 8 * Math.sin(t * 10), 0, TAU); g.stroke();
      g.restore();
    }
  }

  /* =========================================================
     GROUND FX (under entities)
     ========================================================= */
  function drawGroundFx(g, t) {
    for (const q of POSTS) drawPostOrb(g, q, t, theme);
    if (gameState === 'menu') return;
    // spawn rings for mobs
    for (const m of mobs) {
      if (m.spawnT > 0) {
        const prog = clamp(1 - m.spawnT / 0.55, 0, 1);
        g.save();
        g.strokeStyle = `rgba(${m.color},${0.5 + 0.4 * Math.sin(t * 18)})`;
        g.lineWidth = 3;
        g.setLineDash([7, 6]);
        g.lineDashOffset = -t * 40;
        g.beginPath(); g.ellipse(m.x, m.y + 8, 28 + 10 * (1 - prog), 13 + 4 * (1 - prog), 0, 0, TAU); g.stroke();
        g.restore();
      }
      if (m.state === 'wind' && m.chargeCfg) {
        const len = m.chargeSpeed * m.chargeCfg.dur + 18;
        const ang = Math.atan2(m.chargeDirY, m.chargeDirX);
        const blink = 0.74 + 0.26 * Math.sin(t * 23);
        drawLane(g, m.x, m.y + 2, ang, len, m.chargeCfg.width || 46, '255,126,86', blink);
      }
    }
    if (!boss) return;
    const b = boss;
    if (b.state === 'windDash') {
      const len = b.dashSpeed * b.dashDur + 26;
      const ang = Math.atan2(b.dashDirY, b.dashDirX);
      const blink = 0.74 + 0.26 * Math.sin(t * 23);
      drawLane(g, b.x, b.y - 6, ang, len, b.dashWidth || 74, theme.hotRgb, blink);
    }
    if (b.state === 'slamWind') {
      const P = b.act || DEFAULTS.slam;
      const R = P.radius || 135;
      const prog = b.slamDone ? 1 : clamp(1 - b.windT / (b.castTotal || 0.7), 0, 1);
      g.save();
      const grd = g.createRadialGradient(b.x, b.y - 4, R * 0.16, b.x, b.y - 4, R);
      grd.addColorStop(0, `rgba(${theme.hotRgb},${0.07 + 0.16 * prog})`);
      grd.addColorStop(0.84, `rgba(${theme.hotRgb},${0.16 + 0.2 * prog})`);
      grd.addColorStop(1, 'rgba(224,67,46,0.02)');
      g.fillStyle = grd; g.beginPath(); g.arc(b.x, b.y - 4, R, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(255,236,212,.32)'; g.lineWidth = 2;
      g.beginPath(); g.arc(b.x, b.y - 4, R * (0.2 + 0.8 * prog), 0, TAU); g.stroke();
      g.strokeStyle = `rgba(255,214,170,${0.7 + 0.3 * Math.sin(t * 24)})`; g.lineWidth = 5;
      g.setLineDash([16, 11]); g.lineDashOffset = -t * 130;
      g.beginPath(); g.arc(b.x, b.y - 4, R, 0, TAU); g.stroke();
      g.setLineDash([]);
      g.strokeStyle = 'rgba(255,214,170,.42)'; g.lineWidth = 2.5;
      for (let i = 0; i < 8; i++) {
        const an = i * (TAU / 8) + t * 0.5;
        g.beginPath(); g.moveTo(b.x + Math.cos(an) * R * 0.84, b.y - 4 + Math.sin(an) * R * 0.84); g.lineTo(b.x + Math.cos(an) * R * 0.95, b.y - 4 + Math.sin(an) * R * 0.95); g.stroke();
      }
      g.restore();
    }
    if (b.state === 'cast' && b.actType === 'fan') {
      const P = b.act;
      if (P) {
        const o = bossOrigin(b);
        const ang = atan2Aim(o, b.castAim != null ? b.castAim : bossAimAngle(b));
        g.save();
        g.translate(o.x, o.y); g.rotate(ang);
        const len = 250;
        const blink = 0.5 + 0.3 * Math.sin(t * 26);
        const grd = g.createLinearGradient(0, 0, len, 0);
        grd.addColorStop(0, `rgba(${P.color},${0.34 * blink})`); grd.addColorStop(0.7, `rgba(${P.color},${0.16 * blink})`); grd.addColorStop(1, `rgba(${P.color},0)`);
        g.fillStyle = grd;
        g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, len, -P.spread / 2, P.spread / 2); g.closePath(); g.fill();
        g.strokeStyle = `rgba(255,224,190,${0.85 * blink})`; g.lineWidth = 3; g.setLineDash([12, 10]); g.lineDashOffset = -t * 120;
        for (const k of [-1, 1]) { g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(P.spread / 2 * k) * len, Math.sin(P.spread / 2 * k) * len); g.stroke(); }
        g.restore();
      }
    }
    if (b.state === 'spiral') {
      g.save();
      g.strokeStyle = `rgba(${theme.accentRgb},${0.3 + 0.12 * Math.sin(t * 12)})`;
      g.lineWidth = 3; g.setLineDash([9, 13]); g.lineDashOffset = t * 80;
      g.beginPath(); g.arc(b.x, b.y - 4, 76, 0, TAU); g.stroke();
      g.setLineDash([]);
      g.restore();
    }
    // rain / hazards
    drawHazards(g, t);
    // pickup ground rings
    for (const pk of pickups) {
      const col = pk.type === 'heal' ? '55,199,179' : '255,120,70';
      g.save();
      g.strokeStyle = `rgba(${col},${0.4 + 0.22 * Math.sin(t * 4 + pk.seed)})`;
      g.lineWidth = 2.5; g.setLineDash([6, 5]); g.lineDashOffset = t * 16;
      g.beginPath(); g.ellipse(pk.x, pk.y + 10, 25, 10, 0, 0, TAU); g.stroke();
      g.restore();
    }
  }

  function atan2Aim(o, fallback) {
    if (player) return Math.atan2(player.y - o.y, player.x - o.x);
    return fallback;
  }

  function drawLane(g, x, y, ang, len, w, rgb, blink) {
    g.save();
    g.translate(x, y);
    g.rotate(ang);
    const grd = g.createLinearGradient(0, 0, len, 0);
    grd.addColorStop(0, `rgba(${rgb},${0.42 * blink})`);
    grd.addColorStop(0.72, `rgba(${rgb},${0.18 * blink})`);
    grd.addColorStop(1, `rgba(${rgb},0.02)`);
    g.fillStyle = grd;
    g.fillRect(0, -w / 2, len, w);
    g.strokeStyle = `rgba(255,214,176,${0.82 * blink})`;
    g.lineWidth = 3;
    g.setLineDash([18, 12]); g.lineDashOffset = -realTime * 150;
    g.beginPath(); g.moveTo(0, -w / 2); g.lineTo(len, -w / 2); g.moveTo(0, w / 2); g.lineTo(len, w / 2); g.stroke();
    g.setLineDash([]);
    g.strokeStyle = `rgba(255,238,214,${0.58 * blink})`;
    g.lineWidth = 4; g.lineCap = 'round';
    for (let px = 56; px < len - 26; px += 72) {
      g.beginPath(); g.moveTo(px - 12, -w * 0.24); g.lineTo(px + 7, 0); g.lineTo(px - 12, w * 0.24); g.stroke();
    }
    g.fillStyle = `rgba(255,238,214,${0.72 * blink})`;
    g.beginPath(); g.moveTo(len + 12, 0); g.lineTo(len - 16, -w * 0.28); g.lineTo(len - 16, w * 0.28); g.closePath(); g.fill();
    const st = g.createRadialGradient(0, 0, 6, 0, 0, 82);
    st.addColorStop(0, `rgba(${rgb},.3)`); st.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = st; g.beginPath(); g.arc(0, 0, 82, 0, TAU); g.fill();
    g.restore();
  }

  /* =========================================================
     RAIN / CROSSHAIR / SCREEN
     ========================================================= */
  let rain = [];
  function initRain() {
    rain = [];
    const count = Math.round(clamp((W * H) / 15000, 46, 160));
    for (let i = 0; i < count; i++) rain.push(newDrop(true));
  }
  function newDrop(anywhere) {
    const speed = rand(560, 960);
    return { x: rand(-80, W + 120), y: anywhere ? rand(-H, H) : rand(-80, -10), len: rand(11, 30), speed, drift: rand(-150, -80), alpha: rand(0.04, 0.15), w: rand(0.9, 1.7) };
  }
  function updateRain(dt) {
    for (let i = 0; i < rain.length; i++) {
      const d = rain[i];
      d.y += d.speed * dt; d.x += d.drift * dt;
      if (d.y > H + 40 || d.x < -120) { const nd = newDrop(false); nd.x = rand(-40, W + 140); rain[i] = nd; }
    }
  }
  function drawRain(g, menuMode) {
    g.save();
    for (const d of rain) {
      g.strokeStyle = `rgba(175,232,232,${d.alpha * (menuMode ? 0.8 : 1)})`;
      g.lineWidth = d.w;
      g.beginPath(); g.moveTo(d.x, d.y); g.lineTo(d.x + (d.drift / d.speed) * d.len, d.y + d.len); g.stroke();
    }
    g.restore();
  }

  function drawCrosshair(g) {
    if (touchMode) return;
    const x = input.mouseX, y = input.mouseY;
    const p = player;
    if (!p) return;
    const spread = 8 + (p.recoil || 0) * 3 + hitMarker * 28;
    g.save();
    g.translate(Math.round(x) + 0.5, Math.round(y) + 0.5);
    g.lineCap = 'butt';
    g.strokeStyle = 'rgba(5,14,18,.62)'; g.lineWidth = 4;
    for (let i = 0; i < 4; i++) { g.save(); g.rotate((i * Math.PI) / 2); g.beginPath(); g.moveTo(spread, 0); g.lineTo(spread + 9, 0); g.stroke(); g.restore(); }
    g.beginPath(); g.arc(0, 0, spread + 17, 0, TAU); g.stroke();
    g.strokeStyle = 'rgba(243,231,205,.96)'; g.lineWidth = 2;
    for (let i = 0; i < 4; i++) { g.save(); g.rotate((i * Math.PI) / 2); g.beginPath(); g.moveTo(spread, 0); g.lineTo(spread + 8, 0); g.stroke(); g.restore(); }
    g.strokeStyle = 'rgba(243,231,205,.28)'; g.lineWidth = 1.5;
    g.beginPath(); g.arc(0, 0, spread + 17, 0, TAU); g.stroke();
    g.fillStyle = '#e0432e'; g.strokeStyle = 'rgba(5,14,18,.7)'; g.lineWidth = 2;
    g.beginPath(); g.arc(0, 0, 2.6, 0, TAU); g.stroke(); g.fill();
    if (hitMarker > 0) {
      const a = clamp(hitMarker / 0.16, 0, 1);
      g.strokeStyle = `rgba(255,132,88,${a})`; g.lineWidth = 2.6;
      const r1 = spread + 5, r2 = spread + 13;
      for (let i = 0; i < 4; i++) {
        const an = Math.PI / 4 + (i * Math.PI) / 2;
        g.beginPath(); g.moveTo(Math.cos(an) * r1, Math.sin(an) * r1); g.lineTo(Math.cos(an) * r2, Math.sin(an) * r2); g.stroke();
      }
    }
    if (p.reloading) {
      const prog = clamp(1 - p.reloadT / CFG.reloadTime, 0, 1);
      g.strokeStyle = 'rgba(243,231,205,.22)'; g.lineWidth = 3;
      g.beginPath(); g.arc(0, 0, spread + 27, 0, TAU); g.stroke();
      g.strokeStyle = 'rgba(240,180,60,.95)'; g.lineWidth = 3; g.lineCap = 'round';
      g.beginPath(); g.arc(0, 0, spread + 27, -Math.PI / 2, -Math.PI / 2 + TAU * prog); g.stroke();
    }
    g.restore();
  }

  /* =========================================================
     HUD / CAMERA
     ========================================================= */
  function syncHud() {
    if (!player) return;
    const hp = Math.max(0, Math.ceil(player.hp));
    dom.hpNum.textContent = hp;
    dom.hpFill.style.width = clamp((player.hp / player.maxHp) * 100, 0, 100) + '%';
    dom.hpMeter.classList.toggle('low', player.hp <= 32);
    const cdRatio = clamp(player.dashCd / CFG.dashCooldown, 0, 1);
    dom.dashFill.style.width = ((1 - cdRatio) * 100) + '%';
    const dashReady = player.dashCd <= 0;
    dom.dashState.textContent = dashReady ? '就绪' : player.dashCd.toFixed(1) + 's';
    dom.dashState.classList.toggle('ready', dashReady);
    dom.touchDashFill.style.transform = `scaleY(${cdRatio})`;
    dom.touchDash.classList.toggle('cooling', !dashReady);
    dom.touchDash.classList.toggle('ready', dashReady && gameState === 'playing');
    const ammoPct = player.reloading ? clamp(1 - player.reloadT / CFG.reloadTime, 0, 1) : clamp(player.ammo / CFG.magSize, 0, 1);
    dom.ammoFill.style.width = (ammoPct * 100) + '%';
    dom.ammoNum.textContent = player.ammo;
    dom.ammoMax.textContent = CFG.magSize;
    dom.ammoRow.classList.toggle('reloading', player.reloading);
    dom.ammoRow.classList.toggle('low', !player.reloading && player.ammo <= 4);
    dom.ammoState.textContent = player.reloading ? player.reloadT.toFixed(1) + 's' : (player.ammo <= 4 ? '快空了' : '就绪');
    dom.rapidBadge.classList.toggle('hidden', player.rapid <= 0);
    if (player.rapid > 0) dom.rapidTime.textContent = player.rapid.toFixed(1);

    dom.hudLevelLabel.textContent = `第 ${levelIndex + 1}/${BOSSES.length} 关`;
    dom.timeNum.textContent = fmtTime(elapsed);
    dom.scoreNum.textContent = fmtScore(score);

    if (phase === 'mobs' || phase === 'bossIntro') {
      dom.mobObjective.classList.remove('hidden');
      dom.bossObjective.classList.add('hidden');
      dom.mobCount.textContent = `${Math.min(kills, goal)} / ${goal}`;
      dom.mobFill.style.width = clamp((kills / goal) * 100, 0, 100) + '%';
      dom.bossHud.classList.remove('phase-2', 'phase-3', 'phase-4', 'phase-5', 'urgent');
      dom.bossHud.dataset.state = 'mobs';
    } else if (phase === 'boss' && boss) {
      dom.mobObjective.classList.add('hidden');
      dom.bossObjective.classList.remove('hidden');
      dom.bossName.textContent = levelDef.name;
      const total = levelDef.forms.length;
      dom.bossFormNum.textContent = boss.form + 1;
      dom.bossFormTotal.textContent = total;
      dom.bossFill.style.width = clamp((boss.hp / boss.maxHp) * 100, 0, 100) + '%';
      dom.bossHud.classList.toggle('phase-2', boss.form === 1);
      dom.bossHud.classList.toggle('phase-3', boss.form === 2);
      dom.bossHud.classList.toggle('phase-4', boss.form === 3);
      dom.bossHud.classList.toggle('phase-5', boss.form === 4);
      dom.bossHud.classList.toggle('urgent', boss.state === 'windDash' || boss.state === 'dash' || boss.state === 'slamWind' || boss.state === 'spiral');
      dom.bossHud.dataset.state = boss.state;
      const pips = dom.bossPips.children;
      for (let i = 0; i < pips.length; i++) {
        pips[i].classList.toggle('active', i === boss.form && boss.state !== 'dead');
        pips[i].classList.toggle('done', i < boss.form || boss.state === 'dead');
      }
      let label = `形态 ${boss.form + 1}`;
      if (boss.state === 'intro') label = '登场中';
      else if (boss.state === 'transition') label = '换形态中 · 无敌';
      else if (boss.state === 'stunned') label = '撞晕了！集火';
      else if (boss.state === 'windDash') label = '要冲了！';
      else if (boss.state === 'dash') label = '冲撞中';
      else if (boss.state === 'slamWind') label = '震地预警！';
      else if (boss.state === 'spiral') label = '弹幕旋涡！';
      else if (boss.state === 'cast') {
        const map = { fan: '扇形弹幕！', ring: '环形弹幕！', rain: '落雷预警！', summon: '呼叫援军！' };
        label = map[boss.actType] || '蓄力中';
      } else if (boss.state === 'chase') {
        label = `形态 ${boss.form + 1} · ${levelDef.taunts[boss.form] || ''}`;
      } else if (boss.state === 'dead') label = '已击破';
      dom.bossState.textContent = label;
    }

    dom.fxHurt.style.opacity = clamp(hurtFlash, 0, 1).toFixed(3);
    let danger = 0;
    if (gameState === 'playing' && !player.dead) {
      if (player.hp <= 32) danger = 0.32 + 0.2 * Math.sin(realTime * 5.2);
      else if (boss && (boss.state === 'dash' || boss.state === 'spiral')) danger = 0.16;
      else if (hazards.length >= 3) danger = 0.12;
    }
    dom.fxDanger.style.opacity = clamp(danger, 0, 0.75).toFixed(3);
  }

  function hideBossArrow() {
    dom.bossArrow.classList.add('hidden');
  }

  function updateBossArrow() {
    if (gameState !== 'playing' || !boss || boss.state === 'dead' || phase !== 'boss' || calloutOn) { hideBossArrow(); return; }
    const c = bossHitCenter(boss);
    const p = worldToScreen(c.x, c.y);
    const compactLandscape = W <= 900 && H <= 520 && W > H;
    const padX = 58;
    const topPad = compactLandscape ? 82 : (W <= 860 ? 164 : 128);
    const botPad = compactLandscape ? 88 : (touchMode ? 196 : 82);
    if (p.x > padX && p.x < W - padX && p.y > topPad && p.y < H - botPad) { hideBossArrow(); return; }
    const cx = W / 2, cy = H / 2;
    const ang = Math.atan2(p.y - cy, p.x - cx);
    const left = 56, right = W - 56, top = topPad, bottom = H - botPad;
    const hw = Math.max(40, (right - left) / 2), hh = Math.max(40, (bottom - top) / 2);
    const ux = Math.cos(ang), uy = Math.sin(ang);
    const tx = Math.abs(ux) > 0.0001 ? hw / Math.abs(ux) : Infinity;
    const ty = Math.abs(uy) > 0.0001 ? hh / Math.abs(uy) : Infinity;
    const tt = Math.min(tx, ty);
    dom.bossArrow.classList.remove('hidden');
    dom.bossArrow.style.transform = `translate(${(cx + ux * tt).toFixed(1)}px, ${(cy + uy * tt).toFixed(1)}px) translate(-50%, -50%)`;
    dom.bossArrow.style.setProperty('--ang', ang.toFixed(4) + 'rad');
    dom.bossArrowLabel.textContent = `${levelDef.name} ${Math.max(1, Math.round(dist(player.x, player.y, boss.x, boss.y) / 10))}m`;
  }

  function clampCamera(snap) {
    const viewW = W / zoom, viewH = H / zoom;
    const pad = 18;
    let minX, maxX, minY, maxY;
    if (viewW >= WORLD.W + pad * 2) { minX = maxX = WORLD.W / 2; }
    else { minX = viewW / 2 - pad; maxX = WORLD.W - viewW / 2 + pad; }
    if (viewH >= WORLD.H + pad * 2) { minY = maxY = WORLD.H / 2; }
    else { minY = viewH / 2 - pad; maxY = WORLD.H - viewH / 2 + pad; }
    cam.x = clamp(cam.x, minX, maxX);
    cam.y = clamp(cam.y, minY, maxY);
  }

  function updateCamera(dt) {
    if (!player) return;
    const viewW = W / zoom, viewH = H / zoom;
    let tx, ty;
    const activeBoss = phase === 'boss' && boss && boss.state !== 'dead';
    if (activeBoss) {
      const c = bossHitCenter(boss);
      tx = lerp(player.x, c.x, 0.42);
      ty = lerp(player.y, Math.min(player.y, c.y) - 40, 0.42);
      if (c.y > player.y) ty = lerp(player.y, c.y, 0.36);
    } else {
      tx = lerp(player.x, WORLD.W / 2, 0.3);
      ty = lerp(player.y, 540, 0.32) - 20;
    }
    const k = 1 - Math.exp(-dt * 4.6);
    cam.x += (tx - cam.x) * k;
    cam.y += (ty - cam.y) * k;
    if (viewW >= WORLD.W) cam.x = WORLD.W / 2;
    if (viewH >= WORLD.H) cam.y = WORLD.H / 2;
    clampCamera(false);
  }

  /* =========================================================
     LEVEL FLOW
     ========================================================= */
  function resetInput() {
    input.shoot = false;
    input.joyX = input.joyY = input.aimX = input.aimY = 0;
    input.leftActive = input.rightActive = false;
    keys.clear();
    resetStickVisual('move');
    resetStickVisual('aim');
  }

  function startLevel(index) {
    if (!booted) return;
    const li = clamp(index | 0, 0, BOSSES.length - 1);
    audio.init();
    audio.resume();
    audio.start();
    hideCallout();
    dom.menuScreen.classList.add('hidden');
    dom.pauseScreen.classList.add('hidden');
    dom.resultScreen.classList.add('hidden');
    dom.hud.classList.remove('hidden');
    dom.toast.className = 'toast';
    dom.toast.textContent = '';
    dom.menuToast.classList.remove('show');
    toastQueue.length = 0; toastT = 0; toastGap = 0;
    menuToastQueue.length = 0; menuToastT = 0; menuToastGap = 0;

    levelIndex = li;
    levelDef = BOSSES[li];
    theme = THEMES[levelDef.theme];
    menuTheme = theme;
    formCount = levelDef.forms.length;
    obstacles = OBSTACLE_SETS[li].map((o) => Object.assign({}, o));
    buildGround(theme);

    player = createPlayer();
    boss = null;
    mobs = []; pbullets = []; ebullets = []; hazards = []; pickups = []; particles = []; timeouts = [];
    score = 0; elapsed = 0; shots = 0; kills = 0; hits = 0; goal = levelDef.goal; mobsSpawned = 0; formBreaks = 0;
    phase = 'mobs'; bossIntroT = 0; spawnTimer = 0.35; midDrop = false; lastEmergencyKill = 0; hintTimer = 9;
    shake = 0; hurtFlash = 0; hitMarker = 0; dmgAccum = 0; dmgTimer = 0; calloutTimer = 0; calloutOn = false;
    pending = null; resultPrimary = null; debugEvents = [];
    resetInput();
    cam.x = lerp(player.x, BOSS_SPAWN.x, 0.25);
    cam.y = player.y - 110;
    clampCamera(true);
    dom.bossHud.className = 'boss-hud';
    dom.bossHud.dataset.state = 'mobs';
    dom.mobObjective.classList.remove('hidden');
    dom.bossObjective.classList.add('hidden');
    dom.hudHint.classList.remove('hide');
    gameState = 'playing';
    document.body.dataset.state = 'playing';
    showCallout(`第 ${levelDef.level} 关 · ${levelDef.title}`, `擂主：${levelDef.name}`, `先清掉 ${goal} 只小怪，擂主才会登场`, '', 2.0);
    syncHud();
    updateBossArrow();
  }

  function pauseGame() {
    if (gameState !== 'playing') return;
    gameState = 'paused';
    document.body.dataset.state = 'paused';
    resetInput();
    shake = 0;
    dom.pauseSub.textContent = `第 ${levelDef.level} 关 · ${levelDef.name} · ${levelDef.title}`;
    dom.pauseProgress.textContent = phase === 'boss' && boss ? `形态 ${boss.form + 1}/${formCount}` : `清场 ${Math.min(kills, goal)}/${goal}`;
    dom.pauseTime.textContent = fmtTime(elapsed);
    dom.pauseScreen.classList.remove('hidden');
    if (audio.ctx && audio.ctx.state === 'running') audio.ctx.suspend().catch(() => {});
  }

  function resumeGame() {
    if (gameState !== 'paused') return;
    dom.pauseScreen.classList.add('hidden');
    gameState = 'playing';
    document.body.dataset.state = 'playing';
    if (audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume().catch(() => {});
    lastFrame = performance.now();
  }

  function goMenu() {
    gameState = 'menu';
    document.body.dataset.state = 'menu';
    dom.hud.classList.add('hidden');
    dom.pauseScreen.classList.add('hidden');
    dom.resultScreen.classList.add('hidden');
    dom.menuScreen.classList.remove('hidden');
    dom.menuScreen.scrollTop = 0;
    hideCallout();
    hideBossArrow();
    resetInput();
    dom.toast.className = 'toast';
    dom.fxHurt.style.opacity = 0;
    dom.fxDanger.style.opacity = 0;
    prepareMenu();
    if (audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume().catch(() => {});
  }

  function finishResult() {
    if (!pending) return;
    const type = pending.type;
    const victory = type === 'clear';
    const final = victory && levelIndex === BOSSES.length - 1;
    const acc = shots > 0 ? clamp(hits / shots, 0, 1) : 0;
    let finalScore = Math.round(score);
    let rank = 'D';
    let newRecord = false;
    let prev = getRecord(levelDef.level);

    if (victory) {
      finalScore += 1200 + formCount * 300;
      finalScore += Math.round(player.hp) * 20;
      finalScore += Math.max(0, Math.round(levelDef.par + 40 - elapsed)) * 10;
      finalScore += Math.round(acc * 1200);
      if (player.hp >= 68 && elapsed <= levelDef.par) rank = 'S';
      else if (player.hp >= 38 && elapsed <= Math.round(levelDef.par * 1.6)) rank = 'A';
      else rank = 'B';
      const rankPts = { S: 4, A: 3, B: 2, C: 1, D: 0 };
      if (!prev || rankPts[rank] > rankPts[prev.rank] || (rankPts[rank] === rankPts[prev.rank] && finalScore > prev.score)) {
        prev = { rank, score: finalScore, time: elapsed, acc };
        progress.records[String(levelDef.level)] = prev;
        saveProgress();
        newRecord = true;
      } else if (prev) {
        prev = prev;
      }
      progress.unlocked = Math.max(progress.unlocked, Math.min(BOSSES.length, levelDef.level + 1));
      saveProgress();
    }
    const notes = { S: '行云流水，一滴血都没浪费', A: '稳中带狠，节奏在手', B: '有惊无险，过关就行', D: '先熟悉一下擂主的招式' };
    const form = boss ? Math.min(boss.form, levelDef.forms.length - 1) : 0;
    const artFile = bossSpriteFile(levelDef, victory && final ? levelDef.forms.length - 1 : (boss ? form : 0));

    dom.resultScreen.classList.remove('clear', 'fail', 'final');
    dom.resultScreen.classList.add(final ? 'final' : (victory ? 'clear' : 'fail'));
    dom.resultImg.src = artFile;
    dom.resultImg.alt = `${levelDef.name} 形态 ${form + 1}`;
    dom.resultStamp.textContent = victory ? (final ? '冠军' : '击破') : '败北';
    dom.resultKicker.textContent = final ? '十关全破 · 总冠军' : (victory ? `第 ${levelDef.level} 关 · 通关` : `挑战失败 · 第 ${levelDef.level} 关`);
    dom.resultTitle.textContent = final ? '大分武斗会 · 总冠军' : (victory ? '擂主击破！' : '被擂主请出了擂台');
    if (victory) {
      dom.resultSub.textContent = final
        ? '十位擂主、三十二个形态全部打穿。现在，擂台上只剩你了。'
        : `${levelDef.name} 的 ${formCount} 个形态全部打穿，下一关是「${BOSSES[levelIndex + 1].name} · ${BOSSES[levelIndex + 1].title}」。`;
    } else {
      dom.resultSub.textContent = `${levelDef.name} 还站在台上。${phase === 'boss' ? '看清预警，再打一次。' : '先把小怪清利索，再去找他。'}`;
    }
    if (final) {
      const og = overallGrade();
      dom.resultRankLabel.textContent = '十关总评';
      dom.resultRank.textContent = og.grade;
      dom.resultRankNote.textContent = og.grade === 'S' ? '十关全 S，武斗会传说' : og.grade === 'A' ? '十关全破，相当能打' : og.grade === 'B' ? '十关全破，稳扎稳打' : '十关全破，重在参与';
      dom.resultRecordNote.textContent = '十位擂主全部击破，已通过 10 / 10 关。';
      dom.btnNextLabel.textContent = '再战一轮';
      dom.btnRetry.textContent = '重打第 10 关';
      dom.btnRetry.style.display = '';
      dom.btnRoster.style.display = '';
      resultPrimary = () => startLevel(0);
      resultMode = 'final';
    } else if (victory) {
      dom.resultRankLabel.textContent = '本关评级';
      dom.resultRank.textContent = rank;
      dom.resultRankNote.textContent = notes[rank];
      if (newRecord) dom.resultRecordNote.textContent = `新纪录！本关最佳已刷新（${fmtScore(finalScore)} 分）。`;
      else if (prev) dom.resultRecordNote.textContent = `本关最佳 ${fmtScore(prev.score)} 分 · 评级 ${prev.rank} · ${fmtTime(prev.time)}`;
      else dom.resultRecordNote.textContent = '';
      dom.btnNextLabel.textContent = '下一关';
      dom.btnRetry.textContent = '再来一次';
      dom.btnRetry.style.display = '';
      dom.btnRoster.style.display = '';
      resultPrimary = () => startLevel(levelIndex + 1);
      resultMode = 'clear';
    } else {
      dom.resultRankLabel.textContent = '本关评级';
      dom.resultRank.textContent = 'D';
      dom.resultRankNote.textContent = notes.D;
      dom.resultRecordNote.textContent = prev ? `本关最佳 ${fmtScore(prev.score)} 分 · 评级 ${prev.rank} · ${fmtTime(prev.time)}` : '本关最佳：暂无，先拿下一胜。';
      dom.btnNextLabel.textContent = '再来一次';
      dom.btnRetry.style.display = 'none';
      dom.btnRoster.style.display = '';
      resultPrimary = () => startLevel(levelIndex);
      resultMode = 'fail';
    }
    dom.resultTime.textContent = fmtTime(elapsed);
    dom.resultAcc.textContent = Math.round(acc * 100) + '%';
    dom.resultHp.textContent = Math.max(0, Math.round(player.hp));
    dom.resultScore.textContent = fmtScore(finalScore);

    dom.hud.classList.add('hidden');
    hideBossArrow();
    dom.resultScreen.classList.remove('hidden');
    gameState = 'result';
    document.body.dataset.state = 'result';
    pending = null;
    if (audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume().catch(() => {});
  }

  /* =========================================================
     UPDATE LOOP
     ========================================================= */
  function update(dt) {
    shake = Math.max(0, shake - dt * 36);
    hitMarker = Math.max(0, hitMarker - dt);
    hurtFlash = Math.max(0, hurtFlash - dt * 2.5);
    if (calloutTimer > 0) {
      calloutTimer -= dt;
      if (calloutTimer <= 0) {
        dom.callout.classList.remove('show');
        calloutOn = false;
        document.body.classList.remove('callout-on');
      }
    }
    if (hintTimer > 0 && gameState === 'playing') {
      hintTimer -= dt;
      if (hintTimer <= 0) dom.hudHint.classList.add('hide');
    }
    updateToastQueue(dt);
    updateTimeouts(dt);

    if (gameState === 'playing') {
      elapsed += dt;
      updatePlayer(dt);
      updateShooting(dt);
      if (phase === 'mobs') {
        updateMobSpawner(dt);
        updateMobs(dt);
        if (gameState !== 'playing') return;
      } else if (phase === 'bossIntro') {
        bossIntroT -= dt;
        if (bossIntroT <= 0) spawnBoss();
      } else if (phase === 'boss') {
        updateBoss(dt);
        if (gameState !== 'playing') return;
        updateMobs(dt);
        if (gameState !== 'playing') return;
      }
      updateHazards(dt);
      if (gameState !== 'playing') return;
      updatePBullets(dt);
      if (gameState !== 'playing') return;
      updateEBullets(dt);
      if (gameState !== 'playing') return;
      updatePickups(dt);
      if (dmgTimer > 0) {
        dmgTimer -= dt;
        if (dmgTimer <= 0) flushDamageText();
      }
    } else if (gameState === 'ending') {
      if (boss && boss.state === 'dead') boss.deadT += dt;
      if (pending) {
        pending.t -= dt;
        if (pending.t <= 0) {
          finishResult();
          return;
        }
      }
    }
    updateParticles(dt);
    if (player) updateCamera(dt);
    syncHud();
    updateBossArrow();
  }

  /* =========================================================
     RENDER
     ========================================================= */
  function renderMenu(t) {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.fillStyle = '#050c10';
    ctx.fillRect(0, 0, W, H);
    const mz = clamp(Math.min(W / 1420, H / 880) * 1.08, 0.58, 1.12);
    const mx = WORLD.W / 2 + Math.sin(t * 0.06) * 90;
    const my = WORLD.H / 2 + Math.cos(t * 0.05) * 28;
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(mz, mz);
    ctx.translate(-mx, -my);
    if (groundCanvas) ctx.drawImage(groundCanvas, 0, 0);
    drawWorldGlows(ctx, t);
    drawGroundFx(ctx, t);
    for (const o of obstacles) drawObstacle(ctx, o, t);
    ctx.restore();
    drawRain(ctx, true);
  }

  function render(t) {
    if (gameState === 'menu') { renderMenu(t); return; }
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.fillStyle = '#050c10';
    ctx.fillRect(0, 0, W, H);
    const shx = shake > 0.05 ? (rand(-1, 1)) * shake : 0;
    const shy = shake > 0.05 ? (rand(-1, 1)) * shake : 0;
    ctx.save();
    ctx.translate(W / 2 + shx, H / 2 + shy);
    ctx.scale(zoom, zoom);
    ctx.translate(-cam.x, -cam.y);
    if (groundCanvas) ctx.drawImage(groundCanvas, 0, 0);
    drawWorldGlows(ctx, t);
    drawGroundFx(ctx, t);
    for (const o of obstacles) drawObstacle(ctx, o, t);
    drawPickups(ctx, t);

    const pv = player && !player.dead;
    if (pv && boss && player.y < boss.y) { drawPlayer(ctx, t); drawBoss(ctx, t); }
    else { drawBoss(ctx, t); if (pv) drawPlayer(ctx, t); }

    const sorted = mobs.slice().sort((a, b) => a.y - b.y);
    for (const m of sorted) drawMob(ctx, m, t);
    if (phase !== 'mobs' && boss) {
      // redraw player above mobs if the boss is not active? keep simple
    }
    drawPBullets(ctx);
    drawEbullets(ctx, t);
    drawParticles(ctx);
    ctx.restore();

    drawRain(ctx, false);
    if (gameState === 'playing' && !touchMode) drawCrosshair(ctx);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    if (!booted) return;
    const dt = clamp((now - lastFrame) / 1000, 0, 0.034);
    lastFrame = now;
    realTime += dt;
    updateMenuToast(dt);
    if (gameState === 'playing' || gameState === 'ending') {
      update(dt);
      updateRain(dt);
    } else if (gameState === 'paused') {
      // frozen
    } else {
      updateRain(dt * (gameState === 'menu' ? 0.85 : 1));
    }
    render(realTime);
  }

  /* =========================================================
     MENU / ROSTER
     ========================================================= */
  function prepareMenu() {
    const next = getNextLevel();
    levelIndex = next - 1;
    levelDef = BOSSES[levelIndex];
    theme = THEMES[levelDef.theme];
    menuTheme = theme;
    obstacles = OBSTACLE_SETS[levelIndex].map((o) => Object.assign({}, o));
    buildGround(theme);
    buildRoster();
    updateMenuUi();
  }

  function updateMenuUi() {
    const cleared = openLevelCount();
    const next = getNextLevel();
    const all = cleared >= BOSSES.length;
    dom.btnStartLabel.textContent = all ? '再战一轮 · 第 1 关' : (anyCleared() ? `继续挑战 · 第 ${next} 关` : '开始挑战 · 第 1 关');
    dom.btnStart.dataset.level = String(all ? 0 : next - 1);
    const bestScore = Object.values(progress.records).reduce((m, r) => Math.max(m, r && r.score ? r.score : 0), 0);
    dom.menuProgress.innerHTML = cleared > 0
      ? `进度：<b>${cleared}/10</b> 关 · 最高单关 <b>${fmtScore(bestScore)}</b> 分`
      : '进度：尚未开打，从第 1 关开始。';
    dom.rosterProgress.textContent = `已通过 ${cleared} / 10 关`;
    const og = overallGrade();
    dom.rosterGrade.textContent = og.ready ? `总评 ${og.grade}` : (cleared > 0 ? `还差 ${10 - cleared} 关` : '最佳总评 —');
  }

  function buildRoster() {
    const frag = document.createDocumentFragment();
    const next = getNextLevel();
    BOSSES.forEach((b, i) => {
      const unlocked = b.level <= progress.unlocked;
      const rec = getRecord(b.level);
      const th = THEMES[b.theme];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'roster-card' + (rec ? ' cleared' : '') + (!unlocked ? ' locked' : '') + (unlocked && !rec && b.level === next ? ' next' : '');
      btn.dataset.level = String(b.level);
      btn.style.setProperty('--i', String(i));
      btn.style.setProperty('--card-accent', th.accent);
      btn.style.setProperty('--card-accent-rgb', th.accentRgb);
      btn.setAttribute('aria-label', `第 ${b.level} 关 ${b.name}${!unlocked ? '，未解锁' : rec ? '，已通过，评级 ' + rec.rank : '，可挑战'}`);
      let rankHtml;
      if (rec) rankHtml = `<span class="rc-rank">${rec.rank}</span>`;
      else if (!unlocked) rankHtml = '<span class="rc-rank empty">锁</span>';
      else rankHtml = '<span class="rc-rank empty">?</span>';
      let stateText;
      if (rec) stateText = `已通过 · ${fmtTime(rec.time)}`;
      else if (!unlocked) stateText = `先过第 ${b.level - 1} 关`;
      else if (b.level === next) stateText = '下一关';
      else stateText = '可挑战';
      btn.innerHTML =
        `<span class="rc-art"><span class="rc-num">${pad2(b.level)}</span><img src="${bossSpriteFile(b, 0)}" alt="" draggable="false"></span>` +
        `<span class="rc-info"><span class="rc-scene">${b.title}</span><strong>${b.name}</strong><span class="rc-meta">小怪×${b.goal} · 形态×${b.forms.length}</span></span>` +
        `<span class="rc-side">${rankHtml}<span class="rc-state">${stateText}</span></span>`;
      frag.appendChild(btn);
    });
    dom.rosterGrid.innerHTML = '';
    dom.rosterGrid.appendChild(frag);
  }

  /* =========================================================
     INPUT
     ========================================================= */
  function resetStickVisual(which) {
    const s = stickState[which];
    if (!s) return;
    s.el.classList.remove('active');
    s.knob.style.transform = 'translate(0px, 0px)';
  }

  function bindStick(which) {
    const s = stickState[which];
    const el = s.el, knob = s.knob, MAX = 44;
    const updateFromEvent = (e) => {
      const dx = e.clientX - s.cx, dy = e.clientY - s.cy;
      const len = Math.hypot(dx, dy);
      const k = len > MAX ? MAX / len : 1;
      const kx = dx * k, ky = dy * k;
      knob.style.transform = `translate(${kx.toFixed(1)}px, ${ky.toFixed(1)}px)`;
      const nx = kx / MAX, ny = ky / MAX;
      if (which === 'move') { input.joyX = nx; input.joyY = ny; input.leftActive = true; }
      else { input.aimX = nx; input.aimY = ny; input.rightActive = true; }
    };
    const end = (e) => {
      if (s.pointerId !== e.pointerId) return;
      s.pointerId = null;
      input[which === 'move' ? 'leftActive' : 'rightActive'] = false;
      if (which === 'move') { input.joyX = 0; input.joyY = 0; } else { input.aimX = 0; input.aimY = 0; }
      resetStickVisual(which);
    };
    el.addEventListener('pointerdown', (e) => {
      if (gameState !== 'playing') return;
      e.preventDefault();
      audio.init();
      const base = el.querySelector('.stick-base');
      const rect = base.getBoundingClientRect();
      s.cx = rect.left + rect.width / 2;
      s.cy = rect.top + rect.height / 2;
      s.pointerId = e.pointerId;
      el.classList.add('active');
      try { el.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      updateFromEvent(e);
    });
    el.addEventListener('pointermove', (e) => {
      if (s.pointerId !== e.pointerId) return;
      e.preventDefault();
      updateFromEvent(e);
    });
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('lostpointercapture', (e) => { if (s.pointerId === e.pointerId) end(e); });
  }

  function onKeyDown(e) {
    const code = e.code;
    if (code === 'Enter' || code === 'NumpadEnter') {
      if (gameState === 'menu') { e.preventDefault(); startFromMenu(); return; }
      if (gameState === 'result') { e.preventDefault(); if (resultPrimary) resultPrimary(); return; }
      if (gameState === 'paused') { e.preventDefault(); resumeGame(); return; }
      return;
    }
    if (code === 'Escape' || code === 'KeyP') {
      if (gameState === 'playing' || gameState === 'paused') { e.preventDefault(); if (gameState === 'playing') pauseGame(); else resumeGame(); return; }
      if (gameState === 'result') { e.preventDefault(); goMenu(); return; }
      return;
    }
    if (code === 'KeyM') { toggleMute(); return; }
    if (gameState !== 'playing') return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) e.preventDefault();
    if (code === 'ShiftLeft' || code === 'ShiftRight') { if (!e.repeat) tryDash(); return; }
    if (code === 'KeyR') { if (!e.repeat) startReload(); return; }
    keys.add(code);
  }

  function onKeyUp(e) {
    keys.delete(e.code);
  }

  function onPointerMove(e) {
    if (e.pointerType === 'touch') return;
    input.mouseX = e.clientX; input.mouseY = e.clientY;
  }

  function onCanvasPointerDown(e) {
    if (e.pointerType === 'touch') return;
    if (e.button === 0 && gameState === 'playing') {
      input.mouseX = e.clientX; input.mouseY = e.clientY;
      input.shoot = true;
      audio.init();
      e.preventDefault();
    }
  }

  function onPointerUp(e) {
    if (e.pointerType === 'touch') return;
    if (e.button === 0) input.shoot = false;
  }

  function startFromMenu(levelOverride) {
    if (!booted) return;
    let li;
    if (levelOverride != null) li = levelOverride;
    else {
      const next = getNextLevel();
      li = (next === 1 && !anyCleared()) ? 0 : next - 1;
    }
    startLevel(li);
  }

  function bindUi() {
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('pointerdown', onCanvasPointerDown);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    dom.btnStart.addEventListener('click', () => { audio.init(); audio.uiClick(); startFromMenu(Number(dom.btnStart.dataset.level)); });
    dom.btnPause.addEventListener('click', (e) => { e.stopPropagation(); pauseGame(); });
    [dom.btnPause, dom.btnSoundHud].forEach((btn) => btn.addEventListener('pointerdown', (e) => e.stopPropagation()));
    dom.btnResume.addEventListener('click', () => { audio.uiClick(); resumeGame(); });
    dom.btnRestart.addEventListener('click', () => { audio.uiClick(); startLevel(levelIndex); });
    dom.btnQuit.addEventListener('click', () => { audio.uiClick(); goMenu(); });
    dom.btnNext.addEventListener('click', () => { audio.uiClick(); if (resultPrimary) resultPrimary(); });
    dom.btnRetry.addEventListener('click', () => { audio.uiClick(); if (resultMode === 'final') startLevel(BOSSES.length - 1); else startLevel(levelIndex); });
    dom.btnRoster.addEventListener('click', () => { audio.uiClick(); goMenu(); });
    document.querySelectorAll('.js-sound').forEach((btn) => btn.addEventListener('click', (e) => { e.stopPropagation(); toggleMute(); }));

    dom.rosterGrid.addEventListener('click', (e) => {
      const card = e.target.closest('.roster-card');
      if (!card) return;
      const lv = Number(card.dataset.level);
      const b = BOSSES[lv - 1];
      if (lv > progress.unlocked) {
        card.classList.remove('shake');
        void card.offsetWidth;
        card.classList.add('shake');
        audio.init();
        audio.deflect();
        menuToast(`先通过第 ${lv - 1} 关，才能挑战「${b.name}」`, '');
        return;
      }
      audio.init(); audio.uiClick();
      startLevel(lv - 1);
    });

    dom.touchDash.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); tryDash(); });
    dom.touchDash.addEventListener('contextmenu', (e) => e.preventDefault());
    bindStick('move');
    bindStick('aim');

    window.addEventListener('blur', () => {
      resetInput();
      if (gameState === 'playing') pauseGame();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && gameState === 'playing') pauseGame();
    });
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', () => setTimeout(onResize, 120));
  }

  function detectTouch() {
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    const fine = window.matchMedia && window.matchMedia('(pointer: fine)').matches;
    const forced = /(?:\?|&)touch=1/.test(location.search);
    touchMode = forced || coarse || (navigator.maxTouchPoints > 0 && !fine);
    document.body.classList.toggle('touch', touchMode);
  }

  /* =========================================================
     RESIZE / BOOT
     ========================================================= */
  function applyCanvasSize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(W * DPR));
    canvas.height = Math.max(1, Math.round(H * DPR));
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    zoom = clamp(Math.min(W / 1280, H / 800), 0.62, 1.42);
  }

  function onResize() {
    W = Math.max(320, window.innerWidth);
    H = Math.max(320, window.innerHeight);
    applyCanvasSize();
    initRain();
    if (player) clampCamera(true);
  }

  function loadImage(src) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => { IMG[src] = img; resolve(); };
      img.onerror = () => resolve();
      img.src = src;
    });
  }

  async function preloadAssets() {
    const urls = new Set();
    for (const b of BOSSES) for (let i = 0; i < b.forms.length; i++) urls.add(bossSpriteFile(b, i));
    for (const k of Object.keys(MOBS)) urls.add(MOBS[k].sprite);
    await Promise.all(Array.from(urls).map(loadImage));
  }

  async function boot() {
    detectTouch();
    loadProgress();
    loadMuted();
    applyCanvasSize();
    initRain();
    const fontJobs = [];
    if (document.fonts && document.fonts.load) {
      fontJobs.push(document.fonts.load('40px "HuangYou"').catch(() => {}));
      fontJobs.push(document.fonts.load('40px "MaShan"').catch(() => {}));
    }
    await Promise.all([preloadAssets(), Promise.all(fontJobs)]);
    prepareMenu();
    bindUi();
    updateSoundUi();
    booted = true;
    lastFrame = performance.now();
    document.body.dataset.state = 'menu';
    requestAnimationFrame(frame);
  }

  /* =========================================================
     DEBUG HOOKS (only with ?debug)
     ========================================================= */
  function setupDebug() {
    window.__budoDebug = {
      snapshot() {
        return {
          state: gameState, phase, level: levelIndex + 1, elapsed, score, shots, hits, kills, goal, mobsSpawned,
          cam: { x: cam.x, y: cam.y, zoom, w: W, h: H, t: realTime },
          player: player ? { x: player.x, y: player.y, hp: player.hp, rapid: player.rapid, dashCd: player.dashCd, invuln: player.invuln, dead: player.dead, ammo: player.ammo, reloading: player.reloading, reloadT: player.reloadT } : null,
          boss: boss ? { x: boss.x, y: boss.y, hp: boss.hp, maxHp: boss.maxHp, form: boss.form, state: boss.state, formCount, w: boss.w, h: boss.h } : null,
          mobs: mobs.map((m) => ({ type: m.type, x: m.x, y: m.y, hp: m.hp, spawnT: m.spawnT, state: m.state, isAdd: m.isAdd, h: m.h, r: m.r, cx: m.chargeDirX, cy: m.chargeDirY, charge: m.chargeCfg ? { speed: m.chargeSpeed, dur: m.chargeCfg.dur, width: m.chargeCfg.width || 46 } : null })),
          ebullets: ebullets.length, ebulletList: ebullets.map((b) => ({ x: b.x, y: b.y, r: b.r, vx: b.vx, vy: b.vy })), hazards: hazards.length, hazardList: hazards.map((h) => ({ x: h.x, y: h.y, r: h.r, prog: h.t / h.delay })), pbullets: pbullets.length, pickups: pickups.map((p) => ({ x: p.x, y: p.y, type: p.type })),
          calloutOn, events: debugEvents.slice(-16),
        };
      },
      start(level) { startLevel((level || 1) - 1); },
      menu() { goMenu(); },
      place(px, py, bx, by) {
        if (px != null && player) player.x = px;
        if (py != null && player) player.y = py;
        if (bx != null && boss) boss.x = bx;
        if (by != null && boss) boss.y = by;
        clampCamera(true);
      },
      hurtBoss(n) { applyBossDamage(n == null ? 40 : n, { self: false }); syncHud(); },
      hurtPlayer(n) { if (player) { player.invuln = 0; damagePlayer(n == null ? 20 : n, 'debug'); } syncHud(); },
      killMobs(n) {
        let need = n == null ? 1 : n;
        let guard = 0;
        while (need > 0 && guard < 80) {
          guard++;
          let m = mobs.find((q) => !q.isAdd && q.spawnT <= 0.2);
          if (!m) { m = spawnMobAtOpen(levelDef.mobs[mobsSpawned % levelDef.mobs.length], false); mobsSpawned++; m.spawnT = 0; }
          const wasGoal = kills;
          kills++; need--;
          const idx = mobs.indexOf(m); if (idx >= 0) mobs.splice(idx, 1);
          if (kills >= goal && phase === 'mobs') { startBossIntro(); need = 0; }
        }
        syncHud();
      },
      spawnMob(type) { const m = spawnMobAtOpen(type || levelDef.mobs[0], false); m.spawnT = 0; mobsSpawned++; return m; },
      spawnPickup(type) { return spawnPickupAt(type || 'heal'); },
      forceAction(type) {
        if (!boss) return;
        boss.gapT = 0; boss.actionIndex = 0;
        const fd = levelDef.forms[boss.form];
        if (type) {
          const idx = fd.actions.findIndex((a) => a.type === type);
          boss.actionIndex = idx >= 0 ? idx : 0;
          fd.actions = fd.actions.slice(); // no-op guard
          boss._forceType = type;
        }
        startBossAction(boss);
      },
      forceEnd(kind) { if (kind === 'clear') triggerLevelClear(); else startDefeat(); },
      setInvuln(v) { if (player) player.invuln = v == null ? 0 : v; },
      bossScreen() { if (!boss) return null; const c = bossHitCenter(boss); return worldToScreen(c.x, c.y); },
      targetScreen() {
        const tg = nearestTarget();
        return tg ? worldToScreen(tg.x, tg.y) : null;
      },
      nearestMobScreen() {
        let best = null, bd = 1e9;
        for (const m of mobs) { if (m.spawnT > 0.2) continue; const dd = dist(player.x, player.y, m.x, m.y); if (dd < bd) { bd = dd; best = m; } }
        if (!best) return null;
        const c = mobHitCenter(best);
        return worldToScreen(c.x, c.y);
      },
      clearMobs() { for (const m of mobs) { spawnBurst(m.x, m.y - m.h * 0.4, 6, { spMin: 40, spMax: 180, colors: [m.color, '243,231,205'] }); } mobs.length = 0; ebullets.length = 0; },
    };
  }

  boot().then(() => {
    if (new URLSearchParams(location.search).has('debug')) setupDebug();
  }).catch((err) => {
    booted = true;
    document.body.dataset.state = 'menu';
    lastFrame = performance.now();
    requestAnimationFrame(frame);
    console.error(err);
  });
})();
