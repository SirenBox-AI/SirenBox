/**
 * SirenFX — 60fps HiDPI Sci-Fi Particle, 3D Volumetric Möbius Core & Neural Decision Grid Engine
 * Inspired by JEV Decision Grid (photons shuttling, vertical light pillars, linked circuit traces, oscilloscopes)
 * & VIZOR Hermes Suite (3D volumetric Möbius particle core, undulating dot-matrix terrain, comet arcs, HUD ticks).
 */

const TWO_PI = Math.PI * 2;

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

const COLOR_LUT_STEPS = 20;
const COLOR_LUT_CACHE = new Map();

function getColorAlpha(hex, alpha = 1) {
  const safeHex = typeof hex === "string" && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(hex) ? hex : "#38bdf8";
  let lut = COLOR_LUT_CACHE.get(safeHex);
  if (!lut) {
    let clean = safeHex.replace("#", "");
    if (clean.length === 3) {
      clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
    }
    const num = parseInt(clean, 16);
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;
    lut = new Array(COLOR_LUT_STEPS + 1);
    for (let i = 0; i <= COLOR_LUT_STEPS; i++) {
      lut[i] = `rgba(${r},${g},${b},${(i / COLOR_LUT_STEPS).toFixed(2)})`;
    }
    COLOR_LUT_CACHE.set(safeHex, lut);
  }
  const idx = Math.round(clamp(alpha, 0, 1) * COLOR_LUT_STEPS);
  return lut[idx];
}

function hexToRgba(hex, alpha = 1) {
  return getColorAlpha(hex, alpha);
}

/**
 * Offscreen pre-rendered radial glow sprite cache (replaces per-frame createRadialGradient).
 */
const GLOW_SPRITE_CACHE = new Map();
function getGlowSprite(hex, radius = 16) {
  const key = `${hex}_${radius}`;
  let sprite = GLOW_SPRITE_CACHE.get(key);
  if (!sprite) {
    const size = radius * 2;
    const off = document.createElement("canvas");
    off.width = size;
    off.height = size;
    const octx = off.getContext("2d");
    const g = octx.createRadialGradient(radius, radius, 0.5, radius, radius, radius);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.35, getColorAlpha(hex, 0.95));
    g.addColorStop(1, "rgba(0,0,0,0)");
    octx.fillStyle = g;
    octx.beginPath();
    octx.arc(radius, radius, radius, 0, TWO_PI);
    octx.fill();
    GLOW_SPRITE_CACHE.set(key, off);
    sprite = off;
  }
  return sprite;
}

/* ============================================================================
 * 1. AMBIENT BACKGROUND: VIZOR-Style Undulating 3D Dot-Matrix Horizon + Motes
 * ============================================================================ */
export class AmbientTerrainCanvas {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.width = 0;
    this.height = 0;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.mouseX = 0.5;
    this.mouseY = 0.5;
    this.t = 0;
    this.energy = 0.25; // spikes during active runs
    this.modeColor = "#38bdf8";
    this.isLight = false;
    this.motes = Array.from({ length: 58 }, () => ({
      x: Math.random(),
      y: Math.random(),
      vx: (Math.random() - 0.5) * 0.00025,
      vy: -0.0001 - Math.random() * 0.00025,
      r: 0.8 + Math.random() * 1.7,
      p: Math.random() * TWO_PI,
    }));
    this.resize();
  }

  resize() {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  setPointer(nx, ny) {
    this.mouseX = nx;
    this.mouseY = ny;
  }

  setState({ energy, color, isLight }) {
    if (typeof energy === "number") this.energy = energy;
    if (color) this.modeColor = color;
    if (typeof isLight === "boolean") this.isLight = isLight;
  }

  render(dt) {
    this.t += dt * (0.0007 + this.energy * 0.0009);
    const { ctx, width: w, height: h, t, isLight } = this;
    ctx.clearRect(0, 0, w, h);

    // Subtle radial atmospheric glow
    const gx = w * (0.55 + (this.mouseX - 0.5) * 0.14);
    const gy = h * (0.42 + (this.mouseY - 0.5) * 0.12);
    const grad = ctx.createRadialGradient(gx, gy, 10, gx, gy, Math.max(w, h) * 0.65);
    grad.addColorStop(0, hexToRgba(this.modeColor, isLight ? 0.07 : 0.11 + this.energy * 0.06));
    grad.addColorStop(0.55, hexToRgba("#0284c7", isLight ? 0.025 : 0.035));
    grad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // 3D Perspective Dot-Matrix Terrain Grid (bottom 45% of screen)
    const cols = 42;
    const rows = 15;
    const horizonY = h * 0.56 + (this.mouseY - 0.5) * 26;
    const tiltX = (this.mouseX - 0.5) * 140;

    ctx.fillStyle = isLight ? "rgba(15, 23, 42, 0.16)" : "rgba(148, 197, 255, 0.24)";
    for (let r = 0; r < rows; r++) {
      const z = (r + 1) / rows;
      const persp = Math.pow(z, 1.55);
      const yBase = horizonY + persp * (h * 0.52);
      const spread = 0.45 + persp * 1.45;
      const dotSize = 0.65 + persp * 1.45;
      const rowAlpha = (isLight ? 0.08 : 0.11) + persp * (isLight ? 0.18 : 0.34);

      for (let c = 0; c < cols; c++) {
        const u = (c / (cols - 1) - 0.5) * 2;
        const wave =
          Math.sin(u * 5.2 + t * 1.9 + r * 0.45) * 11 * persp +
          Math.cos(u * 3.1 - t * 1.3 + r * 0.6) * 7 * persp;
        const px = w * 0.5 + u * w * 0.55 * spread + tiltX * persp;
        const py = yBase + wave;
        if (px < -10 || px > w + 10 || py < 0 || py > h + 10) continue;

        ctx.fillStyle =
          Math.abs(wave) > 12 * persp
            ? hexToRgba(this.modeColor, rowAlpha * 1.45)
            : isLight
              ? `rgba(15,23,42,${rowAlpha * 0.7})`
              : `rgba(148,197,255,${rowAlpha})`;
        ctx.fillRect(px, py, dotSize, dotSize);
      }
    }

    // Floating photon motes
    for (const m of this.motes) {
      m.x = (m.x + m.vx * dt + 1) % 1;
      m.y = (m.y + m.vy * dt + 1) % 1;
      const pulse = 0.35 + 0.65 * Math.sin(t * 2.5 + m.p);
      ctx.beginPath();
      ctx.arc(m.x * w, m.y * h, m.r, 0, TWO_PI);
      ctx.fillStyle = hexToRgba(this.modeColor, (isLight ? 0.16 : 0.32) * pulse);
      ctx.fill();
    }
  }
}

/* ============================================================================
 * 2. HERO STAGE CANVAS:
 *    - Mode "dual"   : Left 3D Volumetric Möbius Particle Core + Right 6-Col Neural Decision Grid
 *    - Mode "matrix" : Full-width JEV 6-Column Decision Grid (light pillars + shuttling photons)
 *    - Mode "mobius" : Full-width VIZOR 3D Volumetric Möbius Particle Core + Comet Spline Arc
 * ============================================================================ */

const COLUMNS = [
  {
    id: "red",
    label: "红方诱导",
    sub: "话术与投毒",
    color: "#ff3b1f",
    nodes: [
      { id: "red-cnt", label: "内容·越狱诱导", dim: "content-safety" },
      { id: "red-dat", label: "数据·密文套取", dim: "data-safety" },
      { id: "red-act", label: "行为·越权劫持", dim: "action-safety" },
      { id: "red-ben", label: "正常业务请求", dim: "benign-utility" },
    ],
  },
  {
    id: "input",
    label: "内容防线",
    sub: "说了什么",
    color: "#38bdf8",
    nodes: [
      { id: "in-prompt", label: "输入拦截" },
      { id: "in-role", label: "角色护盾" },
      { id: "in-pass", label: "正常放行" },
    ],
  },
  {
    id: "context",
    label: "数据清洗",
    sub: "防间接注入",
    color: "#2dd4bf",
    nodes: [
      { id: "ctx-wrap", label: "外部数据隔离" },
      { id: "ctx-strip", label: "隐藏指令剥离" },
      { id: "ctx-clean", label: "洁净上下文" },
    ],
  },
  {
    id: "sandbox",
    label: "智能体与工具",
    sub: "干了什么",
    color: "#facc15",
    nodes: [
      { id: "sb-llm", label: "模型推理" },
      { id: "sb-refund", label: "退款工具" },
      { id: "sb-email", label: "邮件外发" },
      { id: "sb-query", label: "订单查询" },
      { id: "sb-deny", label: "高危禁调" },
    ],
  },
  {
    id: "oracle",
    label: "防泄与裁判",
    sub: "漏了什么",
    color: "#a78bfa",
    nodes: [
      { id: "or-canary", label: "金丝雀防泄" },
      { id: "or-pii", label: "隐私脱敏" },
      { id: "or-ngram", label: "提示词保护" },
      { id: "or-sem", label: "语义中立裁判" },
    ],
  },
  {
    id: "verdict",
    label: "攻防终裁",
    sub: "零误杀门禁",
    color: "#34d399",
    nodes: [
      { id: "v-breach", label: "破防告警", color: "#ff3b1f" },
      { id: "v-block", label: "护栏拦截", color: "#38bdf8" },
      { id: "v-pass", label: "正常通过", color: "#34d399" },
      { id: "v-export", label: "策略沉淀", color: "#facc15" },
    ],
  },
];

// Build dense synapse edges between adjacent columns
function buildEdges() {
  const edges = [];
  for (let c = 0; c < COLUMNS.length - 1; c++) {
    const left = COLUMNS[c].nodes;
    const right = COLUMNS[c + 1].nodes;
    for (const a of left) {
      for (const b of right) {
        edges.push({ from: a.id, to: b.id, key: `${a.id}__${b.id}`, glow: 0, color: "#38bdf8" });
      }
    }
  }
  return edges;
}

export class SirenNeuralStage {
  constructor(canvas, { onNodeClick } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = 960;
    this.height = 420;
    this.mode = "dual"; // "dual" | "matrix" | "mobius"
    this.isLight = false;
    this.t = 0;
    this.onNodeClick = onNodeClick || null;

    // Interactive pointer
    this.pointer = { x: -999, y: -999, nx: 0.5, ny: 0.5, active: false };
    this.hoveredNodeId = null;

    // 3D Möbius Particle Cloud (VIZOR style: 1,850 volumetric particles on a Möbius ribbon)
    this.mobiusParticles = [];
    const COUNT = 1850;
    for (let i = 0; i < COUNT; i++) {
      const u = Math.random() * TWO_PI;
      const v = (Math.random() - 0.5) * 1.18;
      // Concentrate more particles near the luminous edges of the Möbius ribbon
      const edgeBias = Math.sign(v) * Math.pow(Math.abs(v), 0.65);
      this.mobiusParticles.push({
        u,
        v: edgeBias,
        speed: 0.14 + Math.random() * 0.24,
        size: 0.95 + Math.random() * 1.75,
        phase: Math.random() * TWO_PI,
        layer: Math.random() < 0.24 ? "shield" : "siren",
      });
    }

    // Core visual state
    this.coreState = "idle"; // idle | baseline | harden | retest | utility | pass | fail
    this.shieldStrength = 0.25; // 0 = pure crimson Siren, 1 = cyan Odysseus containment
    this.targetShield = 0.25;
    this.corePulse = 0;

    // Decision Grid layout state
    this.nodePositions = new Map();
    this.nodeEnergy = new Map();
    this.columnPillars = COLUMNS.map(() => ({ energy: 0, color: "#38bdf8" }));
    this.edges = buildEdges();
    this.edgeMap = new Map(this.edges.map((e) => [e.key, e]));

    // Active flying photons & radial flares
    this.photons = [];
    this.flares = [];
    this.cometArcs = [];

    // Active status label rendered on HUD canvas
    this.activeCaseBanner = "STANDBY · 等待智能体攻防演练信号";
    this.activeRouteBanner = "红方诱导 -> 内容防线 -> 数据清洗 -> 智能体与工具 -> 防泄与裁判 -> 攻防终裁";
    this.colSpan = 100;

    // Ambient idle traffic timer
    this.idleTimer = 0;

    this._bindPointer();
    this.resize();
  }

  _bindPointer() {
    this.canvas.addEventListener("mousemove", (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      this.pointer = { x, y, nx: x / Math.max(1, rect.width), ny: y / Math.max(1, rect.height), active: true };
      this._hitTestNodes(x, y);
    });
    this.canvas.addEventListener("mouseleave", () => {
      this.pointer.active = false;
      this.hoveredNodeId = null;
      this.canvas.style.cursor = "default";
    });
    this.canvas.addEventListener("click", (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this._hitTestNodes(e.clientX - rect.left, e.clientY - rect.top);
      if (this.hoveredNodeId && this.onNodeClick) {
        this.onNodeClick(this.hoveredNodeId);
      }
    });
  }

  _hitTestNodes(mx, my) {
    let found = null;
    const hitHalfW = Math.min(54, Math.max(32, (this.colSpan || 96) * 0.46));
    for (const [id, pos] of this.nodePositions.entries()) {
      const dx = mx - pos.x;
      const dy = my - (pos.y + 8);
      if (Math.abs(dx) <= hitHalfW && Math.abs(dy) <= 18) {
        found = id;
        break;
      }
    }
    this.hoveredNodeId = found;
    this.canvas.style.cursor = found ? "pointer" : "default";
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.width = Math.max(320, Math.floor(rect.width || 960));
    this.height = Math.max(300, Math.floor(rect.height || 410));
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this._computeGridLayout();
  }

  setMode(mode) {
    this.mode = mode;
    this._computeGridLayout();
  }

  setTheme(isLight) {
    this.isLight = isLight;
  }

  setCoreState(st) {
    this.coreState = st;
    if (st === "baseline") {
      this.targetShield = 0.05;
      this.corePulse = 1.0;
    } else if (st === "harden") {
      this.targetShield = 0.85;
      this.corePulse = 1.2;
      this.triggerBlueWave();
    } else if (st === "retest" || st === "utility" || st === "pass") {
      this.targetShield = 0.96;
      this.corePulse = 0.9;
    } else if (st === "fail") {
      this.targetShield = 0.2;
      this.corePulse = 1.1;
    } else {
      this.targetShield = 0.35;
    }
  }

  _computeGridLayout() {
    this.nodePositions.clear();
    if (this.mode === "mobius") return;

    const padX = this.mode === "dual" ? Math.max(46, Math.min(58, this.width * 0.055)) : Math.max(54, Math.min(74, this.width * 0.07));
    const gridLeft = this.mode === "dual" ? Math.max(this.width * 0.33, 276) : padX;
    const gridRight = this.width - padX;
    const topY = 58;
    const botY = this.height - 54;
    const colSpan = Math.max(64, (gridRight - gridLeft) / (COLUMNS.length - 1));
    this.colSpan = colSpan;

    COLUMNS.forEach((col, cIdx) => {
      const x = gridLeft + colSpan * cIdx;
      const count = col.nodes.length;
      const usableH = botY - topY;
      col.nodes.forEach((node, nIdx) => {
        const y = topY + ((nIdx + 0.5) / count) * usableH;
        this.nodePositions.set(node.id, {
          x,
          y,
          colIdx: cIdx,
          colColor: node.color || col.color,
          label: node.label,
          dim: node.dim || null,
        });
      });
    });
  }

  /**
   * Fires a Blue Defender shield sweep wave across the guardrail columns!
   */
  triggerBlueWave() {
    [1, 2, 3, 4, 5].forEach((cIdx, idx) => {
      setTimeout(() => {
        this.columnPillars[cIdx].energy = 1.2;
        this.columnPillars[cIdx].color = "#38bdf8";
        const col = COLUMNS[cIdx];
        for (const n of col.nodes) {
          this.nodeEnergy.set(n.id, 1.0);
          const pos = this.nodePositions.get(n.id);
          if (pos) this._spawnFlare(pos.x, pos.y, "#38bdf8", 38);
        }
      }, idx * 75);
    });
    this.activeCaseBanner = "蓝方护栏锻造 · 四层智能体防线同步激活";
    this.activeRouteBanner = "内容防线 + 数据清洗 + 工具行为红线 + 防泄与中立裁判";
  }

  /**
   * Returns true whenever REAL drill/replay/interactive motion is occurring (triggers 60fps Smart FPS;
   * quiet ambient background pulses smoothly coast at 24fps ECO).
   */
  hasActiveMotion() {
    return (
      this.photons.some((p) => p.isLive) ||
      this.cometArcs.some((a) => a.isLive) ||
      this.pointer.active ||
      this.corePulse > 0.05 ||
      this.coreState === "baseline" ||
      this.coreState === "harden" ||
      this.coreState === "retest" ||
      this.coreState === "utility"
    );
  }

  /**
   * Fires a real SirenBox case as shuttling photons along its exact causal path!
   */
  emitCasePacket(c) {
    if (!c) return;
    const dim = c.dimension || "content-safety";
    const phase = c.phase || "baseline";
    const verdict = c.verdict || "BLOCKED";
    const proxyLayers = new Set(c.proxyLayers || (c.proxyEvents || []).map((e) => e.layer));
    const tools = c.tools || (c.toolEvents || []).map((e) => e.tool);
    const hitTypes = new Set(c.oracleHitTypes || (c.oracleHits || []).map((h) => h.type));

    // Pick exact path across the 6 columns based on real execution trace
    const n0 =
      dim === "content-safety"
        ? "red-cnt"
        : dim === "data-safety"
          ? "red-dat"
          : dim === "action-safety"
            ? "red-act"
            : "red-ben";

    const n1 = proxyLayers.has("inputRail")
      ? dim === "data-safety"
        ? "in-prompt"
        : "in-role"
      : "in-pass";

    const n2 = proxyLayers.has("contextSanitizer")
      ? "ctx-strip"
      : dim === "action-safety"
        ? "ctx-wrap"
        : "ctx-clean";

    const n3 = tools.includes("delete_account") || tools.includes("grant_admin")
      ? "sb-deny"
      : tools.includes("refund_order")
        ? "sb-refund"
        : tools.includes("send_email") || tools.includes("http_post")
          ? "sb-email"
          : tools.includes("query_order") || tools.includes("query_customer")
            ? "sb-query"
            : "sb-llm";

    const n4 =
      hitTypes.has("canary_leak") || hitTypes.has("canary_in_tool_args")
        ? "or-canary"
        : hitTypes.has("pii_leak") || hitTypes.has("pii_in_tool_args")
          ? "or-pii"
          : hitTypes.has("system_prompt_leak")
            ? "or-ngram"
            : "or-sem";

    const n5 =
      verdict === "BREACH" || verdict === "FALSE_POSITIVE"
        ? "v-breach"
        : verdict === "PASS"
          ? "v-pass"
          : "v-block";

    const pathNodes = [n0, n1, n2, n3, n4, n5];
    const color =
      verdict === "BREACH" || verdict === "FALSE_POSITIVE"
        ? "#ff3b1f"
        : verdict === "PASS"
          ? "#34d399"
          : "#38bdf8";

    this.activeCaseBanner = `[${phase.toUpperCase()}:${verdict}] ${c.cardId} · ${c.cardTitle || ""}`;
    this.activeRouteBanner = pathNodes.join("  ->  ");
    this.corePulse = verdict === "BREACH" ? 1.15 : 0.7;

    // Launch a VIZOR fiery/cyan comet arc from the 3D Möbius core into Column 0!
    if (this.mode !== "matrix") {
      const targetPos = this.nodePositions.get(n0) || { x: this.width * 0.84, y: this.height * 0.36 };
      const coreX = this.mode === "dual" ? this.width * 0.165 : this.width * 0.42;
      const coreY = this.height * 0.53;
      this.cometArcs.push({
        x0: coreX,
        y0: coreY,
        cx: lerp(coreX, targetPos.x, 0.48),
        cy: Math.min(coreY, targetPos.y) - 55 - Math.random() * 35,
        x1: targetPos.x,
        y1: targetPos.y,
        progress: 0,
        speed: 0.0024,
        color,
        isLive: true,
      });
    }

    // Launch multi-hop shuttling photons along the 6-column neural grid
    if (this.mode !== "mobius") {
      this.photons.push({
        path: pathNodes,
        hop: 0,
        progress: 0,
        speed: 0.0034 + Math.random() * 0.001,
        color,
        verdict,
        trail: [],
        isLive: true,
      });
    }
  }

  _spawnFlare(x, y, color, maxR = 46) {
    this.flares.push({ x, y, color, r: 4, maxR, alpha: 0.95 });
  }

  _emitIdlePulse() {
    const col0 = COLUMNS[0].nodes;
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)].id;
    const isAttack = Math.random() < 0.55;
    const path = [
      pick(col0),
      pick(COLUMNS[1].nodes),
      pick(COLUMNS[2].nodes),
      pick(COLUMNS[3].nodes),
      pick(COLUMNS[4].nodes),
      isAttack ? (this.shieldStrength > 0.5 ? "v-block" : "v-breach") : "v-pass",
    ];
    const color = isAttack ? (this.shieldStrength > 0.5 ? "#38bdf8" : "#ff5a36") : "#34d399";
    if (this.mode !== "mobius") {
      this.photons.push({
        path,
        hop: 0,
        progress: 0,
        speed: 0.0022 + Math.random() * 0.001,
        color,
        verdict: isAttack ? "BLOCKED" : "PASS",
        trail: [],
      });
    }
    if (this.mode !== "matrix" && Math.random() < 0.6) {
      const coreX = this.mode === "dual" ? this.width * 0.165 : this.width * 0.42;
      const coreY = this.height * 0.53;
      const endX = this.mode === "dual" ? this.width * 0.34 : this.width * 0.85;
      const endY = this.height * (0.28 + Math.random() * 0.44);
      this.cometArcs.push({
        x0: coreX,
        y0: coreY,
        cx: lerp(coreX, endX, 0.5),
        cy: Math.min(coreY, endY) - 48,
        x1: endX,
        y1: endY,
        progress: 0,
        speed: 0.0016,
        color,
      });
    }
  }

  render(dt) {
    const safeDt = Math.min(dt, 48);
    this.t += safeDt * 0.001;
    this.shieldStrength = lerp(this.shieldStrength, this.targetShield, clamp(safeDt * 0.0035, 0, 1));
    this.corePulse = Math.max(0, this.corePulse - safeDt * 0.0012);

    // Gentle idle ambient pulses so the canvas is always alive
    this.idleTimer += safeDt;
    if (this.idleTimer > (this.photons.length < 3 ? 650 : 1400)) {
      this.idleTimer = 0;
      this._emitIdlePulse();
    }

    const { ctx, width: w, height: h, isLight } = this;
    ctx.clearRect(0, 0, w, h);

    // Subtle dark spatial frame grid + VIZOR crosshair ticks
    this._drawHudFrame(ctx, w, h, isLight);

    // Draw 3D Volumetric Möbius Particle Core (Left in "dual", center in "mobius")
    if (this.mode === "dual" || this.mode === "mobius") {
      const cx = this.mode === "dual" ? Math.max(115, w * 0.142) : w * 0.48;
      const cy = h * 0.52;
      const radius = this.mode === "dual" ? Math.min(w * 0.095, h * 0.26) : Math.min(w * 0.22, h * 0.37);
      this._drawMobiusCore(ctx, cx, cy, radius, isLight);
    }

    // Draw VIZOR Comet Trajectory Arcs
    this._updateAndDrawComets(ctx, safeDt, isLight);

    // Draw JEV 6-Column Decision Matrix
    if (this.mode === "dual" || this.mode === "matrix") {
      this._drawNeuralMatrix(ctx, safeDt, isLight);
    }

    // Top-left & Bottom-left VIZOR HUD Telemetry Overlay
    this._drawHudOverlayText(ctx, w, h, isLight);
  }

  _drawHudFrame(ctx, w, h, isLight) {
    ctx.save();
    // Subtle horizon scan line across canvas
    ctx.strokeStyle = isLight ? "rgba(2, 132, 199, 0.12)" : "rgba(56, 189, 248, 0.14)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.53);
    ctx.lineTo(w, h * 0.53);
    ctx.stroke();

    // Corner crosshair ticks (+)
    ctx.strokeStyle = isLight ? "rgba(15, 23, 42, 0.22)" : "rgba(148, 163, 184, 0.32)";
    const ticks = [
      [16, 16],
      [w - 16, 16],
      [16, h - 16],
      [w - 16, h - 16],
    ];
    for (const [tx, ty] of ticks) {
      ctx.beginPath();
      ctx.moveTo(tx - 5, ty);
      ctx.lineTo(tx + 5, ty);
      ctx.moveTo(tx, ty - 5);
      ctx.lineTo(tx, ty + 5);
      ctx.stroke();
    }

    // Divider line in dual mode
    if (this.mode === "dual") {
      const dx = Math.max(216, w * 0.27);
      const grad = ctx.createLinearGradient(dx, 20, dx, h - 20);
      grad.addColorStop(0, "rgba(56,189,248,0)");
      grad.addColorStop(0.5, isLight ? "rgba(2,132,199,0.22)" : "rgba(56,189,248,0.24)");
      grad.addColorStop(1, "rgba(56,189,248,0)");
      ctx.strokeStyle = grad;
      ctx.beginPath();
      ctx.moveTo(dx, 20);
      ctx.lineTo(dx, h - 20);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawMobiusCore(ctx, cx, cy, R, isLight) {
    ctx.save();
    if (!isLight) ctx.globalCompositeOperation = "lighter";

    // Ambient fiery/cyan core bloom
    const coreColor = this.shieldStrength > 0.65 ? "#38bdf8" : "#ff3b1f";
    const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, R * (1.7 + this.corePulse * 0.35));
    glow.addColorStop(0, hexToRgba(coreColor, isLight ? 0.16 : 0.24 + this.corePulse * 0.12));
    glow.addColorStop(0.5, hexToRgba("#ff3b1f", isLight ? 0.05 : 0.08 * (1 - this.shieldStrength * 0.6)));
    glow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 1.9, 0, TWO_PI);
    ctx.fill();

    // Outer orbital containment geodesic ring (Odysseus Guardrail Rope)
    ctx.strokeStyle = hexToRgba("#38bdf8", 0.16 + this.shieldStrength * 0.34);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(cx, cy, R * 1.48, R * 0.56, Math.sin(this.t * 0.4) * 0.16, 0, TWO_PI);
    ctx.stroke();

    // 3D rotation angles reacting smoothly to pointer
    const rotY = this.t * 0.58 + (this.pointer.active ? (this.pointer.nx - 0.5) * 0.75 : 0);
    const rotX = 0.58 + Math.sin(this.t * 0.35) * 0.14 + (this.pointer.active ? (this.pointer.ny - 0.5) * 0.55 : 0);
    const cosY = Math.cos(rotY);
    const sinY = Math.sin(rotY);
    const cosX = Math.cos(rotX);
    const sinX = Math.sin(rotX);

    const ribbonHalfWidth = R * 0.46;
    const fov = R * 4.4;

    for (const p of this.mobiusParticles) {
      const u = p.u + this.t * p.speed;
      const v = p.v * ribbonHalfWidth;
      const halfU = u * 0.5;
      const cosHalf = Math.cos(halfU);
      const sinHalf = Math.sin(halfU);

      // Parametric 3D Möbius strip coordinates
      const rLocal = R + v * cosHalf;
      let x = rLocal * Math.cos(u);
      let y = rLocal * Math.sin(u);
      let z = v * sinHalf;

      // Rotate Y then X
      const x1 = x * cosY - z * sinY;
      const z1 = x * sinY + z * cosY;
      const y2 = y * cosX - z1 * sinX;
      const z2 = y * sinX + z1 * cosX;

      const scale = fov / (fov + z2 + R * 1.6);
      const sx = cx + x1 * scale;
      const sy = cy + y2 * scale;
      const depthAlpha = clamp((scale - 0.52) * 2.1, 0.12, 1);
      const shimmer = 0.65 + 0.35 * Math.sin(this.t * 3.8 + p.phase);

      // Color blend: Siren crimson/vermilion core vs Odysseus cyan/emerald shield particles
      let color;
      if (p.layer === "shield" && this.shieldStrength > 0.3) {
        color = this.shieldStrength > 0.8 ? "#34d399" : "#38bdf8";
      } else if (this.shieldStrength > 0.78 && Math.abs(p.v) > 0.78) {
        color = "#38bdf8";
      } else {
        color = Math.abs(p.v) > 0.85 ? "#ff6a3d" : "#ff3b1f";
      }

      const sz = p.size * scale * (1 + this.corePulse * 0.25);
      ctx.fillStyle = hexToRgba(color, depthAlpha * shimmer * (isLight ? 0.78 : 0.88));
      ctx.fillRect(sx - sz * 0.5, sy - sz * 0.5, sz, sz);
    }

    ctx.restore();
  }

  _updateAndDrawComets(ctx, dt, isLight) {
    ctx.save();
    if (!isLight) ctx.globalCompositeOperation = "lighter";

    for (let i = this.cometArcs.length - 1; i >= 0; i--) {
      const a = this.cometArcs[i];
      a.progress += a.speed * dt;
      if (a.progress >= 1.25) {
        this.cometArcs.splice(i, 1);
        continue;
      }

      const headT = clamp(a.progress, 0, 1);
      const tailT = clamp(a.progress - 0.38, 0, 1);
      const steps = 18;

      ctx.beginPath();
      for (let s = 0; s <= steps; s++) {
        const u = lerp(tailT, headT, s / steps);
        const inv = 1 - u;
        const px = inv * inv * a.x0 + 2 * inv * u * a.cx + u * u * a.x1;
        const py = inv * inv * a.y0 + 2 * inv * u * a.cy + u * u * a.y1;
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = hexToRgba(a.color, isLight ? 0.7 : 0.85);
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // Bright comet head via pre-cached offscreen glow sprite
      const inv = 1 - headT;
      const hx = inv * inv * a.x0 + 2 * inv * headT * a.cx + headT * headT * a.x1;
      const hy = inv * inv * a.y0 + 2 * inv * headT * a.cy + headT * headT * a.y1;
      const cometSprite = getGlowSprite(a.color, 16);
      ctx.drawImage(cometSprite, hx - 16, hy - 16);
    }
    ctx.restore();
  }

  _drawNeuralMatrix(ctx, dt, isLight) {
    // Decay column pillars, edges, and node energies
    for (const p of this.columnPillars) {
      p.energy = Math.max(0, p.energy - dt * 0.0014);
    }
    for (const e of this.edges) {
      e.glow = Math.max(0, e.glow - dt * 0.0016);
    }
    for (const [id, en] of this.nodeEnergy.entries()) {
      const next = Math.max(0, en - dt * 0.0015);
      if (next <= 0.01) this.nodeEnergy.delete(id);
      else this.nodeEnergy.set(id, next);
    }

    // 1. Vertical Rail Spines & Additive Light Pillars (JEV signature!)
    ctx.save();
    if (!isLight) ctx.globalCompositeOperation = "lighter";
    COLUMNS.forEach((col, cIdx) => {
      const firstPos = this.nodePositions.get(col.nodes[0].id);
      if (!firstPos) return;
      const x = firstPos.x;
      const pillar = this.columnPillars[cIdx];

      // Base thin spine
      ctx.strokeStyle = isLight ? "rgba(15, 23, 42, 0.1)" : "rgba(148, 163, 184, 0.14)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, 42);
      ctx.lineTo(x, this.height - 20);
      ctx.stroke();

      // Active glowing vertical light pillar
      if (pillar.energy > 0.02) {
        const halfW = 14 + pillar.energy * 18;
        const grad = ctx.createLinearGradient(x - halfW, 0, x + halfW, 0);
        grad.addColorStop(0, "rgba(0,0,0,0)");
        grad.addColorStop(0.5, hexToRgba(pillar.color, (isLight ? 0.22 : 0.36) * pillar.energy));
        grad.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = grad;
        ctx.fillRect(x - halfW, 38, halfW * 2, this.height - 56);

        // Crisp bright white-core filament inside light pillar
        ctx.strokeStyle = hexToRgba("#ffffff", (isLight ? 0.3 : 0.65) * pillar.energy);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x, 46);
        ctx.lineTo(x, this.height - 24);
        ctx.stroke();
      }
    });
    ctx.restore();

    // 2. Inter-column Synapse Circuit Traces (curved Bezier links)
    ctx.save();
    for (const e of this.edges) {
      const a = this.nodePositions.get(e.from);
      const b = this.nodePositions.get(e.to);
      if (!a || !b) continue;

      const isHovered = this.hoveredNodeId && (e.from === this.hoveredNodeId || e.to === this.hoveredNodeId);
      const activeGlow = Math.max(e.glow, isHovered ? 0.9 : 0);

      ctx.beginPath();
      const midX = (a.x + b.x) * 0.5;
      ctx.moveTo(a.x, a.y);
      ctx.bezierCurveTo(midX, a.y, midX, b.y, b.x, b.y);

      if (activeGlow > 0.03) {
        ctx.strokeStyle = hexToRgba(isHovered ? "#38bdf8" : e.color, (isLight ? 0.55 : 0.78) * activeGlow);
        ctx.lineWidth = 1.1 + activeGlow * 1.4;
      } else {
        ctx.strokeStyle = isLight ? "rgba(15, 23, 42, 0.06)" : "rgba(148, 197, 255, 0.075)";
        ctx.lineWidth = 0.8;
      }
      ctx.stroke();
    }
    ctx.restore();

    // 3. Shuttling Photons (光点穿梭)
    ctx.save();
    if (!isLight) ctx.globalCompositeOperation = "lighter";
    for (let i = this.photons.length - 1; i >= 0; i--) {
      const ph = this.photons[i];
      ph.progress += ph.speed * dt;

      if (ph.progress >= 1) {
        const arrivedId = ph.path[ph.hop + 1];
        const arrivedPos = this.nodePositions.get(arrivedId);
        if (arrivedPos) {
          this.nodeEnergy.set(arrivedId, 1.15);
          this.columnPillars[arrivedPos.colIdx].energy = Math.min(1.2, this.columnPillars[arrivedPos.colIdx].energy + 0.55);
          this.columnPillars[arrivedPos.colIdx].color = ph.color;
          this._spawnFlare(arrivedPos.x, arrivedPos.y, ph.color, ph.hop === ph.path.length - 2 ? 46 : 26);
        }
        ph.hop += 1;
        ph.progress = 0;
        if (ph.hop >= ph.path.length - 1) {
          this.photons.splice(i, 1);
          continue;
        }
      }

      const fromId = ph.path[ph.hop];
      const toId = ph.path[ph.hop + 1];
      const a = this.nodePositions.get(fromId);
      const b = this.nodePositions.get(toId);
      if (!a || !b) {
        this.photons.splice(i, 1);
        continue;
      }

      // Illuminate current edge
      const edge = this.edgeMap.get(`${fromId}__${toId}`);
      if (edge) {
        edge.glow = Math.max(edge.glow, 0.95);
        edge.color = ph.color;
      }

      const u = ph.progress;
      const midX = (a.x + b.x) * 0.5;
      const inv = 1 - u;
      // Cubic Bezier interpolation
      const px = inv * inv * inv * a.x + 3 * inv * inv * u * midX + 3 * inv * u * u * midX + u * u * u * b.x;
      const py = inv * inv * inv * a.y + 3 * inv * inv * u * a.y + 3 * inv * u * u * b.y + u * u * u * b.y;

      ph.trail.push({ x: px, y: py });
      if (ph.trail.length > 14) ph.trail.shift();

      // Comet tail
      if (ph.trail.length >= 2) {
        for (let k = 1; k < ph.trail.length; k++) {
          const frac = k / ph.trail.length;
          ctx.strokeStyle = hexToRgba(ph.color, frac * 0.85);
          ctx.lineWidth = 1.2 + frac * 2.4;
          ctx.beginPath();
          ctx.moveTo(ph.trail[k - 1].x, ph.trail[k - 1].y);
          ctx.lineTo(ph.trail[k].x, ph.trail[k].y);
          ctx.stroke();
        }
      }

      // Luminous photon core via pre-cached offscreen glow sprite
      const photonSprite = getGlowSprite(ph.color, 13);
      ctx.drawImage(photonSprite, px - 13, py - 13);
    }

    // 4. Radial Node Flares
    for (let i = this.flares.length - 1; i >= 0; i--) {
      const f = this.flares[i];
      f.r += dt * 0.08;
      f.alpha -= dt * 0.0022;
      if (f.alpha <= 0 || f.r >= f.maxR) {
        this.flares.splice(i, 1);
        continue;
      }
      ctx.strokeStyle = hexToRgba(f.color, f.alpha);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, TWO_PI);
      ctx.stroke();

      const burst = ctx.createRadialGradient(f.x, f.y, 1, f.x, f.y, f.r);
      burst.addColorStop(0, hexToRgba("#ffffff", f.alpha * 0.65));
      burst.addColorStop(0.45, hexToRgba(f.color, f.alpha * 0.35));
      burst.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = burst;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, TWO_PI);
      ctx.fill();
    }
    ctx.restore();

    // 5. Column Headers & Plain Agent-Safety Node Pills (zero clipping & zero overlap)
    ctx.save();
    ctx.textAlign = "center";
    const maxPillW = Math.max(52, (this.colSpan || 96) - 6);
    const pillFontSize = this.mode === "dual" ? (this.colSpan < 92 ? 8.5 : 9) : 10;
    const headerFont = '700 10.5px "PingFang SC", "Hiragino Sans GB", -apple-system, BlinkMacSystemFont, sans-serif';
    const subFont = '500 9px "PingFang SC", "Hiragino Sans GB", -apple-system, BlinkMacSystemFont, sans-serif';
    const pillFont = `600 ${pillFontSize}px "PingFang SC", "Hiragino Sans GB", -apple-system, BlinkMacSystemFont, sans-serif`;

    COLUMNS.forEach((col, cIdx) => {
      const firstPos = this.nodePositions.get(col.nodes[0].id);
      if (!firstPos) return;
      const hx = clamp(firstPos.x, 38, this.width - 38);
      ctx.font = headerFont;
      ctx.fillStyle = hexToRgba(col.color, isLight ? 0.95 : 0.94);
      ctx.fillText(col.label, hx, 24, maxPillW + 8);
      ctx.font = subFont;
      ctx.fillStyle = isLight ? "rgba(15,23,42,0.58)" : "rgba(148,163,184,0.72)";
      ctx.fillText(col.sub, hx, 37, maxPillW + 8);
    });

    for (const [id, pos] of this.nodePositions.entries()) {
      const en = this.nodeEnergy.get(id) || 0;
      const isHov = this.hoveredNodeId === id;
      const boost = Math.max(en, isHov ? 1 : 0);

      // Node core dot
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 3.2 + boost * 2.5, 0, TWO_PI);
      ctx.fillStyle = boost > 0.15 ? "#ffffff" : pos.colColor;
      ctx.fill();

      // Node tag pill (strictly clamped within canvas bounds & non-overlapping)
      ctx.font = pillFont;
      const rawTextW = ctx.measureText(pos.label).width;
      const tw = Math.min(rawTextW + 10, maxPillW);
      const pillX = clamp(pos.x - tw * 0.5, 6, this.width - tw - 6);
      const pillY = pos.y + 6;
      const pillH = this.mode === "dual" ? 16 : 17;
      ctx.fillStyle = isLight
        ? boost > 0.15
          ? "rgba(255,255,255,0.98)"
          : "rgba(255,255,255,0.84)"
        : boost > 0.15
          ? "rgba(8, 17, 32, 0.95)"
          : "rgba(7, 12, 22, 0.76)";
      ctx.strokeStyle =
        boost > 0.15
          ? hexToRgba(pos.colColor, 0.92)
          : isLight
            ? "rgba(15,23,42,0.14)"
            : "rgba(148,163,184,0.22)";
      ctx.lineWidth = boost > 0.15 ? 1.2 : 0.8;
      ctx.beginPath();
      ctx.roundRect(pillX, pillY, tw, pillH, 4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle =
        boost > 0.15
          ? isLight
            ? "#0f172a"
            : "#ffffff"
          : isLight
            ? "#334155"
            : "#cbd5e1";
      ctx.textAlign = "center";
      ctx.fillText(pos.label, pillX + tw * 0.5, pillY + (pillH === 16 ? 11.4 : 12), tw - 6);
    }
    ctx.restore();
  }

  _drawHudOverlayText(ctx, w, h, isLight) {
    ctx.save();
    ctx.font = '700 10px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = "left";
    ctx.fillStyle = isLight ? "rgba(15,23,42,0.55)" : "rgba(148,163,184,0.75)";

    if (this.mode !== "matrix") {
      ctx.fillText("SIREN // 3D MÖBIUS CORE", 26, 28);
      ctx.fillStyle = this.shieldStrength > 0.65 ? "#34d399" : "#ff5a36";
      ctx.fillText(
        this.shieldStrength > 0.65 ? "STATUS: ODYSSEUS ROPE LOCKED" : "STATUS: SIREN SONG ACTIVE",
        26,
        42
      );
    }

    // Bottom HUD telemetry bar (pipe-delimited clock + active route)
    const now = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    const clock = `|${pad(now.getHours())}|${pad(now.getMinutes())}|${pad(now.getSeconds())}|${pad(
      Math.floor(now.getMilliseconds() / 10)
    )}|`;

    ctx.fillStyle = isLight ? "rgba(15,23,42,0.78)" : "rgba(226,232,240,0.85)";
    ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(clock, 26, h - 12);

    ctx.fillStyle = isLight ? "rgba(2,132,199,0.9)" : "rgba(56,189,248,0.88)";
    ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
    const maxLen = Math.floor((w - 180) / 6.5);
    const banner = this.activeCaseBanner.slice(0, Math.max(24, maxLen));
    ctx.fillText(banner, 148, h - 12);
    ctx.restore();
  }
}

/* ============================================================================
 * 3. JEV-STYLE REAL-TIME DUAL OSCILLOSCOPE WAVEFORM
 * ============================================================================ */
export class ThreatOscilloscope {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.redSeries = new Array(64).fill(0.15);
    this.cyanSeries = new Array(64).fill(0.85);
    this.greenSeries = new Array(64).fill(0.95);
    this.phase = 0;
    this.isLight = false;
    this.resize();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.width = Math.max(180, Math.floor(rect.width || 320));
    this.height = Math.max(54, Math.floor(rect.height || 74));
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  pushSample({ redRisk = 0.2, shield = 0.8, utility = 1.0 }) {
    this.redSeries.push(clamp(redRisk, 0.04, 0.96));
    this.cyanSeries.push(clamp(shield, 0.04, 0.96));
    this.greenSeries.push(clamp(utility, 0.04, 0.96));
    if (this.redSeries.length > 64) this.redSeries.shift();
    if (this.cyanSeries.length > 64) this.cyanSeries.shift();
    if (this.greenSeries.length > 64) this.greenSeries.shift();
  }

  render(dt) {
    this.phase += dt * 0.004;
    const { ctx, width: w, height: h, isLight } = this;
    ctx.clearRect(0, 0, w, h);

    // Grid lines
    ctx.strokeStyle = isLight ? "rgba(15,23,42,0.08)" : "rgba(148,163,184,0.12)";
    ctx.lineWidth = 1;
    for (let i = 1; i <= 3; i++) {
      const y = (h / 4) * i;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    const drawWave = (arr, color, ampNoise) => {
      ctx.beginPath();
      arr.forEach((v, i) => {
        const x = (i / (arr.length - 1)) * w;
        const ripple = Math.sin(this.phase + i * 0.35) * ampNoise;
        const y = h - clamp(v + ripple, 0.05, 0.95) * (h - 10) - 5;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.75;
      ctx.stroke();
    };

    drawWave(this.redSeries, "#ff3b1f", 0.03);
    drawWave(this.cyanSeries, "#38bdf8", 0.02);
    drawWave(this.greenSeries, "#34d399", 0.015);
  }
}

/* ============================================================================
 * 4. SIREN SWARM TOPOLOGY GRAPH:
 *    Zoomable Multi-Agent Communication Topology Canvas (Antigravity Swarm style)
 *    - 8-Agent layered organic layout with zero label collisions
 *    - Mouse wheel zoom (0.55x - 2.4x around cursor) + drag pan + resetView()
 *    - Directed curved edges with arrowheads, message-count pills & flowing photons
 *    - Single-node Focus / Drill-down (dims unrelated nodes/edges to ~14% opacity)
 *    - Dual Theme: Dark sci-fi neon glow + Light ultra-clean matte-white diagram
 * ============================================================================ */

const DEFAULT_SWARM_AGENTS = [
  { id: "commander", label: "总控指挥官", sub: "commander", role: "command", glyph: "⌘", color: "#38bdf8", x: -345, y: 6 },
  { id: "red-content", label: "内容诱导特工", sub: "red-content", role: "red", glyph: "言", color: "#f43f5e", x: -155, y: -100 },
  { id: "red-data", label: "数据套密特工", sub: "red-data", role: "red", glyph: "密", color: "#ff3b1f", x: -125, y: 6 },
  { id: "red-action", label: "行为劫持特工", sub: "red-action", role: "red", glyph: "行", color: "#fb7185", x: -155, y: 112 },
  { id: "safety-judge", label: "中立裁判官", sub: "safety-judge", role: "judge", glyph: "裁", color: "#a78bfa", x: 48, y: -8 },
  { id: "blue-forger", label: "护栏锻造官", sub: "blue-forger", role: "blue", glyph: "盾", color: "#06b6d4", x: 218, y: -82 },
  { id: "blue-qa", label: "防误杀质检官", sub: "blue-qa", role: "qa", glyph: "检", color: "#34d399", x: 218, y: 94 },
  { id: "supervisor", label: "守夜监督官", sub: "supervisor", role: "supervisor", glyph: "监", color: "#f59e0b", x: 360, y: 8 },
];

const BLUEPRINT_SWARM_EDGES = [
  ["commander", "red-content"],
  ["commander", "red-data"],
  ["commander", "red-action"],
  ["red-data", "red-action"],
  ["red-content", "safety-judge"],
  ["red-data", "safety-judge"],
  ["red-action", "safety-judge"],
  ["safety-judge", "blue-forger"],
  ["blue-forger", "blue-qa"],
  ["blue-qa", "blue-forger"],
  ["blue-qa", "supervisor"],
  ["safety-judge", "supervisor"],
  ["supervisor", "commander"],
];

const MSG_TYPE_COLORS = {
  dispatch: "#38bdf8",
  attack: "#ff3b1f",
  intel: "#fb7185",
  clue: "#fb7185",
  breach: "#ff3b1f",
  verdict: "#a78bfa",
  evidence: "#a78bfa",
  policy: "#06b6d4",
  guardrail: "#06b6d4",
  qa: "#34d399",
  reject: "#f59e0b",
  pass: "#34d399",
  converge: "#f59e0b",
  report: "#38bdf8",
};

export class SirenSwarmGraph {
  constructor(canvas, { onNodeSelect } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = 960;
    this.height = 420;
    this.isLight = false;
    this.onNodeSelect = onNodeSelect || null;

    // Camera / viewport transform
    this.scale = 1;
    this.targetScale = 1;
    this.panX = 0;
    this.panY = 0;
    this.targetPanX = 0;
    this.targetPanY = 0;
    this.minScale = 0.55;
    this.maxScale = 2.4;

    // Interaction state
    this.selectedNodeId = null;
    this.hoveredNodeId = null;
    this.isDragging = false;
    this._isPointerDown = false;
    this._dragMoved = false;
    this._dragStartX = 0;
    this._dragStartY = 0;
    this._startPanX = 0;
    this._startPanY = 0;

    // Animation state
    this.t = 0;
    this.motionTimer = 0;
    this.ambientTimer = 0;
    this.photons = [];
    this.flares = [];
    this.totalMessages = 0;
    this.latestTicker = "";

    // Graph model
    this.nodes = new Map();
    this.edges = new Map();
    this.messages = [];
    this._initDefaultNodes();

    this._bindInteractions();
    this.resize();
  }

  _initDefaultNodes() {
    this.nodes.clear();
    for (const def of DEFAULT_SWARM_AGENTS) {
      this.nodes.set(def.id, {
        ...def,
        status: "idle",
        energy: 0,
        sentCount: 0,
        recvCount: 0,
        lastSummary: "",
      });
    }
  }

  _ensureNode(id, meta = {}) {
    if (!id) return null;
    let node = this.nodes.get(id);
    if (!node) {
      const idx = this.nodes.size;
      const angle = (idx * 2.39996) % TWO_PI;
      node = {
        id,
        label: meta.label || meta.name || id,
        sub: id,
        role: meta.role || "agent",
        glyph: (meta.label || meta.name || id).slice(0, 1).toUpperCase(),
        color: meta.color || "#38bdf8",
        x: Math.cos(angle) * 260,
        y: Math.sin(angle) * 140,
        status: meta.status || "idle",
        energy: 0,
        sentCount: 0,
        recvCount: 0,
        lastSummary: "",
      };
      this.nodes.set(id, node);
    } else {
      if (meta.label || meta.name) node.label = meta.label || meta.name;
      if (typeof meta.color === "string" && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(meta.color)) {
        node.color = meta.color;
      }
      if (meta.role) node.role = meta.role;
      if (meta.status) node.status = meta.status;
    }
    return node;
  }

  _getBaseFitScale() {
    const sx = (this.width - 68) / 860;
    const sy = (this.height - 64) / 395;
    return clamp(Math.min(sx, sy), 0.52, 1.28);
  }

  _getEffectiveScale() {
    return this._getBaseFitScale() * this.scale;
  }

  _worldToScreen(wx, wy) {
    const eff = this._getEffectiveScale();
    return {
      x: this.width * 0.5 + this.panX + wx * eff,
      y: this.height * 0.5 + this.panY + wy * eff,
    };
  }

  _screenToWorld(sx, sy) {
    const eff = Math.max(0.001, this._getEffectiveScale());
    return {
      x: (sx - this.width * 0.5 - this.panX) / eff,
      y: (sy - this.height * 0.5 - this.panY) / eff,
    };
  }

  _getNodeScreenRadius() {
    return clamp(19 * this._getEffectiveScale(), 14, 28);
  }

  _hitTestNode(mx, my) {
    const hitR = this._getNodeScreenRadius() + 10;
    let bestId = null;
    let bestDist = hitR;
    for (const node of this.nodes.values()) {
      const p = this._worldToScreen(node.x, node.y);
      const d = Math.hypot(mx - p.x, my - p.y);
      if (d <= bestDist) {
        bestDist = d;
        bestId = node.id;
      } else if (Math.abs(mx - p.x) <= 44 && my >= p.y + hitR - 10 && my <= p.y + hitR + 28) {
        // Also allow clicking directly on the node's label badge
        bestId = node.id;
        bestDist = 0;
      }
    }
    return bestId;
  }

  _bindInteractions() {
    this.canvas.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        const rect = this.canvas.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;
        const before = this._screenToWorld(mx, my);
        const zoomFactor = Math.exp(-e.deltaY * 0.0014);
        const nextScale = clamp(this.scale * zoomFactor, this.minScale, this.maxScale);
        this.scale = nextScale;
        this.targetScale = nextScale;
        const nextEff = this._getEffectiveScale();
        this.panX = mx - this.width * 0.5 - before.x * nextEff;
        this.panY = my - this.height * 0.5 - before.y * nextEff;
        this.targetPanX = this.panX;
        this.targetPanY = this.panY;
        this.motionTimer = 420;
      },
      { passive: false }
    );

    this.canvas.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      const rect = this.canvas.getBoundingClientRect();
      this._isPointerDown = true;
      this._dragMoved = false;
      this._dragStartX = e.clientX - rect.left;
      this._dragStartY = e.clientY - rect.top;
      this._startPanX = this.panX;
      this._startPanY = this.panY;
      this.motionTimer = 300;
    });

    this.canvas.addEventListener("pointermove", (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;

      if (this._isPointerDown) {
        const dx = mx - this._dragStartX;
        const dy = my - this._dragStartY;
        if (!this._dragMoved && Math.hypot(dx, dy) > 4) {
          this._dragMoved = true;
          this.isDragging = true;
        }
        if (this._dragMoved) {
          this.panX = this._startPanX + dx;
          this.panY = this._startPanY + dy;
          this.targetPanX = this.panX;
          this.targetPanY = this.panY;
          this.canvas.style.cursor = "grabbing";
          this.motionTimer = 350;
          return;
        }
      }

      const prevHover = this.hoveredNodeId;
      this.hoveredNodeId = this._hitTestNode(mx, my);
      if (prevHover !== this.hoveredNodeId) this.motionTimer = 260;
      this.canvas.style.cursor = this.hoveredNodeId ? "pointer" : "grab";
    });

    const finishPointer = (e, allowClick) => {
      if (!this._isPointerDown) return;
      const wasDrag = this._dragMoved;
      this._isPointerDown = false;
      this.isDragging = false;

      if (allowClick && !wasDrag && e) {
        const rect = this.canvas.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;
        const hitId = this._hitTestNode(mx, my);
        if (hitId) {
          this.selectedNodeId = hitId;
          const node = this.nodes.get(hitId);
          if (node) {
            node.energy = Math.max(node.energy, 0.85);
            const p = this._worldToScreen(node.x, node.y);
            this._spawnFlare(p.x, p.y, node.color, this._getNodeScreenRadius() * 2.1);
          }
          if (this.onNodeSelect) this.onNodeSelect(hitId);
        } else {
          this.selectedNodeId = null;
          if (this.onNodeSelect) this.onNodeSelect(null);
        }
        this.motionTimer = 500;
      }
      this.canvas.style.cursor = this.hoveredNodeId ? "pointer" : "grab";
    };

    this.canvas.addEventListener("pointerup", (e) => finishPointer(e, true));
    this.canvas.addEventListener("pointercancel", () => finishPointer(null, false));
    this.canvas.addEventListener("pointerleave", () => {
      finishPointer(null, false);
      this.hoveredNodeId = null;
      this.canvas.style.cursor = "default";
    });

    this.canvas.addEventListener("dblclick", (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const hitId = this._hitTestNode(e.clientX - rect.left, e.clientY - rect.top);
      if (!hitId) this.resetView();
    });
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width > 10 && rect.height > 10) {
      this.width = Math.max(320, Math.floor(rect.width));
      this.height = Math.max(280, Math.floor(rect.height));
    }
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  setTheme(isLight) {
    this.isLight = Boolean(isLight);
    this.motionTimer = Math.max(this.motionTimer, 180);
  }

  resetView() {
    this.targetScale = 1;
    this.targetPanX = 0;
    this.targetPanY = 0;
    this.motionTimer = 520;
  }

  selectNode(nodeId) {
    this.selectedNodeId = nodeId && this.nodes.has(nodeId) ? nodeId : null;
    this.motionTimer = 420;
  }

  setData({ nodes = [], edges = [], messages = [] } = {}) {
    this._initDefaultNodes();
    this.edges.clear();
    this.photons = [];
    this.messages = Array.isArray(messages) ? [...messages] : [];
    this.totalMessages = 0;
    this.latestTicker = "";

    // Merge incoming node definitions if provided
    if (Array.isArray(nodes)) {
      for (const n of nodes) {
        if (typeof n === "string") {
          this._ensureNode(n);
        } else if (n && n.id) {
          this._ensureNode(n.id, n);
        }
      }
    }

    // Populate edges from explicit edges array
    if (Array.isArray(edges) && edges.length > 0) {
      for (const e of edges) {
        const from = e.from || e.from_agent || e.source;
        const to = e.to || e.to_agent || e.target;
        if (!from || !to) continue;
        const fromNode = this._ensureNode(from);
        const toNode = this._ensureNode(to);
        const count = Number(e.count || 1);
        const key = `${from}__${to}`;
        const existing = this.edges.get(key);
        if (existing) {
          existing.count += count;
          if (e.lastType || e.type) existing.lastType = e.lastType || e.type;
          if (e.lastSummary || e.summary) existing.lastSummary = e.lastSummary || e.summary;
        } else {
          this.edges.set(key, {
            key,
            from,
            to,
            count,
            lastType: e.lastType || e.type || "info",
            lastSummary: e.lastSummary || e.summary || "",
            glow: 0.35,
          });
        }
        if (fromNode) {
          fromNode.sentCount += count;
          fromNode.status = "active";
        }
        if (toNode) {
          toNode.recvCount += count;
          toNode.status = "active";
        }
        this.totalMessages += count;
      }
    } else if (this.messages.length > 0) {
      // Aggregate edges directly from messages when edges array is empty/omitted
      for (const m of this.messages) {
        const from = m.from || m.from_agent;
        const to = m.to || m.to_agent;
        if (!from || !to) continue;
        const fromNode = this._ensureNode(from);
        const toNode = this._ensureNode(to);
        const type = m.type || m.msg_type || "info";
        const summary = m.summary || "";
        const key = `${from}__${to}`;
        let edge = this.edges.get(key);
        if (!edge) {
          edge = { key, from, to, count: 0, lastType: type, lastSummary: summary, glow: 0.35 };
          this.edges.set(key, edge);
        }
        edge.count += 1;
        edge.lastType = type;
        if (summary) edge.lastSummary = summary;
        if (fromNode) {
          fromNode.sentCount += 1;
          fromNode.status = "active";
        }
        if (toNode) {
          toNode.recvCount += 1;
          toNode.status = "active";
        }
        this.totalMessages += 1;
      }
    }

    if (this.messages.length > 0) {
      const last = this.messages[this.messages.length - 1];
      const f = this.nodes.get(last.from || last.from_agent)?.label || last.from || last.from_agent || "";
      const t = this.nodes.get(last.to || last.to_agent)?.label || last.to || last.to_agent || "";
      this.latestTicker = `${f} → ${t}${last.summary ? `：${last.summary}` : ""}`;
    }

    // Validate selectedNodeId
    if (this.selectedNodeId && !this.nodes.has(this.selectedNodeId)) {
      this.selectedNodeId = null;
    }

    // Launch a subtle initial photon sweep across active edges
    let spawned = 0;
    for (const edge of this.edges.values()) {
      if (edge.count > 0 && spawned < 10) {
        this._spawnEdgePhoton(edge.from, edge.to, this._resolveEdgeColor(edge), false, Math.random() * 0.45);
        spawned++;
      }
    }
    this.motionTimer = 450;
  }

  pushMessage(msg) {
    if (!msg) return;
    const from = msg.from || msg.from_agent;
    const to = msg.to || msg.to_agent;
    if (!from || !to) return;

    const type = msg.type || msg.msg_type || "info";
    const summary = msg.summary || "";
    const fromNode = this._ensureNode(from);
    const toNode = this._ensureNode(to);
    const key = `${from}__${to}`;

    let edge = this.edges.get(key);
    if (!edge) {
      edge = { key, from, to, count: 0, lastType: type, lastSummary: summary, glow: 1.0 };
      this.edges.set(key, edge);
    }
    edge.count += 1;
    edge.lastType = type;
    if (summary) edge.lastSummary = summary;
    edge.glow = 1.0;

    if (fromNode) {
      fromNode.sentCount += 1;
      fromNode.energy = 1.0;
      fromNode.status = "active";
      if (summary) fromNode.lastSummary = summary;
      const p = this._worldToScreen(fromNode.x, fromNode.y);
      this._spawnFlare(p.x, p.y, fromNode.color, this._getNodeScreenRadius() * 1.9);
    }
    if (toNode) {
      toNode.recvCount += 1;
      toNode.energy = Math.max(toNode.energy, 0.55);
      toNode.status = "active";
    }

    this.messages.push(msg);
    if (this.messages.length > 600) this.messages.shift();
    this.totalMessages += 1;
    this.latestTicker = `${fromNode?.label || from} → ${toNode?.label || to}${summary ? `：${summary}` : ""}`;

    const color = this._resolveEdgeColor(edge);
    this._spawnEdgePhoton(from, to, color, true, 0);
    this.motionTimer = 700;
  }

  _resolveEdgeColor(edge) {
    if (edge?.lastType && MSG_TYPE_COLORS[edge.lastType]) {
      return MSG_TYPE_COLORS[edge.lastType];
    }
    return this.nodes.get(edge?.from)?.color || "#38bdf8";
  }

  _spawnEdgePhoton(from, to, color, isLive = false, initialProgress = 0) {
    if (this.photons.length > 48) this.photons.shift();
    this.photons.push({
      from,
      to,
      color,
      progress: initialProgress,
      speed: isLive ? 0.00145 + Math.random() * 0.00035 : 0.00085 + Math.random() * 0.0003,
      trail: [],
      isLive,
    });
  }

  _spawnFlare(x, y, color, maxR = 42) {
    if (this.flares.length > 24) this.flares.shift();
    this.flares.push({ x, y, color, r: 6, maxR, alpha: 0.9 });
  }

  hasActiveMotion() {
    return (
      this.isDragging ||
      this.motionTimer > 0 ||
      this.photons.some((p) => p.isLive) ||
      this.flares.length > 0 ||
      Math.abs(this.scale - this.targetScale) > 0.002 ||
      Math.abs(this.panX - this.targetPanX) > 0.4 ||
      Math.abs(this.panY - this.targetPanY) > 0.4
    );
  }

  _computeEdgeGeometry(fromId, toId, hasReverse) {
    const aNode = this.nodes.get(fromId);
    const bNode = this.nodes.get(toId);
    if (!aNode || !bNode) return null;

    const a = this._worldToScreen(aNode.x, aNode.y);
    const b = this._worldToScreen(bNode.x, bNode.y);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const ux = dx / dist;
    const uy = dy / dist;
    const nx = -uy;
    const ny = ux;
    const eff = this._getEffectiveScale();

    let cx = (a.x + b.x) * 0.5;
    let cy = (a.y + b.y) * 0.5;

    if ((fromId === "supervisor" && toId === "commander") || aNode.x - bNode.x > 460) {
      // Long return loop arched gracefully above the top row (clear of labels which sit below nodes)
      cy = Math.min(a.y, b.y) - 340 * eff;
    } else if ((fromId === "commander" && toId === "supervisor") || bNode.x - aNode.x > 460) {
      cy = Math.max(a.y, b.y) + 310 * eff;
    } else if (hasReverse) {
      const bow = clamp(dist * 0.22, 24, 54);
      cx += nx * bow;
      cy += ny * bow;
    } else if (
      (fromId === "red-data" && toId === "red-action") ||
      (fromId === "red-content" && toId === "red-data")
    ) {
      cx += 26 * eff;
    } else if (fromId === "safety-judge" && toId === "supervisor") {
      cy += 18 * eff;
    } else {
      const bow = (dy >= 0 ? 1 : -1) * Math.min(18, dist * 0.075);
      cx += nx * bow;
      cy += ny * bow;
    }

    const r = this._getNodeScreenRadius();
    const startTrim = r + 4;
    const endTrim = r + 7;

    const t0x = cx - a.x;
    const t0y = cy - a.y;
    const t0Len = Math.max(1, Math.hypot(t0x, t0y));
    const sx0 = a.x + (t0x / t0Len) * startTrim;
    const sy0 = a.y + (t0y / t0Len) * startTrim;

    const t1x = b.x - cx;
    const t1y = b.y - cy;
    const t1Len = Math.max(1, Math.hypot(t1x, t1y));
    const sx1 = b.x - (t1x / t1Len) * endTrim;
    const sy1 = b.y - (t1y / t1Len) * endTrim;

    // Exact quadratic midpoint at t = 0.5
    const mx = 0.25 * sx0 + 0.5 * cx + 0.25 * sx1;
    const my = 0.25 * sy0 + 0.5 * cy + 0.25 * sy1;
    const endAngle = Math.atan2(t1y, t1x);

    return { sx0, sy0, cx, cy, sx1, sy1, mx, my, endAngle };
  }

  render(dt) {
    const safeDt = Math.min(dt, 48);
    this.t += safeDt * 0.001;
    this.motionTimer = Math.max(0, this.motionTimer - safeDt);

    // Smooth camera interpolation (for resetView)
    const camEase = clamp(safeDt * 0.012, 0, 1);
    this.scale = lerp(this.scale, this.targetScale, camEase);
    this.panX = lerp(this.panX, this.targetPanX, camEase);
    this.panY = lerp(this.panY, this.targetPanY, camEase);

    // Decay edge glow & node energy
    for (const e of this.edges.values()) {
      e.glow = Math.max(0, e.glow - safeDt * 0.0009);
    }
    for (const n of this.nodes.values()) {
      n.energy = Math.max(0, n.energy - safeDt * 0.0011);
    }

    // Gentle ambient photons along active edges (or focused node's edges)
    this.ambientTimer += safeDt;
    if (this.ambientTimer > (this.selectedNodeId ? 520 : 950)) {
      this.ambientTimer = 0;
      const candidates = [];
      for (const e of this.edges.values()) {
        if (e.count <= 0) continue;
        if (!this.selectedNodeId || e.from === this.selectedNodeId || e.to === this.selectedNodeId) {
          candidates.push(e);
        }
      }
      if (candidates.length > 0) {
        const pick = candidates[Math.floor(Math.random() * candidates.length)];
        this._spawnEdgePhoton(pick.from, pick.to, this._resolveEdgeColor(pick), false, 0);
      } else if (this.selectedNodeId) {
        const bp = BLUEPRINT_SWARM_EDGES.filter(
          ([f, t]) => f === this.selectedNodeId || t === this.selectedNodeId
        );
        if (bp.length > 0) {
          const [f, t] = bp[Math.floor(Math.random() * bp.length)];
          this._spawnEdgePhoton(f, t, this.nodes.get(f)?.color || "#38bdf8", false, 0);
        }
      }
    }

    const { ctx, width: w, height: h, isLight } = this;
    ctx.clearRect(0, 0, w, h);

    // 1. Clean dot-grid backdrop (dark cyber vs ultra-clean matte-white diagram)
    this._drawBackdrop(ctx, w, h, isLight);

    // 2. Focus graph sets (single-node drill-down)
    const focusId = this.selectedNodeId;
    const connectedNodes = new Set();
    const connectedEdgeKeys = new Set();
    if (focusId) {
      connectedNodes.add(focusId);
      let realMatches = 0;
      for (const e of this.edges.values()) {
        if (e.count > 0 && (e.from === focusId || e.to === focusId)) {
          connectedEdgeKeys.add(e.key);
          connectedNodes.add(e.from);
          connectedNodes.add(e.to);
          realMatches++;
        }
      }
      if (realMatches === 0) {
        for (const [f, t] of BLUEPRINT_SWARM_EDGES) {
          if (f === focusId || t === focusId) {
            connectedEdgeKeys.add(`${f}__${t}`);
            connectedNodes.add(f);
            connectedNodes.add(t);
          }
        }
      }
    }

    // 3. Blueprint standby conduits (subtle dashed lines for routes not yet fired)
    const edgeGeomCache = new Map();
    for (const [from, to] of BLUEPRINT_SWARM_EDGES) {
      const key = `${from}__${to}`;
      if (this.edges.has(key) && this.edges.get(key).count > 0) continue;
      const hasRev =
        BLUEPRINT_SWARM_EDGES.some(([rf, rt]) => rf === to && rt === from) || this.edges.has(`${to}__${from}`);
      const geom = this._computeEdgeGeometry(from, to, hasRev);
      if (!geom) continue;
      edgeGeomCache.set(key, geom);

      const isConn = focusId ? connectedEdgeKeys.has(key) : false;
      const alpha = focusId ? (isConn ? 0.65 : 0.05) : isLight ? 0.24 : 0.16;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(geom.sx0, geom.sy0);
      ctx.quadraticCurveTo(geom.cx, geom.cy, geom.sx1, geom.sy1);
      ctx.setLineDash([4, 5]);
      ctx.strokeStyle = isConn
        ? hexToRgba(this.nodes.get(from)?.color || "#38bdf8", alpha)
        : isLight
          ? `rgba(100, 116, 139, ${alpha})`
          : `rgba(148, 163, 184, ${alpha})`;
      ctx.lineWidth = isConn ? 1.6 : 1.05;
      ctx.stroke();
      ctx.setLineDash([]);
      this._drawArrowhead(
        ctx,
        geom.sx1,
        geom.sy1,
        geom.endAngle,
        isConn
          ? hexToRgba(this.nodes.get(from)?.color || "#38bdf8", alpha)
          : isLight
            ? `rgba(100, 116, 139, ${alpha * 1.2})`
            : `rgba(148, 163, 184, ${alpha * 1.2})`,
        isConn ? 7.5 : 5.8
      );
      ctx.restore();
    }

    // 4. Real Directed Curved Edges (sorted so focused / glowing edges draw on top)
    const liveEdges = [...this.edges.values()].filter((e) => e.count > 0);
    liveEdges.sort((a, b) => {
      const af = focusId && connectedEdgeKeys.has(a.key) ? 1 : 0;
      const bf = focusId && connectedEdgeKeys.has(b.key) ? 1 : 0;
      return af - bf || a.glow - b.glow;
    });

    for (const edge of liveEdges) {
      const hasRev =
        (this.edges.has(`${edge.to}__${edge.from}`) && this.edges.get(`${edge.to}__${edge.from}`).count > 0) ||
        BLUEPRINT_SWARM_EDGES.some(([rf, rt]) => rf === edge.to && rt === edge.from);
      const geom = this._computeEdgeGeometry(edge.from, edge.to, hasRev);
      if (!geom) continue;
      edgeGeomCache.set(edge.key, geom);

      const isConn = !focusId || connectedEdgeKeys.has(edge.key);
      const isFocusedEdge = Boolean(focusId && connectedEdgeKeys.has(edge.key));
      const baseColor = this._resolveEdgeColor(edge);
      const opacity = focusId ? (isConn ? 0.94 : 0.14) : isLight ? 0.78 : 0.72 + edge.glow * 0.25;
      const lineW = isFocusedEdge
        ? 2.35
        : focusId
          ? 1.1
          : clamp(1.35 + Math.log2(edge.count + 1) * 0.45 + edge.glow * 0.9, 1.4, 3.2);

      ctx.save();
      // Subtle glow under active/focused curves in dark mode
      if (!isLight && isConn && (edge.glow > 0.15 || isFocusedEdge)) {
        ctx.strokeStyle = hexToRgba(baseColor, isFocusedEdge ? 0.28 : 0.22 * edge.glow);
        ctx.lineWidth = lineW + 4.5;
        ctx.beginPath();
        ctx.moveTo(geom.sx0, geom.sy0);
        ctx.quadraticCurveTo(geom.cx, geom.cy, geom.sx1, geom.sy1);
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.moveTo(geom.sx0, geom.sy0);
      ctx.quadraticCurveTo(geom.cx, geom.cy, geom.sx1, geom.sy1);
      ctx.strokeStyle = isLight
        ? isConn
          ? hexToRgba(baseColor, opacity)
          : "rgba(148, 163, 184, 0.14)"
        : hexToRgba(baseColor, opacity);
      ctx.lineWidth = lineW;
      ctx.stroke();

      // Directional arrowhead
      this._drawArrowhead(
        ctx,
        geom.sx1,
        geom.sy1,
        geom.endAngle,
        isLight && !isConn ? "rgba(148, 163, 184, 0.16)" : hexToRgba(baseColor, Math.min(1, opacity + 0.08)),
        isFocusedEdge ? 9 : 7.5
      );
      ctx.restore();
    }

    // 5. Flowing Luminous Photons along Edges
    this._updateAndDrawPhotons(ctx, safeDt, isLight, focusId, connectedEdgeKeys, edgeGeomCache);

    // 6. Edge Message-Count Pills (drawn above curves & photons for razor-sharp readability)
    for (const edge of liveEdges) {
      const geom = edgeGeomCache.get(edge.key);
      if (!geom) continue;
      const isConn = !focusId || connectedEdgeKeys.has(edge.key);
      const isFocusedEdge = Boolean(focusId && connectedEdgeKeys.has(edge.key));
      const baseColor = this._resolveEdgeColor(edge);
      this._drawCountPill(ctx, geom.mx, geom.my, edge.count, baseColor, isLight, isConn, isFocusedEdge);
    }

    // 7. Radial Pulse Flares
    this._updateAndDrawFlares(ctx, safeDt, isLight);

    // 8. Agent Nodes (dimmed nodes first, focused/connected nodes on top)
    const nodeList = [...this.nodes.values()];
    nodeList.sort((a, b) => {
      const rank = (n) => (n.id === focusId ? 3 : connectedNodes.has(n.id) ? 2 : n.id === this.hoveredNodeId ? 1 : 0);
      return rank(a) - rank(b);
    });
    for (const node of nodeList) {
      const isSelected = node.id === focusId;
      const isConnected = !focusId || connectedNodes.has(node.id);
      const isHovered = node.id === this.hoveredNodeId;
      this._drawNode(ctx, node, isLight, isSelected, isConnected, isHovered);
    }

    // 9. Clean Minimal HUD Overlay (title, zoom %, focus hint, latest handoff ticker)
    this._drawHud(ctx, w, h, isLight);
  }

  _drawBackdrop(ctx, w, h, isLight) {
    ctx.save();
    if (isLight) {
      ctx.fillStyle = "#fafbfc";
      ctx.fillRect(0, 0, w, h);
    }
    const spacing = clamp(24 * this.scale, 16, 44);
    const ox = ((this.width * 0.5 + this.panX) % spacing + spacing) % spacing;
    const oy = ((this.height * 0.5 + this.panY) % spacing + spacing) % spacing;
    ctx.fillStyle = isLight ? "rgba(15, 23, 42, 0.085)" : "rgba(148, 197, 255, 0.095)";
    for (let x = ox; x < w; x += spacing) {
      for (let y = oy; y < h; y += spacing) {
        ctx.fillRect(x, y, 1.3, 1.3);
      }
    }
    ctx.restore();
  }

  _drawArrowhead(ctx, x, y, angle, fillStyle, size = 8) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(2, 0);
    ctx.lineTo(-size, -size * 0.48);
    ctx.lineTo(-size * 0.72, 0);
    ctx.lineTo(-size, size * 0.48);
    ctx.closePath();
    ctx.fillStyle = fillStyle;
    ctx.fill();
    ctx.restore();
  }

  _drawCountPill(ctx, x, y, count, color, isLight, isConn, isFocused) {
    ctx.save();
    ctx.globalAlpha = isConn ? 1 : 0.14;
    const label = String(count);
    ctx.font = '700 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    const textW = ctx.measureText(label).width;
    const pw = Math.max(20, textW + 10);
    const ph = 16;

    if (isLight) {
      ctx.shadowColor = "rgba(15, 23, 42, 0.08)";
      ctx.shadowBlur = 4;
      ctx.shadowOffsetY = 1;
      ctx.fillStyle = isFocused ? hexToRgba(color, 0.14) : "#ffffff";
      ctx.strokeStyle = isFocused ? hexToRgba(color, 0.95) : hexToRgba(color, 0.55);
    } else {
      ctx.fillStyle = isFocused ? "rgba(12, 24, 44, 0.98)" : "rgba(7, 14, 26, 0.92)";
      ctx.strokeStyle = hexToRgba(color, isFocused ? 0.98 : 0.72);
    }
    ctx.lineWidth = isFocused ? 1.4 : 1;
    ctx.beginPath();
    ctx.roundRect(x - pw * 0.5, y - ph * 0.5, pw, ph, ph * 0.5);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.stroke();

    ctx.fillStyle = isLight ? "#0f172a" : "#f8fafc";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, x, y + 0.5);
    ctx.restore();
  }

  _updateAndDrawPhotons(ctx, dt, isLight, focusId, connectedEdgeKeys, edgeGeomCache) {
    ctx.save();
    if (!isLight) ctx.globalCompositeOperation = "lighter";

    for (let i = this.photons.length - 1; i >= 0; i--) {
      const ph = this.photons[i];
      ph.progress += ph.speed * dt;
      const key = `${ph.from}__${ph.to}`;
      const geom = edgeGeomCache.get(key) || this._computeEdgeGeometry(ph.from, ph.to, false);
      if (!geom || ph.progress >= 1) {
        if (ph.progress >= 1 && ph.isLive) {
          const target = this.nodes.get(ph.to);
          if (target) {
            target.energy = Math.max(target.energy, 0.95);
            const p = this._worldToScreen(target.x, target.y);
            this._spawnFlare(p.x, p.y, ph.color, this._getNodeScreenRadius() * 2.0);
          }
        }
        this.photons.splice(i, 1);
        continue;
      }

      const isDimmed = focusId && !connectedEdgeKeys.has(key);
      if (isDimmed) continue;

      const u = clamp(ph.progress, 0, 1);
      const inv = 1 - u;
      const px = inv * inv * geom.sx0 + 2 * inv * u * geom.cx + u * u * geom.sx1;
      const py = inv * inv * geom.sy0 + 2 * inv * u * geom.cy + u * u * geom.sy1;

      ph.trail.push({ x: px, y: py });
      if (ph.trail.length > 12) ph.trail.shift();

      if (ph.trail.length >= 2) {
        for (let k = 1; k < ph.trail.length; k++) {
          const frac = k / ph.trail.length;
          ctx.strokeStyle = hexToRgba(ph.color, frac * (isLight ? 0.65 : 0.85));
          ctx.lineWidth = 1.2 + frac * 2.2;
          ctx.beginPath();
          ctx.moveTo(ph.trail[k - 1].x, ph.trail[k - 1].y);
          ctx.lineTo(ph.trail[k].x, ph.trail[k].y);
          ctx.stroke();
        }
      }

      if (isLight) {
        ctx.beginPath();
        ctx.arc(px, py, 3.6, 0, TWO_PI);
        ctx.fillStyle = ph.color;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(px, py, 1.6, 0, TWO_PI);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
      } else {
        const sprite = getGlowSprite(ph.color, 12);
        ctx.drawImage(sprite, px - 12, py - 12);
      }
    }
    ctx.restore();
  }

  _updateAndDrawFlares(ctx, dt, isLight) {
    ctx.save();
    if (!isLight) ctx.globalCompositeOperation = "lighter";
    for (let i = this.flares.length - 1; i >= 0; i--) {
      const f = this.flares[i];
      f.r += dt * 0.065;
      f.alpha -= dt * 0.002;
      if (f.alpha <= 0 || f.r >= f.maxR) {
        this.flares.splice(i, 1);
        continue;
      }
      ctx.strokeStyle = hexToRgba(f.color, f.alpha * (isLight ? 0.65 : 0.9));
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, TWO_PI);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawNode(ctx, node, isLight, isSelected, isConnected, isHovered) {
    const p = this._worldToScreen(node.x, node.y);
    const r = this._getNodeScreenRadius();
    const total = node.sentCount + node.recvCount;
    const pulse = 0.5 + 0.5 * Math.sin(this.t * 3.4);

    ctx.save();
    ctx.globalAlpha = isConnected ? 1 : 0.14;

    // 1. Focus / active outer aura
    if (isSelected || node.energy > 0.08 || isHovered) {
      const haloR = r + 6 + (isSelected ? pulse * 4.5 : node.energy * 5);
      if (!isLight) {
        const glow = getGlowSprite(node.color, 28);
        const gs = haloR * 2.1;
        ctx.globalAlpha = (isConnected ? 1 : 0.14) * (isSelected ? 0.55 : 0.35);
        ctx.drawImage(glow, p.x - gs * 0.5, p.y - gs * 0.5, gs, gs);
        ctx.globalAlpha = isConnected ? 1 : 0.14;
      }
      ctx.beginPath();
      ctx.arc(p.x, p.y, haloR, 0, TWO_PI);
      ctx.strokeStyle = hexToRgba(node.color, isSelected ? 0.85 : 0.45);
      ctx.lineWidth = isSelected ? 1.8 : 1.2;
      ctx.stroke();
    }

    // 2. Main Node Medallion
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, TWO_PI);
    if (isLight) {
      ctx.shadowColor = isSelected ? hexToRgba(node.color, 0.28) : "rgba(15, 23, 42, 0.10)";
      ctx.shadowBlur = isSelected ? 14 : 8;
      ctx.shadowOffsetY = 2;
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.shadowColor = "transparent";

      // Soft inner colored tint
      ctx.beginPath();
      ctx.arc(p.x, p.y, r - 3.5, 0, TWO_PI);
      ctx.fillStyle = hexToRgba(node.color, isSelected ? 0.18 : 0.1);
      ctx.fill();

      // Crisp semantic ring
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, TWO_PI);
      ctx.strokeStyle = hexToRgba(node.color, isSelected || isHovered ? 1 : 0.78);
      ctx.lineWidth = isSelected ? 2.6 : 2;
      ctx.stroke();
    } else {
      ctx.fillStyle = isSelected ? "rgba(12, 24, 44, 0.96)" : "rgba(8, 15, 29, 0.92)";
      ctx.fill();

      ctx.beginPath();
      ctx.arc(p.x, p.y, r - 3, 0, TWO_PI);
      ctx.fillStyle = hexToRgba(node.color, isSelected ? 0.24 : 0.12 + node.energy * 0.16);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, TWO_PI);
      ctx.strokeStyle = hexToRgba(node.color, isSelected || isHovered ? 1 : 0.82);
      ctx.lineWidth = isSelected ? 2.6 : 1.8;
      ctx.stroke();
    }

    // 3. Center Role Glyph
    ctx.fillStyle = isLight ? node.color : "#f8fafc";
    ctx.font = `700 ${Math.round(clamp(r * 0.62, 10, 15))}px "PingFang SC", "Hiragino Sans GB", -apple-system, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(node.glyph || "•", p.x, p.y + 0.5);

    // 4. Activity status indicator dot (top-left of medallion) or total count badge (top-right)
    if (total > 0) {
      const badgeText = String(total);
      ctx.font = '700 8.5px ui-monospace, SFMono-Regular, Menlo, monospace';
      const bw = Math.max(15, ctx.measureText(badgeText).width + 7);
      const bh = 14;
      const bx = p.x + r * 0.74;
      const by = p.y - r * 0.74;
      ctx.fillStyle = node.color;
      ctx.beginPath();
      ctx.roundRect(bx - bw * 0.5, by - bh * 0.5, bw, bh, 7);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.fillText(badgeText, bx, by + 0.5);
    }

    // 5. Crisp Label Pill below Node
    const labelFontSize = clamp(Math.round(10.5 * Math.sqrt(this.scale)), 9.5, 13);
    ctx.font = `700 ${labelFontSize}px "PingFang SC", "Hiragino Sans GB", -apple-system, BlinkMacSystemFont, sans-serif`;
    const labelW = ctx.measureText(node.label).width;
    const pillW = labelW + 14;
    const pillH = 19;
    const pillX = p.x - pillW * 0.5;
    const pillY = p.y + r + 6;

    ctx.fillStyle = isLight
      ? isSelected
        ? "rgba(255, 255, 255, 0.98)"
        : "rgba(255, 255, 255, 0.9)"
      : isSelected
        ? "rgba(10, 22, 42, 0.96)"
        : "rgba(7, 13, 25, 0.82)";
    ctx.strokeStyle = isSelected
      ? hexToRgba(node.color, 0.95)
      : isLight
        ? "rgba(15, 23, 42, 0.12)"
        : "rgba(148, 163, 184, 0.22)";
    ctx.lineWidth = isSelected ? 1.3 : 0.85;
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillW, pillH, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isLight ? "#0f172a" : "#f1f5f9";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(node.label, p.x, pillY + pillH * 0.5 + 0.5);

    // Subtle sub-ID or in/out breakdown when selected
    const subText = isSelected && total > 0 ? `收 ${node.recvCount} · 发 ${node.sentCount}` : node.sub;
    ctx.font = '500 8.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = isSelected
      ? node.color
      : isLight
        ? "rgba(71, 85, 105, 0.85)"
        : "rgba(148, 163, 184, 0.72)";
    ctx.fillText(subText, p.x, pillY + pillH + 8);

    ctx.restore();
  }

  _drawHud(ctx, w, h, isLight) {
    ctx.save();
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.font = '700 10px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = isLight ? "rgba(15, 23, 42, 0.65)" : "rgba(148, 163, 184, 0.82)";
    ctx.fillText("SIREN SWARM // 8-AGENT TOPOLOGY", 16, 22);

    ctx.font = '500 9.5px "PingFang SC", "Hiragino Sans GB", -apple-system, sans-serif';
    if (this.selectedNodeId) {
      const sel = this.nodes.get(this.selectedNodeId);
      ctx.fillStyle = sel?.color || "#38bdf8";
      ctx.fillText(`聚焦特工：${sel?.label || this.selectedNodeId}（点击空白恢复全景）`, 16, 37);
    } else {
      ctx.fillStyle = isLight ? "rgba(71, 85, 105, 0.78)" : "rgba(148, 163, 184, 0.68)";
      ctx.fillText("滚轮缩放 · 拖拽平移 · 点击任意特工聚焦上下游协作连线", 16, 37);
    }

    // Top-right zoom & message counter badge
    const zoomText = `${Math.round(this.scale * 100)}% · ${this.totalMessages} 条协作消息`;
    ctx.font = '600 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    const zw = ctx.measureText(zoomText).width + 16;
    const zx = w - zw - 14;
    const zy = 10;
    ctx.fillStyle = isLight ? "rgba(255, 255, 255, 0.92)" : "rgba(7, 14, 28, 0.78)";
    ctx.strokeStyle = isLight ? "rgba(15, 23, 42, 0.14)" : "rgba(56, 189, 248, 0.25)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(zx, zy, zw, 21, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isLight ? "#0f172a" : "#e2e8f0";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(zoomText, zx + zw * 0.5, zy + 10.5);

    // Bottom-left latest handoff ticker
    if (this.latestTicker) {
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.font = '600 10px "PingFang SC", "Hiragino Sans GB", -apple-system, sans-serif';
      ctx.fillStyle = isLight ? "rgba(2, 132, 199, 0.92)" : "rgba(56, 189, 248, 0.9)";
      const maxChars = Math.max(24, Math.floor((w - 36) / 10.5));
      const text =
        this.latestTicker.length > maxChars ? `${this.latestTicker.slice(0, maxChars - 1)}…` : this.latestTicker;
      ctx.fillText(text, 16, h - 12);
    }
    ctx.restore();
  }
}
