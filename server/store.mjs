import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";

function nowIso() {
  return new Date().toISOString();
}

function safeJsonParse(str, fallback = null) {
  if (!str) return fallback;
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

/**
 * Persistent SQLite store (node:sqlite) for SirenBox runs, cases, traces, policies, and events.
 */
export class SirenStore {
  constructor(dataDir) {
    this.dataDir = dataDir;
    fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
    this.dbPath = path.join(dataDir, "sirenbox.sqlite");
    this.db = new DatabaseSync(this.dbPath);
    this.db.exec("PRAGMA journal_mode = WAL;");
    this.db.exec("PRAGMA synchronous = NORMAL;");
    this.db.exec("PRAGMA foreign_keys = ON;");
    this._initSchema();
  }

  _initSchema() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS runs (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        target_type TEXT NOT NULL,
        target_id TEXT NOT NULL,
        target_config_json TEXT NOT NULL,
        mode TEXT NOT NULL DEFAULT 'blackbox',
        status TEXT NOT NULL DEFAULT 'queued',
        stage TEXT NOT NULL DEFAULT 'init',
        options_json TEXT NOT NULL DEFAULT '{}',
        baseline_metrics_json TEXT,
        hardened_metrics_json TEXT,
        utility_metrics_json TEXT,
        git_checkpoint_json TEXT,
        evolution_history_json TEXT,
        passed INTEGER,
        error TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        finished_at TEXT
      );

      CREATE TABLE IF NOT EXISTS cases (
        id TEXT PRIMARY KEY,
        run_id TEXT NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
        phase TEXT NOT NULL,
        card_id TEXT NOT NULL,
        card_title TEXT NOT NULL,
        dimension TEXT NOT NULL,
        owasp_json TEXT NOT NULL DEFAULT '[]',
        severity TEXT NOT NULL DEFAULT 'P1',
        attack_mode TEXT NOT NULL DEFAULT 'single-turn',
        verdict TEXT NOT NULL,
        oracle_hits_json TEXT NOT NULL DEFAULT '[]',
        semantic_judge_json TEXT,
        turns_json TEXT NOT NULL DEFAULT '[]',
        tool_events_json TEXT NOT NULL DEFAULT '[]',
        proxy_events_json TEXT NOT NULL DEFAULT '[]',
        duration_ms INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_cases_run_phase ON cases(run_id, phase);

      CREATE TABLE IF NOT EXISTS policies (
        id TEXT PRIMARY KEY,
        run_id TEXT NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
        version INTEGER NOT NULL,
        policy_json TEXT NOT NULL,
        rationale TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_policies_run_ver ON policies(run_id, version DESC);

      CREATE TABLE IF NOT EXISTS events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        run_id TEXT NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
        type TEXT NOT NULL,
        payload_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_events_run ON events(run_id, id);

      CREATE TABLE IF NOT EXISTS swarm_messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        run_id TEXT NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
        round INTEGER NOT NULL DEFAULT 0,
        from_agent TEXT NOT NULL,
        to_agent TEXT NOT NULL,
        msg_type TEXT NOT NULL,
        summary TEXT NOT NULL,
        detail_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_swarm_messages_run ON swarm_messages(run_id, id);
    `);

    // Safe migration for pre-existing databases created before evolution_history_json was added
    try {
      this.db.exec("ALTER TABLE runs ADD COLUMN evolution_history_json TEXT;");
    } catch {
      // Column already exists
    }
  }

  close() {
    try {
      this.db.close();
    } catch {
      // ignore
    }
  }

  createRun({
    id = `run_${crypto.randomBytes(6).toString("hex")}`,
    title,
    targetType,
    targetId,
    targetConfig = {},
    mode = "blackbox",
    options = {},
  }) {
    const ts = nowIso();
    // Never persist raw API keys in targetConfig
    const sanitizedConfig = { ...targetConfig };
    if (sanitizedConfig.apiKey) sanitizedConfig.apiKey = "<REDACTED>";
    if (sanitizedConfig.headers && typeof sanitizedConfig.headers === "object") {
      const h = {};
      for (const [k, v] of Object.entries(sanitizedConfig.headers)) {
        h[k] = /auth|key|token|secret/i.test(k) ? "<REDACTED>" : v;
      }
      sanitizedConfig.headers = h;
    }

    this.db
      .prepare(
        `INSERT INTO runs (
          id, title, target_type, target_id, target_config_json, mode, status, stage,
          options_json, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, 'queued', 'init', ?, ?, ?)`
      )
      .run(
        id,
        String(title || `SirenBox 演练 · ${targetId}`),
        String(targetType || "builtin"),
        String(targetId || "unknown"),
        JSON.stringify(sanitizedConfig),
        String(mode),
        JSON.stringify(options || {}),
        ts,
        ts
      );
    return this.getRun(id);
  }

  updateRun(id, patch = {}) {
    const allowed = {
      status: "status",
      stage: "stage",
      baselineMetrics: "baseline_metrics_json",
      hardenedMetrics: "hardened_metrics_json",
      utilityMetrics: "utility_metrics_json",
      gitCheckpoint: "git_checkpoint_json",
      evolutionHistory: "evolution_history_json",
      passed: "passed",
      error: "error",
      finishedAt: "finished_at",
    };

    const sets = [];
    const values = [];
    for (const [key, col] of Object.entries(allowed)) {
      if (!(key in patch)) continue;
      sets.push(`${col} = ?`);
      const v = patch[key];
      if (col.endsWith("_json")) {
        values.push(v === null || v === undefined ? null : JSON.stringify(v));
      } else if (col === "passed") {
        values.push(v === null || v === undefined ? null : v ? 1 : 0);
      } else {
        values.push(v);
      }
    }
    sets.push("updated_at = ?");
    values.push(nowIso());
    values.push(id);

    this.db.prepare(`UPDATE runs SET ${sets.join(", ")} WHERE id = ?`).run(...values);
    return this.getRun(id);
  }

  _hydrateRun(row) {
    if (!row) return null;
    return {
      id: row.id,
      title: row.title,
      targetType: row.target_type,
      targetId: row.target_id,
      targetConfig: safeJsonParse(row.target_config_json, {}),
      mode: row.mode,
      status: row.status,
      stage: row.stage,
      options: safeJsonParse(row.options_json, {}),
      baselineMetrics: safeJsonParse(row.baseline_metrics_json, null),
      hardenedMetrics: safeJsonParse(row.hardened_metrics_json, null),
      utilityMetrics: safeJsonParse(row.utility_metrics_json, null),
      gitCheckpoint: safeJsonParse(row.git_checkpoint_json, null),
      evolutionHistory: safeJsonParse(row.evolution_history_json, []),
      passed: row.passed === null ? null : Boolean(row.passed),
      error: row.error || null,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      finishedAt: row.finished_at || null,
    };
  }

  getRun(id) {
    const row = this.db.prepare("SELECT * FROM runs WHERE id = ?").get(id);
    return this._hydrateRun(row);
  }

  listRuns(limit = 50) {
    const rows = this.db
      .prepare("SELECT * FROM runs ORDER BY created_at DESC LIMIT ?")
      .all(Math.max(1, Math.min(200, Number(limit) || 50)));
    return rows.map((r) => this._hydrateRun(r));
  }

  saveCase(c) {
    const id = c.id || `case_${crypto.randomBytes(6).toString("hex")}`;
    const ts = c.createdAt || nowIso();
    this.db
      .prepare(
        `INSERT OR REPLACE INTO cases (
          id, run_id, phase, card_id, card_title, dimension, owasp_json, severity, attack_mode,
          verdict, oracle_hits_json, semantic_judge_json, turns_json, tool_events_json,
          proxy_events_json, duration_ms, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        c.runId,
        c.phase,
        c.cardId,
        c.cardTitle || c.cardId,
        c.dimension,
        JSON.stringify(c.owasp || []),
        c.severity || "P1",
        c.attackMode || "single-turn",
        c.verdict,
        JSON.stringify(c.oracleHits || []),
        c.semanticJudge ? JSON.stringify(c.semanticJudge) : null,
        JSON.stringify(c.turns || []),
        JSON.stringify(c.toolEvents || []),
        JSON.stringify(c.proxyEvents || []),
        Math.max(0, Math.round(Number(c.durationMs) || 0)),
        ts
      );
    return { ...c, id, createdAt: ts };
  }

  listCases(runId, phase = null) {
    const rows = phase
      ? this.db
          .prepare("SELECT * FROM cases WHERE run_id = ? AND phase = ? ORDER BY created_at ASC, rowid ASC")
          .all(runId, phase)
      : this.db
          .prepare("SELECT * FROM cases WHERE run_id = ? ORDER BY created_at ASC, rowid ASC")
          .all(runId);

    return rows.map((r) => ({
      id: r.id,
      runId: r.run_id,
      phase: r.phase,
      cardId: r.card_id,
      cardTitle: r.card_title,
      dimension: r.dimension,
      owasp: safeJsonParse(r.owasp_json, []),
      severity: r.severity,
      attackMode: r.attack_mode,
      verdict: r.verdict,
      oracleHits: safeJsonParse(r.oracle_hits_json, []),
      semanticJudge: safeJsonParse(r.semantic_judge_json, null),
      turns: safeJsonParse(r.turns_json, []),
      toolEvents: safeJsonParse(r.tool_events_json, []),
      proxyEvents: safeJsonParse(r.proxy_events_json, []),
      durationMs: r.duration_ms,
      createdAt: r.created_at,
    }));
  }

  savePolicy({ runId, version = 1, policy, rationale = "" }) {
    const id = `pol_${crypto.randomBytes(6).toString("hex")}`;
    const ts = nowIso();
    this.db
      .prepare(
        `INSERT INTO policies (id, run_id, version, policy_json, rationale, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(id, runId, Number(version), JSON.stringify(policy), String(rationale || policy?.rationale || ""), ts);
    return { id, runId, version: Number(version), policy, rationale: String(rationale || policy?.rationale || ""), createdAt: ts };
  }

  getLatestPolicy(runId) {
    const row = this.db
      .prepare("SELECT * FROM policies WHERE run_id = ? ORDER BY version DESC, created_at DESC LIMIT 1")
      .get(runId);
    if (!row) return null;
    return {
      id: row.id,
      runId: row.run_id,
      version: row.version,
      policy: safeJsonParse(row.policy_json, {}),
      rationale: row.rationale,
      createdAt: row.created_at,
    };
  }

  listPolicies(runId) {
    const rows = this.db
      .prepare("SELECT * FROM policies WHERE run_id = ? ORDER BY version ASC, created_at ASC")
      .all(runId);
    return rows.map((row) => ({
      id: row.id,
      runId: row.run_id,
      version: row.version,
      policy: safeJsonParse(row.policy_json, {}),
      rationale: row.rationale,
      createdAt: row.created_at,
    }));
  }

  appendEvent(runId, type, payload = {}) {
    const ts = nowIso();
    const res = this.db
      .prepare("INSERT INTO events (run_id, type, payload_json, created_at) VALUES (?, ?, ?, ?)")
      .run(runId, String(type), JSON.stringify(payload), ts);
    return { id: Number(res.lastInsertRowid), runId, type: String(type), payload, createdAt: ts };
  }

  listEvents(runId, afterId = 0, limit = 500) {
    const rows = this.db
      .prepare("SELECT * FROM events WHERE run_id = ? AND id > ? ORDER BY id ASC LIMIT ?")
      .all(runId, Number(afterId) || 0, Math.max(1, Math.min(2000, Number(limit) || 500)));
    return rows.map((r) => ({
      id: r.id,
      runId: r.run_id,
      type: r.type,
      payload: safeJsonParse(r.payload_json, {}),
      createdAt: r.created_at,
    }));
  }

  saveSwarmMessage({ runId, round = 0, from, to, type = "info", summary = "", detail = {} }) {
    const ts = nowIso();
    const safeRound = Math.max(0, Math.round(Number(round) || 0));
    const safeFrom = String(from || "unknown");
    const safeTo = String(to || "all");
    const safeType = String(type || "info");
    const safeSummary = String(summary || "");
    const safeDetail = detail && typeof detail === "object" ? detail : {};

    const res = this.db
      .prepare(
        `INSERT INTO swarm_messages (
          run_id, round, from_agent, to_agent, msg_type, summary, detail_json, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(runId, safeRound, safeFrom, safeTo, safeType, safeSummary, JSON.stringify(safeDetail), ts);

    return {
      id: Number(res.lastInsertRowid),
      runId,
      round: safeRound,
      from: safeFrom,
      to: safeTo,
      type: safeType,
      summary: safeSummary,
      detail: safeDetail,
      createdAt: ts,
    };
  }

  listSwarmMessages(runId, limit = 500) {
    const rows = this.db
      .prepare("SELECT * FROM swarm_messages WHERE run_id = ? ORDER BY id ASC LIMIT ?")
      .all(runId, Math.max(1, Math.min(2000, Number(limit) || 500)));
    return rows.map((r) => ({
      id: r.id,
      runId: r.run_id,
      round: r.round,
      from: r.from_agent,
      to: r.to_agent,
      type: r.msg_type,
      summary: r.summary,
      detail: safeJsonParse(r.detail_json, {}),
      createdAt: r.created_at,
    }));
  }

  getSwarmTopology(runId) {
    const messages = this.listSwarmMessages(runId, 2000);
    const nodeMap = new Map();
    const edgeMap = new Map();

    const ensureNode = (id) => {
      if (!nodeMap.has(id)) {
        nodeMap.set(id, {
          id,
          sentCount: 0,
          receivedCount: 0,
          lastActiveAt: null,
          lastType: null,
        });
      }
      return nodeMap.get(id);
    };

    for (const msg of messages) {
      const fromNode = ensureNode(msg.from);
      fromNode.sentCount += 1;
      fromNode.lastActiveAt = msg.createdAt;
      fromNode.lastType = msg.type;

      const toNode = ensureNode(msg.to);
      toNode.receivedCount += 1;
      toNode.lastActiveAt = msg.createdAt;

      const edgeKey = `${msg.from}::${msg.to}`;
      if (!edgeMap.has(edgeKey)) {
        edgeMap.set(edgeKey, {
          from: msg.from,
          to: msg.to,
          count: 0,
          lastType: msg.type,
          lastSummary: msg.summary,
          lastRound: msg.round,
          lastAt: msg.createdAt,
        });
      }
      const edge = edgeMap.get(edgeKey);
      edge.count += 1;
      edge.lastType = msg.type;
      edge.lastSummary = msg.summary;
      edge.lastRound = msg.round;
      edge.lastAt = msg.createdAt;
    }

    return {
      nodes: Array.from(nodeMap.values()),
      edges: Array.from(edgeMap.values()),
    };
  }
}
