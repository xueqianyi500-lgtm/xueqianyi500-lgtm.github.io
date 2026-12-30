/* 鱼甘 · 曜镜 —— 九幕一镜到底全程 60fps 全 GPU 实景光场反射液态铬银雕塑引擎
 * 案例深度升级架构：
 * - 六幕暮室实景物理光场反射（chamberHDRI）：每幕基于原图真实采样窗光/暖灯/冷带/微水泥暗壁四通道色盘，在铬银曲面投射真实百叶窗格栅高光与室内冷暖漫射，彻底消除“贴纸感”
 * - 原生九幕连续相位 uPhase (0.0 -> 8.0) 全程贯通不间断，支持指针磁吸拉丝、单击水银涟漪脉冲与 01–08 幕全贯通四态实时变形（液滴 / 弦环 / 棱阵 / 穹镜）
 * - 第 8 幕（象牙白 3D 拓扑影廊）联动 uGalleryScale / uGalleryDim / uGalleryShift：在圆环态稳居环心，螺旋/波浪态自然让渡纵深，聚焦态化作轻盈背景微映，绝不与卡片或 ASCII 光环打架
 * - 严格保持单遍 48 步球追踪 + 包围球解析剪枝（0 二次反射 / 0 AO 循环），Retina 2× 稳满 60fps，file:// 离线打开零 CORS 风险
 */
(function () {
  'use strict';

  const VERT = `
    attribute vec2 aPos;
    void main() {
      gl_Position = vec4(aPos, 0.0, 1.0);
    }
  `;

  const FRAG = `
    precision highp float;

    uniform vec2 uRes;
    uniform float uTime;
    uniform float uPhase;        // 0.0 -> 8.0 (九幕全程连续相位)
    uniform vec2 uPointer;       // 实时指针磁吸 (-1..1)
    uniform float uPulse;        // 单击水银涟漪脉冲 (0..1)
    uniform float uPulseTime;    // 脉冲扩散时间
    uniform float uFormTorus;    // 02 弦环
    uniform float uFormMono;     // 03 棱阵
    uniform float uFormVault;    // 04 穹镜
    uniform float uGalleryScale; // 第 8 幕 3D 影廊协同尺度倍率 (0.45..1.0)
    uniform float uGalleryAlpha; // 第 8 幕聚焦态轻隐权重 (0.28..1.0)
    uniform vec2  uGalleryShift; // 第 8 幕拓扑让位微偏移
    uniform vec3  uEnvBright;    // 当前幕实拍窗光/高光色
    uniform vec3  uEnvWarm;      // 当前幕实拍台灯/烛火暖色
    uniform vec3  uEnvCool;      // 当前幕实拍冷青暗带色
    uniform vec3  uEnvDark;      // 当前幕实拍微水泥暗壁底色
    uniform vec3  uStudioTint;   // 当前作品专属金属棚拍色温（纯铬银 / 香槟暖铂 / 冷冽纯钛 / 炽铜黑铬）

    const float TAU = 6.28318530;

    mat2 rot(float a) {
      float s = sin(a), c = cos(a);
      return mat2(c, -s, s, c);
    }

    float sstep(float a, float b, float x) {
      float t = clamp((x - a) / (b - a), 0.0, 1.0);
      return t * t * (3.0 - 2.0 * t);
    }

    float smin(float a, float b, float k) {
      float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
      return mix(b, a, h) - k * h * (1.0 - h);
    }

    float sdSphere(vec3 p, float r) {
      return length(p) - r;
    }

    float sdTorus(vec3 p, vec2 t) {
      vec2 q = vec2(length(p.xz) - t.x, p.y);
      return length(q) - t.y;
    }

    float sdRoundBox(vec3 p, vec3 b, float r) {
      vec3 q = abs(p) - b;
      return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
    }

    // 形态 0：有机熔融液态水银雕塑（带呼吸张力 + 指针磁吸牵拉）
    float formFluid(vec3 p, float t, float drift, vec2 ptr) {
      vec3 q = p;
      q.xz *= rot(t * 0.27 + 0.34 + drift * 0.58);
      q.xy *= rot(sin(t * 0.21) * 0.16 - 0.10);

      float sp = mix(0.96, 1.28, drift);
      float d = sdSphere(q - vec3(-0.13 * sp + sin(t * 0.60) * 0.13, 0.09 + cos(t * 0.46) * 0.12, sin(t * 0.38) * 0.12), 0.39);
      d = smin(d, sdSphere(q - vec3(0.32 * sp + cos(t * 0.52) * 0.12, -0.21 + sin(t * 0.62) * 0.11, -0.10 + cos(t * 0.44) * 0.11), 0.305), 0.35);
      d = smin(d, sdSphere(q - vec3(-0.39 * sp + cos(t * 0.48 + 1.2) * 0.10, -0.23 + sin(t * 0.56 + 0.8) * 0.13, 0.15 * sin(t * 0.50)), 0.225), 0.28);
      vec3 mag1 = vec3(0.24 * sp + sin(t * 0.72 + 2.1) * 0.14 + ptr.x * 0.19, 0.42 + cos(t * 0.64) * 0.10 + ptr.y * 0.17, 0.14 * cos(t * 0.54));
      d = smin(d, sdSphere(q - mag1, 0.18), 0.24);
      vec3 sat1 = vec3(-0.56 * sp + sin(t * 0.68) * 0.09 + ptr.x * 0.25, 0.35 + cos(t * 0.74) * 0.09 + ptr.y * 0.21, -0.12);
      d = smin(d, sdSphere(q - sat1, 0.102), 0.11);
      vec3 sat2 = vec3(0.54 * sp + cos(t * 0.62) * 0.08 - ptr.x * 0.12, -0.41 + sin(t * 0.56) * 0.08, 0.16);
      d = smin(d, sdSphere(q - sat2, 0.070), 0.08);

      d += sin(q.x * 4.8 + t * 0.90) * sin(q.y * 4.4 - t * 0.72) * 0.011;
      if (uPulse > 0.005) {
        d += sin(length(q) * 18.0 - uPulseTime * 15.0) * 0.028 * uPulse;
      }
      return d;
    }

    // 形态 1：扭转莫比乌斯弦环 + 磁吸悬浮银核
    float formTorus(vec3 p, float t, vec2 ptr) {
      vec3 q = p;
      q.xz *= rot(t * 0.34 + 0.4);
      q.yz *= rot(0.66 + sin(t * 0.26) * 0.20);
      float ang = atan(q.z, q.x);
      float wave = sin(ang * 3.0 + t * 1.05) * 0.072;
      float thick = 0.16 + 0.042 * cos(ang * 2.0 - t * 0.84);
      float d = sdTorus(q + vec3(0.0, wave, 0.0), vec2(0.65, thick));
      float orb = sdSphere(q - vec3(sin(t * 0.56) * 0.11 + ptr.x * 0.16, cos(t * 0.48) * 0.09 + ptr.y * 0.14, 0.0), 0.185);
      d = smin(d, orb, 0.20);
      if (uPulse > 0.005) {
        d += sin(length(q) * 18.0 - uPulseTime * 15.0) * 0.022 * uPulse;
      }
      return d;
    }

    // 形态 2：五联递进偏航建筑镜面棱阵
    float formMonolith(vec3 p, float t) {
      vec3 q = p;
      q.xz *= rot(0.46 + sin(t * 0.26) * 0.24);
      q.xy *= rot(-0.07 + cos(t * 0.22) * 0.045);
      q.yz *= rot(0.14);

      float d = 10.0;
      for (int i = -2; i <= 2; i++) {
        float fi = float(i);
        float ai = abs(fi);
        vec3 bp = q - vec3(fi * 0.275, 0.055 * sin(t * 0.66 + fi * 1.05), ai * 0.085 - 0.04);
        bp.xz *= rot(fi * 0.16);
        float h = 0.63 - ai * 0.125;
        float slab = sdRoundBox(bp, vec3(0.042, h, 0.19 - ai * 0.018), 0.015);
        d = min(d, slab);
      }
      float axis = sdRoundBox(q - vec3(0.0, -0.05, 0.05), vec3(0.64, 0.015, 0.020), 0.010);
      d = smin(d, axis, 0.032);
      if (uPulse > 0.005) {
        d += sin(q.x * 16.0 - uPulseTime * 15.0) * 0.016 * uPulse;
      }
      return d;
    }

    // 形态 3：六叶旋转光穹雕塑 + 磁吸液核
    float formVault(vec3 p, float t, vec2 ptr) {
      vec3 q = p;
      q.xz *= rot(t * 0.25 + 0.3);
      q.yz *= rot(0.60 + sin(t * 0.22) * 0.16);
      float ang = atan(q.z, q.x);
      float sector = TAU / 6.0;
      float id = floor((ang + sector * 0.5) / sector);
      float a = mod(ang + sector * 0.5, sector) - sector * 0.5;
      float r = length(q.xz);
      vec3 fq = vec3(cos(a) * r - 0.56, q.y, sin(a) * r);
      fq.xy *= rot(0.46 + 0.10 * sin(t * 0.6 + id));
      fq.yz *= rot(0.28);
      float blade = sdRoundBox(fq, vec3(0.17, 0.019, 0.092), 0.011);
      float core = sdSphere(q - vec3(ptr.x * 0.09, ptr.y * 0.09, 0.0), 0.245);
      float d = smin(blade, core, 0.06);
      if (uPulse > 0.005) {
        d += sin(r * 20.0 - uPulseTime * 15.0) * 0.018 * uPulse;
      }
      return d;
    }

    // 幕 09 归静：纤薄修长的液态水银光刃地平线
    float formHorizon(vec3 p, float t) {
      vec3 q = p - vec3(0.0, -0.34, 0.0);
      q.y += sin(q.x * 2.2 - t * 0.82) * 0.022;
      q.z += cos(q.x * 1.4 + t * 0.52) * 0.038;
      if (uPulse > 0.005) {
        q.y += sin(abs(q.x) * 14.0 - uPulseTime * 14.0) * 0.026 * uPulse;
      }
      q.yz *= rot(0.18);
      return sdRoundBox(q, vec3(1.24, 0.022, 0.135), 0.020);
    }

    // 九幕连续 3D 游走轨迹（精准契合每幕电影级非对称排版与第 8 幕 3D 影廊环心）
    vec3 evalCenter(float ph, float portrait) {
      float asp = uRes.x / max(uRes.y, 1.0);
      float xR = clamp(asp * 0.72, 0.84, 1.24);

      float w01 = sstep(0.0, 1.0, ph);
      float w12 = sstep(1.0, 2.0, ph);
      float w23 = sstep(2.0, 3.0, ph);
      float w34 = sstep(3.0, 4.0, ph);
      float w45 = sstep(4.0, 5.0, ph);
      float w56 = sstep(5.0, 6.0, ph);
      float w67 = sstep(6.0, 7.0, ph);
      float w78 = sstep(7.0, 8.0, ph);

      vec3 c0 = portrait > 0.5 ? vec3(0.30,  0.46, 0.0) : vec3(xR * 0.96,  0.10, 0.0); // 01 序：右暗墙高悬
      vec3 c1 = portrait > 0.5 ? vec3(0.32, -0.78, 0.0) : vec3(xR * 0.76, -0.32, 0.0); // 02 影：右下冷蓝暗域
      vec3 c2 = portrait > 0.5 ? vec3(0.34, -0.52, 0.0) : vec3(xR * 0.94,  0.08, 0.0); // 03 度：右素灰净墙
      vec3 c3 = portrait > 0.5 ? vec3(0.34, -0.52, 0.0) : vec3(xR * 0.82, -0.28, 0.0); // 04 场：右下长桌暗影
      vec3 c4 = portrait > 0.5 ? vec3(0.32, -0.54, 0.0) : vec3(xR * 0.84, -0.18, 0.0); // 05 质：右微水泥斜光墙下
      vec3 c5 = portrait > 0.5 ? vec3(0.22, -0.56, 0.0) : vec3(xR * 0.84,  0.04, 0.0); // 06 界：沿声波丝线聚能
      vec3 c6 = vec3(0.54 * (1.0 - portrait * 0.72), -0.02 - portrait * 0.16, 0.0);    // 07 融流：黑曜棚拍巨幅主角
      // 08 映白影廊：稳居 3D 影环正心，随拓扑模式柔移
      vec3 c7 = vec3(0.02 * (1.0 - portrait) + uGalleryShift.x, 0.04 - portrait * 0.04 + uGalleryShift.y, 0.0);
      vec3 c8 = vec3(0.0, 0.0, 0.0);                                                   // 09 归静水银地平线

      vec3 c = mix(c0, c1, w01);
      c = mix(c, c2, w12);
      c = mix(c, c3, w23);
      c = mix(c, c4, w34);
      c = mix(c, c5, w45);
      c = mix(c, c6, w56);
      c = mix(c, c7, w67);
      c = mix(c, c8, w78);
      return c;
    }

    float evalScale(float ph, float portrait) {
      float w01 = sstep(0.0, 1.0, ph);
      float w12 = sstep(1.0, 2.0, ph);
      float w23 = sstep(2.0, 3.0, ph);
      float w34 = sstep(3.0, 4.0, ph);
      float w45 = sstep(4.0, 5.0, ph);
      float w56 = sstep(5.0, 6.0, ph);
      float w67 = sstep(6.0, 7.0, ph);
      float w78 = sstep(7.0, 8.0, ph);

      float s0 = portrait > 0.5 ? 0.30 : 0.44;
      float s1 = portrait > 0.5 ? 0.28 : 0.42;
      float s2 = portrait > 0.5 ? 0.27 : 0.46;
      float s3 = portrait > 0.5 ? 0.27 : 0.45;
      float s4 = portrait > 0.5 ? 0.28 : 0.54;
      float s5 = portrait > 0.5 ? 0.30 : 0.62;
      float s6 = 0.94 - portrait * 0.24;
      float s7 = (0.64 - portrait * 0.14) * clamp(uGalleryScale, 0.42, 1.15);
      float s8 = 1.00;

      float sc = mix(s0, s1, w01);
      sc = mix(sc, s2, w12);
      sc = mix(sc, s3, w23);
      sc = mix(sc, s4, w34);
      sc = mix(sc, s5, w45);
      sc = mix(sc, s6, w56);
      sc = mix(sc, s7, w67);
      sc = mix(sc, s8, w78);
      return sc;
    }

    // 实景暗房光学融入权重：01–05 完全吃进暮室真实光场 -> 06 半醒 -> 07 转入纯棚拍黑曜
    float evalChamber(float ph) {
      float w45 = sstep(4.0, 5.0, ph);
      float w56 = sstep(5.0, 6.0, ph);
      float ch = mix(1.00, 0.66, w45);
      ch = mix(ch, 0.00, w56);
      return ch;
    }

    float mapScene(vec3 p, float ph, vec3 center, float sc, float w78, float t, vec2 ptr) {
      vec3 q = (p - center) / sc;
      float rotScale = 1.0 - w78 * 0.65;
      q.xz *= rot(ptr.x * 0.46 * rotScale + ph * 0.38 * rotScale);
      q.yz *= rot(ptr.y * 0.32 * rotScale);

      float d = 10.0;
      if (w78 < 0.996) {
        float drift = clamp(0.24 * sin(ph * 1.25) + 0.32 + sstep(5.0, 6.0, ph) * 0.68 * (1.0 - sstep(6.0, 7.0, ph)), 0.0, 1.0);
        float dObj = formFluid(q, t, drift, ptr);
        if (uFormTorus > 0.004) dObj = mix(dObj, formTorus(q, t, ptr), uFormTorus);
        if (uFormMono  > 0.004) dObj = mix(dObj, formMonolith(q, t), uFormMono);
        if (uFormVault > 0.004) dObj = mix(dObj, formVault(q, t, ptr), uFormVault);
        d = dObj * sc;
      }

      if (w78 > 0.004) {
        float dH = formHorizon(p, t);
        d = w78 >= 0.996 ? dH : mix(d, dH, w78);
      }
      return d;
    }

    vec3 calcNormal(vec3 p, float ph, vec3 center, float sc, float w78, float t, vec2 ptr) {
      vec2 e = vec2(0.0018, -0.0018);
      return normalize(
        e.xyy * mapScene(p + e.xyy, ph, center, sc, w78, t, ptr) +
        e.yyx * mapScene(p + e.yyx, ph, center, sc, w78, t, ptr) +
        e.yxy * mapScene(p + e.yxy, ph, center, sc, w78, t, ptr) +
        e.xxx * mapScene(p + e.xxx, ph, center, sc, w78, t, ptr)
      );
    }

    // 真实暮室环境光场反射：模拟左前百叶窗格栅、窗畔暖灯、桌底冷青带与右暗壁微水泥吸收
    vec3 chamberHDRI(vec3 d, float t, vec2 ptr) {
      // 柔和的暮室暗壁空间基底（取自实拍暗部与右墙均值）
      vec3 base = mix(uEnvDark * 0.55, uEnvDark * 1.85 + vec3(0.03, 0.028, 0.025), smoothstep(-0.7, 0.8, d.y));

      // 1. 左侧百叶窗实景主光箱 + 细腻水平百叶格栅条纹（让铬银表面真实映出百叶窗！）
      float winAz = smoothstep(0.32, -0.68, d.x - ptr.x * 0.22);
      float winEl = smoothstep(-0.34, 0.14, d.y) * smoothstep(0.86, 0.34, d.y);
      float slat = 0.58 + 0.42 * smoothstep(-0.32, 0.42, sin(d.y * 28.0 + d.x * 2.2));
      float winMask = winAz * winEl * slat;

      // 窗框中挺竖线暗影（增强真实窗户折射辨识度）
      float mullion = smoothstep(0.055, 0.0, abs(d.x + 0.26));
      winMask *= (1.0 - mullion * 0.55);

      // 2. 暖台灯 / 窗畔烛光（中左下柔暖光团）
      vec3 warmDir = normalize(vec3(-0.38 + ptr.x * 0.18, -0.26 + ptr.y * 0.12, 0.62));
      float warmGlow = smoothstep(0.42, 0.94, dot(d, warmDir));

      // 3. 桌底 / 屏后微弱冷青光带（斜下方向）
      vec3 coolDir = normalize(vec3(0.46 - ptr.x * 0.15, -0.58, 0.54));
      float coolBand = smoothstep(0.48, 0.95, dot(d, coolDir));

      // 4. 室内暗木天花与压暗地平线反差带（制造顶级镜面液态厚度）
      float darkBelt = smoothstep(0.16, 0.0, abs(d.y + 0.06 * sin(d.x * 2.6 + t * 0.25)));

      vec3 col = base;
      col += uEnvBright * 1.78 * winMask;
      col += uEnvWarm * 1.65 * warmGlow;
      col += uEnvCool * 1.40 * coolBand;
      col = mix(col, uEnvDark * 0.22, darkBelt * 0.72);
      // 背窗右侧压入深邃微水泥暗影，让球体真正拥有室内体积光
      col *= mix(1.0, 0.42 + 0.58 * smoothstep(0.75, -0.45, d.x), 0.74);
      return col;
    }

    // 顶奢纯棚拍软箱 HDRI（第 7 幕黑曜融流 / 第 8 幕象牙白美术馆 / 第 9 幕水银归静）
    vec3 studioHDRI(vec3 d, float ivory, float t, vec2 ptr) {
      float sweep = sin(t * 0.34) * 0.40 + ptr.x * 0.64;
      float stripe1 = sin(d.x * 3.8 + d.y * 3.2 + sweep);
      float stripe2 = sin(d.x * 7.4 - d.y * 4.6 - sweep * 0.72 + ptr.y * 0.35);
      float brightBand = smoothstep(0.30, 0.85, stripe1);
      float crispLine  = smoothstep(0.75, 0.96, stripe2);
      float darkFlag   = smoothstep(0.06, -0.60, stripe1);

      vec3 keyDir  = normalize(vec3(-0.44 + ptr.x * 0.36, 0.84 + ptr.y * 0.24, 0.44));
      vec3 sideDir = normalize(vec3(0.86 - ptr.x * 0.22, 0.12, 0.48));
      float overhead  = smoothstep(0.50, 0.95, dot(d, keyDir));
      float sideStrip = smoothstep(0.70, 0.98, dot(d, sideDir));
      float horizon   = smoothstep(0.052, 0.0, abs(d.y + 0.05 * sin(d.x * 2.8)));

      vec3 baseDark  = mix(vec3(0.025, 0.027, 0.033), vec3(0.19, 0.20, 0.23), d.y * 0.5 + 0.5);
      vec3 baseIvory = mix(vec3(0.012, 0.013, 0.016), vec3(0.16, 0.165, 0.175), d.y * 0.5 + 0.5);
      vec3 col = mix(baseDark, baseIvory, ivory);

      col = mix(col, vec3(0.96, 0.96, 0.95) * uStudioTint, brightBand * mix(0.86, 0.80, ivory));
      col = mix(col, vec3(0.007, 0.008, 0.011), darkFlag * mix(0.88, 0.96, ivory));
      col += vec3(0.95, 0.96, 0.98) * uStudioTint * crispLine * mix(0.38, 0.30, ivory);
      col += vec3(1.0, 0.99, 0.97) * uStudioTint * overhead * mix(1.48, 1.34, ivory);
      col += vec3(0.88, 0.91, 0.96) * mix(vec3(1.0), uStudioTint, 0.65) * sideStrip * mix(0.94, 0.74, ivory);
      col = mix(col, vec3(0.005, 0.006, 0.008), horizon * 0.76);
      return col;
    }

    vec3 evalEnv(vec3 d, float ivory, float chamber, float t, vec2 ptr) {
      if (chamber > 0.995) return chamberHDRI(d, t, ptr);
      if (chamber < 0.005) return studioHDRI(d, ivory, t, ptr);
      return mix(studioHDRI(d, ivory, t, ptr), chamberHDRI(d, t, ptr), chamber);
    }

    vec3 acesTone(vec3 col) {
      col = (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14);
      return pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2));
    }

    // 零循环解析地坪：第 8 幕象牙白柔和接触影 + 第 9 幕暗夜广角水银微澜镜面
    vec4 evalAnalyticFloor(vec3 ro, vec3 rd, vec3 center, float ivory, float w78, float t, vec2 ptr) {
      if (rd.y >= -0.015) return vec4(0.0);
      float floorY = mix(-0.84, -0.44, w78);
      float tf = (floorY - ro.y) / rd.y;
      if (tf <= 0.3 || tf > 14.0) return vec4(0.0);
      vec3 fp = ro + rd * tf;

      vec4 gSh = vec4(0.0);
      if (ivory > 0.01) {
        vec2 rel = fp.xz - vec2(center.x - ptr.x * 0.06, 0.0);
        float sh = exp(-dot(rel, rel) * 1.85);
        gSh = vec4(vec3(0.07, 0.07, 0.065), sh * 0.14 * ivory * uGalleryAlpha);
      }

      vec4 pool = vec4(0.0);
      if (w78 > 0.01) {
        float r = length(fp.xz);
        float rip = sin(r * 11.5 - t * 1.35) * exp(-r * 0.52) * 0.022
                  + sin(fp.x * 3.8 + t * 0.5) * cos(fp.z * 3.2 - t * 0.4) * 0.008;
        if (uPulse > 0.005) {
          float rw = r - uPulseTime * 1.8;
          rip += sin(rw * 22.0) * exp(-rw * rw * 4.5) * 0.058 * uPulse;
        }
        vec2 rDir2 = fp.xz / max(r, 0.001);
        vec3 pn = normalize(vec3(-rDir2.x * rip * 2.2, 1.0, -rDir2.y * rip * 2.2));
        vec3 env = studioHDRI(reflect(rd, pn), 0.0, t, ptr);
        float fres = pow(1.0 - clamp(dot(pn, -rd), 0.0, 1.0), 3.0);
        float barRefl = exp(-abs(fp.z) * 1.8) * smoothstep(1.55, 0.2, abs(fp.x)) * 0.48;
        vec3 pCol = acesTone(env * (0.20 + 0.50 * fres + barRefl));
        float fade = smoothstep(12.5, 2.2, tf) * smoothstep(0.9, 2.5, tf) * smoothstep(4.2, 0.7, abs(fp.x));
        pool = vec4(pCol, clamp(fade * (0.34 + 0.44 * fres + barRefl * 0.5) * w78, 0.0, 0.85));
      }

      float a = clamp(pool.a + gSh.a * (1.0 - pool.a), 0.0, 0.88);
      vec3 c = a > 0.001 ? (pool.rgb * pool.a + gSh.rgb * gSh.a * (1.0 - pool.a)) / a : vec3(0.0);
      return vec4(c, a);
    }

    void main() {
      vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / min(uRes.x, uRes.y);
      float ph = clamp(uPhase, 0.0, 8.0);
      float w67 = sstep(6.0, 7.0, ph);
      float w78 = sstep(7.0, 8.0, ph);
      float ivory = w67 * (1.0 - w78);
      float chamber = evalChamber(ph);
      float portrait = step(uRes.x, uRes.y);

      vec3 ro = vec3(uPointer.x * 0.09, uPointer.y * 0.07, 3.45);
      vec3 rd = normalize(vec3(uv, -1.72));

      vec3 center = evalCenter(ph, portrait);
      float sc = evalScale(ph, portrait);
      vec3 bCenter = mix(center, vec3(0.0, -0.34, 0.0), w78);
      float bRad = mix(max(1.25 * sc, 0.72), 2.20, max(w78, sstep(5.0, 6.0, ph)));
      vec3 oc = ro - bCenter;
      float b = dot(oc, rd);
      float c = dot(oc, oc) - bRad * bRad;
      float disc = b * b - c;

      bool hit = false;
      float tHit = 100.0;
      float minD = 10.0;

      if (disc >= 0.0) {
        float t = max(0.25, -b - sqrt(disc));
        float tMax = min(5.8, -b + sqrt(disc));
        for (int i = 0; i < 48; i++) {
          vec3 p = ro + rd * t;
          float d = mapScene(p, ph, center, sc, w78, uTime, uPointer);
          minD = min(minD, d);
          if (d < 0.0013) {
            hit = true;
            tHit = t;
            break;
          }
          t += d * 0.92;
          if (t > tMax) break;
        }
      }

      float objAlpha = mix(1.0, clamp(uGalleryAlpha, 0.25, 1.0), ivory);

      if (hit) {
        vec3 p = ro + rd * tHit;
        vec3 n = calcNormal(p, ph, center, sc, w78, uTime, uPointer);
        vec3 v = -rd;
        float ndv = clamp(dot(n, v), 0.0, 1.0);
        float fresnel = pow(1.0 - ndv, 3.5);

        vec3 rDir = reflect(-v, n);
        float disp = mix(0.011, 0.006, chamber) + 0.009 * fresnel;
        vec3 envR = evalEnv(normalize(rDir + vec3(disp, 0.003, 0.0)), ivory, chamber, uTime, uPointer);
        vec3 envG = evalEnv(rDir, ivory, chamber, uTime, uPointer);
        vec3 envB = evalEnv(normalize(rDir - vec3(disp, 0.003, 0.0)), ivory, chamber, uTime, uPointer);
        vec3 col = vec3(envR.r, envG.g, envB.b);

        // 主高光方向：实景幕对齐左侧百叶窗与暖台灯，纯棚拍幕恢复顶部软箱高光
        vec3 l1 = normalize(mix(
          vec3(-0.42 + uPointer.x * 0.36, 0.86 + uPointer.y * 0.22, 0.62),
          vec3(-0.74 + uPointer.x * 0.22, 0.38 + uPointer.y * 0.16, 0.56),
          chamber
        ));
        vec3 l2 = normalize(vec3(0.76 - uPointer.x * 0.22, -0.26, 0.54));
        float sp1 = pow(max(dot(n, normalize(l1 + v)), 0.0), mix(118.0, 84.0, chamber));
        float sp2 = pow(max(dot(n, normalize(l2 + v)), 0.0), 42.0);
        col += mix(vec3(1.0, 0.99, 0.97), uEnvBright * 1.45, chamber) * sp1 * mix(1.42, 0.92, chamber)
             + mix(vec3(0.86, 0.91, 0.98), uEnvWarm * 1.35 + uEnvCool * 0.6, chamber) * sp2 * mix(0.44, 0.34, chamber);

        // 菲涅尔轮廓：实景幕克制微亮防假白边，黑曜幕刀锋高反差，象牙白幕沉暗勾边
        col += mix(vec3(0.95, 0.97, 1.0), uEnvBright * 0.65 + uEnvWarm * 0.35, chamber) * fresnel * (1.0 - ivory) * mix(0.56, 0.26, chamber);
        col = mix(col, vec3(0.022, 0.024, 0.028), fresnel * ivory * 0.56);

        gl_FragColor = vec4(acesTone(col), objAlpha);
      } else {
        vec4 fl = evalAnalyticFloor(ro, rd, center, ivory, w78, uTime, uPointer);
        // 实景暗房幕（01–06）：雕塑后方投落真实软边墙面环境吸收影晕，增强空间落地感
        if (chamber > 0.01) {
          float shD = length(uv - vec2(center.x * 0.50 + 0.03, center.y * 0.50 - 0.025));
          float shSpread = 13.0 / max(sc * 2.0, 0.65);
          float roomSh = exp(-shD * shD * shSpread) * 0.44 * chamber;
          fl = vec4(uEnvDark * 0.25, max(fl.a, roomSh));
        }
        float aa = smoothstep(0.006, 0.0, minD);
        if (aa > 0.001) {
          vec3 edgeCol = mix(mix(vec3(0.68, 0.72, 0.78), uEnvBright * 0.72, chamber), vec3(0.11, 0.115, 0.13), ivory);
          float ea = aa * 0.48 * objAlpha;
          float outA = ea + fl.a * (1.0 - ea);
          vec3 outC = outA > 0.001 ? (edgeCol * ea + fl.rgb * fl.a * (1.0 - ea)) / outA : vec3(0.0);
          gl_FragColor = vec4(outC, outA);
        } else {
          gl_FragColor = fl;
        }
      }
    }
  `;

  function createEngine(glCanvas, fbCanvas, stageEl) {
    let gl = null;
    try {
      gl = glCanvas.getContext('webgl', { alpha: true, premultipliedAlpha: false, antialias: true, powerPreference: 'high-performance' })
        || glCanvas.getContext('experimental-webgl', { alpha: true, premultipliedAlpha: false, antialias: true });
    } catch (_) {
      gl = null;
    }

    let prog = null;
    let u = null;
    if (gl) {
      const mk = (type, src) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
          console.warn('[曜镜 Shader]', gl.getShaderInfoLog(s));
          gl.deleteShader(s);
          return null;
        }
        return s;
      };
      const vs = mk(gl.VERTEX_SHADER, VERT);
      const fs = mk(gl.FRAGMENT_SHADER, FRAG);
      if (vs && fs) {
        prog = gl.createProgram();
        gl.attachShader(prog, vs);
        gl.attachShader(prog, fs);
        gl.linkProgram(prog);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) prog = null;
      }
      if (prog) {
        const buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
        const loc = gl.getAttribLocation(prog, 'aPos');
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
        gl.useProgram(prog);
        u = {
          res: gl.getUniformLocation(prog, 'uRes'),
          time: gl.getUniformLocation(prog, 'uTime'),
          phase: gl.getUniformLocation(prog, 'uPhase'),
          pointer: gl.getUniformLocation(prog, 'uPointer'),
          pulse: gl.getUniformLocation(prog, 'uPulse'),
          pulseTime: gl.getUniformLocation(prog, 'uPulseTime'),
          torus: gl.getUniformLocation(prog, 'uFormTorus'),
          mono: gl.getUniformLocation(prog, 'uFormMono'),
          vault: gl.getUniformLocation(prog, 'uFormVault'),
          galleryScale: gl.getUniformLocation(prog, 'uGalleryScale'),
          galleryAlpha: gl.getUniformLocation(prog, 'uGalleryAlpha'),
          galleryShift: gl.getUniformLocation(prog, 'uGalleryShift'),
          envBright: gl.getUniformLocation(prog, 'uEnvBright'),
          envWarm: gl.getUniformLocation(prog, 'uEnvWarm'),
          envCool: gl.getUniformLocation(prog, 'uEnvCool'),
          envDark: gl.getUniformLocation(prog, 'uEnvDark'),
          studioTint: gl.getUniformLocation(prog, 'uStudioTint')
        };
      } else {
        gl = null;
      }
    }

    if (!gl) stageEl.classList.add('no-webgl');
    const ctx = fbCanvas.getContext('2d');
    let w = 1, h = 1;

    function resize() {
      const r = stageEl.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, gl ? 1.35 : 2);
      w = Math.max(1, Math.round(r.width * dpr));
      h = Math.max(1, Math.round(r.height * dpr));
      if (gl && (glCanvas.width !== w || glCanvas.height !== h)) {
        glCanvas.width = w; glCanvas.height = h;
        gl.viewport(0, 0, w, h);
      }
      if (!gl && (fbCanvas.width !== w || fbCanvas.height !== h)) {
        fbCanvas.width = w; fbCanvas.height = h;
      }
    }
    resize();

    function renderFallback(s) {
      ctx.clearRect(0, 0, w, h);
      const t = Math.max(0, Math.min(1, s.phase / 8));
      const cx = w * (0.80 - 0.30 * t);
      const cy = h * (0.48 + 0.08 * Math.sin(s.phase * 1.4));
      const r = Math.min(w, h) * (0.11 + 0.07 * t) * (s.galleryScale || 1);
      const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.08, cx, cy, r);
      g.addColorStop(0, '#FFFFFF');
      g.addColorStop(0.32, '#8F959F');
      g.addColorStop(0.68, '#14161A');
      g.addColorStop(1, '#3A3E46');
      ctx.save();
      ctx.globalAlpha = s.galleryAlpha !== undefined ? s.galleryAlpha : 1;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    function render(s) {
      if (gl && prog) {
        const eb = s.envBright || [0.65, 0.62, 0.57];
        const ew = s.envWarm || [0.38, 0.30, 0.21];
        const ec = s.envCool || [0.09, 0.11, 0.12];
        const ed = s.envDark || [0.055, 0.048, 0.042];
        const st = s.studioTint || [1.0, 1.0, 1.0];
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform2f(u.res, w, h);
        gl.uniform1f(u.time, s.time);
        gl.uniform1f(u.phase, s.phase);
        gl.uniform2f(u.pointer, s.px, s.py);
        gl.uniform1f(u.pulse, s.pulse || 0);
        gl.uniform1f(u.pulseTime, s.pulseTime || 0);
        gl.uniform1f(u.torus, s.torusW || 0);
        gl.uniform1f(u.mono, s.monoW || 0);
        gl.uniform1f(u.vault, s.vaultW || 0);
        gl.uniform1f(u.galleryScale, s.galleryScale !== undefined ? s.galleryScale : 1.0);
        gl.uniform1f(u.galleryAlpha, s.galleryAlpha !== undefined ? s.galleryAlpha : 1.0);
        gl.uniform2f(u.galleryShift, s.galleryShiftX || 0, s.galleryShiftY || 0);
        gl.uniform3f(u.envBright, eb[0], eb[1], eb[2]);
        gl.uniform3f(u.envWarm, ew[0], ew[1], ew[2]);
        gl.uniform3f(u.envCool, ec[0], ec[1], ec[2]);
        gl.uniform3f(u.envDark, ed[0], ed[1], ed[2]);
        gl.uniform3f(u.studioTint, st[0], st[1], st[2]);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      } else {
        renderFallback(s);
      }
    }

    return { render, resize, hasWebGL: !!gl };
  }

  window.ObsidianChromeEngine = { createEngine };
})();
