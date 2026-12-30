/* 鱼甘 · 曜镜 —— 案例深度重构 + 右上角作品悬浮切换全九幕动态换境引擎 */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const cloneVec3 = (v) => [v[0], v[1], v[2]];

  // 默认 6 幕电影机位模板（当作品效果图不足 6 张时，自动赋予不同景别、焦点和暗房压光，让 1~5 张图同样演足 6 幕大片！）
  const AUTO_CAMERA_RIG = [
    { pos: '50% 50%', zoom: 1.00, bright: 0.86, en: 'PRELUDE' },
    { pos: '16% 42%', zoom: 1.26, bright: 0.82, en: 'LIGHT',      copy: ['光定义边界。', '影保留余白。'], sub: 'BOUNDARY BY LIGHT' },
    { pos: '52% 62%', zoom: 1.22, bright: 0.80, en: 'PROPORTION', copy: ['少一分即缺。', '多一分则溢。'], sub: 'EQUILIBRIUM IN STILLNESS' },
    { pos: '84% 48%', zoom: 1.28, bright: 0.78, en: 'PRESENCE',   copy: ['不事喧哗。', '自成场域。'],     sub: 'SPATIAL PRESENCE' },
    { pos: '28% 68%', zoom: 1.32, bright: 0.72, en: 'TACTILE',    copy: ['触觉先于语言。', '结构藏于表面。'], sub: 'TACTILE SURFACE' },
    { pos: '54% 34%', zoom: 1.15, bright: 0.56, en: 'THRESHOLD',  copy: ['由实入微。', '于静见动。'],     sub: 'ENTERING LIQUID DIMENSION' }
  ];

  const DEFAULT_SKY = {
    darkA:  [16, 15, 14], darkB:  [8, 8, 9],
    driftA: [26, 28, 34], driftB: [11, 12, 16],
    lightA: [250, 249, 245], lightB: [236, 234, 228],
    endA:   [16, 17, 21], endB:   [6, 6, 8]
  };
  const DEFAULT_ENV = { b: [0.70, 0.68, 0.64], w: [0.48, 0.36, 0.25], c: [0.16, 0.18, 0.20], d: [0.08, 0.07, 0.06] };

  // 将任意极简或完整作品配置，自适应标准化为完整的 6 幕实景 + 全量 N 图影廊数据结构（支持 1 ~ N 张不固定效果图！）
  function normalizeScene(raw, idx) {
    const num = raw.num || String(idx + 1).padStart(2, '0');
    const name = raw.name || `作品 ${num}`;
    const en = raw.en || `WORK ${num}`;

    // 1. 兼容 images 或 stills 两种写法，支持纯字符串路径或对象，任意数量（1 ~ N 张）
    const rawList = Array.isArray(raw.images) ? raw.images : (Array.isArray(raw.stills) ? raw.stills : []);
    const stills = rawList.map((item, i) => {
      if (typeof item === 'string') {
        return {
          src: item,
          wide: item,
          title: `${name} · ${String(i + 1).padStart(2, '0')}`,
          en: `${en} · ${String(i + 1).padStart(2, '0')}`,
          note: `${name} · ${String(i + 1).padStart(2, '0')} / ${String(rawList.length).padStart(2, '0')}`,
          stageSkip: false
        };
      }
      return {
        src: item.src,
        wide: item.wide || item.src,
        title: item.title || `${name} · ${String(i + 1).padStart(2, '0')}`,
        en: item.en || en,
        note: item.note || `${name} · ${String(i + 1).padStart(2, '0')}`,
        stageSkip: Boolean(item.stageSkip)
      };
    }).filter((x) => Boolean(x.src));

    // 供 01–06 幕全屏实景使用的图池（自动跳过带 stageSkip 的线稿/纯白图；若全为线稿则回退全部图）
    const stagePool = stills.filter((x) => !x.stageSkip);
    const pool = stagePool.length ? stagePool : stills;
    const baseEnv = raw.env || DEFAULT_ENV;
    const actCopies = Array.isArray(raw.actCopies) ? raw.actCopies : [];

    // 2. 自适应生成 01–06 幕实景序列（显式给了 raw.acts 则尊重显式配置；否则自动适配 1 / 2~5 / 6 / >6 张！）
    let acts = [];
    if (Array.isArray(raw.acts) && raw.acts.length >= 6) {
      acts = raw.acts.slice(0, 6);
    } else {
      const m = pool.length;
      for (let i = 0; i < 6; i++) {
        const rig = AUTO_CAMERA_RIG[i];
        const copyOv = actCopies[i] || {};
        let pickIdx = 0;
        let isRepeat = false;
        if (m === 0) {
          pickIdx = -1;
        } else if (m === 1) {
          pickIdx = 0;
          isRepeat = i > 0;
        } else if (m < 6) {
          // 2..5 张：前 m 幕逐张展示原图全景，后续 6-m 幕依次轮回并启用电影机位特写！
          pickIdx = i % m;
          isRepeat = i >= m;
        } else {
          // >= 6 张：从头到尾均匀抽样精选 6 张最具代表性的效果图，全部全景呈现！
          pickIdx = Math.min(m - 1, Math.round((i * (m - 1)) / 5));
          isRepeat = false;
        }
        const imgObj = pickIdx >= 0 ? pool[pickIdx] : { src: '', wide: '' };
        // 首见新图保持更舒展全景；重访同图自动启用不同焦段和焦点机位，避免视觉重复
        const pos = isRepeat ? rig.pos : (i === 0 ? '50% 50%' : (m < 6 ? '50% 50%' : '50% 50%'));
        const zoom = isRepeat ? rig.zoom : (i === 5 ? 1.08 : 1.00);
        const bright = i === 5 ? 0.58 : (isRepeat ? rig.bright : 0.86);
        // 给各幕光场微调一点渐进暗化呼吸，让液态铬银随幕次产生自然光影变化
        const fade = i === 5 ? 0.82 : (1.0 - i * 0.02);
        const env = {
          b: baseEnv.b.map((v) => clamp(v * fade, 0.05, 1.0)),
          w: baseEnv.w.map((v) => clamp(v * (i === 5 ? 0.92 : 1.0), 0.04, 1.0)),
          c: cloneVec3(baseEnv.c),
          d: baseEnv.d.map((v) => clamp(v * fade, 0.01, 0.5))
        };
        acts.push({
          wide: imgObj.wide || imgObj.src,
          portrait: imgObj.src,
          pos,
          zoom,
          bright,
          en: copyOv.en || rig.en,
          copy: copyOv.copy || rig.copy,
          sub: copyOv.sub || rig.sub,
          env
        });
      }
    }

    return {
      id: raw.id || `work-${idx + 1}`,
      num,
      name,
      en,
      thumb: raw.thumb || (pool[0] ? pool[0].src : (stills[0] ? stills[0].src : '')),
      accent: raw.accent || '#E6BC8A',
      defaultForm: raw.defaultForm || 'fluid',
      studioTint: Array.isArray(raw.studioTint) ? raw.studioTint : [1.0, 1.0, 1.0],
      wireRgb: raw.wireRgb || '244, 243, 239',
      statement: Array.isArray(raw.statement) ? raw.statement : ['空间有形。尺度无声。', '以光定界，以简驭繁。'],
      mediumTag: raw.mediumTag || `${en} · ${stills.length} PLATES`,
      driftLines: Array.isArray(raw.driftLines) ? raw.driftLines : ['静默的材质。', '流动的尺度。', '克制的秩序。'],
      sky: raw.sky ? { ...DEFAULT_SKY, ...raw.sky } : DEFAULT_SKY,
      acts,
      stills
    };
  }

  // 从独立配置文件读取全部作品场景并自适应标准化（支持运行时热注入任意数量作品/效果图）
  let SCENES = (Array.isArray(window.YUGAN_SCENES) ? window.YUGAN_SCENES : []).map(normalizeScene);

  const ACTS = [
    { num: '01', en: 'PRELUDE',    dur: 4.8 },
    { num: '02', en: 'LIGHT',      dur: 4.4 },
    { num: '03', en: 'PROPORTION', dur: 4.4 },
    { num: '04', en: 'PRESENCE',   dur: 4.4 },
    { num: '05', en: 'TACTILE',    dur: 4.4 },
    { num: '06', en: 'THRESHOLD',  dur: 4.6 },
    { num: '07', en: 'DRIFT',      dur: 4.4 },
    { num: '08', en: 'GALLERY',    dur: 8.0 },
    { num: '09', en: 'STILLNESS',  dur: 4.6 }
  ];
  const CINEMA_COUNT = 6;
  const MAX_ACT = ACTS.length - 1;
  const TOTAL_SEC = ACTS.reduce((s, a) => s + a.dur, 0);
  const CINEMA_DRIFT_X = [0, -14, 14, -12, 12, -10];

  const FORM_KEYS = ['fluid', 'torus', 'monolith', 'vault'];
  const FORMS = {
    fluid:    { torus: 0, mono: 0, vault: 0, label: '◇ 01 FLUID',    spec: 'SURFACE TENSION · 06 ORBS' },
    torus:    { torus: 1, mono: 0, vault: 0, label: '◇ 02 TORUS',    spec: 'CONTINUOUS LOOP · CHROME' },
    monolith: { torus: 0, mono: 1, vault: 0, label: '◇ 03 MONOLITH', spec: 'FIVE BLADES · ANODIC MIRROR' },
    vault:    { torus: 0, mono: 0, vault: 1, label: '◇ 04 VAULT',    spec: 'SIX-BLADE OCULUS · CORE' }
  };

  const GALLERY_MODES = ['ring', 'helix', 'wave', 'focus'];
  const GALLERY_SCULPT_TARGET = {
    ring:  { scale: 0.92, alpha: 1.00, sx: 0.00, sy: 0.06 },
    helix: { scale: 0.80, alpha: 0.92, sx: -0.02, sy: 0.10 },
    wave:  { scale: 0.86, alpha: 0.96, sx: 0.00, sy: 0.24 },
    focus: { scale: 0.64, alpha: 0.22, sx: 0.00, sy: 0.04 }
  };

  const SECTIONS = [
    { id: 'spaces',     num: '01', name: '室内作品', href: '鱼甘-室内作品.html', image: '图像/空间-木序.webp', countKey: 'spaces',     summary: '居住、展陈与公共空间概念习作，支持多图灯箱与关联模型下载。' },
    { id: 'references', num: '02', name: '网络案例', href: '鱼甘-网络案例.html', image: '图像/案例-展馆.svg', countKey: 'references', summary: '建筑、空间与交互灵感摘录，完整保留原作者署名与原始出处。' },
    { id: 'models',     num: '03', name: '模型下载', href: '鱼甘-模型下载.html', image: '图像/模型-木序.svg', countKey: 'models',     summary: 'OBJ + MTL 练习模型包，标明单位与轴向，一键打包下载。' },
    { id: 'apps',       num: '04', name: '软件设计', href: '鱼甘-软件设计.html', image: '图像/软件-光谱.svg', countKey: 'apps',       summary: '自研图形与设计辅助工具，支持在线试玩及多平台离线包下载。' },
    { id: 'about',      num: '05', name: '关于鱼甘', href: '鱼甘-关于.html',     image: null,                 countKey: null,         summary: '个人站简介试排与品牌双标交互展示。' }
  ];

  const stage = $('stage');
  const sky = $('sky');
  const studioLight = $('studio-light');
  const cinemaStack = $('cinema-stack');
  const cinemaLayers = Array.from(document.querySelectorAll('.cinema-layer'));
  const cinemaPans = cinemaLayers.map((el) => el.querySelector('.cinema-pan'));
  const cinemaSources = cinemaLayers.map((el) => el.querySelector('source'));
  const cinemaImgs = cinemaLayers.map((el) => el.querySelector('img'));
  const sceneVeil = $('scene-veil');
  const liveClock = $('live-clock');
  const wordLayer = $('word-layer');
  const glCanvas = $('gl-canvas');
  const fbCanvas = $('fb-canvas');
  const wireCanvas = $('wire-canvas');
  const wireCtx = wireCanvas.getContext('2d');
  const viscoseWrap = $('viscose-gallery');
  const vgStage = $('vg-stage');
  const vgIndexList = $('vg-index-list');
  const vgIndexTitle = $('vg-index-title');
  const vgActiveCode = $('vg-active-code');
  const worksDock = $('works-dock');
  const wdDot = $('wd-dot');
  const wdCurName = $('wd-cur-name');
  const wdToggle = $('wd-toggle');
  const wdGrid = $('wd-grid');

  const actEls = Array.from(document.querySelectorAll('.act'));
  const actStaggers = actEls.map((el) => ({
    s1: el.querySelectorAll('.stagger-1'),
    s2: el.querySelectorAll('.stagger-2'),
    s3: el.querySelectorAll('.stagger-3')
  }));
  const modeBtns = Array.from(document.querySelectorAll('.mode-btn'));
  const formBtns = Array.from(document.querySelectorAll('.form-btn'));
  const formSpec = $('form-spec');
  const formCycleBtn = $('form-cycle');
  const capsuleWrap = $('capsule-wrap');
  const capsuleTrigger = $('capsule-trigger');
  const dirOverlay = $('dir-overlay');
  const dirList = $('dir-list');
  const revealWrap = document.querySelector('.reveal-wrap');
  const revealFrame = $('reveal-frame');
  const dirSummary = $('dir-summary');
  const dirMeta = $('dir-meta');
  const dirWirePath = $('dir-wire-path');
  const dirWireA = $('dir-wire-a');
  const dirWireMid = $('dir-wire-mid');
  const dirWireB = $('dir-wire-b');
  const topChapter = $('top-chapter');
  const topStills = $('top-stills');
  const topSkip = $('top-skip');
  const topReplay = $('top-replay');
  const playBtn = $('play-toggle');
  const timecodeEl = $('timecode');
  const progressFill = $('progress-fill');
  const progressHead = $('progress-head');
  const stepBtns = Array.from(document.querySelectorAll('.step-nav button'));
  const leaveVeil = $('leave-veil');

  const plb = $('photo-lightbox');
  const plbImg = $('plb-img');
  const plbCounter = $('plb-counter');
  const plbCaption = $('plb-caption');

  const engine = window.ObsidianChromeEngine.createEngine(glCanvas, fbCanvas, stage);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const initScene = SCENES[0];

  const state = {
    sceneIdx: 0,
    sceneId: initScene ? initScene.id : 'dusk',
    dockCollapsed: false,
    phase: 0,
    targetPhase: 0,
    autoPlay: !reduced,
    autoElapsed: 0,
    running: !reduced,
    time: 0,
    form: 'fluid',
    torusW: 0,
    monoW: 0,
    vaultW: 0,
    galleryMode: 'ring',
    galleryActive: 0,
    galleryAngle: 0,
    galleryTargetAngle: 0,
    gScale: 0.92,
    gAlpha: 1.0,
    gShiftX: 0,
    gShiftY: 0.06,
    // 实时平滑插值的物理光场与金属色温（切作品时丝滑流变）
    curEnvB: [0.58, 0.54, 0.48],
    curEnvW: [0.44, 0.34, 0.24],
    curEnvC: [0.09, 0.12, 0.14],
    curEnvD: [0.068, 0.060, 0.052],
    curTint: [1.0, 1.0, 1.0],
    // 实时平滑插值的背景底色（切作品时黑曜/象牙白整场色调同步流变）
    curSky: {
      darkA:  cloneVec3(initScene.sky.darkA),  darkB:  cloneVec3(initScene.sky.darkB),
      driftA: cloneVec3(initScene.sky.driftA), driftB: cloneVec3(initScene.sky.driftB),
      lightA: cloneVec3(initScene.sky.lightA), lightB: cloneVec3(initScene.sky.lightB),
      endA:   cloneVec3(initScene.sky.endA),   endB:   cloneVec3(initScene.sky.endB)
    },
    skyDirty: true,
    px: 0,
    py: 0,
    targetPx: 0,
    targetPy: 0,
    pulse: 0,
    pulseTime: 0,
    menuOpen: false,
    photoOpen: false,
    photoIdx: 0,
    previewIdx: 0,
    lastTs: 0,
    wheelLock: 0,
    wheelAcc: 0,
    touchX: null,
    touchY: null,
    fpsSamples: [],
    wireW: 1,
    wireH: 1,
    wireDirty: true
  };

  let revealEls = [];
  let vgCards = [];
  let vgIndexBtns = [];
  let vgPose = [];
  let wdBtns = [];
  let currentPhotos = initScene ? initScene.stills : [];
  let sceneZooms = [1, 1, 1, 1, 1, 1];
  let flashTimer = null;

  function curScene() {
    return SCENES[state.sceneIdx] || SCENES[0];
  }

  function mixRGB(a, b, t) {
    return [
      Math.round(lerp(a[0], b[0], t)),
      Math.round(lerp(a[1], b[1], t)),
      Math.round(lerp(a[2], b[2], t))
    ];
  }
  const rgb = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;

  function mixVec3(a, b, t) {
    return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  }

  function lerpVec3InPlace(cur, target, alpha) {
    let moved = false;
    for (let i = 0; i < 3; i++) {
      const next = lerp(cur[i], target[i], alpha);
      if (Math.abs(next - cur[i]) > 0.0004) moved = true;
      cur[i] = next;
    }
    return moved;
  }

  function getTargetEnvPalette(ph) {
    const sc = curScene();
    const acts = sc.acts;
    const p = clamp(ph, 0, CINEMA_COUNT - 1);
    const i0 = Math.floor(p);
    const i1 = Math.min(CINEMA_COUNT - 1, i0 + 1);
    const f = smoothstep(0, 1, p - i0);
    const A = acts[i0].env;
    const B = acts[i1].env;
    return {
      b: mixVec3(A.b, B.b, f),
      w: mixVec3(A.w, B.w, f),
      c: mixVec3(A.c, B.c, f),
      d: mixVec3(A.d, B.d, f)
    };
  }

  function prewarmCinemaImages() {
    cinemaImgs.forEach((img, idx) => {
      if (!img) return;
      const run = () => { if (typeof img.decode === 'function') img.decode().catch(() => {}); };
      if (idx === 0) run();
      else setTimeout(run, 80 * idx);
    });
  }

  function updateClock() {
    if (!liveClock) return;
    const d = new Date();
    liveClock.textContent = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }
  updateClock();
  setInterval(updateClock, 15000);

  function actStartSec(idx) {
    let s = 0;
    for (let i = 0; i < idx; i++) s += ACTS[i].dur;
    return s;
  }

  function elapsedToPhase(sec) {
    const s = clamp(sec, 0, TOTAL_SEC);
    let acc = 0;
    for (let i = 0; i < MAX_ACT; i++) {
      const end = acc + ACTS[i].dur;
      if (s < end) return i + smoothstep(end - 1.55, end, s);
      acc = end;
    }
    return MAX_ACT;
  }

  function getReturnHash() {
    const idx = clamp(Math.round(state.targetPhase) + 1, 3, 9);
    let h = `#p${idx}`;
    if (state.form !== 'fluid') h += `-${state.form}`;
    if (idx === 8 && state.galleryMode !== 'ring') h += `-${state.galleryMode}`;
    return h;
  }

  function applyHash() {
    const raw = (location.hash || '').replace(/^#/, '').toLowerCase();
    if (!raw) return false;
    // 支持在任意锚点末尾附带 @sceneId（例如 #p3@timber 或 #p8-monolith-wave@step）
    const parts = raw.split('@');
    const mainRaw = parts[0];
    const hashScene = parts[1] || null;
    if (hashScene && SCENES.some((s) => s.id === hashScene)) {
      setScene(hashScene, { immediate: true, syncForm: false, flash: false });
    }
    const m = mainRaw.match(/^p([1-9])(?:-(fluid|torus|monolith|vault))?(?:-(ring|helix|wave|focus))?(?:-(menu))?$/);
    if (!m) return false;
    const idx = Number(m[1]) - 1;
    const fm = m[2] || null;
    const gm = m[3] || null;
    const openMenu = Boolean(m[4]);
    state.phase = idx;
    state.targetPhase = idx;
    state.autoPlay = false;
    state.autoElapsed = actStartSec(idx);
    if (fm) setForm(fm, true);
    if (gm) setGalleryMode(gm, true);
    if (openMenu && idx >= 2) {
      openDir(false);
    } else {
      closeDir(false);
      closePhoto();
    }
    return true;
  }

  // 构建右上角作品小图悬浮切换窗（自动标注每套作品的实际张数，支持 1 ~ N 套作品自由增减）
  function buildWorksDock() {
    if (!wdGrid || !SCENES.length) return;
    wdGrid.innerHTML = '';
    wdBtns = [];
    SCENES.forEach((sc, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'wd-item';
      btn.dataset.scene = sc.id;
      btn.setAttribute('aria-pressed', String(idx === state.sceneIdx));
      btn.setAttribute('aria-label', `切换首页全部场景为作品：${sc.name}（共 ${sc.stills.length} 张）`);
      btn.innerHTML = `
        <img src="${sc.thumb}" alt="${sc.name} 缩略图" loading="eager">
        <span class="wd-num">${sc.num}</span>
        <span class="wd-cnt">${sc.stills.length}P</span>
        <span class="wd-name">${sc.name}</span>
      `;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        setScene(sc.id, { immediate: false, syncForm: true, flash: true });
      });
      wdGrid.appendChild(btn);
      wdBtns.push(btn);
    });
  }

  function toggleWorksDock(forceCollapsed) {
    state.dockCollapsed = typeof forceCollapsed === 'boolean' ? forceCollapsed : !state.dockCollapsed;
    worksDock.classList.toggle('is-collapsed', state.dockCollapsed);
    wdToggle.textContent = state.dockCollapsed ? '+' : '—';
    wdToggle.setAttribute('aria-expanded', String(!state.dockCollapsed));
  }

  // 核心：点击右上角作品小图，整站九幕实景、机位、诗意排字、WebGL 光场色温、背景底色与幕 08 3D 影廊全量联动切换！
  function setScene(sceneId, opts = {}) {
    const idx = SCENES.findIndex((s) => s.id === sceneId);
    if (idx < 0) return false;
    const isSame = idx === state.sceneIdx && !opts.force;
    const sc = SCENES[idx];
    state.sceneIdx = idx;
    state.sceneId = sc.id;
    stage.dataset.scene = sc.id;
    currentPhotos = sc.stills || [];

    try { sessionStorage.setItem('yugan_scene', sc.id); } catch (_) {}

    // 1. 极轻光学过门 + 水银涟漪脉冲
    if (opts.flash && sceneVeil && !reduced && !isSame) {
      sceneVeil.classList.add('is-flash');
      clearTimeout(flashTimer);
      flashTimer = setTimeout(() => sceneVeil.classList.remove('is-flash'), 170);
    }
    if (!opts.immediate && !isSame) {
      triggerPulse();
    }

    // 2. 更新右上角悬浮窗状态与指示点色
    wdBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.scene === sc.id)));
    if (wdCurName) wdCurName.textContent = `${sc.num} ${sc.name}`;
    if (wdDot) wdDot.style.background = sc.accent || '#E6BC8A';
    const a1Dot = $('a1-dot');
    if (a1Dot) {
      a1Dot.style.background = sc.accent || '#E6BC8A';
      a1Dot.style.boxShadow = `0 0 10px ${sc.accent || '#E6BC8A'}`;
    }

    // 3. 热替换 01–06 幕全部宽银幕与竖屏效果图 + 电影机位取景参数
    sc.acts.forEach((aCfg, i) => {
      if (i >= CINEMA_COUNT) return;
      const srcEl = cinemaSources[i];
      const imgEl = cinemaImgs[i];
      sceneZooms[i] = aCfg.zoom || 1.0;
      if (srcEl && srcEl.getAttribute('srcset') !== aCfg.portrait) {
        srcEl.setAttribute('srcset', aCfg.portrait);
      }
      if (imgEl) {
        if (imgEl.getAttribute('src') !== aCfg.wide) {
          imgEl.setAttribute('src', aCfg.wide);
        }
        imgEl.style.objectPosition = aCfg.pos || '50% 50%';
        // 仅在非 1.0 亮度时做微弱暗房压暗（不叠加 blur），保障高对比白字清晰可读
        imgEl.style.filter = (aCfg.bright && aCfg.bright !== 1) ? `brightness(${aCfg.bright})` : '';
      }
      ACTS[i].en = aCfg.en || ACTS[i].en;
    });
    prewarmCinemaImages();

    // 4. 联动更新各幕极克制建筑诗学文案与遥测标签
    const elTag = $('a1-scene-tag');
    const elStmt = $('a1-statement');
    const elTeleS = $('a1-tele-scene');
    const elTeleM = $('a1-tele-medium');
    if (elTag) elTag.textContent = `${sc.num} · ${sc.en}`;
    if (elStmt && sc.statement) elStmt.innerHTML = `${sc.statement[0]}<br>${sc.statement[1]}`;
    if (elTeleS) elTeleS.textContent = `${sc.num} / ${sc.name} · ${sc.en}`;
    if (elTeleM) elTeleM.textContent = sc.mediumTag || 'CHROME · STILL · ORDER';

    if (sc.acts[1] && sc.acts[1].copy) {
      if ($('a2-kicker')) $('a2-kicker').textContent = `02 / ${sc.acts[1].en} · STUDY`;
      if ($('a2-h2')) $('a2-h2').innerHTML = `${sc.acts[1].copy[0]}<br>${sc.acts[1].copy[1]}`;
      if ($('a2-sub')) $('a2-sub').textContent = sc.acts[1].sub || '';
      if ($('a2-en')) $('a2-en').textContent = sc.acts[1].en || 'LIGHT';
    }
    if (sc.acts[2] && sc.acts[2].copy) {
      if ($('a3-h2')) $('a3-h2').innerHTML = `${sc.acts[2].copy[0]}<br>${sc.acts[2].copy[1]}`;
      if ($('a3-sub')) $('a3-sub').textContent = sc.acts[2].sub || '';
    }
    if (sc.acts[3] && sc.acts[3].copy) {
      if ($('a4-kicker')) $('a4-kicker').textContent = `04 / ${sc.acts[3].en}`;
      if ($('a4-h2')) $('a4-h2').innerHTML = `${sc.acts[3].copy[0]}<br>${sc.acts[3].copy[1]}`;
      if ($('a4-sub')) $('a4-sub').textContent = sc.acts[3].sub || '';
    }
    if (sc.acts[4] && sc.acts[4].copy) {
      if ($('a5-h2')) $('a5-h2').innerHTML = `${sc.acts[4].copy[0]}<br>${sc.acts[4].copy[1]}`;
      if ($('a5-tag')) $('a5-tag').innerHTML = (sc.acts[4].sub || 'TACTILE SURFACE').replace(/\s+/, '<br>');
    }
    if (sc.acts[5] && sc.acts[5].copy) {
      if ($('a6-h2')) $('a6-h2').innerHTML = `${sc.acts[5].copy[0]}<br>${sc.acts[5].copy[1]}`;
      if ($('a6-sub')) $('a6-sub').textContent = sc.acts[5].sub || '';
    }
    if (sc.driftLines && $('a7-h2')) {
      $('a7-h2').innerHTML = sc.driftLines.join('<br>');
    }
    if ($('a7-kicker')) $('a7-kicker').textContent = `07 / DRIFT · ${sc.en}`;
    if (topStills) topStills.textContent = `STILLS ${String(currentPhotos.length).padStart(2, '0')}`;
    if (vgIndexTitle) vgIndexTitle.textContent = `${sc.name} · ARCHIVE`;

    // 5. 同步推荐雕塑形态（不打断自动播放以外的手动操作意图）
    if (opts.syncForm && sc.defaultForm) {
      setForm(sc.defaultForm, Boolean(opts.immediate));
    }

    // 6. 立即或平滑同步光场色盘与天空底色
    const envTarget = getTargetEnvPalette(state.phase);
    if (opts.immediate || reduced) {
      state.curEnvB = cloneVec3(envTarget.b);
      state.curEnvW = cloneVec3(envTarget.w);
      state.curEnvC = cloneVec3(envTarget.c);
      state.curEnvD = cloneVec3(envTarget.d);
      state.curTint = cloneVec3(sc.studioTint);
      Object.keys(state.curSky).forEach((k) => { state.curSky[k] = cloneVec3(sc.sky[k]); });
    }
    state.skyDirty = true;

    // 7. 彻底重建幕 08 3D 空间拓扑影廊卡片与右侧索引表（若作品仅 1 张图，自动切入单幅高定 FOCUS + ASCII 粒子光环态！）
    state.galleryActive = 0;
    state.galleryTargetAngle = 0;
    state.galleryAngle = 0;
    if (currentPhotos.length === 1 && !opts.keepMode) {
      setGalleryMode('focus', Boolean(opts.immediate));
    } else if (currentPhotos.length > 1 && state.galleryMode === 'focus' && opts.flash) {
      setGalleryMode('ring', false);
    }
    buildViscoseGallery();

    // 强制刷新顶栏章节文字与背景
    uiCache.cur = -1;
    uiCache.phaseQ = -1;
    syncUI(true);
    return true;
  }

  function setForm(key, immediate = false) {
    if (!FORMS[key]) return;
    state.form = key;
    if (immediate) {
      state.torusW = FORMS[key].torus;
      state.monoW = FORMS[key].mono;
      state.vaultW = FORMS[key].vault;
    }
    formBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.form === key)));
    if (formSpec) formSpec.textContent = FORMS[key].spec;
    if (formCycleBtn) formCycleBtn.textContent = FORMS[key].label;
  }

  function stepForm(delta = 1) {
    state.autoPlay = false;
    const i = FORM_KEYS.indexOf(state.form);
    setForm(FORM_KEYS[(i + delta + FORM_KEYS.length) % FORM_KEYS.length], false);
    triggerPulse();
    syncUI();
  }

  function setGalleryMode(mode, immediate = false) {
    if (!GALLERY_MODES.includes(mode)) return;
    state.galleryMode = mode;
    viscoseWrap.dataset.mode = mode;
    modeBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
    if (immediate) {
      const tg = GALLERY_SCULPT_TARGET[mode];
      state.gScale = tg.scale;
      state.gAlpha = tg.alpha;
      state.gShiftX = tg.sx;
      state.gShiftY = tg.sy;
    }
    syncGallerySelectionUI();
  }

  function setGalleryActive(idx, stopAuto = true) {
    if (!currentPhotos.length) return;
    state.galleryActive = (idx + currentPhotos.length) % currentPhotos.length;
    if (stopAuto) state.autoPlay = false;
    const step = (Math.PI * 2) / currentPhotos.length;
    state.galleryTargetAngle = -state.galleryActive * step;
    syncGallerySelectionUI();
  }

  function syncGallerySelectionUI() {
    vgCards.forEach((c, i) => c.classList.toggle('is-selected', i === state.galleryActive));
    vgIndexBtns.forEach((b, i) => {
      const active = i === state.galleryActive;
      b.classList.toggle('is-cur', active);
      if (active && vgIndexList && vgIndexList.scrollHeight > vgIndexList.clientHeight + 4) {
        const top = b.offsetTop - vgIndexList.clientHeight * 0.4;
        vgIndexList.scrollTop = Math.max(0, top);
      }
    });
    if (vgActiveCode) {
      vgActiveCode.textContent = `${String(state.galleryActive + 1).padStart(2, '0')} / ${String(currentPhotos.length).padStart(2, '0')}`;
    }
    // 只有 1 张图时隐藏左右步进箭头，保留 VIEW STILL ↗
    const single = currentPhotos.length <= 1;
    if ($('vg-prev')) $('vg-prev').hidden = single;
    if ($('vg-next')) $('vg-next').hidden = single;
  }

  function buildViscoseGallery() {
    vgStage.innerHTML = '';
    if (vgIndexList) vgIndexList.innerHTML = '';
    vgCards = [];
    vgIndexBtns = [];
    vgPose = currentPhotos.map(() => ({ x: 0, y: 0, z: -260, rx: 0, ry: 0, rz: 0, sc: 0.4, op: 0 }));

    currentPhotos.forEach((p, idx) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'vg-card' + (idx === state.galleryActive ? ' is-selected' : '');
      card.dataset.idx = String(idx);
      card.dataset.num = String(idx + 1).padStart(2, '0');
      card.setAttribute('aria-label', `${p.title}，点击聚焦或赏析`);
      card.innerHTML = `<img src="${p.src}" alt="${p.title}" loading="lazy"><span class="vg-card-pill">VIEW ↗</span>`;
      card.addEventListener('click', (e) => {
        e.stopPropagation();
        state.autoPlay = false;
        if (state.galleryMode === 'focus' && state.galleryActive === idx) {
          openPhoto(idx);
          return;
        }
        setGalleryActive(idx, true);
        if (state.galleryMode !== 'focus') setGalleryMode('focus', false);
        triggerPulse();
      });
      card.addEventListener('mouseenter', () => {
        if (state.galleryMode !== 'focus' && Math.abs(state.phase - 7) < 0.45) {
          setGalleryActive(idx, false);
        }
      });
      vgStage.appendChild(card);
      vgCards.push(card);

      if (vgIndexList) {
        const li = document.createElement('li');
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = idx === state.galleryActive ? 'is-cur' : '';
        btn.innerHTML = `<span class="ix-num">${String(idx + 1).padStart(2, '0')}</span><span class="ix-name">${p.title}</span>`;
        btn.addEventListener('mouseenter', () => setGalleryActive(idx, true));
        btn.addEventListener('focus', () => setGalleryActive(idx, true));
        btn.addEventListener('click', () => {
          setGalleryActive(idx, true);
          if (state.galleryMode !== 'focus') setGalleryMode('focus', false);
          else openPhoto(idx);
        });
        li.appendChild(btn);
        vgIndexList.appendChild(li);
        vgIndexBtns.push(btn);
      }
    });
    viscoseWrap.dataset.mode = state.galleryMode;
    syncGallerySelectionUI();
  }

  function getGalleryBaseSize(vw, vh) {
    const narrow = vw <= 960;
    const baseW = narrow ? clamp(Math.round(vw * 0.50), 156, 210) : clamp(Math.round(Math.min(vw * 0.215, vh * 0.365)), 240, 310);
    const baseH = Math.round(baseW * 1.25);
    return { narrow, baseW, baseH };
  }

  function updateViscoseGallery(dt) {
    const ph = state.phase;
    const vis = clamp(1 - smoothstep(0.18, 0.72, Math.abs(ph - 7.0)), 0, 1);

    if (vis <= 0.004 || !vgCards.length) {
      if (viscoseWrap.classList.contains('is-active')) {
        viscoseWrap.classList.remove('is-active');
        viscoseWrap.style.opacity = '0';
        viscoseWrap.setAttribute('aria-hidden', 'true');
      }
      return;
    }

    if (!viscoseWrap.classList.contains('is-active')) {
      viscoseWrap.classList.add('is-active');
      viscoseWrap.setAttribute('aria-hidden', 'false');
    }
    viscoseWrap.style.opacity = vis.toFixed(3);

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const { narrow, baseW, baseH } = getGalleryBaseSize(vw, vh);
    viscoseWrap.style.setProperty('--vg-w', `${baseW}px`);
    viscoseWrap.style.setProperty('--vg-h', `${baseH}px`);

    const mode = state.galleryMode;
    const n = vgCards.length;
    // 支持 1 ~ N 张不固定张数：超过 12 张时启用以当前激活张为中心的 12 槽滑动 3D 视窗，永远满帧 60fps 且绝不拥挤！
    const MAX_RING_VISIBLE = 12;
    const visibleCount = Math.min(n, MAX_RING_VISIBLE);
    const thumbScale = (narrow ? 0.42 : 0.39) * (visibleCount > 9 ? 0.88 : (visibleCount <= 3 ? 1.12 : 1.0));
    const step = (Math.PI * 2) / Math.max(visibleCount, 1);

    if (mode === 'ring' && state.running && !reduced && n > 1) {
      state.galleryTargetAngle += dt * 0.16;
    }
    const angEase = reduced ? 1 : 1 - Math.exp(-dt * 5.2);
    state.galleryAngle = lerp(state.galleryAngle, state.galleryTargetAngle, angEase);

    const poseEase = reduced ? 1 : 1 - Math.exp(-dt * 6.8);
    const rxPtr = state.py * (narrow ? 4 : 7);
    const ryPtr = state.px * (narrow ? 6 : 10);

    for (let i = 0; i < n; i++) {
      let tx = 0, ty = 0, tz = 0, trx = 0, try_ = 0, trz = 0, tsc = thumbScale, top = 1;
      let rel = i - state.galleryActive;
      if (rel > n / 2) rel -= n;
      if (rel < -n / 2) rel += n;

      // 当总张数 > 12 时，超出中心 12 槽视窗的卡片平滑退隐，保持 3D 阵列清爽且零性能压力
      const outOfWindow = n > MAX_RING_VISIBLE && Math.abs(rel) > Math.floor(MAX_RING_VISIBLE / 2);

      if (n === 1) {
        // 单图作品：无论何种模式都优雅居中 1:1 展示（FOCUS 态带 ASCII 光环，其余态与液态雕塑平衡共处）
        const isFocus = mode === 'focus';
        tx = state.px * 8;
        ty = (narrow ? 56 : -8) - state.py * 6;
        tz = 0;
        trx = rxPtr * 0.45;
        try_ = ryPtr * 0.55;
        trz = 0;
        tsc = isFocus ? 1.0 : (narrow ? 0.72 : 0.82);
        top = 1.0;
      } else if (outOfWindow) {
        tx = (rel > 0 ? 1 : -1) * vw * 0.32;
        ty = 0;
        tz = -360;
        tsc = thumbScale * 0.45;
        top = 0.0;
      } else if (mode === 'ring') {
        const ringSlot = n <= MAX_RING_VISIBLE ? i : rel;
        const a = (n <= MAX_RING_VISIBLE ? (ringSlot * step + state.galleryAngle) : (ringSlot * step)) - Math.PI * 0.5;
        const radX = narrow ? Math.min(vw * 0.35, 146) : Math.min(vw * 0.225, vh * 0.34, 305);
        const radY = narrow ? Math.min(vh * 0.20, 152) : Math.min(vh * 0.295, 250);
        tx = Math.cos(a) * radX + state.px * 10;
        ty = Math.sin(a) * radY + (narrow ? 56 : -8) - state.py * 8;
        tz = Math.sin(a) * 38;
        trz = n === 2 ? 0 : ((a + Math.PI * 0.5) * 180) / Math.PI;
        trx = rxPtr * 0.4;
        try_ = ryPtr * 0.4;
        tsc = (i === state.galleryActive ? 1.12 : 0.94) * thumbScale;
        top = 0.98;
      } else if (mode === 'helix') {
        const u = rel;
        const a = u * 0.64 + state.time * (reduced ? 0 : 0.24);
        const spanFactor = visibleCount <= 3 ? 1.45 : (visibleCount <= 5 ? 1.18 : 1.0);
        const spanX = (narrow ? vw * 0.11 : Math.min(vw * 0.066, 86)) * spanFactor;
        const radZ = narrow ? 90 : 185;
        tx = u * spanX + Math.sin(a) * (narrow ? 22 : 44);
        ty = u * (narrow ? 16 : -26) + Math.cos(a) * (narrow ? 20 : 42) + (narrow ? 54 : 0);
        tz = Math.cos(a) * radZ - Math.abs(u) * 24;
        try_ = -Math.sin(a) * 34 + ryPtr;
        trx = Math.cos(a) * 12 + rxPtr;
        trz = u * -3.6;
        tsc = clamp(1.22 - Math.abs(u) * 0.085, 0.72, 1.24) * thumbScale;
        top = clamp(1.0 - Math.abs(u) * 0.09, 0.52, 1.0);
      } else if (mode === 'wave') {
        const u = rel;
        const isSel = i === state.galleryActive;
        const gapFactor = visibleCount <= 3 ? 1.42 : (visibleCount <= 5 ? 1.15 : 1.0);
        const gap = (narrow ? 36 : Math.min(vw * 0.056, 72)) * gapFactor;
        const wave = Math.sin(u * 0.85 + state.time * (reduced ? 0 : 1.1)) * (narrow ? 14 : 26);
        tx = u * gap + (isSel ? 0 : (u > 0 ? 20 : -20));
        ty = wave + (narrow ? 72 : 56) + (isSel ? -14 : 0);
        tz = isSel ? 90 : -Math.abs(u) * 42;
        try_ = isSel ? ryPtr * 0.65 : (u >= 0 ? -42 : 42) + ryPtr * 0.25;
        trx = isSel ? rxPtr * 0.5 : 8 + rxPtr * 0.25;
        trz = isSel ? 0 : u * 2.0;
        tsc = (isSel ? 1.44 : clamp(1.02 - Math.abs(u) * 0.06, 0.78, 1.04)) * thumbScale;
        top = isSel ? 1.0 : clamp(0.96 - Math.abs(u) * 0.07, 0.58, 0.96);
      } else {
        const isSel = i === state.galleryActive;
        if (isSel) {
          tx = state.px * 8;
          ty = (narrow ? 56 : -8) - state.py * 6;
          tz = 0;
          trx = rxPtr * 0.45;
          try_ = ryPtr * 0.55;
          trz = 0;
          tsc = 1.0;
          top = 1.0;
        } else {
          const side = rel > 0 ? 1 : -1;
          const rank = Math.abs(rel);
          tx = Math.sin(rel * 0.82) * (narrow ? 64 : 138);
          ty = side * vh * 0.44 + (rank - 1) * side * 28;
          tz = -100 - rank * 36;
          trx = side * -18;
          try_ = rel * 12;
          trz = rel * 5;
          tsc = clamp(0.82 - rank * 0.08, 0.52, 0.82) * thumbScale;
          top = (narrow && side < 0) ? 0.0 : (rank <= 2 ? 0.68 : 0.0);
        }
      }

      const settle = smoothstep(0.0, 1.0, vis);
      const p = vgPose[i];
      p.x = lerp(p.x, tx * settle, poseEase);
      p.y = lerp(p.y, ty * settle, poseEase);
      p.z = lerp(p.z, lerp(-260, tz, settle), poseEase);
      p.rx = lerp(p.rx, trx, poseEase);
      p.ry = lerp(p.ry, try_, poseEase);
      p.rz = lerp(p.rz, trz, poseEase);
      p.sc = lerp(p.sc, tsc * lerp(0.55, 1.0, settle), poseEase);
      p.op = lerp(p.op, top, poseEase);

      const el = vgCards[i];
      el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, ${p.z.toFixed(1)}px) rotateX(${p.rx.toFixed(2)}deg) rotateY(${p.ry.toFixed(2)}deg) rotateZ(${p.rz.toFixed(2)}deg) scale3d(${p.sc.toFixed(3)}, ${p.sc.toFixed(3)}, 1)`;
      el.style.opacity = (p.op * settle).toFixed(3);
      el.style.zIndex = String(Math.round(500 + p.z));
      el.style.pointerEvents = (vis > 0.65 && p.op > 0.25) ? 'auto' : 'none';
    }
  }

  function resizeWireCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.max(1, Math.round(window.innerWidth * dpr));
    const h = Math.max(1, Math.round(window.innerHeight * dpr));
    if (wireCanvas.width !== w || wireCanvas.height !== h) {
      wireCanvas.width = w;
      wireCanvas.height = h;
    }
    state.wireW = window.innerWidth;
    state.wireH = window.innerHeight;
    wireCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  const ASCII_GLYPHS = '.:-=+*#%@';

  function renderWireLayer() {
    const W = state.wireW;
    const H = state.wireH;
    const ph = state.phase;
    const t = state.time;
    const wRgb = curScene().wireRgb || '244, 243, 239';

    const wAct2 = W > 960 ? clamp(1 - smoothstep(0.15, 0.58, Math.abs(ph - 1.0)), 0, 1) : 0;
    const wWave67 = clamp(smoothstep(4.55, 5.15, ph) * (1 - smoothstep(6.25, 6.72, ph)), 0, 1);
    const wWave9 = clamp(smoothstep(7.45, 7.92, ph), 0, 1);
    const waveAlpha = Math.max(wWave67, wWave9 * 0.45);
    const wFocus = (state.galleryMode === 'focus') ? clamp(1 - smoothstep(0.18, 0.58, Math.abs(ph - 7.0)), 0, 1) : 0;

    if (wAct2 <= 0.005 && waveAlpha <= 0.005 && wFocus <= 0.005) {
      if (state.wireDirty) {
        wireCtx.clearRect(0, 0, W, H);
        state.wireDirty = false;
      }
      return;
    }

    wireCtx.clearRect(0, 0, W, H);
    state.wireDirty = true;

    if (wAct2 > 0.005) {
      wireCtx.save();
      wireCtx.strokeStyle = `rgba(${wRgb}, ${(0.28 * wAct2).toFixed(3)})`;
      wireCtx.fillStyle = `rgba(${wRgb}, ${(0.72 * wAct2).toFixed(3)})`;
      wireCtx.lineWidth = 1;
      const x0 = Math.min(W * 0.28, 390);
      const y0 = H * 0.235;
      const xm = W * 0.56 + state.px * 12;
      const x1 = W * 0.72 + state.px * 18;
      const y1 = H * 0.56 - state.py * 12;
      wireCtx.beginPath();
      wireCtx.moveTo(x0, y0);
      wireCtx.lineTo(xm, y0);
      wireCtx.lineTo(x1, y1);
      wireCtx.stroke();
      [[x0, y0, 2.3], [xm, y0, 1.9], [x1, y1, 2.8]].forEach(([cx, cy, r]) => {
        wireCtx.beginPath();
        wireCtx.arc(cx, cy, r, 0, Math.PI * 2);
        wireCtx.fill();
      });
      wireCtx.restore();
    }

    if (waveAlpha > 0.005) {
      wireCtx.save();
      const baseY = wWave9 > 0.2 ? lerp(H * 0.52, H * 0.64, wWave9) : H * 0.52;
      const amp = (wWave9 > 0.2 ? lerp(34, 14, wWave9) : lerp(22, 44, smoothstep(5.0, 6.0, ph))) + Math.abs(state.py) * 18;
      const xStart = W * 0.06;
      const xEnd = W * 0.94;
      const steps = 110;

      for (let layer = 0; layer < 2; layer++) {
        const a = (layer === 0 ? 0.36 : 0.15) * waveAlpha;
        wireCtx.strokeStyle = `rgba(${wRgb}, ${a.toFixed(3)})`;
        wireCtx.lineWidth = layer === 0 ? 1.1 : 0.8;
        wireCtx.beginPath();
        for (let i = 0; i <= steps; i++) {
          const u = i / steps;
          const env = Math.sin(u * Math.PI);
          const x = lerp(xStart, xEnd, u);
          const phaseShift = layer * 0.75 + t * (layer === 0 ? 0.85 : -0.62);
          const loop = Math.sin(u * 15.0 + phaseShift) * amp * env;
          const harm = Math.cos(u * 7.5 - phaseShift * 0.7 + state.px * 1.4) * (amp * 0.42) * env;
          const y = baseY + loop + harm + (state.pulse > 0.01 ? Math.sin(u * 30 - state.pulseTime * 12) * 12 * state.pulse * env : 0);
          if (i === 0) wireCtx.moveTo(x, y);
          else wireCtx.lineTo(x, y);
        }
        wireCtx.stroke();
      }
      wireCtx.restore();
    }

    if (wFocus > 0.005) {
      const { narrow, baseW, baseH } = getGalleryBaseSize(W, H);
      const fw = baseW;
      const fh = baseH;
      const cx = W * 0.5 + state.px * 8;
      const cy = H * 0.46 + (narrow ? 56 : -8) - state.py * 6;

      wireCtx.save();
      wireCtx.strokeStyle = `rgba(16, 17, 19, ${(0.46 * wFocus).toFixed(3)})`;
      wireCtx.lineWidth = 1.2;
      wireCtx.beginPath();
      wireCtx.moveTo(cx - fw * 0.14, 0);
      wireCtx.quadraticCurveTo(cx - fw * 0.20 + state.px * 14, cy - fh * 0.62, cx - fw * 0.05, cy - fh * 0.5);
      wireCtx.moveTo(cx + fw * 0.05, cy + fh * 0.5);
      wireCtx.quadraticCurveTo(cx + fw * 0.18 - state.px * 14, cy + fh * 0.64, cx - fw * 0.08, H);
      wireCtx.stroke();

      const cell = narrow ? 10 : 9.5;
      const pad = narrow ? 36 : 58;
      const hw = fw * 0.5 + 3;
      const hh = fh * 0.5 + 3;
      wireCtx.font = `500 ${narrow ? 8.5 : 9.5}px "SF Mono", Menlo, monospace`;
      wireCtx.textAlign = 'center';
      wireCtx.textBaseline = 'middle';

      const xMin = Math.floor((cx - hw - pad) / cell) * cell;
      const xMax = Math.ceil((cx + hw + pad) / cell) * cell;
      const yMin = Math.floor((cy - hh - pad) / cell) * cell;
      const yMax = Math.ceil((cy + hh + pad) / cell) * cell;

      for (let gx = xMin; gx <= xMax; gx += cell) {
        for (let gy = yMin; gy <= yMax; gy += cell) {
          const dx = Math.abs(gx - cx) - hw;
          const dy = Math.abs(gy - cy) - hh;
          if (dx < 0 && dy < 0) continue;
          const edgeDist = Math.hypot(Math.max(dx, 0), Math.max(dy, 0));
          if (edgeDist > pad) continue;
          const falloff = 1 - edgeDist / pad;
          const wave = Math.sin(gx * 0.068 + t * 2.0) * Math.cos(gy * 0.068 - t * 1.6) * 0.5 + 0.5;
          const density = falloff * 0.88 + wave * 0.34 - 0.24;
          if (density <= 0.03) continue;
          const gIdx = clamp(Math.floor(density * ASCII_GLYPHS.length), 0, ASCII_GLYPHS.length - 1);
          const alpha = clamp(density * 0.78 * wFocus, 0.08, 0.72);
          wireCtx.fillStyle = `rgba(16, 17, 19, ${alpha.toFixed(3)})`;
          wireCtx.fillText(ASCII_GLYPHS[gIdx], gx, gy);
        }
      }
      wireCtx.restore();
    }
  }

  function triggerPulse() {
    if (reduced) return;
    state.pulse = 1.0;
    state.pulseTime = 0;
  }

  function jumpToAct(idx, stopAuto = true) {
    const t = clamp(idx, 0, MAX_ACT);
    if (stopAuto) state.autoPlay = false;
    state.targetPhase = t;
    state.autoElapsed = actStartSec(t);
    if (reduced) state.phase = t;
    syncUI();
  }

  function syncPhotoLightbox() {
    const item = currentPhotos[state.photoIdx];
    if (!item) return;
    plbImg.src = item.src;
    plbImg.alt = item.title;
    plbCounter.textContent = `${String(state.photoIdx + 1).padStart(2, '0')} / ${String(currentPhotos.length).padStart(2, '0')}  ·  ${item.title} · ${item.en}`;
    plbCaption.textContent = item.note;
  }

  function openPhoto(idx) {
    if (!currentPhotos.length) return;
    state.photoIdx = (idx + currentPhotos.length) % currentPhotos.length;
    state.autoPlay = false;
    state.photoOpen = true;
    syncPhotoLightbox();
    plb.hidden = false;
    requestAnimationFrame(() => {
      plb.classList.add('is-open');
      $('plb-close').focus({ preventScroll: true });
    });
  }

  function closePhoto() {
    if (!state.photoOpen) return;
    state.photoOpen = false;
    plb.classList.remove('is-open');
    setTimeout(() => { if (!state.photoOpen) plb.hidden = true; }, reduced ? 10 : 280);
  }

  function buildDirectory() {
    const lib = typeof library !== 'undefined' ? library : (window.library || {});
    SECTIONS.forEach((sec, idx) => {
      const cnt = sec.countKey && Array.isArray(lib[sec.countKey]) ? lib[sec.countKey].length : null;
      const meta = cnt !== null ? `${sec.num} / ${String(cnt).padStart(2, '0')}` : `${sec.num} / PROFILE`;

      const li = document.createElement('li');
      li.className = 'dir-item';
      const a = document.createElement('a');
      a.href = sec.href;
      a.dataset.idx = String(idx);
      a.innerHTML = `<span class="d-name"><span class="d-arrow" aria-hidden="true">→</span><span>${sec.name}</span></span><span class="d-meta">${meta}</span>`;
      a.addEventListener('mouseenter', () => setDirPreview(idx));
      a.addEventListener('focus', () => setDirPreview(idx));
      a.addEventListener('click', (e) => { e.preventDefault(); navigateSection(sec); });
      li.appendChild(a);
      dirList.appendChild(li);

      const slide = document.createElement('div');
      slide.className = 'reveal-slide';
      if (sec.image) {
        slide.innerHTML = `<img src="${sec.image}" alt="${sec.name} 预览">`;
      } else {
        slide.innerHTML = `
          <div class="reveal-about">
            <div>
              <svg viewBox="0 0 120 120" fill="none" aria-hidden="true">
                <path d="M 22 22 C 26 22, 34 22, 38 22 C 41 44, 51 56, 62 63 L 62 104 L 49 104 L 49 69 C 33 58, 24 43, 22 22 Z" fill="currentColor"/>
                <path d="M 98 22 C 95 45, 83 59, 68 65 L 68 51 C 77 45, 82 35, 84 22 Z" fill="currentColor"/>
              </svg>
              <span>YUGAN · 2026</span>
            </div>
          </div>
        `;
      }
      revealFrame.appendChild(slide);
      revealEls.push(slide);
    });
    setDirPreview(0);
  }

  let shiftTimer = null;
  function setDirPreview(idx) {
    state.previewIdx = clamp(idx, 0, SECTIONS.length - 1);
    const sec = SECTIONS[state.previewIdx];
    const lib = typeof library !== 'undefined' ? library : (window.library || {});
    const cnt = sec.countKey && Array.isArray(lib[sec.countKey]) ? lib[sec.countKey].length : null;
    Array.from(dirList.querySelectorAll('a')).forEach((el, i) => el.classList.toggle('is-cur', i === state.previewIdx));
    revealEls.forEach((el, i) => el.classList.toggle('is-shown', i === state.previewIdx));
    dirSummary.textContent = sec.summary;
    dirMeta.textContent = cnt !== null ? `${sec.num} · ${String(cnt).padStart(2, '0')} ITEMS` : `${sec.num} · PROFILE`;
    if (revealWrap && !reduced) {
      revealWrap.classList.add('is-shifting');
      clearTimeout(shiftTimer);
      shiftTimer = setTimeout(() => revealWrap.classList.remove('is-shifting'), 240);
    }
    if (state.menuOpen) requestAnimationFrame(drawDirWire);
  }

  function drawDirWire() {
    if (!state.menuOpen || window.innerWidth <= 960) {
      dirWirePath.setAttribute('d', '');
      return;
    }
    const aEl = dirList.querySelector(`a[data-idx="${state.previewIdx}"]`);
    if (!aEl || !revealFrame) return;
    const r1 = aEl.getBoundingClientRect();
    const r2 = revealFrame.getBoundingClientRect();
    const x1 = r1.right + 14;
    const y1 = r1.top + r1.height * 0.54;
    const x2 = r2.left - 12;
    const y2 = r2.top + r2.height * 0.5;
    const xm = x1 + (x2 - x1) * 0.48;
    dirWirePath.setAttribute('d', `M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${xm.toFixed(1)} ${y1.toFixed(1)} L ${xm.toFixed(1)} ${y2.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`);
    dirWireA.setAttribute('cx', x1.toFixed(1));
    dirWireA.setAttribute('cy', y1.toFixed(1));
    if (dirWireMid) {
      dirWireMid.setAttribute('cx', xm.toFixed(1));
      dirWireMid.setAttribute('cy', y1.toFixed(1));
    }
    dirWireB.setAttribute('cx', x2.toFixed(1));
    dirWireB.setAttribute('cy', y2.toFixed(1));
  }

  function openDir(focusCur = true) {
    closePhoto();
    if (state.phase < 1.85 && state.targetPhase < 2) jumpToAct(2, true);
    state.autoPlay = false;
    state.menuOpen = true;
    dirOverlay.hidden = false;
    requestAnimationFrame(() => {
      dirOverlay.classList.add('is-open');
      drawDirWire();
      if (focusCur) {
        const cur = dirList.querySelector(`a[data-idx="${state.previewIdx}"]`);
        if (cur) cur.focus({ preventScroll: true });
      }
    });
    capsuleTrigger.setAttribute('aria-expanded', 'true');
    syncUI();
  }

  function closeDir(restoreFocus = true) {
    if (!state.menuOpen) return;
    state.menuOpen = false;
    dirOverlay.classList.remove('is-open');
    capsuleTrigger.setAttribute('aria-expanded', 'false');
    setTimeout(() => { if (!state.menuOpen) dirOverlay.hidden = true; }, reduced ? 10 : 320);
    if (restoreFocus && capsuleWrap.classList.contains('is-active')) capsuleTrigger.focus({ preventScroll: true });
  }

  function navigateSection(sec) {
    const dest = sec.href + getReturnHash();
    if (reduced) { window.location.href = dest; return; }
    leaveVeil.classList.add('is-leaving');
    setTimeout(() => { window.location.href = dest; }, 210);
  }

  const uiCache = {
    phaseQ: -1,
    ptrQ: '',
    light: '',
    cur: -1,
    showCap: null,
    secStr: '',
    progQ: -1,
    playText: ''
  };

  function syncCinemaStack(ph) {
    const stackFade = 1 - smoothstep(5.06, 5.96, ph);
    if (stackFade <= 0.004) {
      cinemaStack.style.visibility = 'hidden';
      cinemaStack.style.opacity = '0';
      return;
    }
    cinemaStack.style.visibility = 'visible';
    cinemaStack.style.opacity = stackFade.toFixed(3);

    const baseIdx = clamp(Math.floor(ph), 0, CINEMA_COUNT - 1);
    const frac = ph < CINEMA_COUNT - 1 ? clamp(ph - baseIdx, 0, 1) : 0;
    const outTail = ph > 5.0 ? clamp(ph - 5.0, 0, 1) : 0;

    for (let i = 0; i < CINEMA_COUNT; i++) {
      const layer = cinemaLayers[i];
      const baseZoom = sceneZooms[i] || 1.0;
      if (i === baseIdx) {
        const push = frac > 0 ? frac * 0.052 : outTail * 0.06;
        const dx = frac > 0 ? -CINEMA_DRIFT_X[i] * frac : 0;
        const sc = baseZoom * (1 + push);
        layer.style.visibility = 'visible';
        layer.style.zIndex = '1';
        layer.style.opacity = '1';
        layer.style.transform = `translate3d(${dx.toFixed(2)}px, 0, 0) scale3d(${sc.toFixed(4)}, ${sc.toFixed(4)}, 1)`;
      } else if (i === baseIdx + 1 && frac > 0.002) {
        const op = smoothstep(0.03, 0.96, frac);
        const sc = baseZoom * lerp(1.058, 1.0, op);
        const dx = CINEMA_DRIFT_X[i] * (1 - op);
        layer.style.visibility = 'visible';
        layer.style.zIndex = '2';
        layer.style.opacity = op.toFixed(3);
        layer.style.transform = `translate3d(${dx.toFixed(2)}px, 0, 0) scale3d(${sc.toFixed(4)}, ${sc.toFixed(4)}, 1)`;
      } else {
        layer.style.visibility = 'hidden';
        layer.style.opacity = '0';
        layer.style.zIndex = '0';
      }
    }
  }

  function syncUI(force = false) {
    const ph = state.phase;
    const phaseQ = Math.round(ph * 1000);
    if (force || phaseQ !== uiCache.phaseQ || state.skyDirty) {
      uiCache.phaseQ = phaseQ;
      state.skyDirty = false;

      const w67 = smoothstep(5.0, 6.0, ph);
      const w78 = smoothstep(6.0, 7.0, ph);
      const w89 = smoothstep(7.0, 8.0, ph);
      const isLight = ph >= 6.52 && ph < 7.52 ? '1' : '0';
      if (isLight !== uiCache.light) {
        uiCache.light = isLight;
        stage.dataset.light = isLight;
      }

      const sk = state.curSky;
      let bgA = mixRGB(sk.darkA, sk.driftA, w67);
      let bgB = mixRGB(sk.darkB, sk.driftB, w67);
      bgA = mixRGB(bgA, sk.lightA, w78);
      bgB = mixRGB(bgB, sk.lightB, w78);
      bgA = mixRGB(bgA, sk.endA, w89);
      bgB = mixRGB(bgB, sk.endB, w89);
      sky.style.background = `radial-gradient(ellipse 84% 76% at 46% 46%, ${rgb(bgA)} 0%, ${rgb(bgB)} 100%)`;

      syncCinemaStack(ph);

      glCanvas.style.opacity = '1';
      fbCanvas.style.opacity = '1';

      const wordOp = clamp(w78 * (1 - w89) * 0.72, 0, 1);
      wordLayer.style.opacity = wordOp.toFixed(3);
      wordLayer.style.transform = `scale(${lerp(1.04, 0.96, w78).toFixed(4)})`;

      actEls.forEach((el, i) => {
        const delta = i - ph;
        const dist = Math.abs(delta);
        const vis = clamp(1 - smoothstep(0.08, 0.56, dist), 0, 1);
        el.style.opacity = vis.toFixed(3);
        el.classList.toggle('is-vis', vis > 0.015);
        el.setAttribute('aria-hidden', String(vis < 0.35));

        if (vis > 0.015) {
          const st = actStaggers[i];
          const y1 = delta * 14;
          const y2 = delta * 24;
          const y3 = delta * 36;
          st.s1.forEach((n) => { n.style.transform = `translate3d(0, ${y1.toFixed(1)}px, 0)`; });
          st.s2.forEach((n) => { n.style.transform = `translate3d(0, ${y2.toFixed(1)}px, 0)`; });
          st.s3.forEach((n) => { n.style.transform = `translate3d(0, ${y3.toFixed(1)}px, 0)`; });
        }

        const activeInteract = vis > 0.55;
        el.querySelectorAll('.a8-left, .a8-index').forEach((node) => {
          node.style.pointerEvents = activeInteract ? 'auto' : 'none';
        });
      });

      const showCap = ph >= 1.72;
      if (showCap !== uiCache.showCap) {
        uiCache.showCap = showCap;
        capsuleWrap.classList.toggle('is-active', showCap);
        capsuleWrap.setAttribute('aria-hidden', String(!showCap));
        capsuleTrigger.tabIndex = showCap ? 0 : -1;
      }

      const cur = clamp(Math.round(ph), 0, MAX_ACT);
      if (cur !== uiCache.cur) {
        uiCache.cur = cur;
        const meta = ACTS[cur];
        stage.dataset.act = String(cur + 1);
        topChapter.textContent = `${meta.num} / 09 · ${meta.en}`;
        if (topStills) topStills.hidden = cur >= CINEMA_COUNT && cur !== 7;
        if (formCycleBtn) formCycleBtn.hidden = cur >= 7;
        topSkip.hidden = cur >= 2;
        topReplay.hidden = cur < 2;
        stepBtns.forEach((b, i) => b.setAttribute('aria-current', i === cur ? 'true' : 'false'));
      }
    }

    const ptrQ = `${Math.round(state.px * 120)},${Math.round(state.py * 120)}`;
    if (force || ptrQ !== uiCache.ptrQ) {
      uiCache.ptrQ = ptrQ;
      if (studioLight && state.phase > 5.8) {
        studioLight.style.transform = `translate3d(${(-state.px * 14).toFixed(1)}px, ${(state.py * 9).toFixed(1)}px, 0)`;
      }
      if (state.phase < 5.98) {
        const px = (-state.px * 9).toFixed(2);
        const py = (state.py * 6).toFixed(2);
        const curBase = clamp(Math.floor(state.phase), 0, CINEMA_COUNT - 1);
        const panA = cinemaPans[curBase];
        if (panA) panA.style.transform = `translate3d(${px}px, ${py}px, 0)`;
        if (curBase + 1 < CINEMA_COUNT) {
          const panB = cinemaPans[curBase + 1];
          if (panB) panB.style.transform = `translate3d(${px}px, ${py}px, 0)`;
        }
      }
    }

    const cur = uiCache.cur >= 0 ? uiCache.cur : 0;
    const secVal = clamp(state.autoElapsed, 0, TOTAL_SEC);
    const secStr = `${ACTS[cur].num} / 09  ·  ${secVal.toFixed(1).padStart(4, '0')}S`;
    if (force || secStr !== uiCache.secStr) {
      uiCache.secStr = secStr;
      timecodeEl.textContent = secStr;
    }

    const prog = state.autoPlay ? secVal / TOTAL_SEC : clamp((ph + 0.12) / (MAX_ACT + 0.12), 0.04, 1);
    const progQ = Math.round(prog * 1000);
    if (force || progQ !== uiCache.progQ) {
      uiCache.progQ = progQ;
      const pNorm = progQ / 1000;
      if (progressFill) progressFill.style.transform = `scaleX(${pNorm.toFixed(3)})`;
      if (progressHead && progressFill) {
        const rw = progressFill.parentElement ? progressFill.parentElement.clientWidth : 0;
        progressHead.style.transform = `translateX(${(pNorm * Math.max(0, rw - 3)).toFixed(1)}px)`;
      }
    }

    const playText = !state.running ? '▷ PLAY' : (state.autoPlay ? 'Ⅱ PAUSE' : 'Ⅱ MOTION');
    if (force || playText !== uiCache.playText) {
      uiCache.playText = playText;
      playBtn.textContent = playText;
      playBtn.setAttribute('aria-pressed', String(state.running));
    }
  }

  function tick(ts) {
    const dt = state.lastTs ? Math.min(0.05, (ts - state.lastTs) / 1000) : 0;
    if (state.lastTs && ts > state.lastTs) {
      state.fpsSamples.push(1000 / (ts - state.lastTs));
      if (state.fpsSamples.length > 30) state.fpsSamples.shift();
    }
    state.lastTs = ts;

    if (state.running) {
      state.time += dt;
      if (state.autoPlay && !state.menuOpen && !state.photoOpen) {
        state.autoElapsed += dt;
        state.targetPhase = elapsedToPhase(state.autoElapsed);

        const act8Start = actStartSec(7);
        if (state.autoElapsed > act8Start + 1.6 && state.autoElapsed < act8Start + 4.2 && state.galleryMode === 'ring') {
          setGalleryMode('helix', false);
          if (state.form === 'fluid') setForm('torus', false);
        } else if (state.autoElapsed >= act8Start + 4.2 && state.autoElapsed < act8Start + 6.8 && state.galleryMode === 'helix') {
          setGalleryMode('focus', false);
          if (state.form === 'torus') setForm('vault', false);
        }

        if (state.autoElapsed >= TOTAL_SEC) {
          state.autoElapsed = TOTAL_SEC;
          state.targetPhase = MAX_ACT;
          state.autoPlay = false;
        }
      }
    }

    const ease = reduced ? 1 : 1 - Math.exp(-dt * 6.8);
    state.phase = lerp(state.phase, state.targetPhase, ease);
    if (Math.abs(state.phase - state.targetPhase) < 0.0005) state.phase = state.targetPhase;

    const fEase = reduced ? 1 : 1 - Math.exp(-dt * 5.4);
    state.torusW = lerp(state.torusW, FORMS[state.form].torus, fEase);
    state.monoW = lerp(state.monoW, FORMS[state.form].mono, fEase);
    state.vaultW = lerp(state.vaultW, FORMS[state.form].vault, fEase);

    const tg = GALLERY_SCULPT_TARGET[state.galleryMode] || GALLERY_SCULPT_TARGET.ring;
    state.gScale = lerp(state.gScale, tg.scale, fEase);
    state.gAlpha = lerp(state.gAlpha, tg.alpha, fEase);
    state.gShiftX = lerp(state.gShiftX, tg.sx, fEase);
    state.gShiftY = lerp(state.gShiftY, tg.sy, fEase);

    // 实时平滑插值当前作品的物理光场、金属色温与九幕天空底色
    const cEase = reduced ? 1 : 1 - Math.exp(-dt * 4.8);
    const envTarget = getTargetEnvPalette(state.phase);
    lerpVec3InPlace(state.curEnvB, envTarget.b, cEase);
    lerpVec3InPlace(state.curEnvW, envTarget.w, cEase);
    lerpVec3InPlace(state.curEnvC, envTarget.c, cEase);
    lerpVec3InPlace(state.curEnvD, envTarget.d, cEase);
    lerpVec3InPlace(state.curTint, curScene().studioTint, cEase);

    const targetSky = curScene().sky;
    let skyMoved = false;
    Object.keys(state.curSky).forEach((k) => {
      if (lerpVec3InPlace(state.curSky[k], targetSky[k], cEase)) skyMoved = true;
    });
    if (skyMoved) state.skyDirty = true;

    const pEase = 1 - Math.exp(-dt * 8.8);
    state.px = lerp(state.px, state.targetPx, pEase);
    state.py = lerp(state.py, state.targetPy, pEase);

    if (state.pulse > 0.002) {
      state.pulseTime += dt;
      state.pulse *= Math.exp(-dt * 2.4);
      if (state.pulse < 0.002) state.pulse = 0;
    }

    if (!state.menuOpen && !state.photoOpen) {
      engine.render({
        time: state.time,
        phase: state.phase,
        px: state.px,
        py: state.py,
        pulse: state.pulse,
        pulseTime: state.pulseTime,
        torusW: state.torusW,
        monoW: state.monoW,
        vaultW: state.vaultW,
        galleryScale: state.gScale,
        galleryAlpha: state.gAlpha,
        galleryShiftX: state.gShiftX,
        galleryShiftY: state.gShiftY,
        envBright: state.curEnvB,
        envWarm: state.curEnvW,
        envCool: state.curEnvC,
        envDark: state.curEnvD,
        studioTint: state.curTint
      });
      updateViscoseGallery(dt);
      renderWireLayer();
    }
    syncUI();
    requestAnimationFrame(tick);
  }

  function toggleMotion() {
    if (!state.running) {
      state.running = true;
      if (state.phase < MAX_ACT - 0.05) state.autoPlay = true;
    } else {
      state.autoPlay = false;
      state.running = false;
    }
    syncUI();
  }

  function replay() {
    closeDir(false);
    closePhoto();
    setForm(curScene().defaultForm || 'fluid', false);
    setGalleryMode('ring', false);
    setGalleryActive(0, false);
    state.autoElapsed = 0;
    state.targetPhase = 0;
    if (reduced) state.phase = 0;
    state.running = true;
    state.autoPlay = !reduced;
    history.replaceState(null, '', location.pathname);
    syncUI();
  }

  function isInteractiveTarget(el) {
    return Boolean(el && el.closest && el.closest('button, a, input, select, #dir-overlay, #photo-lightbox, #works-dock, .vg-card'));
  }

  function bindEvents() {
    window.addEventListener('pointermove', (e) => {
      if (reduced) return;
      state.targetPx = (e.clientX / window.innerWidth - 0.5) * 2;
      state.targetPy = -(e.clientY / window.innerHeight - 0.5) * 2;
    }, { passive: true });

    stage.addEventListener('click', (e) => {
      if (state.menuOpen || state.photoOpen || isInteractiveTarget(e.target)) return;
      triggerPulse();
    });

    if (wdToggle) wdToggle.addEventListener('click', () => toggleWorksDock());
    if (formCycleBtn) formCycleBtn.addEventListener('click', () => stepForm(1));

    if (topStills) {
      topStills.addEventListener('click', () => {
        const cur = clamp(Math.round(state.targetPhase), 0, MAX_ACT);
        const startIdx = cur === 7 ? state.galleryActive : clamp(cur, 0, Math.max(0, currentPhotos.length - 1));
        openPhoto(startIdx);
      });
    }

    $('plb-close').addEventListener('click', closePhoto);
    $('plb-prev').addEventListener('click', () => { state.photoIdx = (state.photoIdx - 1 + currentPhotos.length) % currentPhotos.length; syncPhotoLightbox(); });
    $('plb-next').addEventListener('click', () => { state.photoIdx = (state.photoIdx + 1) % currentPhotos.length; syncPhotoLightbox(); });
    plb.addEventListener('click', (e) => { if (e.target === plb || e.target.classList.contains('plb-img-box')) closePhoto(); });

    modeBtns.forEach((b) => {
      b.addEventListener('click', () => {
        state.autoPlay = false;
        setGalleryMode(b.dataset.mode, false);
        triggerPulse();
      });
    });

    const vgPrev = $('vg-prev');
    const vgNext = $('vg-next');
    const vgOpenFull = $('vg-open-full');
    if (vgPrev) vgPrev.addEventListener('click', () => setGalleryActive(state.galleryActive - 1, true));
    if (vgNext) vgNext.addEventListener('click', () => setGalleryActive(state.galleryActive + 1, true));
    if (vgOpenFull) vgOpenFull.addEventListener('click', () => openPhoto(state.galleryActive));

    window.addEventListener('wheel', (e) => {
      if (state.menuOpen || state.photoOpen) return;
      // 如果鼠标悬停在作品悬浮窗内部且存在内部滚动条，允许悬浮窗内滚而不劫持翻幕
      if (e.target && e.target.closest && e.target.closest('#works-dock')) {
        const g = wdGrid;
        if (g && (g.scrollHeight > g.clientHeight + 2 || g.scrollWidth > g.clientWidth + 2)) return;
      }
      e.preventDefault();
      const now = performance.now();
      const dy = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (now - state.wheelLock < 280) return;
      state.wheelAcc += dy;
      if (Math.abs(state.wheelAcc) < 18) return;
      const dir = state.wheelAcc > 0 ? 1 : -1;
      state.wheelAcc = 0;
      state.wheelLock = now;
      const cur = Math.round(state.targetPhase);
      jumpToAct(clamp(cur + dir, 0, MAX_ACT), true);
    }, { passive: false });

    stage.addEventListener('touchstart', (e) => {
      if (state.menuOpen || state.photoOpen || e.touches.length !== 1) return;
      if (e.target && e.target.closest && e.target.closest('#works-dock')) return;
      state.touchX = e.touches[0].clientX;
      state.touchY = e.touches[0].clientY;
    }, { passive: true });

    stage.addEventListener('touchend', (e) => {
      if (state.menuOpen || state.photoOpen || state.touchY === null) return;
      const dx = state.touchX - e.changedTouches[0].clientX;
      const dy = state.touchY - e.changedTouches[0].clientY;
      state.touchX = null;
      state.touchY = null;
      if (Math.abs(dy) < 32 && Math.abs(dx) < 32) return;
      const cur = Math.round(state.targetPhase);
      if (Math.abs(dx) > Math.abs(dy) && cur < 8) {
        if (cur === 7) setGalleryActive(state.galleryActive + (dx > 0 ? 1 : -1), true);
        else stepForm(dx > 0 ? 1 : -1);
        return;
      }
      jumpToAct(clamp(cur + (dy > 0 ? 1 : -1), 0, MAX_ACT), true);
    }, { passive: true });

    window.addEventListener('keydown', (e) => {
      if (state.photoOpen) {
        if (e.key === 'Escape') { e.preventDefault(); closePhoto(); }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); state.photoIdx = (state.photoIdx - 1 + currentPhotos.length) % currentPhotos.length; syncPhotoLightbox(); }
        else if (e.key === 'ArrowRight') { e.preventDefault(); state.photoIdx = (state.photoIdx + 1) % currentPhotos.length; syncPhotoLightbox(); }
        return;
      }
      if (state.menuOpen) {
        if (e.key === 'Escape') { e.preventDefault(); closeDir(true); }
        else if (e.key === 'ArrowDown') {
          e.preventDefault();
          setDirPreview((state.previewIdx + 1) % SECTIONS.length);
          const el = dirList.querySelector(`a[data-idx="${state.previewIdx}"]`);
          if (el) el.focus({ preventScroll: true });
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          setDirPreview((state.previewIdx - 1 + SECTIONS.length) % SECTIONS.length);
          const el = dirList.querySelector(`a[data-idx="${state.previewIdx}"]`);
          if (el) el.focus({ preventScroll: true });
        }
        return;
      }
      const cur = Math.round(state.targetPhase);
      if (e.key === 'ArrowDown' || e.key === 'PageDown') { e.preventDefault(); jumpToAct(Math.min(MAX_ACT, cur + 1), true); }
      else if (e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); jumpToAct(Math.max(0, cur - 1), true); }
      else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        if (cur < 8) {
          if (cur === 7 && state.galleryMode === 'focus') setGalleryActive(state.galleryActive + (e.key === 'ArrowRight' ? 1 : -1), true);
          else stepForm(e.key === 'ArrowRight' ? 1 : -1);
        } else {
          jumpToAct(clamp(cur + (e.key === 'ArrowRight' ? 1 : -1), 0, MAX_ACT), true);
        }
      } else if (cur === 7 && ['1', '2', '3', '4'].includes(e.key)) {
        state.autoPlay = false;
        setGalleryMode(GALLERY_MODES[Number(e.key) - 1], false);
      } else if (e.key === 'Home') { e.preventDefault(); replay(); }
      else if (e.key === 'End') { e.preventDefault(); jumpToAct(MAX_ACT, true); }
      else if (e.key === ' ' && document.activeElement === document.body) { e.preventDefault(); toggleMotion(); }
    });

    formBtns.forEach((b) => {
      b.addEventListener('click', () => {
        state.autoPlay = false;
        setForm(b.dataset.form, false);
        triggerPulse();
        syncUI();
      });
    });

    stepBtns.forEach((b, i) => b.addEventListener('click', () => jumpToAct(i, true)));
    playBtn.addEventListener('click', toggleMotion);
    topSkip.addEventListener('click', () => jumpToAct(2, true));
    topReplay.addEventListener('click', replay);
    $('brand-home').addEventListener('click', (e) => { e.preventDefault(); replay(); });
    capsuleTrigger.addEventListener('click', () => openDir(true));
    $('dir-close').addEventListener('click', () => closeDir(true));

    window.addEventListener('resize', () => {
      engine.resize();
      resizeWireCanvas();
      if (state.menuOpen) drawDirWire();
    });
    window.addEventListener('hashchange', applyHash);
  }

  window.__OBSIDIAN_STAGE__ = {
    getState: () => {
      const avgFps = state.fpsSamples.length
        ? Math.round(state.fpsSamples.reduce((a, b) => a + b, 0) / state.fpsSamples.length)
        : 0;
      return {
        sceneId: state.sceneId,
        sceneName: curScene().name,
        sceneCount: SCENES.length,
        dockCollapsed: state.dockCollapsed,
        phase: Number(state.phase.toFixed(3)),
        targetPhase: state.targetPhase,
        autoElapsed: Number(state.autoElapsed.toFixed(2)),
        form: state.form,
        galleryMode: state.galleryMode,
        galleryActive: state.galleryActive,
        stillsCount: currentPhotos.length,
        menuOpen: state.menuOpen,
        photoOpen: state.photoOpen,
        photoIdx: state.photoIdx,
        previewIdx: state.previewIdx,
        autoPlay: state.autoPlay,
        running: state.running,
        hasWebGL: engine.hasWebGL,
        avgFps
      };
    },
    setScene,
    registerScene: (rawScene) => {
      const normalized = normalizeScene(rawScene, SCENES.length);
      SCENES.push(normalized);
      buildWorksDock();
      return normalized;
    },
    toggleWorksDock,
    jumpToAct,
    setForm,
    stepForm,
    setGalleryMode,
    setGalleryActive,
    triggerPulse,
    openPhoto,
    closePhoto,
    openDir,
    closeDir,
    setDirPreview,
    replay
  };

  buildDirectory();
  buildWorksDock();
  // 若访客此前在同一会话中选过特定作品，从子页返回首页时无缝续接该作品世界
  let savedScene = null;
  try { savedScene = sessionStorage.getItem('yugan_scene'); } catch (_) {}
  if (savedScene && SCENES.some((s) => s.id === savedScene)) {
    setScene(savedScene, { immediate: true, syncForm: false, flash: false, force: true });
  } else {
    setScene(SCENES[0].id, { immediate: true, syncForm: false, flash: false, force: true });
  }
  resizeWireCanvas();
  applyHash();
  bindEvents();
  syncUI(true);
  requestAnimationFrame(tick);
})();
