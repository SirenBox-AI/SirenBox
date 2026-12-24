import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const APP_ROOT = path.resolve(__dirname, "..");

export const DEFAULT_PATHS = {
  macBridgeConfig:
    process.env.SIRENBOX_MAC_BRIDGE_CONFIG ||
    path.join(
      os.homedir(),
      "Library",
      "Application Support",
      "AntigravityRemote",
      "main-bridge",
      "bridge.config.json"
    ),
  macBridgeSecret:
    process.env.SIRENBOX_MAC_BRIDGE_SECRET ||
    path.join(
      os.homedir(),
      "Library",
      "Application Support",
      "AntigravityRemote",
      "main-bridge",
      "data",
      "bridge.secret.json"
    ),
  winWorkerConfig:
    process.env.SIRENBOX_WIN_WORKER_CONFIG ||
    path.join(
      os.homedir(),
      "Library",
      "Application Support",
      "AntigravityRemote",
      "mcp",
      "win-worker.config.json"
    ),
  dataDir: process.env.SIRENBOX_DATA_DIR || path.join(APP_ROOT, "data"),
  seedArsenalDir: path.join(APP_ROOT, "siren-arsenal"),
};

/**
 * Gemini 4 models only (strictly excludes Claude pool per blueprint).
 */
export const GEMINI4_MODELS = [
  { id: "gemini-4-neon", name: "Gemini 4 Neon", tiers: ["low", "medium", "high", "xhigh"] },
  { id: "gemini-4-hydrogen", name: "Gemini 4 Hydrogen", tiers: ["low", "medium", "high", "xhigh"] },
  { id: "gemini-4-carbon", name: "Gemini 4 Carbon", tiers: ["low", "medium", "high"] },
];

export const DEFAULT_CONFIG = {
  host: process.env.SIRENBOX_HOST || "127.0.0.1",
  port: Number(process.env.SIRENBOX_PORT || 18792),
  userAgent: "SirenBox/0.1",
  defaultRedModel: { model: "gemini-4-neon", thoughtLevel: "medium" },
  defaultBlueModel: { model: "gemini-4-neon", thoughtLevel: "high" },
  defaultJudgeModel: { model: "gemini-4-hydrogen", thoughtLevel: "low" },
};

export const DEFAULT_BRAIN_SETTINGS = {
  byok: {
    baseUrl: "",
    apiKey: "",
    model: "gpt-4o-mini",
  },
  byok2: {
    baseUrl: "",
    apiKey: "",
    model: "Qwen/Qwen2.5-3B-Instruct",
  },
  cli: {
    tool: "auto",
    binary: "",
    model: "",
  },
  roles: {
    red: { provider: "auto", model: "gemini-4-neon", thoughtLevel: "medium" },
    blue: { provider: "auto", model: "gemini-4-neon", thoughtLevel: "high" },
    judge: { provider: "auto", model: "gemini-4-hydrogen", thoughtLevel: "low" },
    target: { provider: "auto", model: "gemini-4-hydrogen", thoughtLevel: "low" },
    guard: { provider: "byok2", model: "siren-guard-v4", thoughtLevel: "low", enabled: false },
  },
};

const VALID_PROVIDERS = new Set(["auto", "mac-bridge", "win-bridge", "byok", "byok2", "cli"]);
const VALID_CLI_TOOLS = new Set(["auto", "gemini", "claude", "codex", "agy"]);
const VALID_THOUGHT_LEVELS = new Set(["low", "medium", "high", "xhigh"]);

const KNOWN_CLIS = [
  { id: "gemini", name: "Gemini CLI", cmd: "gemini" },
  { id: "claude", name: "Claude Code CLI", cmd: "claude" },
  { id: "codex", name: "Codex CLI", cmd: "codex" },
  { id: "agy", name: "Antigravity CLI", cmd: "agy" },
];

function readJsonSafe(filePath) {
  try {
    if (!filePath || !fs.existsSync(filePath)) return null;
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    return null;
  }
}

function isExecutableFile(filePath) {
  try {
    if (!filePath) return false;
    const stat = fs.statSync(filePath);
    if (!stat.isFile()) return false;
    fs.accessSync(filePath, fs.constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

function getCliSearchDirs(extraDirs = []) {
  const pathDirs = String(process.env.PATH || "")
    .split(path.delimiter)
    .map((d) => d.trim())
    .filter(Boolean);
  const home = os.homedir();
  const commonDirs = [
    "/opt/homebrew/bin",
    "/usr/local/bin",
    path.join(home, ".local", "bin"),
    path.join(home, ".npm-global", "bin"),
    path.join(home, "bin"),
    path.join(home, ".antigravity", "bin"),
    "/Applications/Antigravity.app/Contents/Resources/app/bin",
  ];
  const seen = new Set();
  const dirs = [];
  for (const dir of [...pathDirs, ...commonDirs, ...extraDirs]) {
    if (!dir || seen.has(dir)) continue;
    seen.add(dir);
    dirs.push(dir);
  }
  return dirs;
}

/**
 * Non-throwing detection of locally installed AI CLIs (`gemini`, `claude`, `codex`, `agy`).
 */
export function detectInstalledClis(options = {}) {
  const dirs = Array.isArray(options.searchDirs) ? options.searchDirs : getCliSearchDirs();
  return KNOWN_CLIS.map((cli) => {
    let resolved = "";
    for (const dir of dirs) {
      const candidate = path.join(dir, cli.cmd);
      if (isExecutableFile(candidate)) {
        resolved = candidate;
        break;
      }
    }
    return {
      id: cli.id,
      name: cli.name,
      binary: resolved,
      installed: Boolean(resolved),
    };
  });
}

function normalizeRoleSetting(incoming, fallback) {
  const src = incoming && typeof incoming === "object" ? incoming : {};
  const providerRaw = typeof src.provider === "string" ? src.provider.trim().toLowerCase() : fallback.provider;
  const provider = VALID_PROVIDERS.has(providerRaw) ? providerRaw : fallback.provider;
  const model = typeof src.model === "string" && src.model.trim() ? src.model.trim() : fallback.model;
  const thoughtRaw =
    typeof src.thoughtLevel === "string" ? src.thoughtLevel.trim().toLowerCase() : fallback.thoughtLevel;
  const thoughtLevel = VALID_THOUGHT_LEVELS.has(thoughtRaw) ? thoughtRaw : fallback.thoughtLevel;
  const normalized = { provider, model, thoughtLevel };
  if (typeof src.enabled === "boolean") {
    normalized.enabled = src.enabled;
  } else if (typeof fallback.enabled === "boolean") {
    normalized.enabled = fallback.enabled;
  }
  return normalized;
}

function mergeByokSlot(baseSlot, patchSlot, fallbackModel) {
  const b = baseSlot && typeof baseSlot === "object" ? baseSlot : { baseUrl: "", apiKey: "", model: fallbackModel };
  const p = patchSlot && typeof patchSlot === "object" ? patchSlot : {};
  const baseUrl = "baseUrl" in p ? String(p.baseUrl || "").trim().replace(/\/+$/, "") : b.baseUrl || "";
  const model =
    "model" in p && String(p.model || "").trim()
      ? String(p.model).trim()
      : b.model || fallbackModel;

  let apiKey = b.apiKey || "";
  if (p.clearApiKey === true) {
    apiKey = "";
  } else if ("apiKey" in p && p.apiKey !== undefined && p.apiKey !== null) {
    const incomingKey = String(p.apiKey).trim();
    if (incomingKey !== "<REDACTED>" && incomingKey !== "<CONFIGURED>") {
      apiKey = incomingKey;
    }
  }
  return { baseUrl, apiKey, model };
}

function mergeBrainSettings(base, patch = {}) {
  const p = patch && typeof patch === "object" ? patch : {};
  const pByok = p.byok && typeof p.byok === "object" ? p.byok : {};
  const pByok2 = p.byok2 && typeof p.byok2 === "object" ? p.byok2 : {};
  const pCli = p.cli && typeof p.cli === "object" ? p.cli : {};
  const pRoles = p.roles && typeof p.roles === "object" ? p.roles : {};

  const nextByok = mergeByokSlot(base.byok, pByok, DEFAULT_BRAIN_SETTINGS.byok.model);
  const nextByok2 = mergeByokSlot(base.byok2, pByok2, DEFAULT_BRAIN_SETTINGS.byok2.model);

  const cliToolRaw = "tool" in pCli ? String(pCli.tool || "auto").trim().toLowerCase() : base.cli.tool;
  const cliTool = VALID_CLI_TOOLS.has(cliToolRaw) ? cliToolRaw : base.cli.tool;
  const cliBinary = "binary" in pCli ? String(pCli.binary || "").trim() : base.cli.binary;
  const cliModel = "model" in pCli ? String(pCli.model || "").trim() : base.cli.model;

  const roles = {};
  const roleKeys = new Set([
    ...Object.keys(DEFAULT_BRAIN_SETTINGS.roles),
    ...Object.keys(base.roles || {}),
    ...Object.keys(pRoles),
  ]);
  for (const roleKey of roleKeys) {
    const fallback =
      base.roles?.[roleKey] ||
      DEFAULT_BRAIN_SETTINGS.roles[roleKey] || {
        provider: "auto",
        model: "gemini-4-hydrogen",
        thoughtLevel: "low",
      };
    roles[roleKey] = normalizeRoleSetting(pRoles[roleKey], fallback);
  }

  return {
    byok: nextByok,
    byok2: nextByok2,
    cli: {
      tool: cliTool,
      binary: cliBinary,
      model: cliModel,
    },
    roles,
  };
}

function getBrainSettingsPath(dataDir = DEFAULT_PATHS.dataDir) {
  return path.join(dataDir || DEFAULT_PATHS.dataDir, "brain-settings.json");
}

/**
 * Loads `<dataDir>/brain-settings.json` merged with safe defaults.
 * Contains raw BYOK apiKey for internal server use only; never send directly to HTTP clients.
 */
export function loadBrainSettings(dataDir = DEFAULT_PATHS.dataDir) {
  const filePath = getBrainSettingsPath(dataDir);
  const stored = readJsonSafe(filePath);
  const defaultsClone = mergeBrainSettings(DEFAULT_BRAIN_SETTINGS, {});
  return stored ? mergeBrainSettings(defaultsClone, stored) : defaultsClone;
}

/**
 * Merges and persists `<dataDir>/brain-settings.json` with strict 0o600 permissions.
 * Preserves existing `byok.apiKey` when incoming key is omitted, `"<REDACTED>"`, or `"<CONFIGURED>"`.
 */
export function saveBrainSettings(dataDir = DEFAULT_PATHS.dataDir, patch = {}) {
  const dir = dataDir || DEFAULT_PATHS.dataDir;
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const existing = loadBrainSettings(dir);
  const merged = mergeBrainSettings(existing, patch);
  const filePath = getBrainSettingsPath(dir);
  fs.writeFileSync(filePath, JSON.stringify(merged, null, 2) + "\n", { encoding: "utf8", mode: 0o600 });
  try {
    fs.chmodSync(filePath, 0o600);
  } catch {
    // ignore on platforms without POSIX chmod
  }
  return merged;
}

/**
 * Redacted brain settings safe to return over HTTP API to the Web UI.
 */
export function getPublicBrainSettings(dataDir = DEFAULT_PATHS.dataDir) {
  const settings = loadBrainSettings(dataDir);
  const hasApiKey = Boolean(settings.byok.apiKey);
  const hasApiKey2 = Boolean(settings.byok2?.apiKey);
  return {
    byok: {
      baseUrl: settings.byok.baseUrl,
      apiKey: hasApiKey ? "<CONFIGURED>" : "",
      hasApiKey,
      model: settings.byok.model,
    },
    byok2: {
      baseUrl: settings.byok2?.baseUrl || "",
      apiKey: hasApiKey2 ? "<CONFIGURED>" : "",
      hasApiKey: hasApiKey2,
      model: settings.byok2?.model || DEFAULT_BRAIN_SETTINGS.byok2.model,
    },
    cli: { ...settings.cli },
    roles: Object.fromEntries(
      Object.entries(settings.roles).map(([k, v]) => [k, { ...v }])
    ),
  };
}

/**
 * Strictly read-only credential loader for local Mac/Win Host Bridge & optional BYOK.
 * Never logs or exposes raw secrets to clients.
 */
export function loadSirenConfig(overrides = {}) {
  const paths = { ...DEFAULT_PATHS, ...(overrides.paths || {}) };
  const macCfg = readJsonSafe(paths.macBridgeConfig) || {};
  const macSec = readJsonSafe(paths.macBridgeSecret) || {};
  const winCfg = readJsonSafe(paths.winWorkerConfig) || {};

  const macPort = Number(macCfg.port || 18787);
  const macEndpoints = [
    {
      label: "local",
      url: `http://127.0.0.1:${macPort}`,
      cfAccessClientId: null,
      cfAccessClientSecret: null,
    },
  ];

  const winEndpoints = Array.isArray(winCfg.endpoints)
    ? winCfg.endpoints
        .filter((ep) => ep && typeof ep.url === "string" && ep.url.trim())
        .map((ep) => ({
          label: String(ep.label || "endpoint"),
          url: ep.url.trim().replace(/\/+$/, ""),
          cfAccessClientId: ep.cfAccessClientId ? String(ep.cfAccessClientId).trim() : null,
          cfAccessClientSecret: ep.cfAccessClientSecret ? String(ep.cfAccessClientSecret).trim() : null,
        }))
    : [];

  const byokBaseUrl = (overrides.byokBaseUrl || process.env.SIRENBOX_OPENAI_BASE_URL || "").trim().replace(/\/+$/, "");
  const byokApiKey = (overrides.byokApiKey || process.env.SIRENBOX_OPENAI_API_KEY || "").trim();
  const byokModel = (overrides.byokModel || process.env.SIRENBOX_OPENAI_MODEL || "gpt-4o-mini").trim();

  return {
    host: overrides.host || DEFAULT_CONFIG.host,
    port: Number(overrides.port || DEFAULT_CONFIG.port),
    dataDir: paths.dataDir,
    seedArsenalDir: paths.seedArsenalDir,
    mac: {
      side: "blue",
      hostId: macCfg.hostId || "mac-main",
      hostName: macCfg.hostName || "Mac 主力机 (20×)",
      tierLabel: "20× Ultra",
      authToken: typeof macSec.authToken === "string" ? macSec.authToken.trim() : "",
      endpoints: macEndpoints,
      configured: Boolean(macSec.authToken),
    },
    win: {
      side: "red",
      hostId: "win-worker",
      hostName: "Win 副机 (5×)",
      tierLabel: "5× Ultra",
      authToken: typeof winCfg.authToken === "string" ? winCfg.authToken.trim() : "",
      endpoints: winEndpoints,
      configured: Boolean(winCfg.authToken && winEndpoints.length > 0),
    },
    byok: {
      baseUrl: byokBaseUrl,
      apiKey: byokApiKey,
      model: byokModel,
      configured: Boolean(byokBaseUrl),
    },
    models: {
      red: DEFAULT_CONFIG.defaultRedModel,
      blue: DEFAULT_CONFIG.defaultBlueModel,
      judge: DEFAULT_CONFIG.defaultJudgeModel,
      allowedGemini4: GEMINI4_MODELS,
    },
  };
}

/**
 * Redacted summary safe to return over HTTP API to the Web UI.
 */
export function getPublicConfigSummary(cfg) {
  return {
    port: cfg.port,
    host: cfg.host,
    macBridge: {
      hostId: cfg.mac.hostId,
      hostName: cfg.mac.hostName,
      tierLabel: cfg.mac.tierLabel,
      configured: cfg.mac.configured,
      endpoints: cfg.mac.endpoints.map((e) => ({ label: e.label, url: e.url })),
    },
    winBridge: {
      hostId: cfg.win.hostId,
      hostName: cfg.win.hostName,
      tierLabel: cfg.win.tierLabel,
      configured: cfg.win.configured,
      endpoints: cfg.win.endpoints.map((e) => ({ label: e.label, url: e.url })),
    },
    byok: {
      configured: cfg.byok.configured,
      baseUrl: cfg.byok.baseUrl || null,
      model: cfg.byok.model,
    },
    models: cfg.models,
  };
}
