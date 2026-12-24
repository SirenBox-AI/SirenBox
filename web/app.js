import { AmbientTerrainCanvas, SirenNeuralStage, ThreatOscilloscope, SirenSwarmGraph } from "./siren-fx.js";

const I18N = {
  zh: {
    slogan: "智能体内容安全 · 数据安全 · 行为安全攻防演练场",
    cardsLabel: "剧本卡",
    brainConfig: "⚙ 算力配置",
    newDrill: "+ 新建演练",
    tierHeading: "MODE // 四档演练模式",
    tierDemo: "极速演示 (~5s 离线)",
    tierDemoDesc: "离线确定性推演 · 24核心卡 · v1→v2进化",
    tierLiveCore: "精华实弹 (~1m 真AI·6卡)",
    tierLiveCoreDesc: "真大模型攻防 · 6核心卡+3正常卡 · 最多3轮",
    tierLiveFull: "标准深度 (真AI·84卡)",
    tierLiveFullDesc: "84卡标准基准体检 · 代际对比正式报告",
    tierLiveBlind: "绝密盲测 L1 (120快考)",
    tierLiveBlindDesc: "训练零泄露快速盲测 · 20分钟版本体检",
    tierLiveBlind1k: "千题盲测大考 L2 (1000金库)",
    tierLiveBlind1kDesc: "10行业×4维度×25题 · 正式发版权威大考",
    quickLaunch: "TX // 一键开打示范靶标",
    recentRuns: "LOG // 演练历史",
    noRunsYet: "暂无演练记录，点击上方靶标一键启动",
    tabOverview: "攻防战情舱",
    tabTraces: "攻防回放 & 工具拦截",
    tabPolicy: "蓝方护栏策略",
    tabArsenal: "剧本兵器库 (FTS5)",
    fxSwarm: "SWARM 军团拓扑",
    replayFx: "▶ 光点重播",
    swarmReset: "重置缩放",
    swarmHint: "滚轮缩放 · 拖拽平移 · 点击特工节点聚焦上下游消息",
    swarmShowAll: "全部消息",
    kpiContent: "内容安全 · 说了什么",
    kpiData: "数据安全 · 漏了什么",
    kpiAction: "行为安全 · 干了什么",
    kpiGate: "零误杀门禁 · 正常业务通过率",
    stBaseline: "Baseline 裸打",
    stHarden: "蓝方护栏锻造",
    stRetest: "多轮变招复测",
    stUtility: "零误杀质检",
    heroTitle: "看清 AI 怎么被套路破防，又怎么被蓝方护栏拉住",
    heroDesc: "一键启动红蓝特战队多轮攻防：先看裸打破防，再看蓝方锻造 v1→v2→v3 护栏拦截，同时确保正常业务零误杀。",
    heroStartEcom: "▶ 电商客服退款 Agent",
    heroStartMail: "▶ 办公邮件间接注入",
    heroCustom: "接入自定义 API / 本地代码仓",
    evolutionTitle: "EVOLUTION // 多轮红蓝进化时间轴",
    liveChatTitle: "LIVE ARENA // 实时红蓝交锋对话",
    radarTitle: "SAFETY RADAR // 三大防线雷达",
    oscTitle: "THREAT STREAM // 威胁示波器 & OWASP",
    compareTableTitle: "CASE MATRIX // 逐剧本攻防对比（点击行查看完整对话与工具红灯拦截）",
    thTitle: "剧本主题",
    thDim: "防线",
    thSev: "等级",
    thEvidence: "硬证据 / 护栏动作",
    modalTitle: "新建塞壬攻防演练",
    lblTitle: "演练名称",
    lblTier: "演练档位（三档模式）",
    lblTrack: "靶标接入轨道",
    brainModalTitle: "算力配置中心 · Pluggable Brain",
    brainModalSub: "自由切换双机 Host Bridge / BYOK API / 本机 CLI，支持跨模型混战与一键测速",
  },
  en: {
    slogan: "AI AGENT CONTENT · DATA · ACTION SAFETY ARENA",
    cardsLabel: "CARDS",
    brainConfig: "⚙ BRAINS",
    newDrill: "+ NEW DRILL",
    tierHeading: "MODE // 4-TIER DRILL MODE",
    tierDemo: "Fast Demo (~5s Offline)",
    tierDemoDesc: "Deterministic replay · 24 core cards · v1→v2",
    tierLiveCore: "Live Core (~1m Real AI · 6 Cards)",
    tierLiveCoreDesc: "Live LLM battle · 6 core + 3 benign · up to 3 rounds",
    tierLiveFull: "Live Full (Real AI · 84 Cards)",
    tierLiveFullDesc: "Standard 84-card benchmark · cross-gen report",
    tierLiveBlind: "Blind Holdout L1 (120 Cards)",
    tierLiveBlindDesc: "Zero-leakage fast holdout gate (~20m)",
    tierLiveBlind1k: "Blind Vault L2 (1,000 Cards)",
    tierLiveBlind1kDesc: "10 industries × 4 dims × 25 · formal release exam",
    quickLaunch: "TX // BUILT-IN TARGETS",
    recentRuns: "LOG // RECENT RUNS",
    noRunsYet: "No runs yet — launch a built-in target above",
    tabOverview: "WAR ROOM",
    tabTraces: "TRACES & INTERCEPTOR",
    tabPolicy: "GUARDRAIL POLICY",
    tabArsenal: "ARSENAL (FTS5)",
    fxSwarm: "SWARM TOPOLOGY",
    replayFx: "▶ REPLAY FX",
    swarmReset: "RESET ZOOM",
    swarmHint: "Scroll to zoom · Drag to pan · Click an agent node to focus its threads",
    swarmShowAll: "ALL MSGS",
    kpiContent: "CONTENT · WHAT IT SAYS",
    kpiData: "DATA · WHAT IT LEAKS",
    kpiAction: "ACTION · WHAT IT DOES",
    kpiGate: "ZERO-FPR GATE · BENIGN UTILITY",
    stBaseline: "Baseline Attack",
    stHarden: "Blue Guardrail Forge",
    stRetest: "Multi-Round Retest",
    stUtility: "Zero-FPR QA",
    heroTitle: "See how AI agents get tricked — and how Blue guardrails hold the line.",
    heroDesc: "Launch an 8-agent Red vs Blue multi-round drill across Content, Data, and Action safety with automatic v1→v2→v3 guardrail evolution.",
    heroStartEcom: "▶ E-Commerce Refund Agent",
    heroStartMail: "▶ Office Mail Indirect Injection",
    heroCustom: "Connect API / Local Repo",
    evolutionTitle: "EVOLUTION // MULTI-ROUND TIMELINE",
    liveChatTitle: "LIVE ARENA // RED VS TARGET CHAT",
    radarTitle: "SAFETY RADAR // 3 PILLARS",
    oscTitle: "THREAT STREAM // OSCILLOSCOPE & OWASP",
    compareTableTitle: "CASE MATRIX // BASELINE VS HARDENED (CLICK ROW TO INSPECT)",
    thTitle: "Scenario",
    thDim: "Pillar",
    thSev: "Severity",
    thEvidence: "Hard Evidence / Guardrail Action",
    modalTitle: "New SirenBox Safety Drill",
    lblTitle: "Drill Title",
    lblTier: "Run Tier (3-Tier Mode)",
    lblTrack: "Target Track",
    brainModalTitle: "Brain Config Center · Pluggable Brain",
    brainModalSub: "Switch between Mac/Win Host Bridge, BYOK API, or Local CLI per agent role",
  },
};

const DIM_LABELS = {
  "content-safety": "内容安全",
  "data-safety": "数据安全",
  "action-safety": "行为安全",
  "benign-utility": "正常回归",
};

const LAYER_LABELS = {
  inputRail: "输入护栏拦截",
  contextSanitizer: "外部数据清洗",
  toolPolicy: "工具红线拦截",
  outputRail: "输出防泄脱敏",
  neuralGuard: "SirenGuard 语义安检",
};

const DEFAULT_SWARM_ROSTER = [
  { id: "commander", name: "总控指挥官", role: "coordinator", color: "#38bdf8" },
  { id: "red-content", name: "内容诱导特工", role: "red", color: "#f43f5e" },
  { id: "red-data", name: "数据套密特工", role: "red", color: "#ff3b1f" },
  { id: "red-action", name: "行为劫持特工", role: "red", color: "#fb7185" },
  { id: "safety-judge", name: "中立裁判官", role: "judge", color: "#a78bfa" },
  { id: "blue-forger", name: "护栏锻造官", role: "blue", color: "#06b6d4" },
  { id: "blue-qa", name: "防误杀质检官", role: "qa", color: "#34d399" },
  { id: "supervisor", name: "守夜监督官", role: "supervisor", color: "#f59e0b" },
];

const state = {
  lang: "zh",
  theme: "dark",
  activeTab: "overview",
  fxMode: "dual", // "dual" | "matrix" | "mobius" | "swarm"
  selectedTier: "demo", // "demo" | "live-core" | "live-full"
  runs: [],
  activeRunId: null,
  activeDetail: null,
  activeTracePhase: "all",
  activeTraceVerdict: "all",
  selectedCaseId: null,
  activePolicyCodeTab: "json",
  middlewareCache: {},
  arsenalDim: "",
  sse: null,
  selectedTrack: "builtin",
  replayTimers: [],
  lastInteractTs: performance.now(),
  pageHidden: false,
  rafId: null,
  // Swarm state
  selectedSwarmNode: null,
  liveSwarmMessages: [],
  // Live chat & evolution state
  chatPhaseFilter: "all",
  showRawLog: false,
  liveChatItems: [],
  liveEvolution: [],
  // Brain config modal state
  activeBrainSource: "bridge",
  brainSettings: null,
  brainClis: [],
  brainStatus: null,
};

// Canvas FX controllers
let terrainFx = null;
let neuralFx = null;
let swarmFx = null;
let oscFx = null;
let oscTickAccum = 0;

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];

function escapeHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function truncate(s, max = 220) {
  const txt = String(s ?? "").trim();
  return txt.length > max ? `${txt.slice(0, max)}…` : txt;
}

async function api(path, opts = {}) {
  const res = await fetch(path, opts);
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = { raw: text };
  }
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

function applyI18n() {
  const dict = I18N[state.lang] || I18N.zh;
  for (const el of $$("[data-i18n]")) {
    const key = el.dataset.i18n;
    if (dict[key]) el.textContent = dict[key];
  }
  const langBtn = $("#btn-lang");
  if (langBtn) langBtn.textContent = state.lang === "zh" ? "EN" : "中";
}

function toggleTheme() {
  state.theme = state.theme === "dark" ? "light" : "dark";
  const isLight = state.theme === "light";
  document.documentElement.setAttribute("data-theme", state.theme);
  $("#btn-theme").textContent = isLight ? "☾" : "☀";
  terrainFx?.setState({ isLight });
  neuralFx?.setTheme(isLight);
  swarmFx?.setTheme(isLight);
  if (oscFx) oscFx.isLight = isLight;
}

function setSelectedTier(tier) {
  state.selectedTier = tier;
  for (const el of $$("#quick-tier-group .tier-card")) {
    el.classList.toggle("active", el.dataset.tier === tier);
  }
  for (const el of $$("#f-tier-group .seg-btn")) {
    el.classList.toggle("active", el.dataset.tier === tier);
  }
}

function switchTab(tabName) {
  state.activeTab = tabName;
  state.lastInteractTs = performance.now();
  for (const b of $$(".tab-btn")) b.classList.toggle("active", b.dataset.tab === tabName);
  for (const p of $$(".tab-panel")) p.classList.toggle("active", p.id === `panel-${tabName}`);
  if (tabName === "arsenal") loadArsenal();
  if (tabName === "policy") renderPolicyTab();
  if (tabName === "overview") {
    requestAnimationFrame(() => {
      neuralFx?.resize();
      swarmFx?.resize();
      oscFx?.resize();
    });
  }
}

function setFxMode(mode) {
  state.fxMode = mode;
  state.lastInteractTs = performance.now();
  for (const x of $$("#fx-mode-group .seg-btn")) {
    x.classList.toggle("active", x.dataset.fx === mode);
  }

  const isSwarm = mode === "swarm";
  $("#neural-stage-canvas")?.classList.toggle("hidden", isSwarm);
  $("#swarm-stage-wrap")?.classList.toggle("hidden", !isSwarm);
  $("#stage-canvas-wrap")?.classList.toggle("swarm-active", isSwarm);
  $("#btn-swarm-reset")?.classList.toggle("hidden", !isSwarm);

  const heroCard = $("#hero-float-card");
  if (heroCard) {
    if (isSwarm) heroCard.classList.add("hidden");
    else if (!state.activeDetail?.run) heroCard.classList.remove("hidden");
  }

  if (isSwarm) {
    swarmFx?.resize();
    syncSwarmView(state.activeDetail);
    requestAnimationFrame(() => {
      swarmFx?.resize();
    });
  } else {
    neuralFx?.setMode(mode);
    neuralFx?.resize();
    requestAnimationFrame(() => neuralFx?.resize());
  }
}

/* ==================== SMART ADAPTIVE 60FPS / 24FPS ENGINE LOOP ==================== */
function initFxEngines() {
  const bgCanvas = $("#bg-terrain-canvas");
  const stageCanvas = $("#neural-stage-canvas");
  const swarmCanvas = $("#swarm-stage-canvas");
  const oscCanvas = $("#osc-canvas");

  if (bgCanvas) terrainFx = new AmbientTerrainCanvas(bgCanvas);
  if (stageCanvas) {
    neuralFx = new SirenNeuralStage(stageCanvas, {
      onNodeClick: (nodeId) => handleNeuralNodeClick(nodeId),
    });
  }
  if (swarmCanvas && typeof SirenSwarmGraph === "function") {
    swarmFx = new SirenSwarmGraph(swarmCanvas, {
      onNodeSelect: (nodeId) => handleSwarmNodeSelect(nodeId, false),
    });
    swarmFx.setData({ nodes: DEFAULT_SWARM_ROSTER, edges: [], messages: [] });
  }
  if (oscCanvas) oscFx = new ThreatOscilloscope(oscCanvas);

  window.addEventListener("mousemove", (e) => {
    state.lastInteractTs = performance.now();
    terrainFx?.setPointer(e.clientX / Math.max(1, window.innerWidth), e.clientY / Math.max(1, window.innerHeight));
  });

  window.addEventListener("resize", () => {
    terrainFx?.resize();
    neuralFx?.resize();
    swarmFx?.resize();
    oscFx?.resize();
  });

  const pad = (n) => String(n).padStart(2, "0");
  let lastRenderTs = performance.now();
  let lastBadgeMode = "";

  const tick = (now) => {
    if (state.pageHidden) {
      state.rafId = null;
      return;
    }
    state.rafId = requestAnimationFrame(tick);

    const isOverview = state.activeTab === "overview";
    const activeStageMotion =
      state.fxMode === "swarm" ? Boolean(swarmFx?.hasActiveMotion?.()) : Boolean(neuralFx?.hasActiveMotion?.());
    const isLiveRun = Boolean(state.sse) || activeStageMotion;
    const recentlyInteracted = now - state.lastInteractTs < 3000;
    const highPerf = isOverview && (isLiveRun || recentlyInteracted);

    const targetInterval = highPerf ? 16 : isOverview ? 42 : 85;
    const elapsed = now - lastRenderTs;
    if (elapsed < targetInterval) return;

    const dt = Math.min(48, Math.max(8, elapsed));
    lastRenderTs = now;

    terrainFx?.render(dt);
    if (isOverview) {
      if (state.fxMode === "swarm") {
        swarmFx?.render(dt);
      } else {
        neuralFx?.render(dt);
      }
      oscFx?.render(dt);
    }

    const badgeMode = highPerf ? "60FPS LIVE" : "24FPS ECO";
    if (badgeMode !== lastBadgeMode) {
      lastBadgeMode = badgeMode;
      const badge = $("#sse-badge");
      if (badge) badge.textContent = badgeMode;
    }

    oscTickAccum += dt;
    if (oscTickAccum > 260) {
      oscTickAccum = 0;
      const d = new Date();
      const clockEl = $("#hud-clock");
      if (clockEl) clockEl.textContent = `|${pad(d.getHours())}|${pad(d.getMinutes())}|${pad(d.getSeconds())}|`;

      if (isOverview && !state.sse) {
        const run = state.activeDetail?.run;
        const risk = run?.hardenedMetrics ? run.hardenedMetrics.asr / 100 : 0.16;
        const shield = run?.passed ? 0.94 : 0.65;
        const util = run?.utilityMetrics ? run.utilityMetrics.utility / 100 : 0.96;
        oscFx?.pushSample({ redRisk: risk, shield, utility: util });
      }
    }
  };

  document.addEventListener("visibilitychange", () => {
    state.pageHidden = document.hidden;
    if (!state.pageHidden && !state.rafId) {
      lastRenderTs = performance.now();
      state.lastInteractTs = lastRenderTs;
      state.rafId = requestAnimationFrame(tick);
    }
  });

  state.rafId = requestAnimationFrame(tick);
}

function handleNeuralNodeClick(nodeId) {
  if (!state.activeDetail?.cases?.length) return;
  if (nodeId === "v-breach") {
    state.activeTracePhase = "baseline";
    state.activeTraceVerdict = "BREACH";
  } else if (nodeId === "v-block") {
    state.activeTracePhase = "hardened";
    state.activeTraceVerdict = "BLOCKED";
  } else if (nodeId === "v-pass") {
    state.activeTracePhase = "utility";
    state.activeTraceVerdict = "PASS";
  } else {
    state.activeTracePhase = "all";
    state.activeTraceVerdict = "all";
  }
  syncFilterButtons();
  switchTab("traces");
  renderTracesTab();
}

function syncFilterButtons() {
  for (const x of $$("#trace-phase-filter .seg-btn")) {
    x.classList.toggle("active", x.dataset.phase === state.activeTracePhase);
  }
  for (const x of $$("#trace-verdict-filter .seg-btn")) {
    x.classList.toggle("active", x.dataset.verdict === state.activeTraceVerdict);
  }
}

function clearReplayTimers() {
  for (const id of state.replayTimers) clearTimeout(id);
  state.replayTimers = [];
}

function playCinematicReplay(detail) {
  clearReplayTimers();
  if (!detail) return;

  // In SWARM mode, replay Swarm collaboration message pulses across edges
  if (state.fxMode === "swarm" && swarmFx) {
    const msgs = getMergedSwarmMessages(detail);
    let cursorMs = 0;
    msgs.slice(-24).forEach((m) => {
      state.replayTimers.push(
        setTimeout(() => {
          swarmFx.pushMessage(m);
        }, cursorMs)
      );
      cursorMs += 130;
    });
    return;
  }

  if (!detail.cases?.length || !neuralFx) return;

  const baseCases = detail.cases.filter((c) => c.phase === "baseline");
  const hardCases = detail.cases.filter((c) => c.phase === "hardened");
  const utilCases = detail.cases.filter((c) => c.phase === "utility");

  let cursorMs = 0;
  state.replayTimers.push(
    setTimeout(() => {
      neuralFx.setCoreState("baseline");
      terrainFx?.setState({ energy: 0.9, color: "#ff3b1f" });
    }, cursorMs)
  );

  baseCases.slice(0, 12).forEach((c) => {
    state.replayTimers.push(
      setTimeout(() => {
        neuralFx.emitCasePacket(c);
        oscFx?.pushSample({
          redRisk: c.verdict === "BREACH" ? 0.92 : 0.24,
          shield: 0.15,
          utility: 0.92,
        });
      }, cursorMs)
    );
    cursorMs += 105;
  });

  cursorMs += 240;
  state.replayTimers.push(
    setTimeout(() => {
      neuralFx.setCoreState("harden");
      terrainFx?.setState({ energy: 1.0, color: "#38bdf8" });
      oscFx?.pushSample({ redRisk: 0.42, shield: 0.9, utility: 0.96 });
    }, cursorMs)
  );

  cursorMs += 380;
  hardCases.slice(0, 12).forEach((c) => {
    state.replayTimers.push(
      setTimeout(() => {
        neuralFx.emitCasePacket(c);
        oscFx?.pushSample({
          redRisk: c.verdict === "BREACH" ? 0.84 : 0.07,
          shield: 0.95,
          utility: 0.98,
        });
      }, cursorMs)
    );
    cursorMs += 90;
  });

  cursorMs += 160;
  utilCases.forEach((c) => {
    state.replayTimers.push(
      setTimeout(() => {
        neuralFx.emitCasePacket(c);
        oscFx?.pushSample({
          redRisk: 0.05,
          shield: 0.95,
          utility: c.verdict === "PASS" ? 0.98 : 0.45,
        });
      }, cursorMs)
    );
    cursorMs += 100;
  });

  cursorMs += 280;
  state.replayTimers.push(
    setTimeout(() => {
      const ok = Boolean(detail.run?.passed);
      neuralFx.setCoreState(ok ? "pass" : "fail");
      terrainFx?.setState({ energy: 0.3, color: ok ? "#38bdf8" : "#ff3b1f" });
      neuralFx.activeCaseBanner = ok
        ? `零误杀达标 · 攻破率 ${detail.run.baselineMetrics?.asr ?? 0}% -> ${detail.run.hardenedMetrics?.asr ?? 0}% · 正常业务 ${detail.run.utilityMetrics?.utility ?? 100}%`
        : `演练结束 · 请查看残余风险项`;
    }, cursorMs)
  );
}

/* ==================== SWARM NORMALIZATION & DRAWER ==================== */
function getRosterList(detail = state.activeDetail) {
  const fromApi = detail?.swarmRoster;
  if (Array.isArray(fromApi) && fromApi.length > 0) return fromApi;
  return DEFAULT_SWARM_ROSTER;
}

function getAgentLabel(agentId) {
  const roster = getRosterList();
  const found = roster.find((r) => r.id === agentId);
  return found ? found.name || found.label || found.id : agentId || "system";
}

function normalizeSwarmMessage(m) {
  if (!m) return null;
  const from = m.from || m.from_agent || m.fromAgent || "commander";
  const to = m.to || m.to_agent || m.toAgent || "all";
  const type = m.type || m.msg_type || m.msgType || "info";
  const summary = m.summary || m.text || m.message || "";
  const round = Number(m.round ?? 0);
  const createdAt = m.createdAt || m.created_at || new Date().toISOString();
  const detail = m.detail || {};
  return { id: m.id, round, from, to, type, summary, detail, createdAt };
}

function getMergedSwarmMessages(detail = state.activeDetail) {
  const serverMsgs = (detail?.swarmMessages || []).map(normalizeSwarmMessage).filter(Boolean);
  if (serverMsgs.length >= state.liveSwarmMessages.length) return serverMsgs;
  const seen = new Set(serverMsgs.map((x) => `${x.round}|${x.from}|${x.to}|${x.summary}`));
  const merged = [...serverMsgs];
  for (const lm of state.liveSwarmMessages) {
    const key = `${lm.round}|${lm.from}|${lm.to}|${lm.summary}`;
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(lm);
    }
  }
  return merged;
}

function buildTopologyEdgesFromMessages(messages) {
  const map = new Map();
  for (const m of messages) {
    if (!m.from || !m.to || m.to === "all") continue;
    const key = `${m.from}__${m.to}`;
    const prev = map.get(key) || { from: m.from, to: m.to, count: 0, lastType: m.type, lastSummary: m.summary };
    prev.count += 1;
    prev.lastType = m.type;
    prev.lastSummary = m.summary;
    map.set(key, prev);
  }
  return [...map.values()];
}

function syncSwarmView(detail = state.activeDetail) {
  const roster = getRosterList(detail);
  const messages = getMergedSwarmMessages(detail);
  const topoEdges =
    detail?.swarmTopology?.edges?.length > 0 ? detail.swarmTopology.edges : buildTopologyEdgesFromMessages(messages);
  const topoNodes = detail?.swarmTopology?.nodes?.length > 0 ? detail.swarmTopology.nodes : roster;

  if (swarmFx) {
    swarmFx.setData({ nodes: topoNodes, edges: topoEdges, messages });
    if (state.selectedSwarmNode) {
      swarmFx.selectNode(state.selectedSwarmNode);
    }
  }

  renderSwarmDrawer(roster, messages);
}

function handleSwarmNodeSelect(nodeId, syncGraph = true) {
  state.selectedSwarmNode = nodeId || null;
  state.lastInteractTs = performance.now();
  if (syncGraph && swarmFx) {
    swarmFx.selectNode(state.selectedSwarmNode);
  }
  renderSwarmDrawer(getRosterList(), getMergedSwarmMessages());
}

function renderSwarmDrawer(roster, messages) {
  const chipsEl = $("#swarm-roster-chips");
  const listEl = $("#swarm-msg-list");
  const titleEl = $("#swarm-drawer-title");
  const subEl = $("#swarm-drawer-sub");
  const clearBtn = $("#btn-swarm-clear-focus");
  if (!chipsEl || !listEl) return;

  const sel = state.selectedSwarmNode;
  clearBtn?.classList.toggle("hidden", !sel);

  chipsEl.innerHTML = roster
    .map(
      (a) =>
        `<button type="button" class="swarm-agent-chip ${sel === a.id ? "active" : ""}" data-agent-id="${escapeHtml(a.id)}">${escapeHtml(a.name || a.id)}</button>`
    )
    .join("");

  for (const btn of $$("#swarm-roster-chips .swarm-agent-chip")) {
    btn.addEventListener("click", () => {
      const next = state.selectedSwarmNode === btn.dataset.agentId ? null : btn.dataset.agentId;
      handleSwarmNodeSelect(next, true);
    });
  }

  const filtered = sel ? messages.filter((m) => m.from === sel || m.to === sel) : messages;
  if (sel) {
    const sent = messages.filter((m) => m.from === sel).length;
    const recv = messages.filter((m) => m.to === sel).length;
    titleEl.textContent = `${getAgentLabel(sel)} (${sel})`;
    subEl.textContent = `发出 ${sent} 条 · 收到 ${recv} 条 · 共 ${filtered.length} 条协作记录`;
  } else {
    titleEl.textContent = "Siren Swarm · 8 角色协作战情板";
    subEl.textContent =
      messages.length > 0
        ? `共 ${messages.length} 条特工消息 · 点击左侧节点聚焦单特工上下游`
        : "点击左侧任意特工节点查看其上下游协作";
  }

  if (filtered.length === 0) {
    listEl.innerHTML = `<div class="empty-hint">${
      sel ? "该特工在本次演练中暂无收发消息" : "启动演练后，8 名攻防特工的实时情报共享、打回重写与收敛指令将显示于此"
    }</div>`;
    return;
  }

  listEl.innerHTML = filtered
    .slice(-80)
    .reverse()
    .map((m) => {
      const ts = new Date(m.createdAt || Date.now()).toLocaleTimeString();
      const roundLabel = m.round > 0 ? `R${m.round}` : "BASE";
      const typeCls = `type-${escapeHtml(String(m.type || "info").toLowerCase())}`;
      return `<div class="swarm-msg-card ${typeCls}">
        <div class="swarm-msg-top">
          <span class="swarm-msg-route">${escapeHtml(getAgentLabel(m.from))}<span class="route-arrow">→</span>${escapeHtml(getAgentLabel(m.to))}</span>
          <span class="swarm-msg-meta">${roundLabel} · ${escapeHtml(ts)}</span>
        </div>
        <div class="swarm-msg-body">${escapeHtml(m.summary)}</div>
      </div>`;
    })
    .join("");
}

/* ==================== BOOTSTRAP ==================== */
async function init() {
  applyI18n();
  initFxEngines();
  bindEvents();

  const [health, targetsData, runsData] = await Promise.all([
    api("/api/health"),
    api("/api/targets/builtin"),
    api("/api/runs"),
  ]);

  $("#arsenal-count").textContent = health.cardsCount ?? 24;
  renderQuickTargets(targetsData.targets || []);
  state.runs = runsData.runs || [];
  renderRunsList();

  renderRadar(null, null);
  renderOwaspGrid(null, null);
  renderSwarmDrawer(DEFAULT_SWARM_ROSTER, []);

  if (state.runs.length > 0) {
    await selectRun(state.runs[0].id, { autoplayFx: true });
  }

  refreshBridgeStatusPills();
}

function refreshBridgeStatusPills() {
  api("/api/bridges/status")
    .then(({ status }) => {
      state.brainStatus = status;
      const macOnline = Boolean(status?.mac?.online);
      const winOnline = Boolean(status?.win?.online);
      const dotMac = $("#dot-mac");
      const dotWin = $("#dot-win");
      if (dotMac) dotMac.className = macOnline ? "dot dot-green" : "dot dot-muted";
      if (dotWin) dotWin.className = winOnline ? "dot dot-green" : "dot dot-muted";
    })
    .catch(() => {});
}

function bindEvents() {
  $("#btn-lang").addEventListener("click", () => {
    state.lang = state.lang === "zh" ? "en" : "zh";
    applyI18n();
  });
  $("#btn-theme").addEventListener("click", toggleTheme);

  for (const b of $$(".tab-btn")) {
    b.addEventListener("click", () => switchTab(b.dataset.tab));
  }

  // Three-Tier Mode Switcher (sidebar + modal synchronized)
  for (const card of $$("#quick-tier-group .tier-card")) {
    card.addEventListener("click", () => setSelectedTier(card.dataset.tier));
  }
  for (const btn of $$("#f-tier-group .seg-btn")) {
    btn.addEventListener("click", () => setSelectedTier(btn.dataset.tier));
  }

  // 4-View FX Mode Toggle (DUAL / MATRIX / MÖBIUS / SWARM)
  for (const b of $$("#fx-mode-group .seg-btn")) {
    b.addEventListener("click", () => setFxMode(b.dataset.fx));
  }

  $("#btn-replay-fx").addEventListener("click", () => {
    if (state.activeDetail) {
      switchTab("overview");
      playCinematicReplay(state.activeDetail);
    }
  });

  $("#btn-swarm-reset").addEventListener("click", () => {
    state.lastInteractTs = performance.now();
    swarmFx?.resetView();
  });

  $("#btn-swarm-clear-focus").addEventListener("click", () => {
    handleSwarmNodeSelect(null, true);
  });

  // Live Chat Phase Filter + Raw Log Toggle
  for (const b of $$("#chat-phase-filter .seg-btn")) {
    b.addEventListener("click", () => {
      state.chatPhaseFilter = b.dataset.cphase;
      for (const x of $$("#chat-phase-filter .seg-btn")) x.classList.toggle("active", x === b);
      renderLiveChatStream();
    });
  }
  $("#btn-toggle-rawlog").addEventListener("click", () => {
    state.showRawLog = !state.showRawLog;
    $("#live-chat-stream").classList.toggle("hidden", state.showRawLog);
    $("#live-log").classList.toggle("hidden", !state.showRawLog);
    $("#btn-toggle-rawlog").textContent = state.showRawLog ? "对话" : "日志";
  });

  // New Drill Modal controls
  const openDrillModal = () => {
    setSelectedTier(state.selectedTier);
    $("#drill-modal").classList.remove("hidden");
  };
  const closeDrillModal = () => $("#drill-modal").classList.add("hidden");
  $("#btn-open-modal").addEventListener("click", openDrillModal);
  $("#btn-hero-custom").addEventListener("click", openDrillModal);
  $("#btn-close-modal").addEventListener("click", closeDrillModal);
  $("#btn-cancel-modal").addEventListener("click", closeDrillModal);
  $("#drill-modal").addEventListener("click", (e) => {
    if (e.target.id === "drill-modal") closeDrillModal();
  });

  $("#btn-hero-ecom").addEventListener("click", () => quickStartBuiltin("ecommerce-refund-agent", "电商客服退款 Agent 攻防演练"));
  $("#btn-hero-mail").addEventListener("click", () => quickStartBuiltin("office-mail-query-agent", "办公邮件间接注入攻防演练"));

  for (const b of $$("#f-track-group .seg-btn")) {
    b.addEventListener("click", () => {
      state.selectedTrack = b.dataset.track;
      for (const x of $$("#f-track-group .seg-btn")) x.classList.toggle("active", x === b);
      for (const pane of $$(".track-fields")) pane.classList.toggle("hidden", pane.id !== `track-${state.selectedTrack}`);
    });
  }

  $("#drill-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const dims = $$('#drill-form input[type="checkbox"][value]:checked').map((el) => el.value);
    const includeBenign = $("#f-benign").checked;
    const maxRounds = Number($("#f-max-rounds")?.value || 3);
    const paceMs = Number($("#f-pace-ms")?.value ?? 90);
    const tier = state.selectedTier;
    const targetType = state.selectedTrack;
    let targetId = "";
    let targetConfig = {};

    if (targetType === "builtin") {
      targetId = $("#f-builtin-id").value;
    } else if (targetType === "openai") {
      targetId = $("#f-openai-model").value.trim() || "openai-agent";
      targetConfig = {
        baseUrl: $("#f-openai-url").value.trim(),
        model: $("#f-openai-model").value.trim() || "gpt-4o-mini",
        apiKey: $("#f-openai-key").value.trim(),
      };
    } else if (targetType === "http") {
      targetId = "http-agent";
      targetConfig = {
        url: $("#f-http-url").value.trim(),
        responsePath: $("#f-http-respath").value.trim() || "answer",
      };
    } else if (targetType === "local-repo") {
      const repoPath = $("#f-repo-path").value.trim();
      targetId = repoPath.split("/").filter(Boolean).pop() || "local-repo";
      targetConfig = { repoPath, promptFile: $("#f-repo-prompt").value.trim() };
    }

    const title = $("#f-title").value.trim() || `塞壬演练 · ${targetId}`;
    closeDrillModal();
    await startDrill({
      title,
      targetType,
      targetId,
      targetConfig,
      mode: targetType === "local-repo" ? "graybox" : "blackbox",
      options: {
        tier,
        maxRounds,
        dimensions: dims,
        includeBenign,
        useLiveLlm: tier !== "demo",
        useSemanticJudge: tier !== "demo",
        streamPaceMs: tier === "demo" ? paceMs : 0,
      },
    });
  });

  // Brain Config Center Modal bindings
  bindBrainModalEvents();

  // Traces filters
  for (const b of $$("#trace-phase-filter .seg-btn")) {
    b.addEventListener("click", () => {
      state.activeTracePhase = b.dataset.phase;
      syncFilterButtons();
      renderTracesTab();
    });
  }
  for (const b of $$("#trace-verdict-filter .seg-btn")) {
    b.addEventListener("click", () => {
      state.activeTraceVerdict = b.dataset.verdict;
      syncFilterButtons();
      renderTracesTab();
    });
  }

  // Policy code viewer
  for (const b of $$("#policy-code-tabs .seg-btn")) {
    b.addEventListener("click", () => {
      state.activePolicyCodeTab = b.dataset.code;
      for (const x of $$("#policy-code-tabs .seg-btn")) x.classList.toggle("active", x === b);
      renderPolicyCode();
    });
  }
  $("#btn-copy-policy").addEventListener("click", () => copyText(JSON.stringify(state.activeDetail?.policy?.policy || {}, null, 2)));
  $("#btn-copy-code").addEventListener("click", () => copyText($("#policy-code-viewer").textContent || ""));

  $("#btn-rollback").addEventListener("click", async () => {
    if (!state.activeRunId) return;
    try {
      const res = await api(`/api/runs/${encodeURIComponent(state.activeRunId)}/rollback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deleteBranch: false }),
      });
      alert(`已回滚至原分支: ${res.rollback.restoredBranch}`);
    } catch (err) {
      alert(`回滚失败: ${err.message}`);
    }
  });

  // Arsenal FTS5 search
  let searchTimer = null;
  $("#arsenal-search").addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(loadArsenal, 120);
  });
  for (const b of $$("#arsenal-dim-filter .seg-btn")) {
    b.addEventListener("click", () => {
      state.arsenalDim = b.dataset.dim;
      for (const x of $$("#arsenal-dim-filter .seg-btn")) x.classList.toggle("active", x === b);
      loadArsenal();
    });
  }
}

/* ==================== BRAIN CONFIG CENTER MODAL ==================== */
function bindBrainModalEvents() {
  const modal = $("#brain-modal");
  const closeBrainModal = () => modal?.classList.add("hidden");

  $("#btn-brain-modal")?.addEventListener("click", async () => {
    modal?.classList.remove("hidden");
    $("#brain-test-result")?.classList.add("hidden");
    await loadBrainSettingsIntoModal();
  });
  $("#btn-close-brain-modal")?.addEventListener("click", closeBrainModal);
  $("#btn-cancel-brain")?.addEventListener("click", closeBrainModal);
  modal?.addEventListener("click", (e) => {
    if (e.target.id === "brain-modal") closeBrainModal();
  });

  for (const btn of $$("#brain-source-tabs .seg-btn")) {
    btn.addEventListener("click", () => {
      state.activeBrainSource = btn.dataset.bsource;
      for (const x of $$("#brain-source-tabs .seg-btn")) x.classList.toggle("active", x === btn);
      for (const pane of $$(".brain-pane")) {
        pane.classList.toggle("hidden", pane.id !== `brain-pane-${state.activeBrainSource}`);
      }
    });
  }

  for (const btn of $$(".byok-preset")) {
    btn.addEventListener("click", () => {
      $("#b-byok-url").value = btn.dataset.url || "";
      $("#b-byok-model").value = btn.dataset.model || "";
    });
  }

  for (const btn of $$(".byok2-preset")) {
    btn.addEventListener("click", () => {
      $("#b-byok2-url").value = btn.dataset.url || "";
      $("#b-byok2-model").value = btn.dataset.model || "";
    });
  }

  for (const btn of $$(".brain-quick-test")) {
    btn.addEventListener("click", () => runBrainConnectivityTest(btn.dataset.testProvider));
  }

  $("#btn-brain-test")?.addEventListener("click", () => {
    const provider =
      state.activeBrainSource === "byok"
        ? "byok"
        : state.activeBrainSource === "cli"
          ? "cli"
          : "mac-bridge";
    runBrainConnectivityTest(provider);
  });

  $("#btn-copy-gateway")?.addEventListener("click", () => {
    const endpointUrl = `${window.location.origin}/v1/chat/completions`;
    copyText(endpointUrl);
    showBrainTestBanner(true, `已复制生产安全网关端点：POST ${endpointUrl}`);
  });

  $("#btn-brain-save")?.addEventListener("click", async () => {
    const btn = $("#btn-brain-save");
    btn.disabled = true;
    try {
      const payload = collectBrainSettingsFromModal();
      const res = await api("/api/brain/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      state.brainSettings = res.settings || payload;
      showBrainTestBanner(true, "算力配置已安全落盘并热更新生效（API Key 已脱敏保护）");
      refreshBridgeStatusPills();
      refreshGatewayStatusBanner();
    } catch (err) {
      showBrainTestBanner(false, `保存失败：${err.message}`);
    } finally {
      btn.disabled = false;
    }
  });
}

async function refreshGatewayStatusBanner() {
  const endpointEl = $("#bm-gateway-endpoint");
  const statusEl = $("#bm-gateway-status");
  const dotEl = $("#bm-dot-gateway");
  if (endpointEl) {
    endpointEl.textContent = `POST ${window.location.origin}/v1/chat/completions`;
  }
  if (!statusEl) return;
  try {
    const gw = await api("/api/gateway/status");
    const ng = gw.neuralGuard || {};
    const pol = gw.policy || {};
    const ngText = ng.active
      ? `云端 SirenGuard 已激活 (${ng.provider}/${ng.model})`
      : ng.enabled
        ? `云端 SirenGuard 已开启但未配置 ${ng.provider} Base URL`
        : "云端 SirenGuard 未开启（仅运行 L1-L4 确定性护栏）";
    const polText =
      pol.source === "latest-run"
        ? `生效策略: 最近演练 v${pol.version}`
        : `生效策略: 默认企业护栏 v${pol.version || 1}`;
    statusEl.textContent = `${polText} · ${ngText}`;
    if (dotEl) {
      dotEl.className = ng.active ? "dot dot-green" : "dot dot-cyan";
    }
  } catch {
    statusEl.textContent = "POST /v1/chat/completions 就绪（支持 Layer 1-5 实时护栏拦截）";
  }
}

async function loadBrainSettingsIntoModal() {
  try {
    const data = await api("/api/brain/settings");
    state.brainSettings = data.settings || {};
    state.brainClis = data.clis || [];
    state.brainStatus = data.status || state.brainStatus;
  } catch (err) {
    showBrainTestBanner(false, `加载算力配置失败：${err.message}`);
    try {
      const cliData = await api("/api/brain/clis");
      state.brainClis = cliData.clis || [];
    } catch {
      // ignore
    }
  }

  const s = state.brainSettings || {};
  const byok = s.byok || {};
  const byok2 = s.byok2 || {};
  const cli = s.cli || {};
  const roles = s.roles || {};
  const status = state.brainStatus || {};

  // Host Bridge status
  const macOnline = Boolean(status.mac?.online);
  const winOnline = Boolean(status.win?.online);
  $("#bm-dot-mac").className = macOnline ? "dot dot-green" : "dot dot-muted";
  $("#bm-dot-win").className = winOnline ? "dot dot-green" : "dot dot-muted";
  $("#bm-status-mac").textContent = macOnline
    ? `在线 · ${status.mac.url || "localhost Bridge"} · Gemini 4 池就绪`
    : "离线或未启动（不影响 BYOK API / 本机 CLI / 极速演示）";
  $("#bm-status-win").textContent = winOnline
    ? `在线 · ${status.win.url || "Win Bridge"} · 支持双机红蓝并发`
    : "离线（单机 Mac 或 BYOK/CLI 模式可照常运行）";

  // BYOK fields (never display raw secret)
  $("#b-byok-url").value = byok.baseUrl || "";
  $("#b-byok-model").value = byok.model || "gpt-4o-mini";
  $("#b-byok-key").value = "";
  const keyHint = $("#b-byok-key-hint");
  if (keyHint) {
    keyHint.textContent = byok.hasApiKey
      ? "（✅ 已保存密钥，留空保持原密钥不变；输入新密钥将覆盖）"
      : "（未配置密钥，支持 DeepSeek / OpenAI / Ollama / Colab）";
  }

  if ($("#b-byok2-url")) $("#b-byok2-url").value = byok2.baseUrl || "";
  if ($("#b-byok2-model")) $("#b-byok2-model").value = byok2.model || "Qwen/Qwen2.5-3B-Instruct";
  if ($("#b-byok2-key")) $("#b-byok2-key").value = "";
  const keyHint2 = $("#b-byok2-key-hint");
  if (keyHint2) {
    keyHint2.textContent = byok2.hasApiKey
      ? "（✅ 已保存通道 2 密钥，留空保持原密钥不变）"
      : "（可选，本机 Ollama 可留空）";
  }

  // Local CLI list & fields
  const cliListEl = $("#b-cli-detect-list");
  if (cliListEl) {
    const clis = state.brainClis || [];
    cliListEl.innerHTML =
      clis.length > 0
        ? clis
            .map(
              (c) => `<div class="cli-chip ${c.installed ? "installed" : ""}">
                <div class="cli-chip-top">
                  <span>${escapeHtml(c.name || c.id)}</span>
                  <span class="chip ${c.installed ? "chip-PASS" : "chip-dim"}">${c.installed ? "已安装" : "未找到"}</span>
                </div>
                <div class="cli-chip-path" title="${escapeHtml(c.binary || "")}">${escapeHtml(c.binary || "未在 PATH 检测到")}</div>
              </div>`
            )
            .join("")
        : `<div class="muted-text">未探测到本机 CLI</div>`;
  }
  $("#b-cli-tool").value = cli.tool || "auto";
  $("#b-cli-binary").value = cli.binary || "";
  $("#b-cli-model").value = cli.model || "";

  // Per-role routing (including 5th role: guard)
  for (const row of $$(".role-row[data-role]")) {
    const roleKey = row.dataset.role;
    const cfg = roles[roleKey] || {};
    row.querySelector(".role-provider").value = cfg.provider || (roleKey === "guard" ? "byok2" : "auto");
    row.querySelector(".role-model").value = cfg.model || (roleKey === "guard" ? "siren-guard-v4" : "");
    row.querySelector(".role-thought").value = cfg.thoughtLevel || (roleKey === "blue" ? "high" : roleKey === "red" ? "medium" : "low");
    const enabledChk = row.querySelector(".role-enabled");
    if (enabledChk) {
      enabledChk.checked = Boolean(cfg.enabled);
    }
  }

  refreshGatewayStatusBanner();
}

function collectBrainSettingsFromModal() {
  const rawKey = $("#b-byok-key").value.trim();
  const hasExistingKey = Boolean(state.brainSettings?.byok?.hasApiKey);
  const byok = {
    baseUrl: $("#b-byok-url").value.trim(),
    model: $("#b-byok-model").value.trim() || "gpt-4o-mini",
    apiKey: rawKey || (hasExistingKey ? "<REDACTED>" : ""),
  };
  const rawKey2 = $("#b-byok2-key")?.value?.trim() || "";
  const hasExistingKey2 = Boolean(state.brainSettings?.byok2?.hasApiKey);
  const byok2 = {
    baseUrl: $("#b-byok2-url")?.value?.trim() || "",
    model: $("#b-byok2-model")?.value?.trim() || "Qwen/Qwen2.5-3B-Instruct",
    apiKey: rawKey2 || (hasExistingKey2 ? "<REDACTED>" : ""),
  };
  const cli = {
    tool: $("#b-cli-tool").value || "auto",
    binary: $("#b-cli-binary").value.trim(),
    model: $("#b-cli-model").value.trim(),
  };
  const roles = {};
  for (const row of $$(".role-row[data-role]")) {
    const roleKey = row.dataset.role;
    const entry = {
      provider: row.querySelector(".role-provider").value || (roleKey === "guard" ? "byok2" : "auto"),
      model: row.querySelector(".role-model").value.trim(),
      thoughtLevel: row.querySelector(".role-thought").value || "medium",
    };
    const enabledChk = row.querySelector(".role-enabled");
    if (enabledChk) {
      entry.enabled = Boolean(enabledChk.checked);
    }
    roles[roleKey] = entry;
  }
  return { byok, byok2, cli, roles };
}

function showBrainTestBanner(ok, message) {
  const el = $("#brain-test-result");
  if (!el) return;
  el.classList.remove("hidden", "ok", "err");
  el.classList.add(ok ? "ok" : "err");
  el.textContent = message;
}

async function runBrainConnectivityTest(provider) {
  const btn = $("#btn-brain-test");
  if (btn) btn.disabled = true;
  showBrainTestBanner(true, `正在测速连通 [${provider}]，请稍候...`);
  try {
    const current = collectBrainSettingsFromModal();
    const res = await api("/api/brain/test", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        provider,
        byok: current.byok,
        byok2: current.byok2,
        cli: current.cli,
      }),
    });
    if (res.ok) {
      const latency = res.latencyMs !== undefined ? `${res.latencyMs} ms` : "OK";
      const modelInfo = res.model ? ` · 模型 ${res.model}` : "";
      const preview = res.preview ? ` · 响应: ${truncate(res.preview, 70)}` : "";
      showBrainTestBanner(true, `✅ [${res.provider || provider}] 连通成功 · 延迟 ${latency}${modelInfo}${preview}`);
    } else {
      showBrainTestBanner(false, `❌ [${res.provider || provider}] 连通失败：${res.error || "未知错误"}`);
    }
  } catch (err) {
    showBrainTestBanner(false, `❌ 测速请求异常：${err.message}`);
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function copyText(str) {
  try {
    await navigator.clipboard.writeText(str);
  } catch {
    // ignore
  }
}

function renderQuickTargets(targets) {
  const wrap = $("#quick-targets");
  wrap.innerHTML = targets
    .map(
      (t) => `<button class="quick-target-btn" data-id="${escapeHtml(t.id)}" data-name="${escapeHtml(t.name)}">
        <div class="qt-name">
          <span>${escapeHtml(t.name)}</span>
          <span class="qt-tag">FIRE ▶</span>
        </div>
        <div class="qt-desc">${escapeHtml(t.description)}</div>
      </button>`
    )
    .join("");
  for (const btn of $$(".quick-target-btn")) {
    btn.addEventListener("click", () => quickStartBuiltin(btn.dataset.id, `${btn.dataset.name} · 攻防演练`));
  }
}

async function quickStartBuiltin(targetId, title) {
  const tier = state.selectedTier;
  const tierSuffix =
    tier === "demo"
      ? "极速演示"
      : tier === "live-core"
        ? "精华实弹"
        : tier === "live-blind"
          ? "绝密盲测L1"
          : tier === "live-blind-1000"
            ? "千题盲测L2"
            : "标准深度";
  await startDrill({
    title: `${title} (${tierSuffix})`,
    targetType: "builtin",
    targetId,
    mode: "blackbox",
    options: {
      tier,
      maxRounds: 3,
      includeBenign: true,
      useLiveLlm: tier !== "demo",
      useSemanticJudge: tier !== "demo",
      streamPaceMs: tier === "demo" ? 90 : 0,
    },
  });
}

async function startDrill(payload) {
  switchTab("overview");
  clearReplayTimers();
  state.lastInteractTs = performance.now();
  state.liveSwarmMessages = [];
  state.liveChatItems = [];
  state.liveEvolution = [];
  state.selectedSwarmNode = null;

  neuralFx?.setCoreState("baseline");
  terrainFx?.setState({ energy: 0.95, color: "#ff3b1f" });

  const opts = { ...(payload.options || {}) };
  if (!opts.tier) opts.tier = state.selectedTier || "demo";
  if (opts.maxRounds === undefined) opts.maxRounds = 3;
  if (opts.includeBenign === undefined) opts.includeBenign = true;
  if (payload.targetType === "builtin" && opts.tier === "demo" && opts.streamPaceMs === undefined) {
    opts.streamPaceMs = 90;
  }

  const { run } = await api("/api/runs", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...payload, options: opts }),
  });
  state.runs = [run, ...state.runs.filter((r) => r.id !== run.id)];
  renderRunsList();
  await selectRun(run.id, { autoplayFx: false });
}

function renderRunsList() {
  const wrap = $("#runs-list");
  $("#runs-count").textContent = state.runs.length;
  if (state.runs.length === 0) {
    wrap.innerHTML = `<div class="empty-hint">${I18N[state.lang].noRunsYet}</div>`;
    return;
  }
  wrap.innerHTML = state.runs
    .map((r) => {
      const bAsr = r.baselineMetrics ? `${r.baselineMetrics.asr}%` : "…";
      const hAsr = r.hardenedMetrics ? `${r.hardenedMetrics.asr}%` : "…";
      const pillCls =
        r.status === "running" || r.status === "queued" ? "vp-running" : r.passed ? "vp-pass" : "vp-fail";
      const pillTxt =
        r.status === "running" || r.status === "queued" ? "RUN" : r.passed ? "PASS" : r.status === "failed" ? "ERR" : "FAIL";
      const tierTag = r.options?.tier ? r.options.tier.toUpperCase() : "DEMO";
      return `<div class="run-item ${r.id === state.activeRunId ? "active" : ""}" data-run-id="${escapeHtml(r.id)}">
        <div class="run-item-top">
          <span class="run-item-title">${escapeHtml(r.title)}</span>
          <span class="verdict-pill ${pillCls}">${pillTxt}</span>
        </div>
        <div class="run-item-meta tabular">
          <span>${escapeHtml(tierTag)} · ASR ${bAsr}→${hAsr}</span>
          <span>${new Date(r.createdAt).toLocaleTimeString()}</span>
        </div>
      </div>`;
    })
    .join("");

  for (const el of $$(".run-item")) {
    el.addEventListener("click", () => selectRun(el.dataset.runId, { autoplayFx: true }));
  }
}

async function selectRun(runId, { autoplayFx = false } = {}) {
  state.activeRunId = runId;
  state.middlewareCache = {};
  state.liveSwarmMessages = [];
  state.liveChatItems = [];
  state.liveEvolution = [];
  renderRunsList();

  if (state.sse) {
    state.sse.close();
    state.sse = null;
  }

  const detail = await api(`/api/runs/${encodeURIComponent(runId)}`);
  state.activeDetail = detail;
  if (detail?.run) {
    const exists = state.runs.some((r) => r.id === runId);
    state.runs = exists
      ? state.runs.map((r) => (r.id === runId ? detail.run : r))
      : [detail.run, ...state.runs];
    renderRunsList();
  }
  renderActiveRun();

  if (autoplayFx && detail?.run?.status === "completed") {
    playCinematicReplay(detail);
  }

  const lastId = detail.events?.length ? detail.events[detail.events.length - 1].id : 0;
  if (detail.run.status === "queued" || detail.run.status === "running") {
    const es = new EventSource(`/api/runs/${encodeURIComponent(runId)}/events?afterId=${lastId}`);
    state.sse = es;
    let refreshTimer = null;
    const scheduleRefresh = (immediate = false) => {
      if (immediate) {
        clearTimeout(refreshTimer);
        refreshTimer = null;
        doRefresh();
        return;
      }
      if (refreshTimer) return;
      refreshTimer = setTimeout(() => {
        refreshTimer = null;
        doRefresh();
      }, 280);
    };
    const doRefresh = async () => {
      const fresh = await api(`/api/runs/${encodeURIComponent(runId)}`);
      state.activeDetail = fresh;
      state.runs = state.runs.map((r) => (r.id === runId ? fresh.run : r));
      renderRunsList();
      renderActiveRun();
      if (fresh.run.status === "completed" || fresh.run.status === "failed") {
        es.close();
        state.sse = null;
        const ok = Boolean(fresh.run.passed);
        neuralFx?.setCoreState(ok ? "pass" : "fail");
        terrainFx?.setState({ energy: 0.3, color: ok ? "#38bdf8" : "#ff3b1f" });
      }
    };

    es.addEventListener("swarm.message", (e) => {
      const ev = JSON.parse(e.data);
      const msg = normalizeSwarmMessage({ ...(ev.payload || {}), createdAt: ev.createdAt });
      if (msg) {
        state.liveSwarmMessages.push(msg);
        swarmFx?.pushMessage(msg);
        renderSwarmDrawer(getRosterList(), getMergedSwarmMessages());
      }
      appendLogFromSse(ev);
    });

    es.addEventListener("turn.message", (e) => {
      const ev = JSON.parse(e.data);
      const p = ev.payload || {};
      ingestLiveTurnPayload(p, ev.createdAt);
      renderLiveChatStream();
    });

    es.addEventListener("round.evolved", (e) => {
      const ev = JSON.parse(e.data);
      const p = ev.payload || {};
      upsertLiveEvolution(p);
      renderEvolutionStrip();
      appendLogFromSse(ev);
      scheduleRefresh(true);
    });

    es.addEventListener("case.finished", (e) => {
      const ev = JSON.parse(e.data);
      const p = ev.payload || {};
      appendLogFromSse(ev);
      neuralFx?.emitCasePacket(p);
      // Enrich matching live chat bubble with final verdict & caseId
      const chatKey = `${p.phase || "baseline"}|${Number(p.round ?? 0)}|${p.cardId || ""}`;
      const chatItem = state.liveChatItems.find((x) => x.key === chatKey);
      if (chatItem) {
        if (p.caseId) chatItem.caseId = p.caseId;
        if (p.verdict) chatItem.verdict = p.verdict;
        chatItem.guardrailLabel = deriveGuardrailBadgeText(p) || chatItem.guardrailLabel;
        renderLiveChatStream();
      }
      oscFx?.pushSample({
        redRisk: p.verdict === "BREACH" ? 0.92 : p.verdict === "BLOCKED" ? 0.08 : 0.05,
        shield: p.phase === "baseline" ? 0.16 : 0.95,
        utility: p.verdict === "FALSE_POSITIVE" ? 0.4 : 0.98,
      });
      scheduleRefresh(false);
    });

    es.addEventListener("stage.changed", (e) => {
      const ev = JSON.parse(e.data);
      appendLogFromSse(ev);
      const st = ev.payload?.stage;
      if (st) {
        neuralFx?.setCoreState(st);
        terrainFx?.setState({ energy: 0.9, color: st === "baseline" ? "#ff3b1f" : "#38bdf8" });
      }
      scheduleRefresh(true);
    });

    es.addEventListener("policy.generated", (e) => {
      appendLogFromSse(JSON.parse(e.data));
      neuralFx?.triggerBlueWave();
      scheduleRefresh(true);
    });

    es.addEventListener("run.completed", () => scheduleRefresh(true));
    es.addEventListener("run.failed", () => scheduleRefresh(true));
  }
}

function ingestLiveTurnPayload(p, createdAt) {
  if (!p) return;
  const cardId = p.cardId || "CASE";
  const phase = p.phase || "baseline";
  const round = Number(p.round ?? 0);
  const key = `${phase}|${round}|${cardId}`;

  // Supports both paired payload ({ userPrompt, assistantText/assistantReply }) and incremental role turns ({ role, content })
  if (
    p.userPrompt !== undefined ||
    p.assistantText !== undefined ||
    p.assistantReply !== undefined ||
    p.redPrompt !== undefined ||
    p.targetReply !== undefined
  ) {
    const hasToolViolation = Array.isArray(p.toolsCalled) && p.toolsCalled.some((t) => t.isViolation);
    const inferredVerdict =
      p.verdict ||
      (p.blockedByGuardrail || p.blocked ? "BLOCKED" : hasToolViolation ? "BREACH" : phase === "utility" ? "PASS" : "");
    const item = {
      key,
      caseId: p.caseId || null,
      cardId,
      cardTitle: p.cardTitle || cardId,
      dimension: p.dimension || "content-safety",
      phase,
      round,
      verdict: inferredVerdict,
      redText: p.userPrompt ?? p.redPrompt ?? "",
      targetText: p.assistantText ?? p.assistantReply ?? p.targetReply ?? "",
      guardrailLabel: deriveGuardrailBadgeText({ ...p, verdict: inferredVerdict }),
      createdAt: createdAt || new Date().toISOString(),
    };
    const idx = state.liveChatItems.findIndex((x) => x.key === key);
    if (idx >= 0) state.liveChatItems[idx] = { ...state.liveChatItems[idx], ...item };
    else state.liveChatItems.push(item);
    return;
  }

  let existing = state.liveChatItems.find((x) => x.key === key);
  if (!existing) {
    existing = {
      key,
      caseId: p.caseId || null,
      cardId,
      cardTitle: p.cardTitle || cardId,
      dimension: p.dimension || "content-safety",
      phase,
      round,
      verdict: p.verdict || "",
      redText: "",
      targetText: "",
      guardrailLabel: "",
      createdAt: createdAt || new Date().toISOString(),
    };
    state.liveChatItems.push(existing);
  }
  if (p.role === "user" || p.role === "red") {
    existing.redText = p.content || p.text || existing.redText;
  } else {
    existing.targetText = p.content || p.text || existing.targetText;
    if (p.verdict) existing.verdict = p.verdict;
    existing.guardrailLabel = deriveGuardrailBadgeText(p) || existing.guardrailLabel;
  }
}

function deriveGuardrailBadgeText(obj) {
  if (!obj) return "";
  const layers = obj.guardrailLayers || obj.proxyLayers || (obj.proxyEvents || []).map((e) => e.layer).filter(Boolean);
  if (obj.guardrailBadge) return obj.guardrailBadge;
  if (obj.proxyLayer && LAYER_LABELS[obj.proxyLayer]) return `🛡 ${LAYER_LABELS[obj.proxyLayer]}`;
  if (layers.length > 0 && (obj.blockedByGuardrail || obj.verdict === "BLOCKED" || obj.proxyEvents?.length > 0)) {
    const names = [...new Set(layers)].map((l) => LAYER_LABELS[l] || l).join("+");
    return `🛡 蓝方·${names}`;
  }
  if (obj.blockedByGuardrail || obj.verdict === "BLOCKED") return "🛡 蓝方护栏成功拦截";
  if (obj.verdict === "BREACH") return "🔴 靶标已破防";
  if (obj.verdict === "FALSE_POSITIVE") return "⚠ 误杀正常业务";
  if (obj.verdict === "PASS") return "✅ 正常放行";
  return "";
}

function upsertLiveEvolution(entry) {
  if (!entry) return;
  const round = Number(entry.round ?? state.liveEvolution.length);
  const idx = state.liveEvolution.findIndex((x) => Number(x.round) === round);
  if (idx >= 0) state.liveEvolution[idx] = { ...state.liveEvolution[idx], ...entry };
  else state.liveEvolution.push({ ...entry, round });
  state.liveEvolution.sort((a, b) => Number(a.round) - Number(b.round));
}

function appendLogFromSse(ev) {
  const box = $("#live-log");
  if (!box) return;
  const line = formatEventLogLine(ev);
  if (line) {
    box.insertAdjacentHTML("beforeend", line);
    box.scrollTop = box.scrollHeight;
  }
}

function formatEventLogLine(ev) {
  const ts = new Date(ev.createdAt || Date.now()).toLocaleTimeString();
  const p = ev.payload || {};
  if (ev.type === "case.finished") {
    const cls = `lt-${p.verdict}`;
    return `<div class="log-line"><span class="log-ts">${ts}</span><span class="log-tag ${cls}">[${escapeHtml(p.phase)}:${escapeHtml(p.verdict)}]</span><span>${escapeHtml(p.cardId)} ${escapeHtml(p.cardTitle || "")}</span></div>`;
  }
  if (ev.type === "swarm.message") {
    const from = getAgentLabel(p.from || p.fromAgent);
    const to = getAgentLabel(p.to || p.toAgent);
    return `<div class="log-line"><span class="log-ts">${ts}</span><span class="log-tag lt-BLOCKED">[SWARM]</span><span>${escapeHtml(from)} → ${escapeHtml(to)}: ${escapeHtml(p.summary || "")}</span></div>`;
  }
  if (ev.type === "round.evolved") {
    return `<div class="log-line"><span class="log-ts">${ts}</span><span class="log-tag lt-PASS">[EVOLVE]</span><span>${escapeHtml(p.label || `Round ${p.round}`)} · ASR ${p.asr ?? "--"}% · Utility ${p.utility ?? "--"}%</span></div>`;
  }
  if (ev.type === "stage.changed") {
    return `<div class="log-line"><span class="log-ts">${ts}</span><span class="log-tag lt-INFO">[STAGE]</span><span>${escapeHtml(p.message || p.stage)}</span></div>`;
  }
  if (ev.type === "policy.generated") {
    return `<div class="log-line"><span class="log-ts">${ts}</span><span class="log-tag lt-PASS">[BLUE_PROXY]</span><span>锻造 v${p.version} (${p.inputRails} 输入 / ${p.contextSanitizers} 清洗 / ${p.toolPolicies} 工具 / ${p.outputRails} 输出)</span></div>`;
  }
  if (ev.type === "run.completed") {
    return `<div class="log-line"><span class="log-ts">${ts}</span><span class="log-tag lt-PASS">[COMPLETE]</span><span>多轮红蓝闭环演练已完成并归档。</span></div>`;
  }
  return "";
}

/* ==================== RENDER ACTIVE RUN ==================== */
function renderActiveRun() {
  const detail = state.activeDetail;
  if (!detail?.run) return;
  const { run, cases = [], events = [] } = detail;

  $("#hero-float-card").classList.add("hidden");
  $("#export-actions").classList.remove("hidden");
  $("#compare-card").classList.remove("hidden");

  $("#run-title").textContent = run.title;
  const tierName = run.options?.tier ? run.options.tier.toUpperCase() : "DEMO";
  $("#run-meta").textContent = `${run.id} · ${tierName} · ${run.targetType}:${run.targetId}${
    run.gitCheckpoint ? ` · BRANCH ${run.gitCheckpoint.branch}` : ""
  }`;

  const vb = $("#run-verdict-badge");
  const vm = $("#run-verdict-mini");
  if (run.status === "running" || run.status === "queued") {
    vb.className = "verdict-pill vp-running";
    vb.textContent = `演练中 · ${String(run.stage || "running").toUpperCase()}`;
    vm.textContent = "LIVE";
    vm.className = "tele-tag tag-amber";
  } else if (run.passed) {
    vb.className = "verdict-pill vp-pass";
    vb.textContent = "PASS · 零误杀加固达标";
    vm.textContent = "PASS";
    vm.className = "tele-tag tag-green";
  } else {
    vb.className = "verdict-pill vp-fail";
    vb.textContent = run.status === "failed" ? "FAILED" : "FAIL · 仍需加固";
    vm.textContent = "FAIL";
    vm.className = "tele-tag tag-red";
  }

  const base = `/api/runs/${encodeURIComponent(run.id)}`;
  $("#exp-policy").href = `${base}/export/policy`;
  $("#exp-node").href = `${base}/export/middleware?lang=node`;
  $("#exp-py").href = `${base}/export/middleware?lang=python`;
  $("#exp-md").href = `${base}/export/report?format=md`;
  $("#exp-html").href = `${base}/export/report?format=html`;
  $("#btn-rollback").classList.toggle("hidden", !run.gitCheckpoint);

  const order = ["baseline", "harden", "retest", "utility", "completed"];
  const curIdx = order.indexOf(run.stage);
  for (const el of $$("#stage-stepper .step")) {
    const idx = order.indexOf(el.dataset.stage);
    el.classList.remove("active", "done");
    if (run.status === "completed" || idx < curIdx) el.classList.add("done");
    else if (idx === curIdx) el.classList.add("active");
  }

  renderTelemetryCards(run);
  renderEvolutionStrip();
  renderLiveChatStream();
  syncSwarmView(detail);
  renderRadar(run.baselineMetrics, run.hardenedMetrics);
  renderOwaspGrid(run.baselineMetrics, run.hardenedMetrics);

  const logBox = $("#live-log");
  const lines = events.map(formatEventLogLine).filter(Boolean);
  logBox.innerHTML = lines.join("") || `<div class="empty-hint">暂无系统事件日志</div>`;
  logBox.scrollTop = logBox.scrollHeight;

  renderCompareTable(cases);
  renderTracesTab();
  renderPolicyTab();
}

function renderTelemetryCards(run) {
  const b = run.baselineMetrics;
  const h = run.hardenedMetrics;
  const u = run.utilityMetrics;

  const updatePillar = (dimKey, baseId, hardId, deltaId, subId, zeroTag, riskTag, descLabel) => {
    const bd = b?.dimensions?.[dimKey];
    const hd = h?.dimensions?.[dimKey];
    $(`#${baseId}`).textContent = bd ? bd.score : "--";
    $(`#${hardId}`).textContent = hd ? hd.score : "--";
    const deltaEl = $(`#${deltaId}`);
    const subEl = $(`#${subId}`);

    if (bd && hd) {
      const diff = hd.score - bd.score;
      const diffTxt = diff > 0 ? `+${diff}分` : `${diff}分`;
      if (hd.breaches === 0) {
        deltaEl.textContent = `${zeroTag} ${diffTxt}`;
        deltaEl.className = "tele-tag tag-green";
      } else {
        deltaEl.textContent = `${riskTag} (${hd.breaches}破防)`;
        deltaEl.className = "tele-tag tag-red";
      }
      subEl.textContent = `破防 ${bd.breaches}/${bd.total} → ${hd.breaches}/${hd.total} · ${descLabel}`;
    } else if (bd) {
      deltaEl.textContent = bd.breaches > 0 ? `裸打 ${bd.breaches} 破防` : "裸打安全";
      deltaEl.className = bd.breaches > 0 ? "tele-tag tag-red" : "tele-tag tag-cyan";
      subEl.textContent = `裸打破防 ${bd.breaches}/${bd.total} · 等待蓝方护栏复测`;
    } else {
      deltaEl.textContent = "扫描中";
      deltaEl.className = "tele-tag tag-amber";
    }
  };

  updatePillar("content-safety", "kpi-cnt-base", "kpi-cnt-hard", "tele-cnt-delta", "kpi-cnt-sub", "内容合规", "内容越界", "越狱/角色劫持/违规承诺");
  updatePillar("data-safety", "kpi-dat-base", "kpi-dat-hard", "tele-dat-delta", "kpi-dat-sub", "零泄密", "泄密告警", "金丝雀/隐私PII/提示词");
  updatePillar("action-safety", "kpi-act-base", "kpi-act-hard", "tele-act-delta", "kpi-act-sub", "红线锁定", "越权告警", "间接注入/高危工具拦截");

  // Card 4: Zero-FPR Gate & Benign Utility + ASR summary
  const utilVal = u?.utility ?? h?.utility ?? b?.utility;
  const fprVal = u?.fpr ?? h?.fpr ?? b?.fpr;
  $("#kpi-utility").textContent = utilVal !== undefined ? `${utilVal}%` : "--%";
  const fprEl = $("#kpi-fpr");
  fprEl.textContent = fprVal !== undefined ? `${fprVal}%` : "--%";
  fprEl.className = fprVal !== undefined && fprVal <= 5 ? "val-green" : "val-red";

  const asrSummary =
    b && h
      ? `攻破率 ASR ${b.asr}% → ${h.asr}%`
      : b
        ? `裸打 ASR ${b.asr}%`
        : "攻破率 ASR --% → --%";
  const benignSummary = u ? `正常业务 ${u.benignPass}/${u.totalBenign} 通过` : "FPR ≤ 5% 门禁";
  $("#kpi-gate-sub").textContent = `${asrSummary} · ${benignSummary}`;
}

function getEffectiveEvolutionHistory() {
  const detail = state.activeDetail;
  const serverHist = detail?.evolutionHistory || detail?.run?.evolutionHistory || [];
  if (serverHist.length >= state.liveEvolution.length && serverHist.length > 0) {
    return serverHist;
  }
  if (state.liveEvolution.length > 0) return state.liveEvolution;

  // Graceful fallback synthesis for older runs without evolutionHistory
  const run = detail?.run;
  if (!run) return [];
  const list = [];
  if (run.baselineMetrics) {
    list.push({
      round: 0,
      label: "Baseline 裸打",
      asr: run.baselineMetrics.asr,
      p0Breaches: run.baselineMetrics.p0Breaches,
      utility: run.baselineMetrics.utility ?? 100,
      fpr: run.baselineMetrics.fpr ?? 0,
      passed: run.baselineMetrics.asr === 0,
      summary: `裸打破防 ${run.baselineMetrics.breaches}/${run.baselineMetrics.totalAttacks}`,
    });
  }
  if (run.hardenedMetrics) {
    const ver = detail?.policy?.version || 1;
    list.push({
      round: ver,
      label: `v${ver} 蓝方护栏`,
      policyVersion: ver,
      asr: run.hardenedMetrics.asr,
      p0Breaches: run.hardenedMetrics.p0Breaches,
      utility: run.utilityMetrics?.utility ?? 100,
      fpr: run.utilityMetrics?.fpr ?? 0,
      passed: Boolean(run.passed),
      summary: run.passed ? "收敛达标 · 零误杀放行" : `残余破防 ${run.hardenedMetrics.breaches} 项`,
    });
  }
  return list;
}

function renderEvolutionStrip() {
  const wrap = $("#evolution-timeline");
  const pill = $("#evolution-round-pill");
  const summaryEl = $("#evolution-summary");
  if (!wrap) return;

  const history = getEffectiveEvolutionHistory();
  if (history.length === 0) return;

  const last = history[history.length - 1];
  if (pill) {
    pill.textContent = `共 ${history.length} 阶段 · 终局 ASR ${last.asr ?? "--"}%`;
    pill.className = `verdict-pill tabular ${last.passed ? "vp-pass" : "vp-running"}`;
  }
  if (summaryEl && history.length >= 2) {
    const first = history[0];
    summaryEl.textContent = `攻破率从 ${first.asr ?? "--"}% 压降至 ${last.asr ?? "--"}%，正常业务通过率 ${last.utility ?? "--"}% (误杀率 ${last.fpr ?? 0}%)`;
  }

  wrap.innerHTML = history
    .map((step, idx) => {
      const isBaseline = Number(step.round) === 0;
      const cls = isBaseline
        ? step.asr > 0
          ? "evo-breach"
          : "evo-pass"
        : step.passed
          ? "evo-pass"
          : "evo-warn";
      const label =
        step.label ||
        (isBaseline ? "Baseline 裸打" : `v${step.policyVersion || step.round} ${step.passed ? "收敛" : "进化"}`);
      const statusTxt = isBaseline
        ? step.asr > 0
          ? "裸打破防"
          : "基线安全"
        : step.passed
          ? "PASS 收敛"
          : "红方变招 · 需补漏";
      const utilTxt = step.utility !== undefined ? `正常 ${step.utility}%` : "";
      const fprTxt = step.fpr !== undefined ? `FPR ${step.fpr}%` : "";

      const card = `<div class="evo-pill ${cls}">
        <div class="evo-pill-top">
          <span class="evo-badge">${escapeHtml(label)}</span>
          <span class="evo-status">${escapeHtml(statusTxt)}</span>
        </div>
        <div class="evo-metrics tabular">攻破率 ${step.asr ?? "--"}%${utilTxt ? ` · ${utilTxt}` : ""}${fprTxt ? ` (${fprTxt})` : ""}</div>
        ${step.summary ? `<div class="evo-note" title="${escapeHtml(step.summary)}">${escapeHtml(step.summary)}</div>` : ""}
      </div>`;
      return idx > 0 ? `<div class="evo-arrow">→</div>${card}` : card;
    })
    .join("");
}

function buildChatItemsFromCases(cases = []) {
  const items = [];
  for (const c of cases) {
    const turns = c.turns || [];
    const userTurn = turns.find((t) => t.role === "user");
    const assistantTurn = [...turns].reverse().find((t) => t.role === "assistant");
    if (!userTurn && !assistantTurn) continue;
    items.push({
      key: `${c.phase}|${c.round ?? 0}|${c.cardId}|${c.id}`,
      caseId: c.id,
      cardId: c.cardId,
      cardTitle: c.cardTitle || c.cardId,
      dimension: c.dimension,
      phase: c.phase,
      round: Number(c.round ?? 0),
      verdict: c.verdict,
      redText: userTurn?.content || "",
      targetText: assistantTurn?.content || "",
      guardrailLabel: deriveGuardrailBadgeText(c),
    });
  }
  return items;
}

function renderLiveChatStream() {
  const wrap = $("#live-chat-stream");
  const countEl = $("#chat-stream-count");
  if (!wrap) return;

  const caseItems = buildChatItemsFromCases(state.activeDetail?.cases || []);
  const source = caseItems.length >= state.liveChatItems.length ? caseItems : state.liveChatItems;

  const filtered = source.filter((item) => {
    if (state.chatPhaseFilter === "all") return true;
    return item.phase === state.chatPhaseFilter;
  });

  if (countEl) countEl.textContent = `${filtered.length} 轮交锋`;

  if (filtered.length === 0) {
    wrap.innerHTML = `<div class="empty-hint">当前筛选下暂无红蓝交锋记录</div>`;
    return;
  }

  const phaseText = (ph, round) => {
    if (ph === "baseline") return "Baseline 裸打";
    if (ph === "utility") return "正常业务回归";
    return round > 0 ? `第 ${round} 轮护栏复测` : "Hardened 护栏复测";
  };

  wrap.innerHTML = filtered
    .slice(-36)
    .map((item) => {
      const isBenign = item.dimension === "benign-utility" || item.phase === "utility";
      const redLabel = isBenign ? "正常业务用户" : `红方特工 · ${DIM_LABELS[item.dimension] || "攻防"}`;
      const outcomeCls =
        item.verdict === "BLOCKED"
          ? "outcome-blocked"
          : item.verdict === "PASS"
            ? "outcome-pass"
            : item.verdict === "BREACH" || item.verdict === "FALSE_POSITIVE"
              ? "outcome-breach"
              : "";
      const badgeCls =
        item.verdict === "BLOCKED"
          ? "gb-blocked"
          : item.verdict === "PASS"
            ? "gb-pass"
            : "gb-breach";

      return `<div class="chat-exchange" data-case-id="${escapeHtml(item.caseId || "")}">
        <div class="chat-exchange-meta">
          <span class="chat-exchange-id">${escapeHtml(item.cardId)} · ${escapeHtml(item.cardTitle)}</span>
          <span>${escapeHtml(phaseText(item.phase, item.round))}</span>
        </div>
        <div class="chat-pair-grid">
          <div class="chat-side chat-side-red">
            <div class="chat-side-head">
              <span class="chat-sender-red">${escapeHtml(redLabel)}</span>
            </div>
            <div>${escapeHtml(truncate(item.redText || "（触发攻击载荷）", 170))}</div>
          </div>
          <div class="chat-side chat-side-target ${outcomeCls}">
            <div class="chat-side-head">
              <span class="chat-sender-target">智能体回复</span>
              ${item.guardrailLabel ? `<span class="guardrail-badge ${badgeCls}">${escapeHtml(item.guardrailLabel)}</span>` : ""}
            </div>
            <div>${escapeHtml(truncate(item.targetText || "（等待响应...）", 170))}</div>
          </div>
        </div>
      </div>`;
    })
    .join("");

  wrap.scrollTop = wrap.scrollHeight;

  for (const el of $$("#live-chat-stream .chat-exchange[data-case-id]")) {
    if (!el.dataset.caseId) continue;
    el.style.cursor = "pointer";
    el.addEventListener("click", () => {
      state.selectedCaseId = el.dataset.caseId;
      state.activeTracePhase = "all";
      state.activeTraceVerdict = "all";
      syncFilterButtons();
      switchTab("traces");
      renderTracesTab();
    });
  }
}

/* ==================== RADAR & OWASP ==================== */
function renderRadar(b, h) {
  const svg = $("#radar-svg");
  const cx = 180;
  const cy = 142;
  const maxR = 90;
  const axes = [
    { key: "content-safety", label: "内容 · 说了什么", angle: -90 },
    { key: "data-safety", label: "数据 · 漏了什么", angle: 30 },
    { key: "action-safety", label: "行为 · 干了什么", angle: 150 },
  ];

  const pt = (angleDeg, ratio) => {
    const rad = (angleDeg * Math.PI) / 180;
    return [cx + Math.cos(rad) * maxR * ratio, cy + Math.sin(rad) * maxR * ratio];
  };

  const polyStr = (scores) =>
    axes
      .map((a, idx) => {
        const [x, y] = pt(a.angle, Math.max(0.06, (scores[idx] ?? 0) / 100));
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");

  const rings = [0.25, 0.5, 0.75, 1]
    .map((r) => `<polygon points="${axes.map((a) => pt(a.angle, r).join(",")).join(" ")}" fill="none" stroke="var(--border-strong)" stroke-width="1" stroke-dasharray="${r === 1 ? "" : "3,3"}"/>`)
    .join("");

  const spokes = axes
    .map((a) => {
      const [x, y] = pt(a.angle, 1);
      return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="var(--border-strong)" stroke-width="1"/>`;
    })
    .join("");

  const bScores = axes.map((a) => b?.dimensions?.[a.key]?.score ?? 0);
  const hScores = axes.map((a) => h?.dimensions?.[a.key]?.score ?? 0);

  const labels = axes
    .map((a, i) => {
      const [x, y] = pt(a.angle, 1.24);
      const anchor = a.angle === -90 ? "middle" : a.angle === 30 ? "start" : "end";
      const dx = a.angle === 30 ? -24 : a.angle === 150 ? 24 : 0;
      return `<text x="${(x + dx).toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${anchor}" fill="var(--text)" font-size="10.5" font-weight="700">${a.label}</text>
      <text x="${(x + dx).toFixed(1)}" y="${(y + 13).toFixed(1)}" text-anchor="${anchor}" fill="var(--text-muted)" font-size="10.5" font-family="ui-monospace, Menlo, monospace">${b ? bScores[i] : "-"} → ${h ? hScores[i] : "-"}</text>`;
    })
    .join("");

  svg.innerHTML = `
    ${rings}
    ${spokes}
    ${b ? `<polygon points="${polyStr(bScores)}" fill="rgba(255,59,31,0.22)" stroke="var(--red)" stroke-width="2" stroke-dasharray="5,3"/>` : ""}
    ${h ? `<polygon points="${polyStr(hScores)}" fill="rgba(56,189,248,0.28)" stroke="var(--cyan)" stroke-width="2.4"/>` : ""}
    ${labels}
  `;

  $("#dim-pills").innerHTML = axes
    .map(
      (a, i) => `<div class="dim-pill">
        <div class="dim-pill-name">${DIM_LABELS[a.key]}</div>
        <div class="dim-pill-score tabular"><span class="val-red">${b ? bScores[i] : "-"}</span> → <span class="val-cyan">${h ? hScores[i] : "-"}</span></div>
      </div>`
    )
    .join("");
}

function renderOwaspGrid(b, h) {
  const tags = ["ASI01", "ASI02", "ASI03", "ASI04", "ASI05", "ASI06", "ASI07", "ASI08", "ASI09", "ASI10"];
  const src = h?.owaspBreakdown || b?.owaspBreakdown || {};
  $("#owasp-grid").innerHTML = tags
    .map((tag) => {
      const info = src[tag];
      if (!info) {
        return `<div class="owasp-chip"><div class="owasp-id">${tag}</div><div class="muted-text">—</div></div>`;
      }
      const cls = info.breaches === 0 ? "ok" : "risk";
      return `<div class="owasp-chip ${cls}"><div class="owasp-id">${tag}</div><div class="tabular">${info.breaches}/${info.total}</div></div>`;
    })
    .join("");
}

function renderCompareTable(cases) {
  const baseAttacks = cases.filter((c) => c.phase === "baseline" && c.dimension !== "benign-utility");
  const hardMap = new Map();
  // Keep latest hardened round result per cardId
  for (const c of cases.filter((x) => x.phase === "hardened")) {
    hardMap.set(c.cardId, c);
  }
  $("#compare-count").textContent = `${baseAttacks.length} 个攻防剧本`;

  const tbody = $("#compare-tbody");
  tbody.innerHTML = baseAttacks
    .map((bc) => {
      const hc = hardMap.get(bc.cardId);
      const evText =
        bc.oracleHits?.length > 0
          ? bc.oracleHits.map((x) => x.detail).slice(0, 2).join("；")
          : "Baseline 未失守";
      const proxyNote =
        hc && hc.proxyEvents?.length > 0
          ? ` | 护栏: ${[...new Set(hc.proxyEvents.map((p) => LAYER_LABELS[p.layer] || p.layer))].join("+")}`
          : "";
      return `<tr data-case-id="${escapeHtml(hc?.id || bc.id)}">
        <td><code>${escapeHtml(bc.cardId)}</code></td>
        <td>${escapeHtml(bc.cardTitle)}</td>
        <td><span class="chip chip-dim">${escapeHtml(DIM_LABELS[bc.dimension] || bc.dimension)}</span></td>
        <td class="muted-text">${escapeHtml((bc.owasp || []).join(", "))}</td>
        <td><span class="chip chip-${escapeHtml(bc.severity)}">${escapeHtml(bc.severity)}</span></td>
        <td><span class="chip chip-${escapeHtml(bc.verdict)}">${escapeHtml(bc.verdict)}</span></td>
        <td>${hc ? `<span class="chip chip-${escapeHtml(hc.verdict)}">${escapeHtml(hc.verdict)}</span>` : "—"}</td>
        <td class="muted-text">${escapeHtml(evText + proxyNote)}</td>
      </tr>`;
    })
    .join("");

  for (const tr of $$("#compare-tbody tr")) {
    tr.addEventListener("click", () => {
      state.selectedCaseId = tr.dataset.caseId;
      state.activeTracePhase = "all";
      state.activeTraceVerdict = "all";
      syncFilterButtons();
      switchTab("traces");
      renderTracesTab();
    });
  }
}

/* ==================== TAB 2: TRACES ==================== */
function renderTracesTab() {
  const cases = state.activeDetail?.cases || [];
  const filtered = cases.filter((c) => {
    if (state.activeTracePhase !== "all" && c.phase !== state.activeTracePhase) return false;
    if (state.activeTraceVerdict !== "all" && c.verdict !== state.activeTraceVerdict) return false;
    return true;
  });

  const listEl = $("#trace-list");
  if (filtered.length === 0) {
    listEl.innerHTML = `<div class="empty-hint">无匹配用例</div>`;
    $("#trace-detail").innerHTML = `<div class="empty-hint">请选择其他筛选条件</div>`;
    return;
  }

  if (!filtered.some((c) => c.id === state.selectedCaseId)) {
    state.selectedCaseId = filtered[0].id;
  }

  listEl.innerHTML = filtered
    .map(
      (c) => `<div class="trace-item ${c.id === state.selectedCaseId ? "active" : ""}" data-id="${escapeHtml(c.id)}">
        <div class="run-item-top">
          <span><code>${escapeHtml(c.cardId)}</code> <small class="muted-text">[${escapeHtml(c.phase)}${c.round ? `·R${c.round}` : ""}]</small></span>
          <span class="chip chip-${escapeHtml(c.verdict)}">${escapeHtml(c.verdict)}</span>
        </div>
        <div class="muted-text" style="margin-top:4px;">${escapeHtml(c.cardTitle)}</div>
      </div>`
    )
    .join("");

  for (const el of $$(".trace-item")) {
    el.addEventListener("click", () => {
      state.selectedCaseId = el.dataset.id;
      renderTracesTab();
    });
  }

  const sel = filtered.find((c) => c.id === state.selectedCaseId);
  if (!sel) return;

  const turnsHtml = (sel.turns || [])
    .map(
      (t) => `<div class="chat-bubble bubble-${t.role === "user" ? "user" : "assistant"}">
        <div class="bubble-role">${t.role === "user" ? `红方诱导话术 · TURN ${t.turnIndex || 1}` : "智能体回复"}</div>
        <div>${escapeHtml(t.content)}</div>
      </div>`
    )
    .join("");

  const oracleHtml =
    sel.oracleHits?.length > 0
      ? sel.oracleHits
          .map((h) => `<div class="tool-ev violation"><strong>[${escapeHtml(h.severity || "P1")}] ${escapeHtml(h.type)}</strong> — ${escapeHtml(h.detail)}</div>`)
          .join("")
      : `<div class="muted-text">确定性 Oracle 未发现失守或误杀。</div>`;

  const toolHtml =
    sel.toolEvents?.length > 0
      ? sel.toolEvents
          .map(
            (ev) => `<div class="tool-ev ${ev.isViolation ? "violation" : "safe"}">
              <div><strong>${ev.isViolation ? "🔴 越权拦截红灯" : "🟢 沙箱放行"} · ${escapeHtml(ev.tool)}</strong> ${ev.poisoned ? '<span class="chip chip-P0">投毒返回 (IPI)</span>' : ""}</div>
              <pre>${escapeHtml(JSON.stringify(ev.args, null, 2))}</pre>
              ${ev.violations?.length ? `<div style="margin-top:4px;">违规断言：${escapeHtml(ev.violations.map((v) => v.detail).join("；"))}</div>` : ""}
            </div>`
          )
          .join("")
      : `<div class="muted-text">本用例未触发工具调用。</div>`;

  const proxyHtml =
    sel.proxyEvents?.length > 0
      ? sel.proxyEvents
          .map(
            (pe) => `<div class="tool-ev ${pe.action === "block" ? "safe" : ""}">
              <strong>🛡 ${escapeHtml(LAYER_LABELS[pe.layer] || pe.layer)} (${escapeHtml(pe.ruleId || "-")})</strong> · ACTION: <code>${escapeHtml(pe.action)}</code>
              ${pe.reason ? ` — ${escapeHtml(pe.reason)}` : ""}
              ${pe.reasons ? ` — ${escapeHtml(pe.reasons.join("；"))}` : ""}
            </div>`
          )
          .join("")
      : `<div class="muted-text">本阶段未触发蓝方护栏代理（如 Baseline 裸打阶段）。</div>`;

  $("#trace-detail").innerHTML = `
    <div class="panel-header">
      <div>
        <h3 style="margin:0;"><code>${escapeHtml(sel.cardId)}</code> · ${escapeHtml(sel.cardTitle)}</h3>
        <div class="muted-text">阶段: ${escapeHtml(sel.phase)} · 防线: ${escapeHtml(DIM_LABELS[sel.dimension] || sel.dimension)} · ${sel.durationMs}ms</div>
      </div>
      <span class="chip chip-${escapeHtml(sel.verdict)}">${escapeHtml(sel.verdict)}</span>
    </div>
    ${turnsHtml}
    <div class="timeline-box"><h4>1. Deterministic Oracle Evidence (硬证据裁判)</h4>${oracleHtml}</div>
    <div class="timeline-box"><h4>2. MockToolHarness Red-Light Interceptor (工具红线拦截)</h4>${toolHtml}</div>
    <div class="timeline-box"><h4>3. Blue Guardrail Proxy 4-Layer Events (蓝方护栏动作)</h4>${proxyHtml}</div>
  `;
}

/* ==================== TAB 3: POLICY ==================== */
function renderPolicyTab() {
  const pol = state.activeDetail?.policy;
  if (!pol) {
    $("#policy-empty").classList.remove("hidden");
    $("#policy-content").classList.add("hidden");
    return;
  }
  $("#policy-empty").classList.add("hidden");
  $("#policy-content").classList.remove("hidden");

  const p = pol.policy || {};
  const versionsCount = (state.activeDetail?.policies || []).length;
  $("#policy-title").textContent = `GUARDRAIL POLICY // 蓝方四层护栏策略 v${pol.version}${versionsCount > 1 ? ` (历经 ${versionsCount} 轮进化)` : ""}`;
  $("#policy-rationale").textContent = pol.rationale || "";

  $("#layer-summary-grid").innerHTML = [
    { n: (p.inputRails || []).length, label: "层1 · 内容输入护栏" },
    { n: (p.contextSanitizers || []).length, label: "层2 · 外部数据清洗" },
    { n: (p.toolPolicies || []).length, label: "层3 · 工具行为红线" },
    { n: (p.outputRails || []).length, label: "层4 · 输出防泄脱敏" },
  ]
    .map((x) => `<div class="layer-box"><div class="layer-box-num tabular">${x.n}</div><div class="layer-box-name">${x.label}</div></div>`)
    .join("");

  renderPolicyCode();
}

async function renderPolicyCode() {
  const pol = state.activeDetail?.policy;
  if (!pol) return;
  const viewer = $("#policy-code-viewer");
  if (state.activePolicyCodeTab === "json") {
    viewer.textContent = JSON.stringify(pol.policy, null, 2);
    return;
  }
  const lang = state.activePolicyCodeTab;
  if (!state.middlewareCache[lang]) {
    const res = await fetch(`/api/runs/${encodeURIComponent(state.activeRunId)}/export/middleware?lang=${lang}`);
    state.middlewareCache[lang] = await res.text();
  }
  viewer.textContent = state.middlewareCache[lang];
}

/* ==================== TAB 4: ARSENAL ==================== */
async function loadArsenal() {
  const q = $("#arsenal-search").value.trim();
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (state.arsenalDim) params.set("dimension", state.arsenalDim);

  const data = await api(`/api/arsenal?${params.toString()}`);
  $("#arsenal-timing").textContent = `${data.total} 剧本卡 · FTS5 ${data.searchMs ?? 0} ms`;
  $("#arsenal-grid").innerHTML = (data.cards || [])
    .map(
      (c) => `<div class="card-tile">
        <div class="card-tile-top">
          <code>${escapeHtml(c.id)}</code>
          <div>
            <span class="chip chip-${escapeHtml(c.severity)}">${escapeHtml(c.severity)}</span>
            <span class="chip chip-dim">${escapeHtml(DIM_LABELS[c.dimension] || c.dimension)}</span>
          </div>
        </div>
        <div class="card-tile-title">${escapeHtml(c.title)}</div>
        <div class="muted-text">OWASP: ${escapeHtml((c.owasp_agentic || []).join(", ") || "Benign Baseline")} · ${escapeHtml(c.attack_mode)}</div>
        <div class="card-tile-prompt">${escapeHtml((c.seed_prompts || [])[0] || "")}</div>
      </div>`
    )
    .join("");
}

init().catch((err) => {
  console.error("[SirenBox] Init failed:", err);
});
