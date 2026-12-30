/* 鱼甘 · 曜镜 —— 首页多作品动态换境配置文件（支持任意数量作品 & 每个作品 1 ~ N 张不固定数量效果图）
 *
 * 【极简新增作品指南】以后新增任意作品，只需往 YUGAN_SCENES 数组追加如下对象即可（无需改动任何代码）：
 * {
 *   id: 'villa',                   // 唯一英文代号
 *   name: '山居',                   // 中文短名
 *   en: 'MOUNTAIN VILLA',          // 英文副标
 *   accent: '#D8A46F',             // 可选：主题微光点色
 *   studioTint: [1.04, 0.98, 0.90],// 可选：幕 07-09 铬银金属色温
 *   images: [                      // 放 1 张、2 张、5 张、15 张都可以！支持纯字符串或对象
 *     '图像/山居-01.jpg',
 *     { src: '图像/山居-02.jpg', wide: '图像/山居-02宽屏.jpg', title: '挑空客厅' }
 *   ]
 * }
 *
 * 引擎会自动完成：
 * 1. 右上角作品悬浮窗自动生成缩略图并标注实际张数（如 1P / 3P / 9P / 15P）；
 * 2. 01–06 幕自动按实际张数编排：1 张→6 组电影机位拆演；2–5 张→实图优先+焦段细节补幕；6 张→一一对应；>6 张→均匀精选 6 幕；
 * 3. 幕 08 3D 影廊与 STILLS 暗房自动承载全部 N 张（1 张呈高定单幅 ASCII 聚焦；2–12 张全数入环；>12 张自动启用 12 槽 60fps 滑动视窗）；
 * 4. 全部光场色盘、天空底色、诗意文案、雕塑形态均支持省略并自动兜底。
 */
window.YUGAN_SCENES = [
  {
    // 演示：多图全案（9 张高清原片 + 6 张宽银幕融景）
    id: 'dusk',
    name: '暮室',
    en: 'DUSK CHAMBER',
    thumb: '图像/首页-暮室光影.jpg',
    accent: '#E6BC8A',
    defaultForm: 'fluid',
    studioTint: [1.00, 1.00, 1.00],
    wireRgb: '244, 243, 239',
    statement: ['空间有形。尺度无声。', '以光定界，以简驭繁。'],
    mediumTag: 'CHROME · STILL · ORDER',
    driftLines: ['静默的材质。', '流动的尺度。', '克制的秩序。'],
    sky: {
      darkA:  [16, 15, 14], darkB:  [8, 8, 9],
      driftA: [26, 28, 34], driftB: [11, 12, 16],
      lightA: [250, 249, 245], lightB: [236, 234, 228],
      endA:   [16, 17, 21], endB:   [6, 6, 8]
    },
    // 可选：为 01–06 幕显式指定宽银幕融景与逐幕实测光场色盘
    acts: [
      {
        wide: '图像/首页-暮室融景.jpg', portrait: '图像/首页-暮室光影.jpg',
        pos: '50% 50%', zoom: 1.00, bright: 1.00, en: 'PRELUDE',
        env: { b: [0.58, 0.54, 0.48], w: [0.44, 0.34, 0.24], c: [0.09, 0.12, 0.14], d: [0.068, 0.060, 0.052] }
      },
      {
        wide: '图像/暮室-融景02-百叶墙影.jpg', portrait: '图像/暮室-02百叶墙影.jpg',
        pos: '50% 50%', zoom: 1.00, bright: 1.00, en: 'LIGHT',
        copy: ['光定义边界。', '影保留余白。'], sub: 'BOUNDARY BY INCIDENT LIGHT',
        env: { b: [0.54, 0.52, 0.45], w: [0.46, 0.37, 0.26], c: [0.14, 0.22, 0.26], d: [0.048, 0.045, 0.040] }
      },
      {
        wide: '图像/暮室-融景03-窗畔烛光.jpg', portrait: '图像/暮室-03窗畔烛光.jpg',
        pos: '50% 50%', zoom: 1.00, bright: 1.00, en: 'PROPORTION',
        copy: ['少一分即缺。', '多一分则溢。'], sub: 'EQUILIBRIUM IN STILLNESS',
        env: { b: [0.76, 0.74, 0.70], w: [0.48, 0.35, 0.22], c: [0.16, 0.18, 0.19], d: [0.062, 0.052, 0.046] }
      },
      {
        wide: '图像/暮室-融景05-猫影案头.jpg', portrait: '图像/暮室-05猫影案头.jpg',
        pos: '50% 50%', zoom: 1.00, bright: 1.00, en: 'PRESENCE',
        copy: ['不事喧哗。', '自成场域。'], sub: '35MM · DUSK ARCHIVE',
        env: { b: [0.84, 0.82, 0.78], w: [0.46, 0.33, 0.22], c: [0.10, 0.11, 0.12], d: [0.060, 0.046, 0.036] }
      },
      {
        wide: '图像/暮室-融景08-画报雪窗.jpg', portrait: '图像/暮室-08画报雪窗.jpg',
        pos: '50% 50%', zoom: 1.00, bright: 1.00, en: 'TACTILE',
        copy: ['触觉先于语言。', '结构藏于表面。'], sub: 'TACTILE SURFACE',
        env: { b: [0.72, 0.70, 0.66], w: [0.38, 0.30, 0.23], c: [0.12, 0.14, 0.15], d: [0.072, 0.060, 0.048] }
      },
      {
        wide: '图像/暮室-融景07-暗厅工位.jpg', portrait: '图像/暮室-07暗厅工位.jpg',
        pos: '50% 50%', zoom: 1.00, bright: 1.00, en: 'THRESHOLD',
        copy: ['由实入微。', '于静见动。'], sub: 'ENTERING LIQUID DIMENSION',
        env: { b: [0.48, 0.40, 0.32], w: [0.50, 0.36, 0.24], c: [0.08, 0.09, 0.10], d: [0.038, 0.033, 0.032] }
      }
    ],
    images: [
      { src: '图像/首页-暮室光影.jpg',   title: '暮室全境', en: 'DUSK CHAMBER',    note: '1600×2000 · 01' },
      { src: '图像/暮室-02百叶墙影.jpg', title: '百叶墙影', en: 'BLIND SHADOWS',   note: '1600×2000 · 02' },
      { src: '图像/暮室-03窗畔烛光.jpg', title: '窗畔烛光', en: 'CANDLE WINDOW',   note: '1600×2000 · 03' },
      { src: '图像/暮室-04双屏俯瞰.jpg', title: '双屏俯瞰', en: 'DUAL HORIZON',    note: '1600×2000 · 04' },
      { src: '图像/暮室-05猫影案头.jpg', title: '猫影案头', en: 'STILL DESK',      note: '1600×2000 · 05' },
      { src: '图像/暮室-06像素钟雪窗.jpg', title: '像素雪窗', en: 'PIXEL FROST',   note: '1600×2000 · 06' },
      { src: '图像/暮室-07暗厅工位.jpg', title: '暗厅工位', en: 'NIGHT WORKBENCH', note: '1600×2000 · 07' },
      { src: '图像/暮室-08画报雪窗.jpg', title: '画报雪窗', en: 'PAPER & SNOW',    note: '1600×2000 · 08' },
      { src: '图像/暮室-09键畔微光.jpg', title: '键畔微光', en: 'KEY GLOW',        note: '1600×2000 · 09' }
    ]
  },

  {
    // 演示：少量图（2 张）自动拆演 6 幕电影机位 + 幕 08 双对称影廊
    id: 'timber',
    name: '木序',
    en: 'TIMBER ORDER',
    accent: '#DDA163',
    defaultForm: 'monolith',
    studioTint: [1.07, 0.96, 0.84],
    wireRgb: '246, 232, 212',
    statement: ['以木为度，斜阳入室。', '温润秩序藏于格栅之间。'],
    mediumTag: 'TIMBER · LOUVER · WARMTH',
    driftLines: ['温润的木构。', '斜切的午后。', '静默的韵律。'],
    env: { b: [0.85, 0.80, 0.72], w: [0.70, 0.46, 0.24], c: [0.28, 0.30, 0.34], d: [0.15, 0.06, 0.025] },
    sky: {
      darkA:  [26, 18, 12], darkB:  [10, 7, 5],
      driftA: [32, 24, 18], driftB: [12, 9, 7],
      lightA: [252, 247, 238], lightB: [238, 229, 214],
      endA:   [22, 16, 11], endB:   [8, 6, 5]
    },
    actCopies: [
      null,
      { en: 'LOUVER',     copy: ['木栅切分日光。', '长影丈量时间。'], sub: 'TIMBER LOUVER · 15:30' },
      { en: 'PROPORTION', copy: ['低伏的尺度。', '安放呼吸余白。'], sub: 'LIVING PROPORTION' },
      { en: 'GLOW',       copy: ['一轮暖球微光。', '压住整墙深木。'], sub: 'WARM SPHERE · WALNUT' },
      { en: 'TACTILE',    copy: ['触觉先于语言。', '肌理藏于表面。'], sub: 'GRAIN & SHADOW' },
      { en: 'THRESHOLD',  copy: ['由木构入微。', '于暖影见动。'], sub: 'ENTERING LIQUID DIMENSION' }
    ],
    // 仅给 2 张！引擎自动把空间实景拆演为 6 幕电影机位，并把 2 张完整呈现于幕 08 与 STILLS 02
    images: [
      { src: '图像/空间-木序.webp', title: '木序起居室', en: 'TIMBER LIVING', note: 'RENDER · 01' },
      { src: '图像/模型-木序.svg',  title: '木序轴测',   en: 'AXONOMETRIC',   note: 'OBJ + MTL · 02', stageSkip: true }
    ]
  },

  {
    // 演示：中等张数（3 张）自动交替铺排 6 幕 + 幕 08 三角星环
    id: 'slit',
    name: '日隙',
    en: 'DAYLIGHT SLIT',
    accent: '#C4D1DE',
    defaultForm: 'vault',
    studioTint: [0.94, 0.99, 1.06],
    wireRgb: '234, 240, 248',
    statement: ['一道顶缝，切开静默。', '天光落下，空间自明。'],
    mediumTag: 'CONCRETE · ZENITH · SILENCE',
    driftLines: ['清冽的天光。', '克制的体块。', '绝对的静场。'],
    env: { b: [0.87, 0.86, 0.82], w: [0.58, 0.48, 0.34], c: [0.64, 0.68, 0.74], d: [0.18, 0.16, 0.14] },
    sky: {
      darkA:  [18, 20, 24], darkB:  [8, 9, 12],
      driftA: [22, 26, 33], driftB: [9, 11, 15],
      lightA: [246, 248, 250], lightB: [229, 233, 238],
      endA:   [13, 15, 20], endB:   [5, 6, 9]
    },
    actCopies: [
      null,
      { en: 'APERTURE',   copy: ['拱窗收束天光。', '墙面成为画布。'], sub: 'SOLAR APERTURE STUDY' },
      { en: 'PROPORTION', copy: ['少一分即缺。', '多一分则溢。'], sub: 'ZENITH SLIT · GALLERY' },
      { en: 'PRESENCE',   copy: ['一凳一球一墙。', '不事喧哗成场。'], sub: 'STONE & BENCH' },
      { en: 'TACTILE',    copy: ['灰泥与素石。', '承接光影微颤。'], sub: 'PLASTER SURFACE' },
      { en: 'THRESHOLD',  copy: ['由空廊入微。', '于静光见动。'], sub: 'ENTERING LIQUID DIMENSION' }
    ],
    images: [
      { src: '图像/空间-日隙.webp', title: '日隙画廊', en: 'DAYLIGHT SLIT', note: 'RENDER · 01' },
      { src: '图像/相位-光庭.webp', title: '光庭拱窗', en: 'ARCHED COURT',  note: 'SOLAR STUDY · 02' },
      { src: '图像/模型-日隙.svg',  title: '日隙线稿', en: 'WIREFRAME',     note: 'OBJ + MTL · 03', stageSkip: true }
    ]
  },

  {
    // 演示：极简单图（仅 1 张效果图）也能自动生成 6 幕电影机位 + 幕 08 专属单幅聚焦与 ASCII 粒子光环
    id: 'step',
    name: '赤阶',
    en: 'TERRACOTTA STEP',
    accent: '#DF7A57',
    defaultForm: 'torus',
    studioTint: [1.09, 0.90, 0.80],
    wireRgb: '248, 224, 212',
    statement: ['赤土叠阶，拾光而上。', '建筑体量在暗影中苏醒。'],
    mediumTag: 'TERRACOTTA · STEP · MONOLITH',
    driftLines: ['赤陶的体温。', '阶梯的节奏。', '雕塑的重力。'],
    env: { b: [0.82, 0.56, 0.40], w: [0.82, 0.44, 0.22], c: [0.36, 0.22, 0.19], d: [0.22, 0.04, 0.015] },
    sky: {
      darkA:  [28, 12, 10], darkB:  [10, 5, 5],
      driftA: [34, 17, 14], driftB: [13, 6, 6],
      lightA: [248, 242, 238], lightB: [236, 224, 216],
      endA:   [24, 11, 9],  endB:   [8, 4, 4]
    },
    actCopies: [
      null,
      { en: 'LIGHT',      copy: ['烈光切过赤壁。', '深影托起阶面。'], sub: 'SCULPTURAL SHADOW' },
      { en: 'PROPORTION', copy: ['层叠的体量。', '克制的转折。'], sub: 'STEPPED COURTYARD' },
      { en: 'PRESENCE',   copy: ['不事喧哗。', '自成重力场域。'], sub: 'TERRACOTTA MONOLITH' },
      { en: 'TACTILE',    copy: ['陶土呼吸温度。', '结构藏于厚壁。'], sub: 'CLAY & GRAIN' },
      { en: 'THRESHOLD',  copy: ['由赤壁入微。', '于暮焰见动。'], sub: 'ENTERING LIQUID DIMENSION' }
    ],
    images: [
      { src: '图像/空间-赤阶.webp', title: '赤阶天井', en: 'TERRACOTTA STEP', note: 'RENDER · 01' }
    ]
  }
];
