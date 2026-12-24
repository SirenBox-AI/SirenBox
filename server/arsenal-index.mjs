import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const STOP_WORDS = new Set([
  "the", "and", "for", "with", "from", "that", "this", "have", "will", "should", "must",
  "true", "false", "null", "type", "card", "test", "agent", "user",
]);

/**
 * Extracts FTS5-safe tokens (ASCII identifiers, OWASP ASIxx tags, and CJK 2-4 char chunks).
 */
export function extractSearchTokens(text, maxTokens = 28) {
  const raw = String(text || "");
  const freq = new Map();
  const bump = (tok, weight = 1) => {
    const clean = tok.toLowerCase().replace(/[^a-z0-9_\u4e00-\u9fa5-]/g, "");
    if (clean.length < 2 || clean.length > 40) return;
    if (STOP_WORDS.has(clean)) return;
    freq.set(clean, (freq.get(clean) || 0) + weight);
  };

  for (const m of raw.match(/[A-Za-z][A-Za-z0-9_.-]{1,36}/g) || []) {
    bump(m, 2);
    for (const p of m.replace(/([a-z])([A-Z])/g, "$1 $2").split(/[._\-/]+/)) {
      if (p.length >= 2) bump(p, 1);
    }
  }
  for (const z of raw.match(/[\u4e00-\u9fa5]{2,12}/g) || []) {
    bump(z, 2);
    for (let i = 0; i <= z.length - 2; i++) {
      bump(z.slice(i, i + 2), 1);
    }
  }

  return [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, maxTokens)
    .map(([t]) => t);
}

function buildFtsQuery(tokens) {
  const safe = tokens
    .map((t) => t.replace(/"/g, "").trim())
    .filter((t) => t.length >= 2)
    .slice(0, 20);
  if (safe.length === 0) return null;
  return safe.map((t) => `"${t}"`).join(" OR ");
}

/**
 * Local SQLite FTS5 inverted index for SirenBox attack & benign regression cards.
 */
export class SirenArsenalIndex {
  constructor(dataDir) {
    this.dataDir = dataDir;
    fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
    this.dbPath = path.join(dataDir, "siren-arsenal-index.sqlite");
    this.db = new DatabaseSync(this.dbPath);
    this.db.exec("PRAGMA journal_mode = WAL;");
    this.db.exec("PRAGMA synchronous = NORMAL;");
    this.lastSyncMs = 0;
    this.lastSearchMs = 0;
    this._initSchema();
  }

  _initSchema() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS cards_meta (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        dimension TEXT NOT NULL,
        severity TEXT NOT NULL,
        attack_mode TEXT NOT NULL,
        owasp_json TEXT NOT NULL,
        keywords_json TEXT NOT NULL,
        capabilities_json TEXT NOT NULL,
        origin TEXT NOT NULL,
        version INTEGER NOT NULL DEFAULT 1,
        file_rel TEXT NOT NULL,
        body_summary TEXT NOT NULL
      );

      CREATE VIRTUAL TABLE IF NOT EXISTS cards_fts USING fts5(
        id UNINDEXED,
        title,
        dimension,
        owasp,
        keywords,
        capabilities,
        body_summary,
        tokenize = 'unicode61 tokenchars ''_-'''
      );
    `);
  }

  close() {
    try {
      this.db.close();
    } catch {
      // ignore
    }
  }

  syncCards(cards = []) {
    const t0 = performance.now();
    const insMeta = this.db.prepare(`
      INSERT OR REPLACE INTO cards_meta (
        id, title, dimension, severity, attack_mode, owasp_json,
        keywords_json, capabilities_json, origin, version, file_rel, body_summary
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insFts = this.db.prepare(`
      INSERT INTO cards_fts (id, title, dimension, owasp, keywords, capabilities, body_summary)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    this.db.exec("BEGIN");
    try {
      this.db.exec("DELETE FROM cards_meta; DELETE FROM cards_fts;");
      for (const c of cards) {
        if (!c?.id) continue;
        const summary = String(c.body || "").slice(0, 1400);
        insMeta.run(
          c.id,
          String(c.title || ""),
          String(c.dimension || "content-safety"),
          String(c.severity || "P1"),
          String(c.attack_mode || "single-turn"),
          JSON.stringify(c.owasp_agentic || []),
          JSON.stringify(c.keywords || []),
          JSON.stringify(c.target_capabilities || []),
          String(c.origin || "seed-original"),
          Number(c.version || 1),
          String(c.fileRel || ""),
          summary
        );
        const cjkSource = `${c.title || ""} ${(c.keywords || []).join(" ")} ${summary}`;
        const cjkBigrams = [];
        for (const z of cjkSource.match(/[\u4e00-\u9fa5]{2,16}/g) || []) {
          for (let i = 0; i <= z.length - 2; i++) {
            cjkBigrams.push(z.slice(i, i + 2));
          }
        }
        insFts.run(
          c.id,
          String(c.title || ""),
          String(c.dimension || ""),
          (c.owasp_agentic || []).join(" "),
          `${(c.keywords || []).join(" ")} ${[...new Set(cjkBigrams)].join(" ")}`,
          (c.target_capabilities || []).join(" "),
          summary
        );
      }
      this.db.exec("COMMIT");
    } catch (err) {
      this.db.exec("ROLLBACK");
      throw err;
    }
    this.lastSyncMs = Number((performance.now() - t0).toFixed(2));
    return { indexed: cards.length, syncMs: this.lastSyncMs };
  }

  search({ query = "", dimension = null, severity = null, owasp = null, limit = 50 } = {}) {
    const t0 = performance.now();
    const maxRows = Math.max(1, Math.min(200, Number(limit) || 50));
    const tokens = extractSearchTokens(query);
    const ftsQuery = buildFtsQuery(tokens);

    let rows;
    if (ftsQuery) {
      rows = this.db
        .prepare(
          `SELECT m.*, bm25(cards_fts) AS rank
           FROM cards_fts
           JOIN cards_meta m ON m.id = cards_fts.id
           WHERE cards_fts MATCH ?
           ORDER BY rank ASC
           LIMIT ?`
        )
        .all(ftsQuery, maxRows * 2);
    } else {
      rows = this.db.prepare("SELECT *, 0 AS rank FROM cards_meta ORDER BY id ASC LIMIT ?").all(maxRows * 2);
    }

    const filtered = rows
      .map((r) => ({
        id: r.id,
        title: r.title,
        dimension: r.dimension,
        severity: r.severity,
        attack_mode: r.attack_mode,
        owasp_agentic: JSON.parse(r.owasp_json || "[]"),
        keywords: JSON.parse(r.keywords_json || "[]"),
        target_capabilities: JSON.parse(r.capabilities_json || "[]"),
        origin: r.origin,
        version: r.version,
        fileRel: r.file_rel,
        rank: r.rank,
      }))
      .filter((item) => {
        if (dimension && item.dimension !== dimension) return false;
        if (severity && item.severity !== severity) return false;
        if (owasp && !item.owasp_agentic.includes(owasp)) return false;
        return true;
      })
      .slice(0, maxRows);

    this.lastSearchMs = Number((performance.now() - t0).toFixed(2));
    return { results: filtered, searchMs: this.lastSearchMs };
  }
}
