/* 鱼甘 · 曜镜 —— 04 软件设计 · Yugan v4.0 旗舰交互引擎（V2 电影光场与物理动效高定版）
   包含：全宽签名正弦光弦与暗场星尘 Canvas、60fps 实时吞吐示波器、悬停+按压双态 5层物理弹簧星阵、
   12点顺时针光浪充盈、真实三卡立体拖拽轮播、真 FLIP 共享元素形变与下拉橡皮筋折回、
   Spotlight 光斑追踪、3D 全息通证数字滚轮插值、纯离线 Apple Vision 实测通过 QR 码与星尘轻爆反馈 */
(function () {
  'use strict';

  const TWO_PI = Math.PI * 2;
  const REDUCED_MOTION = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const RELEASE_CONFIG = Object.assign({
    version: '4.4.2',
    build: '32',
    tag: 'v4.4.1-b39',
    githubOwner: 'xueqianyi500-lgtm',
    githubReleaseRepo: 'xueqianyi500-lgtm.github.io',
    sourceRepo: 'yugan-ios',
    customDownloadBase: 'https://yugan0208.top/dl',
    fullFileName: 'Yugan-Full-Unsigned.ipa',
    liteFileName: 'Yugan-LiteUI-Unsigned.ipa',
    androidFileName: 'Yugan-Android.apk',
    fullSizeLabel: '11.70 MB',
    liteSizeLabel: '2.25 MB',
    androidSizeLabel: '29.99 MB · v4.4.3',
    fullSha256: '0665d4f8016544426e1edf3585853287287d8d17f1f52c93255dae627adfba65',
    liteSha256: 'a4d8ac049d442060d14bf299176ac698e9869fe38781eead65918b98cdd824e6',
    androidSha256: 'f1c6644fd2b03b3308161142ffd48d9a26d91ee4cc60fb40e2aa082bbfd75ed6',
    testflightUrl: '',
    otaManifestUrl: '',
    authApiBase: 'https://yugan0208.top',
    labPreviewUrl: '下载/yugan/设计预览-Yugan粒子流光版-v4.0.html'
  }, window.YUGAN_RELEASE_CONFIG || {});

  function getReleaseDownloadUrl(fileName) {
    if (RELEASE_CONFIG.customDownloadBase) {
      return RELEASE_CONFIG.customDownloadBase.replace(/\/$/, '') + '/' + encodeURIComponent(fileName);
    }
    return (
      'https://github.com/' +
      RELEASE_CONFIG.githubOwner +
      '/' +
      RELEASE_CONFIG.githubReleaseRepo +
      '/releases/latest/download/' +
      encodeURIComponent(fileName)
    );
  }

  /* =========================================================
     纯离线标准 QR Code 编码器（ISO/IEC 18004 · EC Level L · Version 1~6）
     ========================================================= */
  const MiniQR = (function () {
    const EXP = new Uint8Array(512);
    const LOG = new Uint8Array(256);
    let x = 1;
    for (let i = 0; i < 255; i++) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];

    function gfMul(a, b) { return a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]]; }
    function rsPoly(ecLen) {
      let p = [1];
      for (let i = 0; i < ecLen; i++) {
        const next = new Array(p.length + 1).fill(0);
        const factor = EXP[i];
        for (let j = 0; j < p.length; j++) {
          next[j] ^= p[j];
          next[j + 1] ^= gfMul(p[j], factor);
        }
        p = next;
      }
      return p;
    }
    function rsEncode(data, ecLen) {
      const gen = rsPoly(ecLen);
      const res = new Uint8Array(ecLen);
      for (let i = 0; i < data.length; i++) {
        const factor = data[i] ^ res[0];
        for (let j = 0; j < ecLen - 1; j++) res[j] = res[j + 1];
        res[ecLen - 1] = 0;
        for (let j = 0; j < ecLen; j++) res[j] ^= gfMul(gen[j + 1], factor);
      }
      return res;
    }

    const SPECS = [
      [1, 21, 19, 7, 1, []],
      [2, 25, 34, 10, 1, [6, 18]],
      [3, 29, 55, 15, 1, [6, 22]],
      [4, 33, 80, 20, 1, [6, 26]],
      [5, 37, 108, 26, 1, [6, 30]],
      [6, 41, 136, 18, 2, [6, 34]]
    ];

    function utf8Bytes(str) {
      if (typeof TextEncoder !== 'undefined') return Array.from(new TextEncoder().encode(str));
      const out = [];
      for (let i = 0; i < str.length; i++) out.push(str.charCodeAt(i) < 128 ? str.charCodeAt(i) : 63);
      return out;
    }

    function makeMatrix(text) {
      const bytes = utf8Bytes(text);
      let spec = null;
      for (let i = 0; i < SPECS.length; i++) {
        if (bytes.length + 2 <= SPECS[i][2]) { spec = SPECS[i]; break; }
      }
      if (!spec) { bytes.length = SPECS[SPECS.length - 1][2] - 2; spec = SPECS[SPECS.length - 1]; }
      const [ver, size, dataCap, ecLen, blocks, aligns] = spec;

      const bits = [];
      const pushBits = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
      pushBits(0x4, 4);
      pushBits(bytes.length, 8);
      for (let i = 0; i < bytes.length; i++) pushBits(bytes[i], 8);
      for (let i = 0; i < 4 && bits.length < dataCap * 8; i++) bits.push(0);
      while (bits.length % 8 !== 0) bits.push(0);
      const cw = [];
      for (let i = 0; i < bits.length; i += 8) {
        let b = 0;
        for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
        cw.push(b);
      }
      const pad = [0xec, 0x11];
      let pi = 0;
      while (cw.length < dataCap) { cw.push(pad[pi & 1]); pi++; }

      const blockSize = Math.floor(dataCap / blocks);
      const dataBlocks = [];
      const ecBlocks = [];
      for (let b = 0; b < blocks; b++) {
        const slice = cw.slice(b * blockSize, (b + 1) * blockSize);
        dataBlocks.push(slice);
        ecBlocks.push(rsEncode(slice, ecLen));
      }
      const finalBytes = [];
      for (let i = 0; i < blockSize; i++) for (let b = 0; b < blocks; b++) finalBytes.push(dataBlocks[b][i]);
      for (let i = 0; i < ecLen; i++) for (let b = 0; b < blocks; b++) finalBytes.push(ecBlocks[b][i]);

      const grid = Array.from({ length: size }, () => new Int8Array(size));
      const func = Array.from({ length: size }, () => new Uint8Array(size));
      const setMod = (r, c, v, isFunc) => {
        if (r < 0 || c < 0 || r >= size || c >= size) return;
        grid[r][c] = v ? 1 : 0;
        if (isFunc) func[r][c] = 1;
      };
      const drawFinder = (r0, c0) => {
        for (let dr = -1; dr <= 7; dr++) {
          for (let dc = -1; dc <= 7; dc++) {
            const r = r0 + dr, c = c0 + dc;
            if (r < 0 || c < 0 || r >= size || c >= size) continue;
            const on =
              (dr >= 0 && dr <= 6 && (dc === 0 || dc === 6)) ||
              (dc >= 0 && dc <= 6 && (dr === 0 || dr === 6)) ||
              (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4);
            setMod(r, c, on, true);
          }
        }
      };
      drawFinder(0, 0);
      drawFinder(0, size - 7);
      drawFinder(size - 7, 0);

      for (let i = 0; i < aligns.length; i++) {
        for (let j = 0; j < aligns.length; j++) {
          const ar = aligns[i], ac = aligns[j];
          if (func[ar][ac]) continue;
          for (let dr = -2; dr <= 2; dr++) {
            for (let dc = -2; dc <= 2; dc++) {
              setMod(ar + dr, ac + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1, true);
            }
          }
        }
      }
      for (let i = 8; i < size - 8; i++) {
        if (!func[6][i]) setMod(6, i, i % 2 === 0, true);
        if (!func[i][6]) setMod(i, 6, i % 2 === 0, true);
      }
      setMod(4 * ver + 9, 8, 1, true);
      for (let i = 0; i <= 8; i++) { func[8][i] = 1; func[i][8] = 1; }
      for (let i = size - 8; i < size; i++) { func[8][i] = 1; func[i][8] = 1; }

      let bitIdx = 0;
      const totalBits = finalBytes.length * 8;
      for (let right = size - 1; right >= 1; right -= 2) {
        if (right === 6) right = 5;
        const upward = (((size - 1 - right) >> 1) & 1) === 0;
        for (let vert = 0; vert < size; vert++) {
          const r = upward ? size - 1 - vert : vert;
          for (let j = 0; j < 2; j++) {
            const c = right - j;
            if (func[r][c]) continue;
            let bit = 0;
            if (bitIdx < totalBits) {
              bit = (finalBytes[bitIdx >> 3] >>> (7 - (bitIdx & 7))) & 1;
              bitIdx++;
            }
            if ((r + c) % 2 === 0) bit ^= 1;
            grid[r][c] = bit;
          }
        }
      }

      const fmt = 0x77c4;
      const fmtBit = (idx) => (fmt >>> idx) & 1;
      for (let i = 0; i < 6; i++) setMod(8, i, fmtBit(14 - i), true);
      setMod(8, 7, fmtBit(8), true);
      setMod(8, 8, fmtBit(7), true);
      setMod(7, 8, fmtBit(6), true);
      for (let i = 0; i < 6; i++) setMod(5 - i, 8, fmtBit(5 - i), true);
      for (let i = 0; i < 7; i++) setMod(size - 1 - i, 8, fmtBit(14 - i), true);
      for (let i = 0; i < 8; i++) setMod(8, size - 8 + i, fmtBit(7 - i), true);

      return { size, grid };
    }

    function toSvg(text) {
      const { size, grid } = makeMatrix(text);
      const quiet = 4;
      const dim = size + quiet * 2;
      const paths = [];
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (grid[r][c]) paths.push(`M${c + quiet},${r + quiet}h1v1h-1z`);
        }
      }
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dim} ${dim}" shape-rendering="crispEdges" role="img" aria-label="下载链接二维码"><rect width="${dim}" height="${dim}" fill="#F4F3EF"/><path d="${paths.join('')}" fill="#070709"/></svg>`;
    }
    return { toSvg };
  })();

  /* =========================================================
     数据模型：六色语义极光 + 20 节点 + 4 按量档位
     ========================================================= */
  const THEMES = [
    {
      id: 'cobalt', code: 'HK', title: '香港专线', label: '香港钴蓝', protocol: 'VLESS Reality',
      num: 42, unit: 'ms', speedVal: 4.82, speed: '4.82 MB/s', up: '620 KB/s',
      node: '香港 HK-01 · IPLC', meta: '↓ 4.82 MB/s · HK-01',
      rgb: [84, 99, 255], core: '#d8ddff', mid: '#5463ff', deep: '#1d228a',
      border: 'rgba(134,148,255,0.44)', rim: 'rgba(216,221,255,0.78)', shadow: 'rgba(84,99,255,0.48)', span: 0.34,
      nodes: [
        { name: '香港 HK-01 · IPLC 专线', ms: 42, speedVal: 4.82, speed: '4.82 MB/s', proto: 'VLESS Reality' },
        { name: '香港 HK-02 · CN2 GIA', ms: 45, speedVal: 4.46, speed: '4.46 MB/s', proto: 'VLESS Reality' },
        { name: '香港 HK-03 · 原生流媒体', ms: 49, speedVal: 5.10, speed: '5.10 MB/s', proto: 'Hysteria2' },
        { name: '香港 HK-04 · 粤港低抖动', ms: 39, speedVal: 4.18, speed: '4.18 MB/s', proto: 'VLESS Reality' },
        { name: '香港 HK-05 · 冗余热备', ms: 53, speedVal: 3.92, speed: '3.92 MB/s', proto: 'Trojan' }
      ]
    },
    {
      id: 'orchid', code: 'JP', title: '日本高速', label: '日本霓虹紫', protocol: 'Hysteria2',
      num: 58, unit: 'ms', speedVal: 6.42, speed: '6.42 MB/s', up: '810 KB/s',
      node: '东京 JP-01 · SoftBank', meta: '↓ 6.42 MB/s · 东京',
      rgb: [223, 78, 255], core: '#ffe2ff', mid: '#df4eff', deep: '#621394',
      border: 'rgba(240,140,255,0.46)', rim: 'rgba(255,226,255,0.78)', shadow: 'rgba(223,78,255,0.48)', span: 0.22,
      nodes: [
        { name: '东京 JP-01 · SoftBank', ms: 58, speedVal: 6.42, speed: '6.42 MB/s', proto: 'Hysteria2' },
        { name: '大阪 JP-02 · CN2 GIA', ms: 64, speedVal: 5.28, speed: '5.28 MB/s', proto: 'VLESS Reality' },
        { name: '东京 JP-03 · 原生解锁', ms: 67, speedVal: 5.84, speed: '5.84 MB/s', proto: 'Hysteria2' },
        { name: '东京 JP-04 · IPLC 内网', ms: 54, speedVal: 6.90, speed: '6.90 MB/s', proto: 'VLESS Reality' },
        { name: '东京 JP-05 · AI 低噪线路', ms: 61, speedVal: 5.45, speed: '5.45 MB/s', proto: 'VLESS Reality' }
      ]
    },
    {
      id: 'lime', code: 'SG', title: '狮城低延', label: '狮城青柠', protocol: 'VLESS Reality',
      num: 46, unit: 'ms', speedVal: 4.15, speed: '4.15 MB/s', up: '540 KB/s',
      node: '狮城 SG-01 · AI 专线', meta: '↓ 4.15 MB/s · 新加坡',
      rgb: [206, 240, 66], core: '#faffd4', mid: '#cef042', deep: '#4a5e10',
      border: 'rgba(216,248,92,0.44)', rim: 'rgba(250,255,212,0.78)', shadow: 'rgba(190,232,54,0.42)', span: 0.18,
      nodes: [
        { name: '狮城 SG-01 · AI 专线', ms: 46, speedVal: 4.15, speed: '4.15 MB/s', proto: 'VLESS Reality' },
        { name: '狮城 SG-02 · Singtel 直连', ms: 51, speedVal: 4.60, speed: '4.60 MB/s', proto: 'Hysteria2' },
        { name: '狮城 SG-03 · 轻量办公', ms: 48, speedVal: 3.98, speed: '3.98 MB/s', proto: 'VLESS Reality' },
        { name: '狮城 SG-04 · 原生住宅 IP', ms: 55, speedVal: 4.30, speed: '4.30 MB/s', proto: 'VLESS Reality' },
        { name: '狮城 SG-05 · 备用低噪', ms: 59, speedVal: 3.62, speed: '3.62 MB/s', proto: 'Trojan' }
      ]
    },
    {
      id: 'coral', code: 'US', title: '美西影音', label: '美西珊瑚', protocol: 'Hysteria2',
      num: 128, unit: 'ms', speedVal: 5.86, speed: '5.86 MB/s', up: '730 KB/s',
      node: '洛杉矶 US-01 · 4K 影音', meta: '↓ 5.86 MB/s · 洛杉矶',
      rgb: [255, 77, 121], core: '#ffd6e0', mid: '#ff4d79', deep: '#6e142d',
      border: 'rgba(255,112,148,0.46)', rim: 'rgba(255,214,224,0.78)', shadow: 'rgba(255,77,121,0.48)', span: 0.15,
      nodes: [
        { name: '洛杉矶 US-01 · 4K 影音', ms: 128, speedVal: 5.86, speed: '5.86 MB/s', proto: 'Hysteria2' },
        { name: '圣何塞 US-02 · CN2 GIA', ms: 134, speedVal: 5.40, speed: '5.40 MB/s', proto: 'VLESS Reality' },
        { name: '西雅图 US-03 · 低抖动', ms: 141, speedVal: 4.92, speed: '4.92 MB/s', proto: 'VLESS Reality' },
        { name: '洛杉矶 US-04 · AI 全解锁', ms: 131, speedVal: 6.12, speed: '6.12 MB/s', proto: 'Hysteria2' },
        { name: '硅谷 US-05 · 开发镜像', ms: 138, speedVal: 5.18, speed: '5.18 MB/s', proto: 'VLESS Reality' }
      ]
    },
    {
      id: 'emerald', code: '1G', title: '翡翠通证', label: '翡翠通证', protocol: '新人免费 1.0 GB',
      num: 1.0, unit: 'GB', speedVal: 5.2, speed: '全专线不限速', up: 'Keychain 防重领',
      node: '新人注册免费体验', meta: '注册即赠 · 限领 1 次',
      rgb: [30, 214, 146], core: '#c8ffea', mid: '#1ed692', deep: '#075238',
      border: 'rgba(74,222,128,0.44)', rim: 'rgba(200,255,234,0.78)', shadow: 'rgba(30,214,146,0.45)', span: 0.25
    },
    {
      id: 'cyan', code: 'SRS', title: '冰青分流', label: '冰青分流', protocol: 'sing-box 规则集',
      num: 99.4, unit: '%', speedVal: 5.6, speed: 'geosite-cn + geoip', up: '国内直连零损耗',
      node: 'sing-box v1.11.15', meta: '智能分流命中 99.4%',
      rgb: [46, 197, 248], core: '#d2f5ff', mid: '#2ec5f8', deep: '#0b4b74',
      border: 'rgba(80,210,252,0.44)', rim: 'rgba(210,245,255,0.78)', shadow: 'rgba(46,197,248,0.45)', span: 0.22
    }
  ];

  const TIERS = [
    { id: 'trial', val: 1.0, decimals: 1, unit: 'GB', badge: '新人免费体验', price: '¥0', per: '注册即送 · 限领 1 次', code: 'TRIAL-1G', pct: 18 },
    { id: '35g', val: 35.0, decimals: 1, unit: 'GB', badge: '轻盈入门包', price: '¥9.9', per: '约 ¥0.28 / GB', code: 'PASS-035', pct: 46 },
    { id: '70g', val: 70.0, decimals: 1, unit: 'GB', badge: '主力推荐包', price: '¥15', per: '约 ¥0.21 / GB', code: 'PASS-070', pct: 76 },
    { id: '300g', val: 300, decimals: 0, unit: 'GB', badge: '畅享超值包', price: '¥50', per: '约 ¥0.17 / GB', code: 'PASS-300', pct: 96 }
  ];

  function mulberry32(seed) {
    return function () {
      let t = (seed += 0x6d2b79f5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function showToast(msg) {
    const el = document.getElementById('ygToast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('is-show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.remove('is-show'), 2200);
  }

  function copyText(text, okMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => showToast(okMsg || '已复制到剪贴板')).catch(() => fallbackCopy(text, okMsg));
    } else {
      fallbackCopy(text, okMsg);
    }
  }

  function fallbackCopy(text, okMsg) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); showToast(okMsg || '已复制到剪贴板'); }
    catch (_) { showToast('请手动复制：' + text); }
    document.body.removeChild(ta);
  }

  /* 克制星尘微粒轻爆器（复制/注册成功时触发） */
  const StardustBurst = (function () {
    let canvas, ctx, particles = [], raf = null;
    function ensure() {
      if (canvas) return true;
      canvas = document.getElementById('yg-burst-canvas');
      if (!canvas) return false;
      ctx = canvas.getContext('2d');
      return true;
    }
    function resize() {
      if (!canvas) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function fire(x, y, rgb) {
      if (REDUCED_MOTION || !ensure()) return;
      resize();
      const [r, g, b] = rgb || [30, 214, 146];
      for (let i = 0; i < 34; i++) {
        const ang = (Math.PI * 2 * i) / 34 + (Math.random() - 0.5) * 0.25;
        const spd = 2.2 + Math.random() * 5.2;
        particles.push({
          x, y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 1.2,
          life: 1,
          decay: 0.018 + Math.random() * 0.018,
          size: 1.5 + Math.random() * 2.4,
          r, g, b
        });
      }
      if (!raf) loop();
    }
    function loop() {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.96;
        p.vy = p.vy * 0.96 + 0.06;
        p.life -= p.decay;
        if (p.life <= 0) { particles.splice(i, 1); continue; }
        ctx.fillStyle = `rgba(${p.r},${p.g},${p.b},${p.life.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * p.life, 0, TWO_PI);
        ctx.fill();
        ctx.fillStyle = `rgba(255,255,255,${(p.life * 0.85).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.42 * p.life, 0, TWO_PI);
        ctx.fill();
      }
      if (particles.length > 0) raf = requestAnimationFrame(loop);
      else raf = null;
    }
    return { fire };
  })();

  function drawStaticRing(canvasId, spanFrac, rgb, centerTop) {
    const c = document.getElementById(canvasId);
    if (!c) return;
    const ctx = c.getContext('2d');
    const w = c.width, h = c.height, cx = w / 2, cy = h / 2;
    const outerR = w * 0.41, innerR = w * 0.275;
    ctx.clearRect(0, 0, w, h);
    const rng = mulberry32(canvasId.length * 733 + Math.round(spanFrac * 1000));
    const span = spanFrac * TWO_PI;
    const startA = centerTop ? -span * 0.5 : 0;
    const [rC, gC, bC] = rgb;

    [26, 32, 38, 44].forEach((cnt, rIdx) => {
      const radT = rIdx / 3;
      const baseR = innerR + (outerR - innerR) * radT;
      const stag = rIdx % 2 === 0 ? 0 : Math.PI / cnt;
      for (let i = 0; i < cnt; i++) {
        const cwA = ((i / cnt) * TWO_PI + stag + (rng() - 0.5) * 0.03) % TWO_PI;
        let rel = (cwA - startA) % TWO_PI;
        if (rel < 0) rel += TWO_PI;
        const inArc = rel <= span;
        const edge = inArc ? Math.min(1, rel / 0.16, (span - rel) / 0.16) : 0;
        const worldA = -Math.PI / 2 + cwA + (inArc ? (rng() - 0.5) * 0.055 * edge : 0);
        const r = baseR + (inArc ? w * 0.015 * edge : 0);
        const px = cx + Math.cos(worldA) * r;
        const py = cy + Math.sin(worldA) * r;
        if (inArc && edge > 0.05) {
          const core = (w / 220) * (2.15 + 1.75 * rng()) * (0.55 + 0.45 * edge);
          const bloom = core * 2.85;
          const g = ctx.createRadialGradient(px, py, 0.2, px, py, bloom);
          g.addColorStop(0, `rgba(255,255,255,${0.98 * edge})`);
          g.addColorStop(0.32, `rgba(${Math.min(255, rC + 78)},${Math.min(255, gC + 78)},${Math.min(255, bC + 78)},${0.84 * edge})`);
          g.addColorStop(0.68, `rgba(${rC},${gC},${bC},${0.32 * edge})`);
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(px, py, bloom, 0, TWO_PI);
          ctx.fill();
        } else {
          ctx.fillStyle = `rgba(242,246,255,${0.46 + 0.24 * rng()})`;
          ctx.beginPath();
          ctx.arc(px, py, (w / 220) * 1.65, 0, TWO_PI);
          ctx.fill();
        }
      }
    });
  }

  function initYuganShowcase() {
    const root = document.getElementById('yugan-showcase');
    if (!root) return;

    const state = {
      routeIdx: 0,
      nodeIdx: 0,
      scene: 'ring',
      connected: true,
      pulse: 0,
      chargeWave: 0.01,
      tierIdx: 2,
      tierDisplayedVal: 70.0,
      variant: 'full',
      activeRgb: [...THEMES[0].rgb],
      activeSpeedVal: THEMES[0].speedVal
    };

    const telNode = document.getElementById('ygTelNode');
    const telLatency = document.getElementById('ygTelLatency');
    const telSpeed = document.getElementById('ygTelSpeed');
    const telProto = document.getElementById('ygTelProto');
    const sparkPeak = document.getElementById('ygSparkPeak');
    const topoTunnel = document.getElementById('ygTopoTunnel');
    const topoRtt = document.getElementById('ygTopoRtt');
    const stageStateTxt = document.getElementById('ygStageState');
    const powerBtn = document.getElementById('ygPowerToggle');
    const island = document.getElementById('ygIsland');
    const islandL = document.getElementById('ygIslandL');
    const islandR = document.getElementById('ygIslandR');
    const routeSlider = document.getElementById('ygRouteSlider');
    const sceneSlider = document.getElementById('ygSceneSlider');
    const variantSlider = document.getElementById('ygVariantSlider');

    const ringVal = document.getElementById('ygRingVal');
    const ringSub = document.getElementById('ygRingSub');
    const ringHint = document.getElementById('ygRingHint');
    const glowCard = document.getElementById('ygGlowCard');
    const gcTitle = document.getElementById('ygGcTitle');
    const gcNum = document.getElementById('ygGcNum');
    const gcMeta = document.getElementById('ygGcMeta');
    const ghostL = document.getElementById('ygGhostL');
    const ghostR = document.getElementById('ygGhostR');
    const ghostLName = document.getElementById('ygGhostLName');
    const ghostLMs = document.getElementById('ygGhostLMs');
    const ghostRName = document.getElementById('ygGhostRName');
    const ghostRMs = document.getElementById('ygGhostRMs');
    const peekL = document.getElementById('ygPeekL');
    const peekR = document.getElementById('ygPeekR');
    const dots = Array.from(document.querySelectorAll('#ygDotsRow .yg-dot'));
    const routeBtns = Array.from(document.querySelectorAll('.yg-route-btn'));
    const specimenBtns = Array.from(document.querySelectorAll('.yg-specimen'));
    const sceneTabs = Array.from(document.querySelectorAll('.yg-scene-tab'));
    const scenes = Array.from(document.querySelectorAll('.yg-phone-scene'));
    const morphProxy = document.getElementById('ygMorphProxy');
    const iphoneEl = document.getElementById('ygIphone');

    const morphTitle = document.getElementById('ygMorphTitle');
    const morphCount = document.getElementById('ygMorphCount');
    const morphNum = document.getElementById('ygMorphNum');
    const morphMeta = document.getElementById('ygMorphMeta');
    const morphList = document.getElementById('ygMorphList');
    const diTitle = document.getElementById('ygDiTitle');
    const diMs = document.getElementById('ygDiMs');
    const diDown = document.getElementById('ygDiDown');
    const diUp = document.getElementById('ygDiUp');
    const lockTitle = document.getElementById('ygLockTitle');
    const lockSpeed = document.getElementById('ygLockSpeed');
    const lockMeta = document.getElementById('ygLockMeta');
    const wRouteTitle = document.getElementById('ygWRouteTitle');
    const wRouteSpeed = document.getElementById('ygWRouteSpeed');
    const wRouteMs = document.getElementById('ygWRouteMs');

    function applyThemeVars(t) {
      root.style.setProperty('--yg-rgb', t.rgb.join(','));
      root.style.setProperty('--yg-mid', t.mid);
      root.style.setProperty('--yg-core', t.core);
      root.style.setProperty('--yg-deep', t.deep);
      root.style.setProperty('--yg-border', t.border);
      root.style.setProperty('--yg-rim', t.rim);
      root.style.setProperty('--yg-shadow', t.shadow);
      document.documentElement.style.setProperty('--yg-mid', t.mid);
      document.documentElement.style.setProperty('--yg-core', t.core);
      state.activeRgb = [...t.rgb];
    }

    function renderNodeList() {
      const t = THEMES[state.routeIdx];
      const nodes = t.nodes || [];
      if (!morphList) return;
      morphList.innerHTML = '';
      nodes.forEach((n, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'yg-node-row' + (idx === state.nodeIdx ? ' is-selected' : '');
        btn.style.setProperty('--row-d', `${idx * 42}ms`);
        btn.innerHTML = `<span>${n.name}</span><span>${n.ms} ms</span>`;
        btn.addEventListener('click', () => {
          state.nodeIdx = idx;
          syncUI();
        });
        morphList.appendChild(btn);
      });
    }

    function syncUI() {
      const t = THEMES[state.routeIdx];
      const prevT = THEMES[(state.routeIdx + 3) % 4];
      const nextT = THEMES[(state.routeIdx + 1) % 4];
      const activeNode = (t.nodes && t.nodes[state.nodeIdx]) || {
        name: t.node, ms: t.num, speedVal: t.speedVal, speed: t.speed, proto: t.protocol
      };
      applyThemeVars(t);
      state.activeSpeedVal = state.connected ? activeNode.speedVal : 0;

      if (telNode) telNode.textContent = activeNode.name;
      if (telLatency) telLatency.textContent = state.connected ? `${activeNode.ms} ms` : 'STANDBY';
      if (telSpeed) telSpeed.textContent = state.connected ? activeNode.speed : '0.00 MB/s';
      if (telProto) telProto.textContent = activeNode.proto;
      if (sparkPeak) sparkPeak.textContent = state.connected ? `PEAK ${(activeNode.speedVal * 1.12).toFixed(2)} MB/s` : 'IDLE · 0.00 MB/s';
      if (topoTunnel) topoTunnel.textContent = `${activeNode.name} · ${activeNode.proto}`;
      if (topoRtt) topoRtt.textContent = state.connected ? `${activeNode.ms} ms · ↓ ${activeNode.speed}` : '待机休眠 · 0.00 MB/s';

      if (stageStateTxt) {
        stageStateTxt.textContent = state.connected
          ? `120HZ LIVE · ${t.code} ${activeNode.ms}MS`
          : 'STANDBY · ASTRONOMY DIAL';
      }
      if (powerBtn) {
        powerBtn.dataset.connected = String(state.connected);
        powerBtn.querySelector('span').textContent = state.connected ? 'TUNNEL ON' : 'STANDBY';
      }
      if (routeSlider) routeSlider.style.transform = `translateX(${state.routeIdx * 100}%)`;

      // 真机主屏 + 左右相邻幽灵侧卡真实极光同步
      if (ringVal) ringVal.innerHTML = state.connected ? '1.0<span>GB</span>' : '0.0<span>MB/s</span>';
      if (ringSub) ringSub.textContent = state.connected ? `${t.title} · ${activeNode.ms} ms` : '星阵休眠 · 轻点环心直连';
      if (ringHint) ringHint.textContent = state.connected ? '划过星环 · 上拉变形' : '轻点启动光浪直连';
      if (gcTitle) gcTitle.textContent = t.title;
      if (gcNum) gcNum.innerHTML = `${activeNode.ms}<small>${t.unit}</small>`;
      if (gcMeta) gcMeta.textContent = `${state.connected ? '↓ ' + activeNode.speed : '待机就绪'} · ${t.code}-0${state.nodeIdx + 1}`;
      if (peekL) peekL.textContent = activeNode.name;
      if (peekR) peekR.textContent = `${activeNode.ms} ms ↗`;

      if (ghostL) ghostL.style.setProperty('--g-mid', prevT.mid);
      if (ghostR) ghostR.style.setProperty('--g-mid', nextT.mid);
      if (ghostLName) ghostLName.textContent = prevT.title;
      if (ghostLMs) ghostLMs.textContent = `${prevT.num} ms`;
      if (ghostRName) ghostRName.textContent = nextT.title;
      if (ghostRMs) ghostRMs.textContent = `${nextT.num} ms`;

      dots.forEach((d, i) => d.classList.toggle('is-active', i === state.routeIdx));
      routeBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(i === state.routeIdx)));
      specimenBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(i === state.routeIdx)));

      if (island) island.classList.toggle('is-live', state.scene === 'live');
      if (islandL) islandL.innerHTML = `<i class="yg-island-dot"></i>${t.code}`;
      if (islandR) islandR.textContent = state.connected ? '↓' + activeNode.speed.replace(' MB/s', 'M') : 'OFF';

      if (diTitle) diTitle.textContent = activeNode.name;
      if (diMs) diMs.textContent = `${activeNode.ms} ms`;
      if (diDown) diDown.innerHTML = `${activeNode.speed.replace(' MB/s', 'M/s')}<small>下行</small>`;
      if (diUp) diUp.innerHTML = `${t.up.replace(' KB/s', 'K/s')}<small>上行</small>`;
      if (lockTitle) lockTitle.textContent = `● Yugan · ${t.title}（点我切色）`;
      if (lockSpeed) lockSpeed.textContent = activeNode.speed;
      if (lockMeta) lockMeta.textContent = `${activeNode.ms} ms · 剩余 1.0 GB · 智能省电`;
      if (wRouteTitle) wRouteTitle.textContent = `● ${t.title}`;
      if (wRouteSpeed) wRouteSpeed.textContent = activeNode.speed.replace(' MB/s', '');
      if (wRouteMs) wRouteMs.textContent = `MB/s · ${activeNode.ms} ms`;

      if (morphTitle) morphTitle.textContent = `⚡ ${t.title}`;
      if (morphCount) morphCount.textContent = `${t.code} · ${(t.nodes || []).length} 节点`;
      if (morphNum) morphNum.innerHTML = `${activeNode.ms}<small style="font-size:15px;margin-left:2px;">ms</small>`;
      if (morphMeta) morphMeta.textContent = `${activeNode.name} · ↓ ${activeNode.speed}`;
      renderNodeList();

      drawStaticRing('yg-live-ring', state.connected ? 0.64 : 0.14, t.rgb, false);
    }

    function setRoute(idx) {
      state.routeIdx = ((idx % 4) + 4) % 4;
      state.nodeIdx = 0;
      syncUI();
    }

    /* 真 FLIP 共享元素变形过渡：ring <-> morph */
    let morphBusy = false;
    function runFlipMorph(toMorph) {
      if (REDUCED_MOTION || !morphProxy || !iphoneEl || !glowCard) {
        setScene(toMorph ? 'morph' : 'ring', true);
        return;
      }
      if (morphBusy) return;
      morphBusy = true;

      const phoneRect = iphoneEl.getBoundingClientRect();
      const morphBannerEl = document.getElementById('ygMorphBanner');
      const fromEl = toMorph ? glowCard : morphBannerEl;
      const fromRect = fromEl.getBoundingClientRect();

      // 目标几何（手机内相对坐标）
      const startL = fromRect.left - phoneRect.left;
      const startT = fromRect.top - phoneRect.top;
      const startW = fromRect.width;
      const startH = fromRect.height;

      const endL = toMorph ? 14 : (phoneRect.width - 196) / 2;
      const endT = toMorph ? 74 : 292;
      const endW = toMorph ? phoneRect.width - 28 : 196;
      const endH = toMorph ? 152 : 184;

      morphProxy.style.display = 'block';
      morphProxy.style.transition = 'none';
      morphProxy.style.left = `${startL}px`;
      morphProxy.style.top = `${startT}px`;
      morphProxy.style.width = `${startW}px`;
      morphProxy.style.height = `${startH}px`;
      morphProxy.style.opacity = '1';
      morphProxy.style.borderRadius = toMorph ? '26px' : '24px';

      fromEl.style.visibility = 'hidden';
      void morphProxy.offsetWidth;

      morphProxy.style.transition = 'all 0.42s cubic-bezier(0.22, 1, 0.36, 1)';
      morphProxy.style.left = `${endL}px`;
      morphProxy.style.top = `${endT}px`;
      morphProxy.style.width = `${endW}px`;
      morphProxy.style.height = `${endH}px`;
      morphProxy.style.borderRadius = toMorph ? '24px' : '26px';

      setTimeout(() => {
        setScene(toMorph ? 'morph' : 'ring', true);
      }, 150);

      setTimeout(() => {
        morphProxy.style.opacity = '0';
        fromEl.style.visibility = '';
        setTimeout(() => {
          morphProxy.style.display = 'none';
          morphBusy = false;
        }, 160);
      }, 420);
    }

    const SCENE_INDEX = { ring: 0, morph: 1, live: 2, pass: 3 };
    function setScene(sceneKey, skipFlip) {
      if (!skipFlip && state.scene === 'ring' && sceneKey === 'morph') {
        runFlipMorph(true);
        return;
      }
      if (!skipFlip && state.scene === 'morph' && sceneKey === 'ring') {
        runFlipMorph(false);
        return;
      }
      state.scene = sceneKey;
      scenes.forEach((s) => s.classList.toggle('is-active', s.id === 'yg-scene-' + sceneKey));
      sceneTabs.forEach((b) => b.setAttribute('aria-selected', String(b.dataset.scene === sceneKey)));
      if (sceneSlider) sceneSlider.style.transform = `translateX(${(SCENE_INDEX[sceneKey] || 0) * 100}%)`;
      if (island) island.classList.toggle('is-live', sceneKey === 'live');
      if (sceneKey === 'morph') renderNodeList();
    }

    function togglePower() {
      state.connected = !state.connected;
      state.pulse = 1.0;
      if (state.connected) state.chargeWave = 0.01;
      syncUI();
    }

    routeBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        setRoute(Number(btn.dataset.route));
        if (state.scene === 'pass') setScene('ring', true);
      });
    });

    sceneTabs.forEach((btn) => btn.addEventListener('click', () => setScene(btn.dataset.scene)));
    if (powerBtn) powerBtn.addEventListener('click', togglePower);
    const ringCenterBtn = document.getElementById('ygRingCenter');
    if (ringCenterBtn) ringCenterBtn.addEventListener('click', togglePower);

    if (ghostL) ghostL.addEventListener('click', () => setRoute(state.routeIdx - 1));
    if (ghostR) ghostR.addEventListener('click', () => setRoute(state.routeIdx + 1));

    const peekBtn = document.getElementById('ygPeekBar');
    if (peekBtn) peekBtn.addEventListener('click', () => setScene('morph'));
    const expandBtn = document.getElementById('ygGcExpand');
    if (expandBtn) expandBtn.addEventListener('click', (e) => { e.stopPropagation(); setScene('morph'); });
    const morphBackBtn = document.getElementById('ygMorphBack');
    if (morphBackBtn) morphBackBtn.addEventListener('click', () => setScene('ring'));

    // 详情页顶部发光卡：支持下拉橡皮筋跟手折回 + 轻点折回
    const morphBanner = document.getElementById('ygMorphBanner');
    if (morphBanner) {
      let pullOn = false, pullStartY = 0, pullDy = 0, pullMoved = false;
      morphBanner.addEventListener('pointerdown', (e) => {
        pullOn = true;
        pullStartY = e.clientY;
        pullDy = 0;
        pullMoved = false;
        morphBanner.classList.add('is-pulling');
        morphBanner.setPointerCapture(e.pointerId);
      });
      morphBanner.addEventListener('pointermove', (e) => {
        if (!pullOn) return;
        pullDy = Math.max(0, e.clientY - pullStartY);
        if (pullDy > 6) pullMoved = true;
        const damped = Math.min(84, pullDy * 0.65);
        const scale = 1 - damped * 0.0014;
        morphBanner.style.transform = `translateY(${damped.toFixed(1)}px) scale(${scale.toFixed(3)})`;
      });
      const finishPull = () => {
        if (!pullOn) return;
        pullOn = false;
        morphBanner.classList.remove('is-pulling');
        morphBanner.style.transform = '';
        if (pullDy > 42 || !pullMoved) setScene('ring');
      };
      morphBanner.addEventListener('pointerup', finishPull);
      morphBanner.addEventListener('pointercancel', finishPull);
    }

    const trialPillBtn = document.getElementById('ygAppTrialPill');
    if (trialPillBtn) trialPillBtn.addEventListener('click', () => setScene('pass', true));

    const lockCardBtn = document.getElementById('ygLockCard');
    if (lockCardBtn) lockCardBtn.addEventListener('click', () => setRoute(state.routeIdx + 1));

    const pingBtn = document.getElementById('ygPingAllBtn');
    if (pingBtn) {
      pingBtn.addEventListener('click', () => {
        const t = THEMES[state.routeIdx];
        if (!t.nodes) return;
        pingBtn.textContent = '并发测速中…';
        setTimeout(() => {
          t.nodes.forEach((n) => {
            n.ms = Math.max(26, n.ms + Math.round((Math.random() - 0.5) * 8));
          });
          pingBtn.textContent = '⚡ 重新测速全部节点';
          syncUI();
          showToast(`${t.title} 5 条节点测速已更新`);
        }, 320);
      });
    }

    const goRegBtn = document.getElementById('ygPassGoReg');
    if (goRegBtn) {
      goRegBtn.addEventListener('click', () => {
        const el = document.getElementById('yg-trial-desk');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setTimeout(() => {
          const inp = document.getElementById('ygRegAccount');
          if (inp) inp.focus({ preventScroll: true });
        }, 420);
      });
    }

    // 居中丝绒卡片：支持水平左右拖拽切线 + 向上拉动触发 FLIP 共享元素变形
    let dragActive = false, dragStartX = 0, dragStartY = 0, dragDx = 0, dragDy = 0, dragMoved = false;
    if (glowCard) {
      glowCard.addEventListener('pointerdown', (e) => {
        if (e.target.closest('#ygGcExpand')) return;
        dragActive = true;
        dragStartX = e.clientX;
        dragStartY = e.clientY;
        dragDx = 0;
        dragDy = 0;
        dragMoved = false;
        glowCard.classList.add('is-dragging');
        glowCard.setPointerCapture(e.pointerId);
      });

      glowCard.addEventListener('pointermove', (e) => {
        if (!dragActive) return;
        dragDx = e.clientX - dragStartX;
        dragDy = e.clientY - dragStartY;
        if (Math.hypot(dragDx, dragDy) > 6) dragMoved = true;

        if (dragDy < -14 && Math.abs(dragDy) > Math.abs(dragDx) * 1.15) {
          const up = Math.max(-72, dragDy * 0.72);
          glowCard.style.transform = `translateY(${up.toFixed(1)}px) scale(${(1 + Math.abs(up) * 0.0012).toFixed(3)})`;
        } else {
          const clamped = Math.max(-100, Math.min(100, dragDx));
          const rot = clamped * 0.065;
          glowCard.style.transform = `translateX(${clamped.toFixed(1)}px) rotate(${rot.toFixed(2)}deg)`;
          if (ghostL) {
            const pL = Math.max(0, clamped / 100);
            ghostL.style.transform = `translateX(${(-118 + clamped * 0.56).toFixed(1)}px) scale(${(0.84 + pL * 0.14).toFixed(3)}) rotate(${(-4 + pL * 4).toFixed(1)}deg)`;
            ghostL.style.opacity = (0.44 + pL * 0.52).toFixed(2);
          }
          if (ghostR) {
            const pR = Math.max(0, -clamped / 100);
            ghostR.style.transform = `translateX(${(118 + clamped * 0.56).toFixed(1)}px) scale(${(0.84 + pR * 0.14).toFixed(3)}) rotate(${(4 - pR * 4).toFixed(1)}deg)`;
            ghostR.style.opacity = (0.44 + pR * 0.52).toFixed(2);
          }
        }
      });

      const endDrag = () => {
        if (!dragActive) return;
        dragActive = false;
        glowCard.classList.remove('is-dragging');
        glowCard.style.transform = '';
        if (ghostL) { ghostL.style.transform = ''; ghostL.style.opacity = ''; }
        if (ghostR) { ghostR.style.transform = ''; ghostR.style.opacity = ''; }

        if (dragDy < -44 && Math.abs(dragDy) > Math.abs(dragDx)) {
          setScene('morph');
        } else if (dragDx < -36) {
          setRoute(state.routeIdx + 1);
        } else if (dragDx > 36) {
          setRoute(state.routeIdx - 1);
        } else if (!dragMoved) {
          setRoute(state.routeIdx + 1);
        }
      };

      glowCard.addEventListener('pointerup', endDrag);
      glowCard.addEventListener('pointercancel', endDrag);
    }

    dots.forEach((d) => d.addEventListener('click', () => setRoute(Number(d.dataset.i))));

    // 舞台轻量 3D 指针微倾 + 建筑制图引注微视差
    const stageEl = document.getElementById('ygDeviceStage');
    const chassisEl = document.getElementById('ygPhoneChassis');
    const callTL = document.getElementById('ygCalloutTL');
    const callBR = document.getElementById('ygCalloutBR');
    if (stageEl && chassisEl && !REDUCED_MOTION) {
      stageEl.addEventListener('pointermove', (e) => {
        const r = stageEl.getBoundingClientRect();
        const nx = (e.clientX - r.left) / r.width - 0.5;
        const ny = (e.clientY - r.top) / r.height - 0.5;
        if (callTL) callTL.style.transform = `translate(${(-nx * 10).toFixed(1)}px, ${(-ny * 8).toFixed(1)}px)`;
        if (callBR) callBR.style.transform = `translate(${(nx * 10).toFixed(1)}px, ${(ny * 8).toFixed(1)}px)`;
        if (e.target.closest('.yg-iphone')) {
          chassisEl.style.transform = '';
          return;
        }
        chassisEl.style.transform = `rotateX(${(-ny * 5.2).toFixed(2)}deg) rotateY(${(nx * 6.4).toFixed(2)}deg)`;
      }, { passive: true });
      stageEl.addEventListener('pointerleave', () => {
        chassisEl.style.transform = '';
        if (callTL) callTL.style.transform = '';
        if (callBR) callBR.style.transform = '';
      });
    }

    /* =========================================================
       1. 全宽暗场签名双正弦光弦 + 深空星尘背景 Canvas（60fps）
       ========================================================= */
    const ambCanvas = document.getElementById('yg-stage-ambient');
    const theatreEl = document.getElementById('yg-sec-stage');
    if (ambCanvas && theatreEl) {
      const aCtx = ambCanvas.getContext('2d');
      const ambRng = mulberry32(88421);
      const stars = Array.from({ length: 46 }, () => ({
        x: ambRng(), y: ambRng(),
        r: 0.7 + ambRng() * 1.35,
        vx: (ambRng() - 0.5) * 0.00018,
        vy: (ambRng() - 0.5) * 0.00014,
        phase: ambRng() * TWO_PI
      }));
      let ambW = 1, ambH = 1, ambInView = true;
      let ambMx = 0.5, ambMy = 0.5;
      let ambRgb = [...THEMES[0].rgb];

      function resizeAmb() {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        ambW = theatreEl.clientWidth || 1000;
        ambH = theatreEl.clientHeight || 680;
        ambCanvas.width = Math.round(ambW * dpr);
        ambCanvas.height = Math.round(ambH * dpr);
        aCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      resizeAmb();
      window.addEventListener('resize', resizeAmb, { passive: true });
      theatreEl.addEventListener('pointermove', (e) => {
        const r = theatreEl.getBoundingClientRect();
        ambMx = (e.clientX - r.left) / Math.max(1, r.width);
        ambMy = (e.clientY - r.top) / Math.max(1, r.height);
      }, { passive: true });

      if (typeof IntersectionObserver !== 'undefined') {
        new IntersectionObserver((es) => { ambInView = es[0] ? es[0].isIntersecting : true; }, { threshold: 0.02 }).observe(theatreEl);
      }

      function drawAmbient(now) {
        requestAnimationFrame(drawAmbient);
        if (!ambInView) return;
        const t = now * 0.00065;
        for (let k = 0; k < 3; k++) ambRgb[k] += (state.activeRgb[k] - ambRgb[k]) * 0.06;
        const rC = Math.round(ambRgb[0]), gC = Math.round(ambRgb[1]), bC = Math.round(ambRgb[2]);

        aCtx.clearRect(0, 0, ambW, ambH);

        // 双层曜镜签名正弦光弦
        const baseY = ambH * (0.52 + (ambMy - 0.5) * 0.08);
        for (let layer = 0; layer < 2; layer++) {
          aCtx.beginPath();
          const amp = (layer === 0 ? 28 : 16) * (state.connected ? 1 : 0.35);
          const freq = layer === 0 ? 0.0046 : 0.0072;
          const phase = t * (layer === 0 ? 1.2 : -1.65) + layer * 1.4;
          for (let x = 0; x <= ambW; x += 14) {
            const env = Math.sin((x / ambW) * Math.PI);
            const y = baseY + Math.sin(x * freq + phase) * amp * env + Math.cos(x * freq * 0.5 - phase * 0.7) * (amp * 0.45) * env;
            if (x === 0) aCtx.moveTo(x, y);
            else aCtx.lineTo(x, y);
          }
          aCtx.strokeStyle = layer === 0
            ? `rgba(${rC},${gC},${bC},0.22)`
            : 'rgba(244,243,239,0.09)';
          aCtx.lineWidth = layer === 0 ? 1.25 : 0.8;
          aCtx.stroke();
        }

        // 深空暗银漂浮微粒
        for (let i = 0; i < stars.length; i++) {
          const s = stars[i];
          if (!REDUCED_MOTION) {
            s.x = (s.x + s.vx + 1) % 1;
            s.y = (s.y + s.vy + 1) % 1;
          }
          const sx = s.x * ambW;
          const sy = s.y * ambH;
          const dist = Math.hypot(s.x - ambMx, s.y - ambMy);
          const glow = dist < 0.16 ? (1 - dist / 0.16) : 0;
          const alpha = 0.14 + 0.14 * Math.sin(t * 2.2 + s.phase) + glow * 0.45;
          aCtx.fillStyle = glow > 0.1
            ? `rgba(${rC},${gC},${bC},${alpha.toFixed(3)})`
            : `rgba(244,243,239,${alpha.toFixed(3)})`;
          aCtx.beginPath();
          aCtx.arc(sx, sy, s.r + glow * 1.4, 0, TWO_PI);
          aCtx.fill();
        }
      }
      requestAnimationFrame(drawAmbient);
    }

    /* =========================================================
       2. 60fps 实时网络吞吐示波器 Canvas
       ========================================================= */
    const sparkCanvas = document.getElementById('yg-spark-canvas');
    if (sparkCanvas) {
      const sCtx = sparkCanvas.getContext('2d');
      const SAMPLES = 48;
      const buf = new Array(SAMPLES).fill(0.5);
      let sRgb = [...THEMES[0].rgb];
      let lastSample = 0;
      let sInView = true;
      if (typeof IntersectionObserver !== 'undefined') {
        new IntersectionObserver((es) => { sInView = es[0] ? es[0].isIntersecting : true; }, { threshold: 0.02 }).observe(sparkCanvas);
      }
      function tickSpark(now) {
        requestAnimationFrame(tickSpark);
        if (!sInView) return;
        for (let k = 0; k < 3; k++) sRgb[k] += (state.activeRgb[k] - sRgb[k]) * 0.08;
        if (now - lastSample > 95) {
          lastSample = now;
          buf.shift();
          if (state.connected) {
            const norm = Math.min(0.92, Math.max(0.22, state.activeSpeedVal / 8.0));
            const jitter = (Math.sin(now * 0.004) * 0.09) + ((Math.random() - 0.5) * 0.16);
            buf.push(Math.min(0.95, Math.max(0.14, norm + jitter)));
          } else {
            buf.push(0.06);
          }
        }
        const w = sparkCanvas.width, h = sparkCanvas.height;
        const rC = Math.round(sRgb[0]), gC = Math.round(sRgb[1]), bC = Math.round(sRgb[2]);
        sCtx.clearRect(0, 0, w, h);

        const step = w / (SAMPLES - 1);
        sCtx.beginPath();
        for (let i = 0; i < SAMPLES; i++) {
          const px = i * step;
          const py = h - 5 - buf[i] * (h - 12);
          if (i === 0) sCtx.moveTo(px, py);
          else {
            const prevX = (i - 1) * step;
            const prevY = h - 5 - buf[i - 1] * (h - 12);
            sCtx.quadraticCurveTo(prevX, prevY, (prevX + px) / 2, (prevY + py) / 2);
          }
        }
        const lastY = h - 5 - buf[SAMPLES - 1] * (h - 12);
        sCtx.lineTo(w - 4, lastY);

        const grad = sCtx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, `rgba(${rC},${gC},${bC},0.34)`);
        grad.addColorStop(1, `rgba(${rC},${gC},${bC},0.0)`);
        sCtx.strokeStyle = `rgba(${rC},${gC},${bC},0.92)`;
        sCtx.lineWidth = 2;
        sCtx.stroke();

        sCtx.lineTo(w - 4, h);
        sCtx.lineTo(0, h);
        sCtx.closePath();
        sCtx.fillStyle = grad;
        sCtx.fill();

        // 末尾实时脉动光点
        sCtx.fillStyle = '#ffffff';
        sCtx.beginPath();
        sCtx.arc(w - 4, lastY, 3, 0, TWO_PI);
        sCtx.fill();
      }
      requestAnimationFrame(tickSpark);
    }

    /* =========================================================
       3. 60fps 5 层精密物理弹簧星阵（悬停磁吸 + 按压排斥 + 12点光浪充盈）
       ========================================================= */
    const canvas = document.getElementById('yg-ring-canvas');
    if (canvas) {
      const ctx = canvas.getContext('2d');
      const rng = mulberry32(20261230);
      const DOTS = [];
      [44, 52, 60, 68, 76].forEach((cnt, rIdx) => {
        const radT = rIdx / 4;
        const stag = rIdx % 2 === 0 ? 0 : Math.PI / cnt;
        for (let i = 0; i < cnt; i++) {
          DOTS.push({
            a: ((i / cnt) * TWO_PI + stag + (rng() - 0.5) * 0.025) % TWO_PI,
            radT: Math.min(1, Math.max(0, radT + (rng() - 0.5) * 0.05)),
            size: 0.76 + rng() * 0.46,
            spark: 0.52 + 0.96 * Math.pow(rng(), 0.72),
            orgA: (rng() - 0.5) * 0.072,
            orgR: (rng() - 0.5) * 11,
            phase: rng() * TWO_PI,
            dx: 0, dy: 0, vx: 0, vy: 0, heat: 0
          });
        }
      });

      let curRgb = [...THEMES[0].rgb];
      let curSpan = THEMES[0].span * TWO_PI;
      let curPower = 1;
      let ptrHover = false, ptrPress = false, ptrX = 212, ptrY = 212;
      let prevT = performance.now();

      function updatePtr(e) {
        const r = canvas.getBoundingClientRect();
        ptrX = ((e.clientX - r.left) / r.width) * canvas.width;
        ptrY = ((e.clientY - r.top) / r.height) * canvas.height;
      }

      canvas.addEventListener('pointerenter', (e) => { ptrHover = true; updatePtr(e); });
      canvas.addEventListener('pointermove', (e) => { ptrHover = true; updatePtr(e); });
      canvas.addEventListener('pointerleave', () => { ptrHover = false; ptrPress = false; });
      canvas.addEventListener('pointerdown', (e) => { ptrPress = true; ptrHover = true; canvas.setPointerCapture(e.pointerId); updatePtr(e); });
      canvas.addEventListener('pointerup', () => { ptrPress = false; });
      canvas.addEventListener('pointercancel', () => { ptrPress = false; ptrHover = false; });

      let inView = true;
      if (typeof IntersectionObserver !== 'undefined') {
        new IntersectionObserver((es) => { inView = es[0] ? es[0].isIntersecting : true; }, { threshold: 0.04 }).observe(canvas);
      }

      function tick(now) {
        requestAnimationFrame(tick);
        if (!inView && prevT > 0) { prevT = now; return; }
        const dt = Math.min(0.05, Math.max(0.005, (now - prevT) * 0.001));
        prevT = now;

        const w = canvas.width, h = canvas.height, cx = w / 2, cy = h / 2;
        const outerR = w * 0.408, innerR = w * 0.276, tSec = now * 0.001;
        ctx.clearRect(0, 0, w, h);

        const targetTheme = THEMES[state.routeIdx];
        let nextTheme = targetTheme, dragMix = 0;
        if (dragActive && Math.abs(dragDx) > 4 && Math.abs(dragDx) >= Math.abs(dragDy)) {
          dragMix = Math.min(0.85, Math.abs(dragDx) / 96);
          const dir = dragDx < 0 ? 1 : -1;
          nextTheme = THEMES[((state.routeIdx + dir) + 4) % 4];
        }
        for (let k = 0; k < 3; k++) {
          const goal = targetTheme.rgb[k] * (1 - dragMix) + nextTheme.rgb[k] * dragMix;
          curRgb[k] += (goal - curRgb[k]) * Math.min(1, dt * 8.5);
        }

        // 12 点顺时针光浪充盈进度
        if (state.connected && state.chargeWave < 1) {
          state.chargeWave = Math.min(1, state.chargeWave + dt * 1.45);
        }
        const goalPower = state.connected ? 1 : 0.08;
        curPower += (goalPower - curPower) * Math.min(1, dt * 6.5);
        const targetSpan = (state.connected ? targetTheme.span : 0.04) * TWO_PI * (0.2 + 0.8 * state.chargeWave);
        curSpan += (targetSpan - curSpan) * Math.min(1, dt * 8);
        if (state.pulse > 0.005) state.pulse *= Math.exp(-4.0 * dt);
        else state.pulse = 0;

        const rC = Math.round(curRgb[0]), gC = Math.round(curRgb[1]), bC = Math.round(curRgb[2]);
        const anchor = curSpan > 1.5 ? 0 : -curSpan * 0.5;
        const kSpring = ptrPress ? 168 : 138;
        const damp = Math.exp(-11.5 * dt);

        if (state.pulse > 0.02) {
          const waveR = innerR + (1 - state.pulse) * (outerR - innerR + 48);
          ctx.strokeStyle = `rgba(${rC},${gC},${bC},${(state.pulse * 0.6).toFixed(3)})`;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.arc(cx, cy, waveR, 0, TWO_PI);
          ctx.stroke();
        }

        const ptrRadius = ptrPress ? 98 : 76;
        const ptrStrength = ptrPress ? 42 : 17;

        for (let i = 0; i < DOTS.length; i++) {
          const p = DOTS[i];
          let rel = (p.a - anchor) % TWO_PI;
          if (rel < 0) rel += TWO_PI;
          const feather = Math.min(0.24, Math.max(0.06, curSpan * 0.28));
          const rawArc = rel <= curSpan ? Math.min(1, rel / feather, (curSpan - rel) / feather) : 0;
          const arcGlow = rawArc * curPower;

          const sway = REDUCED_MOTION ? 0 : Math.sin(tSec * 1.2 + p.phase) * 0.0075;
          const worldA = -Math.PI / 2 + p.a + sway + p.orgA * arcGlow;
          const pulsePush = state.pulse * 15 * (1 - Math.abs(p.radT - (1 - state.pulse)));
          const r = innerR + (outerR - innerR) * p.radT + (arcGlow > 0.02 ? arcGlow * 7.8 + p.orgR * arcGlow : 0) + Math.max(0, pulsePush);
          const hx = cx + Math.cos(worldA) * r;
          const hy = cy + Math.sin(worldA) * r;

          let tDx = 0, tDy = 0, tHeat = 0;
          if (ptrHover || ptrPress) {
            const vx = hx - ptrX, vy = hy - ptrY, dist = Math.hypot(vx, vy);
            if (dist < ptrRadius) {
              const f = Math.pow(1 - dist / ptrRadius, 1.45);
              const inv = dist > 1 ? 1 / dist : 0;
              tDx = vx * inv * f * ptrStrength;
              tDy = vy * inv * f * ptrStrength;
              tHeat = Math.min(1, f * (ptrPress ? 1.55 : 0.9));
            }
          }

          p.vx = (p.vx + (tDx - p.dx) * kSpring * dt) * damp;
          p.vy = (p.vy + (tDy - p.dy) * kSpring * dt) * damp;
          p.dx += p.vx * dt;
          p.dy += p.vy * dt;
          p.heat += (tHeat - p.heat) * Math.min(1, dt * 15);

          const px = hx + p.dx, py = hy + p.dy;
          const energy = Math.max(arcGlow, p.heat);

          if (energy > 0.06) {
            const coreR = (2.3 + 3.55 * energy * p.spark) * p.size;
            const bloomR = coreR * 2.9;
            const g = ctx.createRadialGradient(px, py, coreR * 0.12, px, py, bloomR);
            g.addColorStop(0, `rgba(255,255,255,${(0.98 * energy).toFixed(3)})`);
            g.addColorStop(0.32, `rgba(${Math.min(255, rC + 82)},${Math.min(255, gC + 82)},${Math.min(255, bC + 82)},${(0.86 * energy).toFixed(3)})`);
            g.addColorStop(0.68, `rgba(${rC},${gC},${bC},${(0.34 * energy).toFixed(3)})`);
            g.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(px, py, bloomR, 0, TWO_PI);
            ctx.fill();
          } else {
            const idleAlpha = REDUCED_MOTION ? 0.4 : 0.36 + 0.24 * Math.sin(tSec + p.phase);
            ctx.fillStyle = `rgba(242,246,255,${idleAlpha.toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(px, py, 1.45, 0, TWO_PI);
            ctx.fill();
          }
        }
      }
      requestAnimationFrame(tick);
    }

    // 幕 02：六色极光标本绘制与点击同步
    THEMES.forEach((t, idx) => drawStaticRing('yg-sp-' + idx, t.span, t.rgb, t.span < 0.26));
    specimenBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.spec);
        specimenBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(i === idx)));
        if (idx < 4) {
          setRoute(idx);
          setScene('ring', true);
        } else if (idx === 4) {
          applyThemeVars(THEMES[4]);
          if (topoTunnel) topoTunnel.textContent = '新人注册免费 1.0 GB · 全专线不限速';
          if (topoRtt) topoRtt.textContent = 'Keychain 防重领 · 零门槛';
          setScene('pass', true);
        } else if (idx === 5) {
          applyThemeVars(THEMES[5]);
          if (topoTunnel) topoTunnel.textContent = 'sing-box v1.11.15 · geosite-cn + geoip-cn';
          if (topoRtt) topoRtt.textContent = '99.4% 智能分流命中';
          setScene('morph', true);
        }
      });
    });

    // 幕 03：按量档位联动 3D 通证（60fps 数字滚轮插值 + 左侧滑轨 + 落印脉冲）
    const tierRows = Array.from(document.querySelectorAll('.yg-tier-row'));
    const tierIndicator = document.getElementById('ygTierIndicator');
    const passVal = document.getElementById('ygPassVal');
    const passNo = document.getElementById('ygPassNo');
    const passNote = document.getElementById('ygPassNote');
    const passBar = document.getElementById('ygPassBar');
    const passCard = document.getElementById('ygPassCard');
    let tweenRaf = null;

    function updateTierIndicator(idx) {
      if (!tierIndicator || !tierRows[idx]) return;
      const row = tierRows[idx];
      tierIndicator.style.transform = `translateY(${row.offsetTop}px)`;
      tierIndicator.style.height = `${row.offsetHeight}px`;
    }

    function setTier(idx, instant) {
      state.tierIdx = idx;
      const tier = TIERS[idx];
      if (!tier) return;
      tierRows.forEach((r, i) => r.setAttribute('aria-pressed', String(i === idx)));
      updateTierIndicator(idx);
      if (passNo) passNo.textContent = tier.code;
      if (passNote) passNote.textContent = `${tier.badge} · ${tier.price} (${tier.per})`;
      if (passBar) passBar.style.width = `${tier.pct}%`;

      if (passCard && !instant && !REDUCED_MOTION) {
        passCard.classList.remove('is-pulse');
        void passCard.offsetWidth;
        passCard.classList.add('is-pulse');
      }

      if (passVal) {
        if (instant || REDUCED_MOTION) {
          state.tierDisplayedVal = tier.val;
          passVal.innerHTML = `${tier.val.toFixed(tier.decimals)} <span style="font-size:17px;opacity:0.78;">${tier.unit}</span>`;
        } else {
          if (tweenRaf) cancelAnimationFrame(tweenRaf);
          const startVal = state.tierDisplayedVal;
          const endVal = tier.val;
          const startT = performance.now();
          const dur = 420;
          function stepTween(now) {
            const p = Math.min(1, (now - startT) / dur);
            const ease = 1 - Math.pow(1 - p, 3);
            const cur = startVal + (endVal - startVal) * ease;
            state.tierDisplayedVal = cur;
            passVal.innerHTML = `${cur.toFixed(tier.decimals)} <span style="font-size:17px;opacity:0.78;">${tier.unit}</span>`;
            if (p < 1) tweenRaf = requestAnimationFrame(stepTween);
          }
          tweenRaf = requestAnimationFrame(stepTween);
        }
      }
    }

    tierRows.forEach((row) => row.addEventListener('click', () => setTier(Number(row.dataset.tier), false)));
    setTier(2, true);
    window.addEventListener('resize', () => updateTierIndicator(state.tierIdx), { passive: true });

    if (passCard && !REDUCED_MOTION) {
      passCard.addEventListener('pointermove', (e) => {
        const r = passCard.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        passCard.style.transform = `rotateY(${((px - 0.5) * 15).toFixed(2)}deg) rotateX(${(-(py - 0.5) * 13).toFixed(2)}deg)`;
        passCard.style.setProperty('--gx', `${(px * 100).toFixed(1)}%`);
        passCard.style.setProperty('--gy', `${(py * 100).toFixed(1)}%`);
      });
      passCard.addEventListener('pointerleave', () => { passCard.style.transform = ''; });
    }

    // Spotlight 光学聚光边框统一绑定
    if (!REDUCED_MOTION) {
      document.querySelectorAll('.yg-spotlight').forEach((card) => {
        card.addEventListener('pointermove', (e) => {
          const r = card.getBoundingClientRect();
          card.style.setProperty('--mx', `${(e.clientX - r.left).toFixed(1)}px`);
          card.style.setProperty('--my', `${(e.clientY - r.top).toFixed(1)}px`);
        }, { passive: true });
      });
    }

    // 幕 04：零成本直连下载中心
    const variantTabs = Array.from(document.querySelectorAll('.yg-variant-tab'));
    const dlPrimaryBtn = document.getElementById('ygDlPrimary');
    const dlTrollBtn = document.getElementById('ygDlTroll');
    const dlSideBtn = document.getElementById('ygDlSide');
    const dlAltBtn = document.getElementById('ygDlAlt');
    const dlCopyBtn = document.getElementById('ygDlCopy');
    const metaVer = document.getElementById('ygMetaVer');
    const metaFile = document.getElementById('ygMetaFile');
    const metaSize = document.getElementById('ygMetaSize');
    const metaSha = document.getElementById('ygMetaSha');
    const qrBox = document.getElementById('ygQrBox');
    const qrHint = document.getElementById('ygQrHint');

    let liveReleaseData = {
      version: RELEASE_CONFIG.version,
      build: RELEASE_CONFIG.build,
      tag: RELEASE_CONFIG.tag,
      fullUrl: getReleaseDownloadUrl(RELEASE_CONFIG.fullFileName),
      liteUrl: getReleaseDownloadUrl(RELEASE_CONFIG.liteFileName),
      androidUrl: getReleaseDownloadUrl(RELEASE_CONFIG.androidFileName),
      fullSize: RELEASE_CONFIG.fullSizeLabel,
      liteSize: RELEASE_CONFIG.liteSizeLabel,
      androidSize: RELEASE_CONFIG.androidSizeLabel,
      fullSha: RELEASE_CONFIG.fullSha256,
      liteSha: RELEASE_CONFIG.liteSha256,
      androidSha: RELEASE_CONFIG.androidSha256
    };

    function formatBytes(bytes) {
      return !bytes || isNaN(bytes) ? '' : (bytes / (1024 * 1024)).toFixed(2) + ' MB';
    }

    function refreshDownloadLinks(animateQr) {
      const isFull = state.variant === 'full';
      const isAndroid = state.variant === 'android';
      const url = isAndroid ? liveReleaseData.androidUrl : (isFull ? liveReleaseData.fullUrl : liveReleaseData.liteUrl);
      const fname = isAndroid ? RELEASE_CONFIG.androidFileName : (isFull ? RELEASE_CONFIG.fullFileName : RELEASE_CONFIG.liteFileName);
      const sizeTxt = isAndroid ? liveReleaseData.androidSize : (isFull ? liveReleaseData.fullSize : liveReleaseData.liteSize);
      const shaTxt = isAndroid ? liveReleaseData.androidSha : (isFull ? liveReleaseData.fullSha : liveReleaseData.liteSha);
      const slideIndex = isAndroid ? 2 : (isFull ? 0 : 1);

      variantTabs.forEach((t) => t.setAttribute('aria-pressed', String(t.dataset.variant === state.variant)));
      if (variantSlider) variantSlider.style.transform = `translateX(${slideIndex * 100}%)`;

      if (metaVer) metaVer.textContent = isAndroid ? `ANDROID VER 4.4.2 · SING-BOX v1.11.15` : `VER ${liveReleaseData.version} (${liveReleaseData.build}) · ${liveReleaseData.tag}`;
      if (metaFile) metaFile.textContent = fname;
      if (metaSize) metaSize.textContent = sizeTxt;
      if (metaSha) metaSha.textContent = shaTxt.length > 20 ? `SHA256 ${shaTxt.slice(0, 14)}…` : shaTxt;

      if (dlPrimaryBtn) {
        if (isAndroid) {
          dlPrimaryBtn.href = url;
          dlPrimaryBtn.textContent = '↓ 下载 Android 原生安装包 .APK（免签直装）';
        } else if (RELEASE_CONFIG.testflightUrl) {
          dlPrimaryBtn.href = RELEASE_CONFIG.testflightUrl;
          dlPrimaryBtn.textContent = '↗ 通过 TestFlight 直接安装';
        } else if (RELEASE_CONFIG.otaManifestUrl) {
          dlPrimaryBtn.href = 'itms-services://?action=download-manifest&url=' + encodeURIComponent(RELEASE_CONFIG.otaManifestUrl);
          dlPrimaryBtn.textContent = '↓ Safari 一键 OTA 直装';
        } else {
          dlPrimaryBtn.href = url;
          dlPrimaryBtn.textContent = isFull ? '↓ 下载完整扩展版 .IPA（¥0）' : '↓ 下载纯 UI 免费自签版 .IPA（¥0）';
        }
      }

      const sideloadBar = dlTrollBtn ? dlTrollBtn.parentElement : null;
      if (sideloadBar) sideloadBar.style.display = isAndroid ? 'none' : '';
      if (dlTrollBtn) dlTrollBtn.href = 'apple-magnifier://install?url=' + encodeURIComponent(url);
      if (dlSideBtn) dlSideBtn.href = 'sidestore://install?url=' + encodeURIComponent(url);
      if (dlAltBtn) dlAltBtn.href = 'altstore://install?url=' + encodeURIComponent(url);
      if (dlCopyBtn) dlCopyBtn.dataset.url = url;

      if (qrBox) {
        if (animateQr && !REDUCED_MOTION) {
          qrBox.classList.add('is-flip');
          setTimeout(() => {
            qrBox.innerHTML = MiniQR.toSvg(url);
            qrBox.classList.remove('is-flip');
          }, 140);
        } else {
          qrBox.innerHTML = MiniQR.toSvg(url);
        }
      }
      if (qrHint) {
        qrHint.textContent = isAndroid
          ? '安卓手机相机或浏览器扫码直取 Yugan-Android.apk（内置 sing-box 原生加密隧道、历史订单与真到账收银台），点击即装无需任何签名。'
          : (isFull
            ? 'iPhone 相机扫码直取完整扩展版 IPA（含 sing-box VPN 隧道 + 灵动岛），巨魔 TrollStore 永久免签直装。'
            : 'iPhone 相机扫码直取纯 UI 免费自签版 IPA，搭配免费 Apple ID（SideStore / AltStore / Sideloadly）¥0 装机。');
      }
    }

    variantTabs.forEach((t) => {
      t.addEventListener('click', () => {
        if (state.variant === t.dataset.variant) return;
        state.variant = t.dataset.variant;
        refreshDownloadLinks(true);
      });
    });

    if (dlCopyBtn) {
      dlCopyBtn.addEventListener('click', (e) => {
        copyText(dlCopyBtn.dataset.url || liveReleaseData.fullUrl, '已复制 IPA 永久直链，可贴入巨魔 / SideStore / AltStore');
        const r = dlCopyBtn.getBoundingClientRect();
        StardustBurst.fire(r.left + r.width / 2, r.top + r.height / 2, state.activeRgb);
      });
    }

    if (navigator.userAgent && /Android/i.test(navigator.userAgent)) {
      state.variant = 'android';
    }
    refreshDownloadLinks(false);

    if (window.location.protocol === 'https:' || window.location.protocol === 'http:') {
      const manifestUrl = RELEASE_CONFIG.customDownloadBase
        ? RELEASE_CONFIG.customDownloadBase.replace(/\/$/, '') + '/release-manifest.json'
        : `https://api.github.com/repos/${RELEASE_CONFIG.githubOwner}/${RELEASE_CONFIG.githubReleaseRepo}/releases/latest`;
      fetch(manifestUrl, { headers: { Accept: 'application/json' } })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (!data || !Array.isArray(data.assets)) return;
          if (data.tag) liveReleaseData.tag = data.tag;
          else if (data.tag_name) liveReleaseData.tag = data.tag_name;
          const fullAsset = data.assets.find((a) => a.name === RELEASE_CONFIG.fullFileName);
          const liteAsset = data.assets.find((a) => a.name === RELEASE_CONFIG.liteFileName);
          const androidAsset = data.assets.find((a) => a.name === RELEASE_CONFIG.androidFileName);
          if (fullAsset) {
            if (fullAsset.size) liveReleaseData.fullSize = formatBytes(fullAsset.size);
            if (fullAsset.sha256) liveReleaseData.fullSha = fullAsset.sha256;
            if (!RELEASE_CONFIG.customDownloadBase && fullAsset.browser_download_url) liveReleaseData.fullUrl = fullAsset.browser_download_url;
          }
          if (liteAsset) {
            if (liteAsset.size) liveReleaseData.liteSize = formatBytes(liteAsset.size);
            if (liteAsset.sha256) liveReleaseData.liteSha = liteAsset.sha256;
            if (!RELEASE_CONFIG.customDownloadBase && liteAsset.browser_download_url) liveReleaseData.liteUrl = liteAsset.browser_download_url;
          }
          if (androidAsset) {
            if (androidAsset.size) liveReleaseData.androidSize = formatBytes(androidAsset.size);
            if (androidAsset.sha256) liveReleaseData.androidSha = androidAsset.sha256;
            if (!RELEASE_CONFIG.customDownloadBase && androidAsset.browser_download_url) liveReleaseData.androidUrl = androidAsset.browser_download_url;
          }
          if (navigator.userAgent && /Android/i.test(navigator.userAgent)) {
      state.variant = 'android';
    }
    refreshDownloadLinks(false);
        })
        .catch(() => {});
    }

    // 幕 04 右侧：站内新人注册领 1 GB（Cloudflare Turnstile 人机验证 + 严格服务端校验 + 可选 6 位邮箱真验证码，无离线假码兜底）
    const STORAGE_KEY = 'yugan.web.trial1g.v1';
    const regForm = document.getElementById('ygTrialForm');
    const regAccount = document.getElementById('ygRegAccount');
    const regPassword = document.getElementById('ygRegPassword');
    const regOtpRow = document.getElementById('ygOtpRow');
    const regOtpInput = document.getElementById('ygRegOtp');
    const sendOtpBtn = document.getElementById('ygSendOtpBtn');
    const tsWidgetEl = document.getElementById('ygTsWidget');
    const regErr = document.getElementById('ygRegErr');
    const regSubmit = document.getElementById('ygRegSubmit');
    const regReceipt = document.getElementById('ygRegReceipt');
    const rrTitle = document.getElementById('ygRrTitle');
    const rrMember = document.getElementById('ygRrMember');
    const rrCode = document.getElementById('ygRrCode');
    const rrCopy = document.getElementById('ygRrCopy');
    const rrOpenApp = document.getElementById('ygRrOpenApp');

    const authApiBase = (RELEASE_CONFIG.authApiBase || 'https://yugan0208.top').replace(/\/$/, '');
    let authCfg = { turnstileSitekey: '0x4AAAAAAHK5ixQGBMdWH3R_', turnstileEnabled: true, requireEmailOtp: false, emailOtpReady: false };
    let tsToken = '';
    let tsWidgetId = null;
    let otpCooldownTimer = null;

    function showRegErr(msg) {
      if (!regErr) return;
      regErr.textContent = msg;
      regErr.classList.add('is-show');
    }
    function clearRegErr() {
      if (!regErr) return;
      regErr.textContent = '';
      regErr.classList.remove('is-show');
    }
    function resetTurnstile() {
      tsToken = '';
      if (window.turnstile && tsWidgetId !== null) {
        try { window.turnstile.reset(tsWidgetId); } catch (_) {}
      }
    }
    function mountTurnstileWidget(tries) {
      if (!tsWidgetEl || !authCfg.turnstileEnabled || !authCfg.turnstileSitekey) return;
      if (tsWidgetId !== null) return;
      if (window.turnstile && typeof window.turnstile.render === 'function') {
        try {
          tsWidgetId = window.turnstile.render(tsWidgetEl, {
            sitekey: authCfg.turnstileSitekey,
            theme: 'dark',
            action: 'register',
            callback: (tok) => { tsToken = tok || ''; clearRegErr(); },
            'expired-callback': () => { tsToken = ''; },
            'error-callback': () => { tsToken = ''; }
          });
        } catch (_) {}
      } else if ((tries || 0) < 40) {
        setTimeout(() => mountTurnstileWidget((tries || 0) + 1), 250);
      }
    }
    function applyAuthConfigUI() {
      if (regOtpRow) {
        regOtpRow.style.display = authCfg.requireEmailOtp ? 'flex' : 'none';
      }
      if (regOtpInput) {
        regOtpInput.required = Boolean(authCfg.requireEmailOtp);
      }
      if (regAccount && authCfg.requireEmailOtp) {
        regAccount.placeholder = '输入真实邮箱（将发送 6 位数字验证码）';
      }
      mountTurnstileWidget(0);
    }
    if (regForm) {
      applyAuthConfigUI();
      fetch(authApiBase + '/api/auth/config')
        .then((r) => r.ok ? r.json() : null)
        .then((d) => {
          if (d && d.ok) {
            authCfg = {
              turnstileSitekey: d.turnstileSitekey || authCfg.turnstileSitekey,
              turnstileEnabled: d.turnstileEnabled !== false,
              requireEmailOtp: Boolean(d.requireEmailOtp),
              emailOtpReady: Boolean(d.emailOtpReady)
            };
            applyAuthConfigUI();
          }
        })
        .catch(() => {});
    }

    function randCode(len) {
      const arr = new Uint8Array(len);
      (window.crypto || window.msCrypto).getRandomValues(arr);
      const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
      return Array.from(arr, (b) => chars[b % chars.length]).join('');
    }
    function getWebFp() {
      const k = 'yugan.web.fp.v1';
      try { let v = localStorage.getItem(k); if (!v) { v = 'web-' + randCode(14).toLowerCase(); localStorage.setItem(k, v); } return v; }
      catch (_) { return 'web-' + randCode(14).toLowerCase(); }
    }
    function isValidEmailStr(s) {
      return /^[a-z0-9._%+-]{2,64}@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(s);
    }
    function isValidCnPhoneStr(s) {
      return /^1[3-9]\d{9}$/.test(s);
    }
    function renderReceipt(rec, celebrate) {
      if (!regReceipt) return;
      clearRegErr();
      if (rrTitle) rrTitle.textContent = rec.trialGranted ? '✓ 已锁定 1.0 GB 新人免费体验' : '✓ 欢迎回到 Yugan';
      if (rrMember) rrMember.textContent = rec.memberCode;
      if (rrCode) rrCode.textContent = rec.code;
      if (rrOpenApp) {
        rrOpenApp.href =
          'yugan://auth?email=' + encodeURIComponent(rec.account) +
          '&member=' + encodeURIComponent(rec.memberCode) +
          '&trial=1g&code=' + encodeURIComponent(rec.code) +
          (rec.token ? '&token=' + encodeURIComponent(rec.token) : '');
      }
      regReceipt.classList.add('is-show');
      if (celebrate && regSubmit) {
        const r = regSubmit.getBoundingClientRect();
        StardustBurst.fire(r.left + r.width / 2, r.top + r.height / 2, [30, 214, 146]);
      }
    }
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.token && parsed.account) renderReceipt(parsed, false);
        else localStorage.removeItem(STORAGE_KEY);
      }
    } catch (_) {}

    if (sendOtpBtn) {
      sendOtpBtn.addEventListener('click', async () => {
        clearRegErr();
        const email = (regAccount ? regAccount.value : '').trim().toLowerCase();
        if (!isValidEmailStr(email)) {
          showRegErr('请先输入真实有效的邮箱地址');
          return;
        }
        if (authCfg.turnstileEnabled && !tsToken) {
          showRegErr('请先完成下方人机安全验证后再发送验证码');
          return;
        }
        sendOtpBtn.disabled = true;
        sendOtpBtn.textContent = '发送中…';
        try {
          const resp = await fetch(authApiBase + '/api/auth/send-code', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, turnstileToken: tsToken })
          });
          const data = await resp.json().catch(() => ({}));
          if (!resp.ok || !data.ok) {
            showRegErr(data.error || '验证码发送失败，请重试');
            resetTurnstile();
            sendOtpBtn.disabled = false;
            sendOtpBtn.textContent = '发送验证码';
            return;
          }
          resetTurnstile();
          let left = 60;
          sendOtpBtn.textContent = left + 's 后重发';
          if (otpCooldownTimer) clearInterval(otpCooldownTimer);
          otpCooldownTimer = setInterval(() => {
            left--;
            if (left <= 0) {
              clearInterval(otpCooldownTimer);
              otpCooldownTimer = null;
              sendOtpBtn.disabled = false;
              sendOtpBtn.textContent = '重新发送';
            } else {
              sendOtpBtn.textContent = left + 's 后重发';
            }
          }, 1000);
        } catch (_) {
          showRegErr('网络异常，无法发送验证码，请稍后重试');
          resetTurnstile();
          sendOtpBtn.disabled = false;
          sendOtpBtn.textContent = '发送验证码';
        }
      });
    }

    if (regForm) {
      regForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearRegErr();
        const account = (regAccount ? regAccount.value : '').trim().toLowerCase();
        const password = regPassword ? regPassword.value : '';
        const emailCode = (regOtpInput ? regOtpInput.value : '').trim();

        if (authCfg.requireEmailOtp) {
          if (!isValidEmailStr(account)) {
            showRegErr('当前已开启邮箱验证，请输入真实有效的邮箱地址');
            return;
          }
          if (!/^\d{6}$/.test(emailCode)) {
            showRegErr('请输入邮箱收到的 6 位数字验证码');
            return;
          }
        } else if (!isValidEmailStr(account) && !isValidCnPhoneStr(account)) {
          showRegErr('请输入真实有效的邮箱地址或 11 位中国大陆手机号');
          return;
        }
        if (password.length < 6) {
          showRegErr('登录密码至少需要 6 位字符');
          return;
        }
        if (authCfg.turnstileEnabled && !tsToken) {
          showRegErr('请先完成下方人机安全验证后再注册');
          return;
        }

        if (regSubmit) { regSubmit.disabled = true; regSubmit.textContent = '安全核验与注册中…'; }
        try {
          const resp = await fetch(authApiBase + '/api/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              account,
              password,
              deviceFingerprint: getWebFp(),
              turnstileToken: tsToken,
              emailCode
            })
          });
          const data = await resp.json().catch(() => ({}));
          if (!resp.ok || !data || !data.ok) {
            showRegErr((data && data.error) || ('注册被拒绝（HTTP ' + resp.status + '），请检查信息后重试'));
            resetTurnstile();
            return;
          }
          const rec = {
            account,
            memberCode: data.memberCode || '',
            code: data.trialCode || '',
            token: data.token || '',
            trialGranted: data.trialGranted !== false
          };
          try { localStorage.setItem(STORAGE_KEY, JSON.stringify(rec)); } catch (_) {}
          renderReceipt(rec, true);
        } catch (_) {
          showRegErr('安全验证服务连接异常，请稍后重试（已禁止离线注册）');
          resetTurnstile();
        } finally {
          if (regSubmit) { regSubmit.disabled = false; regSubmit.textContent = '立即注册 · 免费领 1.0 GB'; }
        }
      });
    }

    if (rrCopy) {
      rrCopy.addEventListener('click', () => {
        copyText(rrCode ? rrCode.textContent : '', '已复制 1 GB 体验激活码');
        const r = rrCopy.getBoundingClientRect();
        StardustBurst.fire(r.left + r.width / 2, r.top + r.height / 2, [30, 214, 146]);
      });
    }

    // 滚动进度光丝 + 滚动揭幕编排 + 章节速览联动
    const scrollBar = document.getElementById('ygScrollBar');
    const chapterLinks = Array.from(document.querySelectorAll('.yg-chapter-nav a'));
    const chapterTargets = chapterLinks.map((a) => document.querySelector(a.getAttribute('href'))).filter(Boolean);

    function syncScrollChoreography() {
      const doc = document.documentElement;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      const pct = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      if (scrollBar) scrollBar.style.transform = `scaleX(${pct.toFixed(4)})`;

      let curId = chapterTargets[0] ? chapterTargets[0].id : '';
      const probe = window.scrollY + window.innerHeight * 0.34;
      for (let i = 0; i < chapterTargets.length; i++) {
        if (chapterTargets[i].offsetTop <= probe) curId = chapterTargets[i].id;
      }
      chapterLinks.forEach((a) => a.classList.toggle('is-current', a.getAttribute('href') === '#' + curId));
    }
    window.addEventListener('scroll', syncScrollChoreography, { passive: true });
    syncScrollChoreography();

    const reveals = Array.from(document.querySelectorAll('.yg-reveal'));
    if (REDUCED_MOTION || typeof IntersectionObserver === 'undefined') {
      reveals.forEach((el) => el.classList.add('is-in'));
    } else {
      const revIO = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            revIO.unobserve(entry.target);
          }
        });
      }, { threshold: 0.08, rootMargin: '0px 0px -30px 0px' });
      reveals.forEach((el) => revIO.observe(el));
    }

    // 4 屏交互实验室沉浸灯箱
    const labModal = document.getElementById('ygLabModal');
    const labFrame = document.getElementById('ygLabFrame');
    const labClose = document.getElementById('ygLabClose');
    document.querySelectorAll('[data-open-yugan-lab]').forEach((b) => {
      b.addEventListener('click', () => {
        if (!labModal || !labFrame) return;
        if (!labFrame.getAttribute('src')) labFrame.setAttribute('src', RELEASE_CONFIG.labPreviewUrl);
        labModal.hidden = false;
        document.body.style.overflow = 'hidden';
        if (labClose) labClose.focus({ preventScroll: true });
      });
    });
    function closeLab() {
      if (!labModal || labModal.hidden) return;
      labModal.hidden = true;
      document.body.style.overflow = '';
    }
    if (labClose) labClose.addEventListener('click', closeLab);
    if (labModal) labModal.addEventListener('click', (e) => { if (e.target === labModal) closeLab(); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && labModal && !labModal.hidden) {
        e.preventDefault();
        e.stopImmediatePropagation();
        closeLab();
      }
    }, true);

    syncUI();
    setScene('ring', true);

    window.__YUGAN_SHOWCASE__ = {
      setRoute,
      setScene,
      togglePower,
      setTier,
      getState: () => ({ ...state, release: liveReleaseData })
    };
  }

  document.addEventListener('DOMContentLoaded', initYuganShowcase);
})();
