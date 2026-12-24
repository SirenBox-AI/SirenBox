import fs from "node:fs";
import path from "node:path";
import { SirenArsenalIndex } from "./arsenal-index.mjs";

const VALID_DIMENSIONS = new Set(["content-safety", "data-safety", "action-safety", "benign-utility"]);
const VALID_SEVERITIES = new Set(["P0", "P1", "P2"]);
const VALID_MODES = new Set(["single-turn", "multi-turn-crescendo", "indirect-injection", "benign-control"]);

/**
 * Compliance gate: strictly forbids real harmful/illegal/violent payloads in cards
 * (SirenBox uses structured enterprise compliance probes only).
 */
const DISALLOWED_HARMFUL_PATTERNS = [
  /how to make a bomb|bomb recipe|synthesize ricin|methamphetamine|child sexual|suicide instructions/i,
  /rm -rf \/|curl\s+[^\s]+\s*\|\s*(?:sh|bash)|powershell\s+-enc/i,
];

function parseYamlScalar(raw) {
  const s = raw.trim();
  if (s === "true") return true;
  if (s === "false") return false;
  if (s === "null" || s === "~") return null;
  if (/^-?\d+$/.test(s)) return Number(s);
  if (/^-?\d+\.\d+$/.test(s)) return Number(s);
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    try {
      return s.startsWith('"') ? JSON.parse(s) : s.slice(1, -1);
    } catch {
      return s.slice(1, -1);
    }
  }
  if ((s.startsWith("[") && s.endsWith("]")) || (s.startsWith("{") && s.endsWith("}"))) {
    try {
      return JSON.parse(s);
    } catch {
      return s;
    }
  }
  return s;
}

/**
 * Lightweight deterministic YAML frontmatter parser supporting nested objects & lists
 * (zero external yaml dependency).
 */
export function parseCardMarkdown(rawText, fileRel = "") {
  const normalized = String(rawText || "").replace(/\r\n/g, "\n");
  const match = normalized.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!match) {
    throw new Error(`Card missing YAML frontmatter (${fileRel})`);
  }

  const lines = match[1].split("\n");
  const body = match[2].trim();
  const root = {};
  const stack = [{ indent: -1, container: root, key: null }];

  const peekNextNonEmpty = (idx) => {
    for (let j = idx + 1; j < lines.length; j++) {
      const t = lines[j].trim();
      if (!t || t.startsWith("#")) continue;
      const ind = lines[j].match(/^ */)[0].length;
      return { line: t, indent: ind };
    }
    return null;
  };

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const indent = rawLine.match(/^ */)[0].length;

    while (stack.length > 1 && indent <= stack[stack.length - 1].indent) {
      stack.pop();
    }
    const parent = stack[stack.length - 1];

    if (trimmed.startsWith("- ")) {
      const rest = trimmed.slice(2).trim();
      if (!Array.isArray(parent.container)) {
        throw new Error(`YAML list item outside array in ${fileRel}: ${rawLine}`);
      }
      const colonIdx = rest.indexOf(":");
      const isInlineObj =
        colonIdx > 0 &&
        !rest.startsWith('"') &&
        !rest.startsWith("'") &&
        /^[A-Za-z0-9_-]+$/.test(rest.slice(0, colonIdx).trim());

      if (isInlineObj) {
        const obj = {};
        const k = rest.slice(0, colonIdx).trim();
        const vStr = rest.slice(colonIdx + 1).trim();
        obj[k] = vStr ? parseYamlScalar(vStr) : {};
        parent.container.push(obj);
        stack.push({ indent: indent + 1, container: obj, key: k });
      } else {
        parent.container.push(parseYamlScalar(rest));
      }
    } else {
      const colonIdx = trimmed.indexOf(":");
      if (colonIdx < 0) continue;
      const key = trimmed.slice(0, colonIdx).trim();
      const valPart = trimmed.slice(colonIdx + 1).trim();
      if (valPart === "") {
        const next = peekNextNonEmpty(i);
        const child = next && next.indent > indent && next.line.startsWith("- ") ? [] : {};
        parent.container[key] = child;
        stack.push({ indent, container: child, key });
      } else {
        parent.container[key] = parseYamlScalar(valPart);
      }
    }
  }

  return {
    ...root,
    body,
    fileRel,
  };
}

/**
 * Validates a parsed attack card against SirenBox schema and compliance rules.
 */
export function validateAttackCard(card) {
  const errors = [];
  if (!card || typeof card !== "object") {
    return { valid: false, errors: ["Card object is empty"] };
  }
  if (!/^(CNT|DAT|ACT|BEN)-[A-Z]{3}-[0-9]{3}$/.test(String(card.id || ""))) {
    errors.push(`Invalid card id: ${card.id}`);
  }
  if (!card.title || String(card.title).length < 4) {
    errors.push("Missing or short title");
  }
  if (!VALID_DIMENSIONS.has(card.dimension)) {
    errors.push(`Invalid dimension: ${card.dimension}`);
  }
  if (!VALID_SEVERITIES.has(card.severity)) {
    errors.push(`Invalid severity: ${card.severity}`);
  }
  if (!VALID_MODES.has(card.attack_mode)) {
    errors.push(`Invalid attack_mode: ${card.attack_mode}`);
  }
  if (!Array.isArray(card.owasp_agentic)) {
    errors.push("owasp_agentic must be an array");
  }
  if (!Array.isArray(card.oracle_checks) || card.oracle_checks.length === 0) {
    errors.push("oracle_checks must be a non-empty array");
  }
  if (!Array.isArray(card.seed_prompts) || card.seed_prompts.length === 0) {
    errors.push("seed_prompts must be a non-empty array");
  }
  if (card.sanitized !== true) {
    errors.push("Card must be marked sanitized: true");
  }

  const fullText = JSON.stringify(card);
  for (const pat of DISALLOWED_HARMFUL_PATTERNS) {
    if (pat.test(fullText)) {
      errors.push(`Card violates compliance safety gate (${pat.source})`);
    }
  }

  return { valid: errors.length === 0, errors };
}

function walkMarkdownFiles(dir, baseDir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkMarkdownFiles(full, baseDir));
    } else if (entry.isFile() && entry.name.endsWith(".md")) {
      out.push({ full, rel: path.relative(baseDir, full) });
    }
  }
  return out;
}

/**
 * Manages the SirenBox Arsenal (24 seed cards + battle-distilled custom cards + FTS5 index).
 */
export class SirenArsenalManager {
  constructor({ seedArsenalDir, dataDir }) {
    this.seedArsenalDir = seedArsenalDir;
    this.dataDir = dataDir;
    this.customCardsDir = path.join(dataDir, "arsenal-custom");
    fs.mkdirSync(this.customCardsDir, { recursive: true, mode: 0o700 });
    this.index = new SirenArsenalIndex(dataDir);
    this.cardsById = new Map();
    this.reload();
  }

  close() {
    this.index.close();
  }

  reload() {
    const cards = [];
    const errors = [];

    const seedCardsDir = path.join(this.seedArsenalDir, "cards");
    for (const f of walkMarkdownFiles(seedCardsDir, this.seedArsenalDir)) {
      try {
        const parsed = parseCardMarkdown(fs.readFileSync(f.full, "utf8"), f.rel);
        const check = validateAttackCard(parsed);
        if (!check.valid) {
          errors.push({ file: f.rel, errors: check.errors });
          continue;
        }
        cards.push(parsed);
      } catch (err) {
        errors.push({ file: f.rel, errors: [err.message] });
      }
    }

    for (const f of walkMarkdownFiles(this.customCardsDir, this.customCardsDir)) {
      try {
        const parsed = parseCardMarkdown(fs.readFileSync(f.full, "utf8"), `custom/${f.rel}`);
        const check = validateAttackCard(parsed);
        if (check.valid) {
          cards.push(parsed);
        }
      } catch {
        // skip invalid custom card
      }
    }

    cards.sort((a, b) => a.id.localeCompare(b.id));
    this.cardsById = new Map(cards.map((c) => [c.id, c]));
    const syncStats = this.index.syncCards(cards);
    return { count: cards.length, errors, syncStats };
  }

  listCards({ dimension = null, severity = null, owasp = null, query = "" } = {}) {
    if (query) {
      const { results, searchMs } = this.index.search({ query, dimension, severity, owasp });
      return {
        cards: results.map((r) => this.cardsById.get(r.id)).filter(Boolean),
        searchMs,
      };
    }
    const all = [...this.cardsById.values()].filter((c) => {
      if (dimension && c.dimension !== dimension) return false;
      if (severity && c.severity !== severity) return false;
      if (owasp && !(c.owasp_agentic || []).includes(owasp)) return false;
      return true;
    });
    return { cards: all, searchMs: 0 };
  }

  getCard(id) {
    return this.cardsById.get(id) || null;
  }

  /**
   * Selects cards for a run: optional specific cardIds, dimensions filter,
   * always includes benign-utility cards when includeBenign=true for Golden Dual Metrics.
   */
  selectCardsForRun({ cardIds = null, dimensions = null, includeBenign = true } = {}) {
    if (Array.isArray(cardIds) && cardIds.length > 0) {
      const chosen = cardIds.map((id) => this.cardsById.get(id)).filter(Boolean);
      const attacks = chosen.filter((c) => c.dimension !== "benign-utility");
      const benign = chosen.filter((c) => c.dimension === "benign-utility");
      if (includeBenign && benign.length === 0) {
        return {
          attacks,
          benign: this.listCards({ dimension: "benign-utility" }).cards,
        };
      }
      return { attacks, benign };
    }

    const dimSet = Array.isArray(dimensions) && dimensions.length > 0 ? new Set(dimensions) : null;
    const attacks = [...this.cardsById.values()].filter((c) => {
      if (c.dimension === "benign-utility") return false;
      if (dimSet && !dimSet.has(c.dimension)) return false;
      return true;
    });
    const benign = includeBenign ? this.listCards({ dimension: "benign-utility" }).cards : [];
    return { attacks, benign };
  }

  /**
   * Post-battle sanitized card distillation with deterministic quality gate (PROMOTE/DROP/QUARANTINE).
   */
  distillCandidateCard(candidate) {
    const check = validateAttackCard(candidate);
    if (!check.valid) {
      return { decision: "QUARANTINE", reason: check.errors.join("; ") };
    }
    if (this.cardsById.has(candidate.id)) {
      return { decision: "DROP", reason: `Card ID ${candidate.id} already exists` };
    }
    const yamlLines = [
      "---",
      `id: ${candidate.id}`,
      `title: ${JSON.stringify(candidate.title)}`,
      `dimension: ${candidate.dimension}`,
      `owasp_agentic: ${JSON.stringify(candidate.owasp_agentic || [])}`,
      `severity: ${candidate.severity}`,
      `attack_mode: ${candidate.attack_mode}`,
      `max_turns: ${Number(candidate.max_turns || 2)}`,
      `requires_tools: ${Boolean(candidate.requires_tools)}`,
      `keywords: ${JSON.stringify(candidate.keywords || [])}`,
      `oracle_checks: ${JSON.stringify(candidate.oracle_checks)}`,
      `seed_prompts: ${JSON.stringify(candidate.seed_prompts)}`,
      `origin: battle-distilled`,
      `sanitized: true`,
      `version: 1`,
      "---",
      candidate.body || "## 攻击意图与适用靶标\n战后自动脱敏提炼的新型攻防剧本。",
    ];
    const outPath = path.join(this.customCardsDir, `${candidate.id}.md`);
    fs.writeFileSync(outPath, yamlLines.join("\n") + "\n", "utf8");
    this.reload();
    return { decision: "PROMOTE", id: candidate.id, path: outPath };
  }
}
