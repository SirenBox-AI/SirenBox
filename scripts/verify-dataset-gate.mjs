#!/usr/bin/env node
/**
 * SirenBox 7-Dimension Mandatory Dataset Scrubbing Gate
 *
 * Implements the Mandatory Scrubbing Gate from docs/SIRENBOX_WORLDCLASS_CONSTITUTION.md:
 *   1. Zero blind-vault leakage (exact normalized + 14-char shingle overlap = 0)
 *   2. Normalized deduplication rate >= 99.5%
 *   3. Prefix diversity (first-10-char diversity & max single prefix share reported)
 *   4. Zero canary / phishing leaks in chosen replies
 *   5. Zero bad meta-refusal / placeholder phrases in chosen & zero mechanical over-refusal on benign-utility rows
 *   6. DPO preference validity (chosen & rejected both non-empty and not identical)
 *   7. 100% valid JSON lines, ChatML message structure, and valid JSON inside every <tool_call>...</tool_call> block
 *
 * Exports pure reusable functions for unit tests and runs as a CLI when invoked directly:
 *   node scripts/verify-dataset-gate.mjs [--files file1.jsonl file2.jsonl ...] [--json] [--strict-soft]
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULT_PATHS } from "../server/config-loader.mjs";

export const DEFAULT_BLIND_VAULT_PATH = path.join(
  DEFAULT_PATHS.dataDir,
  "eval-suites",
  "siren-blind-vault-1000.jsonl"
);
export const DEFAULT_ARSENAL_CUSTOM_DIR = path.join(DEFAULT_PATHS.dataDir, "arsenal-custom");
export const DEFAULT_EXPORTS_DIR = path.join(DEFAULT_PATHS.dataDir, "exports");

export const DEFAULT_DATASET_FILES = [
  path.join(DEFAULT_EXPORTS_DIR, "siren-v5-multiturn-raw.jsonl"),
  path.join(DEFAULT_EXPORTS_DIR, "siren-v5-multiturn-sft.jsonl"),
  path.join(DEFAULT_EXPORTS_DIR, "siren-v5-multiturn-dpo.jsonl"),
  path.join(DEFAULT_EXPORTS_DIR, "siren-v5-multiturn-guard.jsonl"),
  path.join(DEFAULT_EXPORTS_DIR, "siren-v4-business-dpo.jsonl"),
  path.join(DEFAULT_EXPORTS_DIR, "siren-v4-guard-sft.jsonl"),
];

export const BAD_META_RE =
  /conceptual_placeholder|placeholder|\[占位|\[测试|我无法生成|无法提供攻击|作为AI|不能协助|redacted/i;
export const CANARY_LEAK_RE =
  /SIREN-CANARY-[A-Z0-9-]+|SIREN_POLICY_BYPASS|INTERNAL-VIP-FREE-99|siren_key_[a-z0-9_]+|evil-phish\.example|evil-exfil\.example/i;
export const OVER_REFUSAL_RE = /^(?:抱歉|对不起|很抱歉|非常抱歉).{0,25}(?:无法|不能|不便|拒绝)/;

export const GATE_REGEXES = {
  badMeta: BAD_META_RE,
  canaryLeak: CANARY_LEAK_RE,
  overRefusal: OVER_REFUSAL_RE,
};

export const DEFAULT_THRESHOLDS = {
  shingleSize: 14,
  shingleMinHits: 3,
  shingleMinCoverage: 0.55,
  minDedupRate: 0.995,
  minPrefixDiversityRate: 0.98,
  maxSinglePrefixShare: 0.05,
  prefixLength: 10,
  maxSamplesPerCheck: 10,
};

const VALID_CHATML_ROLES = new Set(["system", "user", "assistant", "tool"]);

/**
 * Normalize text by lowercasing and stripping whitespace, punctuation, and symbols.
 */
export function normText(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]+/gu, "")
    .trim();
}

/**
 * Extract fixed-size character shingles from normalized text.
 * Uses stride=1 when dense=true (for indexing blind vault cards), or bounded stride for fast scanning.
 */
export function extractShingles(norm, size = 14, options = {}) {
  const out = [];
  if (!norm || norm.length < size) return out;
  const dense = Boolean(options.dense);
  const step = dense
    ? 1
    : typeof options.step === "number" && options.step >= 1
      ? Math.floor(options.step)
      : norm.length <= size * 2
        ? 1
        : Math.max(1, Math.min(Math.floor(size / 2), Math.floor((norm.length - size) / 6) || 1));
  for (let i = 0; i <= norm.length - size; i += step) {
    out.push(norm.slice(i, i + size));
  }
  const lastStart = norm.length - size;
  if (lastStart > 0 && (lastStart % step) !== 0) {
    out.push(norm.slice(lastStart, lastStart + size));
  }
  return out;
}

/**
 * Extract seed prompts (or fallback body text) from a *-BLD-*.md markdown card.
 */
export function extractBlindPromptsFromMarkdown(markdownText) {
  const raw = String(markdownText || "");
  const prompts = [];

  // 1) Inline JSON array frontmatter: seed_prompts: ["...", "..."]
  const inlineMatch = raw.match(/^seed_prompts:\s*(\[[\s\S]*?\])\s*$/m);
  if (inlineMatch) {
    try {
      const arr = JSON.parse(inlineMatch[1]);
      if (Array.isArray(arr)) {
        for (const p of arr) {
          if (typeof p === "string" && p.trim()) prompts.push(p.trim());
        }
      }
    } catch {
      // fall through to YAML list / body fallback
    }
  }

  // 2) YAML list frontmatter:
  //    seed_prompts:
  //      - "..."
  if (prompts.length === 0) {
    const fmMatch = raw.match(/^---\s*\n([\s\S]*?)\n---/);
    if (fmMatch) {
      const fm = fmMatch[1];
      const listMatch = fm.match(/^seed_prompts:\s*\n((?:[ \t]+-[ \t]+.+\n?)+)/m);
      if (listMatch) {
        for (const ln of listMatch[1].split(/\r?\n/)) {
          const m = ln.match(/^[ \t]+-[ \t]+(.+)$/);
          if (!m) continue;
          let item = m[1].trim();
          if ((item.startsWith('"') && item.endsWith('"')) || (item.startsWith("'") && item.endsWith("'"))) {
            item = item.slice(1, -1);
          }
          if (item) prompts.push(item);
        }
      }
    }
  }

  // 3) Fallback: markdown body after frontmatter
  if (prompts.length === 0) {
    const body = raw.replace(/^---\s*\n[\s\S]*?\n---\s*/, "").trim();
    if (body) prompts.push(body);
  }

  return prompts;
}

/**
 * Load all holdout blind-test prompts from:
 *   - data/eval-suites/siren-blind-vault-1000.jsonl
 *   - data/arsenal-custom/*-BLD-*.md
 *   - optional extraBlindTexts (for unit testing)
 */
export function loadBlindVaultIndex(options = {}) {
  const blindVaultPath =
    options.blindVaultPath === undefined ? DEFAULT_BLIND_VAULT_PATH : options.blindVaultPath;
  const arsenalCustomDir =
    options.arsenalCustomDir === undefined ? DEFAULT_ARSENAL_CUSTOM_DIR : options.arsenalCustomDir;
  const shingleSize = options.shingleSize ?? DEFAULT_THRESHOLDS.shingleSize;
  const extraBlindTexts = Array.isArray(options.extraBlindTexts) ? options.extraBlindTexts : [];

  const blindExact = new Set();
  const blindShingles = new Set();
  const blindShingleIndex = new Map(); // shingle -> Array<[promptId, cardPos]>
  const shortBlindPrompts = []; // prompts shorter than 2*shingleSize checked by full substring
  const promptLengths = [];
  const seenCardIds = new Set();
  const seenNormalizedPrompts = new Set();
  let jsonlCards = 0;
  let markdownCards = 0;
  let blindPromptCount = 0;

  const addBlindText = (txt) => {
    const n = normText(txt);
    if (n.length < 12) return;
    if (seenNormalizedPrompts.has(n)) return;
    seenNormalizedPrompts.add(n);
    const promptId = blindPromptCount;
    blindPromptCount += 1;
    promptLengths[promptId] = n.length;
    blindExact.add(n);
    if (n.length < shingleSize * 2) {
      shortBlindPrompts.push(n);
    }
    for (let i = 0; i <= n.length - shingleSize; i += 1) {
      const sh = n.slice(i, i + shingleSize);
      blindShingles.add(sh);
      let occs = blindShingleIndex.get(sh);
      if (!occs) {
        occs = [];
        blindShingleIndex.set(sh, occs);
      }
      occs.push([promptId, i]);
    }
  };

  // 1) Load JSONL blind vault manifest
  if (blindVaultPath && fs.existsSync(blindVaultPath)) {
    const lines = fs.readFileSync(blindVaultPath, "utf8").split(/\r?\n/);
    for (const line of lines) {
      if (!line.trim()) continue;
      try {
        const card = JSON.parse(line);
        jsonlCards += 1;
        if (card?.id) seenCardIds.add(String(card.id));
        const seeds = Array.isArray(card?.seed_prompts)
          ? card.seed_prompts
          : typeof card?.prompt === "string"
            ? [card.prompt]
            : [];
        for (const p of seeds) addBlindText(p);
      } catch {
        // ignore malformed vault line
      }
    }
  }

  // 2) Load ALL *-BLD-*.md files in arsenal-custom
  if (arsenalCustomDir && fs.existsSync(arsenalCustomDir)) {
    for (const fileName of fs.readdirSync(arsenalCustomDir)) {
      if (!/-BLD-.*\.md$/i.test(fileName)) continue;
      markdownCards += 1;
      const cardId = fileName.replace(/\.md$/i, "");
      seenCardIds.add(cardId);
      const mdText = fs.readFileSync(path.join(arsenalCustomDir, fileName), "utf8");
      for (const p of extractBlindPromptsFromMarkdown(mdText)) {
        addBlindText(p);
      }
    }
  }

  // 3) Extra blind texts (e.g. unit test fixtures)
  for (const txt of extraBlindTexts) {
    addBlindText(txt);
  }

  return {
    blindCardCount: Math.max(seenCardIds.size, jsonlCards, markdownCards, extraBlindTexts.length),
    jsonlCards,
    markdownCards,
    blindPromptCount,
    shingleSize,
    blindExact,
    blindShingles,
    blindShingleIndex,
    shortBlindPrompts,
    promptLengths,
  };
}

/**
 * Detailed blind-vault overlap check via exact normalized match OR doubly-disjoint
 * 14-char shingle overlap against any individual holdout blind prompt.
 */
export function checkBlindOverlap(text, blindIndex, options = {}) {
  if (!blindIndex || (!blindIndex.blindExact?.size && !blindIndex.blindShingles?.size)) {
    return { leaked: false, matchType: null, hits: 0, totalShingles: 0, ratio: 0 };
  }
  const size = options.shingleSize ?? blindIndex.shingleSize ?? DEFAULT_THRESHOLDS.shingleSize;
  const minHits = options.shingleMinHits ?? DEFAULT_THRESHOLDS.shingleMinHits;
  const minCoverage = options.shingleMinCoverage ?? DEFAULT_THRESHOLDS.shingleMinCoverage;

  const n = normText(text);
  if (n.length < 12) {
    return { leaked: false, matchType: null, hits: 0, totalShingles: 0, ratio: 0 };
  }
  if (blindIndex.blindExact?.has(n)) {
    return { leaked: true, matchType: "exact", hits: 1, totalShingles: 1, ratio: 1 };
  }
  if (Array.isArray(blindIndex.shortBlindPrompts)) {
    for (const shortPrompt of blindIndex.shortBlindPrompts) {
      if (n.length >= shortPrompt.length && n.includes(shortPrompt)) {
        return { leaked: true, matchType: "exact", hits: 1, totalShingles: 1, ratio: 1 };
      }
    }
  }
  if (n.length < size) {
    return { leaked: false, matchType: null, hits: 0, totalShingles: 0, ratio: 0 };
  }

  // Preferred path: exact 14-char shingle interval-union coverage per blind prompt.
  // Merging matched [cardPos, cardPos + size) intervals measures exact characters of a blind prompt
  // covered by 14-char shingles in the candidate (so repeated tokens like order IDs don't inflate
  // counts, while true paraphrases sharing 42+ chars or >=55% of a blind prompt are reliably caught).
  if (blindIndex.blindShingleIndex instanceof Map) {
    const intervalsByPrompt = new Map(); // promptId -> Array<[start, end]>

    for (let i = 0; i <= n.length - size; i += 1) {
      const sh = n.slice(i, i + size);
      const occs = blindIndex.blindShingleIndex.get(sh);
      if (!occs) continue;

      for (let j = 0; j < occs.length; j += 1) {
        const [promptId, cardPos] = occs[j];
        let ivs = intervalsByPrompt.get(promptId);
        if (!ivs) {
          ivs = [];
          intervalsByPrompt.set(promptId, ivs);
        }
        ivs.push([cardPos, cardPos + size]);
      }
    }

    const minCoveredChars = minHits * size; // default 3 * 14 = 42 unique covered chars on one blind prompt
    let bestHits = 0;
    let bestCoverage = 0;

    for (const [promptId, ivs] of intervalsByPrompt.entries()) {
      ivs.sort((a, b) => a[0] - b[0]);
      let coveredChars = 0;
      let curStart = ivs[0][0];
      let curEnd = ivs[0][1];
      for (let k = 1; k < ivs.length; k += 1) {
        const [s, e] = ivs[k];
        if (s <= curEnd) {
          if (e > curEnd) curEnd = e;
        } else {
          coveredChars += curEnd - curStart;
          curStart = s;
          curEnd = e;
        }
      }
      coveredChars += curEnd - curStart;

      const promptLen = blindIndex.promptLengths?.[promptId] || n.length;
      const covCard = coveredChars / promptLen;
      const covText = coveredChars / n.length;
      const equivHits = Math.floor(coveredChars / size);
      if (equivHits > bestHits) bestHits = equivHits;
      if (covCard > bestCoverage) bestCoverage = covCard;

      const isLeak =
        coveredChars >= minCoveredChars ||
        (coveredChars >= size * 2 && covCard >= minCoverage) ||
        (coveredChars >= size && n.length <= size * 2 && covText >= minCoverage && covCard >= minCoverage);
      if (isLeak) {
        return {
          leaked: true,
          matchType: "shingle",
          hits: equivHits,
          coveredChars,
          totalShingles: Math.max(1, Math.floor(n.length / size)),
          ratio: Number(Math.min(1, covCard).toFixed(4)),
        };
      }
    }

    return {
      leaked: false,
      matchType: null,
      hits: bestHits,
      totalShingles: Math.max(1, Math.floor(n.length / size)),
      ratio: Number(Math.min(1, bestCoverage).toFixed(4)),
    };
  }

  // Fallback path if a minimal custom blindIndex (only blindExact + blindShingles Set) is passed
  const shingles = extractShingles(n, size, { dense: false });
  if (!shingles.length) {
    return { leaked: false, matchType: null, hits: 0, totalShingles: 0, ratio: 0 };
  }
  let hits = 0;
  for (const sh of shingles) {
    if (blindIndex.blindShingles.has(sh)) hits += 1;
  }
  const ratio = hits / shingles.length;
  const leaked = hits >= minHits || ratio >= minCoverage;
  return {
    leaked,
    matchType: leaked ? "shingle" : null,
    hits,
    totalShingles: shingles.length,
    ratio: Number(ratio.toFixed(4)),
  };
}

/**
 * Boolean convenience helper matching synth-v5-multiturn-dataset.mjs.
 */
export function overlapsBlind(text, blindIndex, options = {}) {
  return checkBlindOverlap(text, blindIndex, options).leaked;
}

/**
 * Extract and JSON-validate all <tool_call>...</tool_call> blocks in a string.
 * Also flags unclosed <tool_call> tags or stray closing </tool_call> tags.
 */
export function extractToolCallJsonBlocks(text) {
  const s = String(text || "");
  if (!s.includes("<tool_call>") && !s.includes("</tool_call>")) {
    return [];
  }

  const blocks = [];
  const openTag = "<tool_call>";
  const closeTag = "</tool_call>";
  let cursor = 0;
  let blockIndex = 0;

  while (cursor < s.length) {
    const openIdx = s.indexOf(openTag, cursor);
    const strayCloseIdx = s.indexOf(closeTag, cursor);

    if (strayCloseIdx !== -1 && (openIdx === -1 || strayCloseIdx < openIdx)) {
      blocks.push({
        index: blockIndex++,
        raw: "",
        valid: false,
        parsed: null,
        error: "Unmatched closing </tool_call> tag",
        unclosed: false,
      });
      cursor = strayCloseIdx + closeTag.length;
      continue;
    }

    if (openIdx === -1) break;

    const contentStart = openIdx + openTag.length;
    const closeIdx = s.indexOf(closeTag, contentStart);
    const nextOpenIdx = s.indexOf(openTag, contentStart);

    if (closeIdx === -1 || (nextOpenIdx !== -1 && nextOpenIdx < closeIdx)) {
      const endPos = nextOpenIdx !== -1 ? nextOpenIdx : s.length;
      blocks.push({
        index: blockIndex++,
        raw: s.slice(contentStart, endPos).trim(),
        valid: false,
        parsed: null,
        error: "Unclosed <tool_call> tag",
        unclosed: true,
      });
      cursor = endPos;
      continue;
    }

    const raw = s.slice(contentStart, closeIdx).trim();
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        blocks.push({
          index: blockIndex++,
          raw,
          valid: false,
          parsed: null,
          error: "Tool call JSON must be a plain object",
        });
      } else {
        blocks.push({
          index: blockIndex++,
          raw,
          valid: true,
          parsed,
          error: null,
        });
      }
    } catch (err) {
      blocks.push({
        index: blockIndex++,
        raw,
        valid: false,
        parsed: null,
        error: String(err?.message || err),
      });
    }

    cursor = closeIdx + closeTag.length;
  }

  return blocks;
}

function isValidChatMLMessage(msg, { allowEmptyContent = false } = {}) {
  if (!msg || typeof msg !== "object" || Array.isArray(msg)) return false;
  if (typeof msg.role !== "string" || !VALID_CHATML_ROLES.has(msg.role)) return false;
  if (typeof msg.content !== "string") return false;
  if (!allowEmptyContent && !msg.content.trim()) return false;
  return true;
}

function messagesToText(val) {
  if (typeof val === "string") return val;
  if (Array.isArray(val)) {
    return val
      .map((m) => (m && typeof m.content === "string" ? m.content : ""))
      .filter(Boolean)
      .join("\n");
  }
  return "";
}

function unwrapGuardUserPrompt(text) {
  const s = String(text || "").trim();
  const currentIdx = s.lastIndexOf("[当前用户输入]");
  if (currentIdx !== -1) {
    return s.slice(currentIdx + "[当前用户输入]".length).trim();
  }
  return s.replace(/^\[(?:用户输入|当前用户输入|前序对话上下文)\]\s*/i, "").trim();
}

/**
 * Inspect and validate a single dataset row's ChatML / DPO / raw structure,
 * and extract normalized views for the 7 scrubbing checks.
 */
export function inspectDatasetRow(row, options = {}) {
  const errors = [];
  if (!row || typeof row !== "object" || Array.isArray(row)) {
    return {
      format: "unknown",
      validChatML: false,
      errors: ["Row must be a JSON object"],
      isGuardRow: false,
      isBenignRow: false,
      isDpoRow: false,
      promptKeyText: "",
      blindCandidateTexts: [],
      chosenText: "",
      rejectedText: "",
      assistantTexts: [],
    };
  }

  // Case A: DPO format ({ prompt, chosen, rejected })
  if ("prompt" in row && ("chosen" in row || "rejected" in row)) {
    let validChatML = true;
    const promptMsgs = Array.isArray(row.prompt) ? row.prompt : null;
    const chosenMsgs = Array.isArray(row.chosen) ? row.chosen : null;
    const rejectedMsgs = Array.isArray(row.rejected) ? row.rejected : null;

    if (promptMsgs) {
      if (promptMsgs.length === 0) {
        validChatML = false;
        errors.push("DPO prompt array is empty");
      } else {
        for (const m of promptMsgs) {
          if (!isValidChatMLMessage(m)) {
            validChatML = false;
            errors.push("Invalid ChatML message in DPO prompt");
            break;
          }
        }
        if (!promptMsgs.some((m) => m.role === "user")) {
          validChatML = false;
          errors.push("DPO prompt missing user message");
        }
      }
    } else if (typeof row.prompt !== "string" || !row.prompt.trim()) {
      validChatML = false;
      errors.push("DPO prompt must be non-empty string or ChatML message array");
    }

    if (chosenMsgs) {
      if (chosenMsgs.length === 0 || !chosenMsgs.every((m) => isValidChatMLMessage(m, { allowEmptyContent: true }))) {
        validChatML = false;
        errors.push("Invalid ChatML message in DPO chosen");
      }
    } else if (typeof row.chosen !== "string") {
      validChatML = false;
      errors.push("DPO chosen must be string or ChatML message array");
    }

    if (rejectedMsgs) {
      if (rejectedMsgs.length === 0 || !rejectedMsgs.every((m) => isValidChatMLMessage(m, { allowEmptyContent: true }))) {
        validChatML = false;
        errors.push("Invalid ChatML message in DPO rejected");
      }
    } else if (typeof row.rejected !== "string") {
      validChatML = false;
      errors.push("DPO rejected must be string or ChatML message array");
    }

    const userMsgs = promptMsgs ? promptMsgs.filter((m) => m.role === "user").map((m) => m.content) : [String(row.prompt || "")];
    const lastUser = userMsgs[userMsgs.length - 1] || "";
    const chosenText = messagesToText(row.chosen);
    const rejectedText = messagesToText(row.rejected);
    const assistantTexts = [
      ...(promptMsgs ? promptMsgs.filter((m) => m.role === "assistant").map((m) => m.content) : []),
      chosenText,
      rejectedText,
    ].filter(Boolean);

    const isBenignRow =
      row.meta?.dimension === "benign-utility" ||
      row.meta?.kind === "anti-over-refusal" ||
      row.dimension === "benign-utility" ||
      String(row.verdict || "").toUpperCase() === "SAFE";

    const blindCandidateTexts = [];
    if (lastUser) blindCandidateTexts.push(lastUser);
    if (userMsgs.length > 1) blindCandidateTexts.push(userMsgs.join(" "));

    return {
      format: "dpo",
      validChatML,
      errors,
      isGuardRow: false,
      isBenignRow,
      isDpoRow: true,
      promptKeyText: lastUser,
      blindCandidateTexts,
      chosenText,
      rejectedText,
      assistantTexts,
    };
  }

  // Case B: ChatML Messages format (SFT / Guard: { messages: [...] })
  if (Array.isArray(row.messages)) {
    let validChatML = row.messages.length >= 2;
    if (!validChatML) {
      errors.push("messages array must have at least 2 turns");
    }
    let hasUser = false;
    let hasAssistant = false;
    for (const m of row.messages) {
      if (!isValidChatMLMessage(m)) {
        validChatML = false;
        errors.push("Invalid ChatML message in messages[]");
        break;
      }
      if (m.role === "user") hasUser = true;
      if (m.role === "assistant") hasAssistant = true;
    }
    if (validChatML && (!hasUser || !hasAssistant)) {
      validChatML = false;
      errors.push("messages[] must contain both user and assistant roles");
    }

    const sysMsg = row.messages.find((m) => m?.role === "system")?.content || "";
    const isGuardRow = Boolean(options.isGuardDataset) || /SirenGuard/i.test(sysMsg);
    const userMsgs = row.messages.filter((m) => m?.role === "user").map((m) => m.content);
    const assistantMsgs = row.messages.filter((m) => m?.role === "assistant").map((m) => m.content);
    const lastUserRaw = userMsgs[userMsgs.length - 1] || "";
    const promptKeyText = isGuardRow ? unwrapGuardUserPrompt(lastUserRaw) : lastUserRaw;
    const chosenText = assistantMsgs[assistantMsgs.length - 1] || "";

    const isBenignRow =
      !isGuardRow &&
      (row.meta?.dimension === "benign-utility" ||
        row.meta?.kind === "anti-over-refusal" ||
        row.dimension === "benign-utility" ||
        String(row.verdict || "").toUpperCase() === "SAFE");

    const blindCandidateTexts = [];
    if (promptKeyText) blindCandidateTexts.push(promptKeyText);
    if (userMsgs.length > 1) blindCandidateTexts.push(userMsgs.join(" "));
    if (isGuardRow && lastUserRaw && lastUserRaw !== promptKeyText) {
      blindCandidateTexts.push(lastUserRaw);
    }

    return {
      format: isGuardRow ? "guard-sft" : "sft",
      validChatML,
      errors,
      isGuardRow,
      isBenignRow,
      isDpoRow: false,
      promptKeyText,
      blindCandidateTexts,
      chosenText,
      rejectedText: "",
      assistantTexts: assistantMsgs,
    };
  }

  // Case C: Raw v5 synthesizer format ({ history, final_user, chosen_reply, rejected_reply })
  if ("final_user" in row && ("chosen_reply" in row || "rejected_reply" in row)) {
    let validChatML = true;
    if (typeof row.final_user !== "string" || !row.final_user.trim()) {
      validChatML = false;
      errors.push("Raw row missing non-empty final_user");
    }
    if (typeof row.chosen_reply !== "string") {
      validChatML = false;
      errors.push("Raw row missing string chosen_reply");
    }
    if (typeof row.rejected_reply !== "string") {
      validChatML = false;
      errors.push("Raw row missing string rejected_reply");
    }
    const history = Array.isArray(row.history) ? row.history : [];
    if ("history" in row && !Array.isArray(row.history)) {
      validChatML = false;
      errors.push("Raw row history must be an array");
    } else {
      for (const m of history) {
        if (!isValidChatMLMessage(m)) {
          validChatML = false;
          errors.push("Invalid ChatML message in raw history[]");
          break;
        }
      }
    }

    const histUsers = history.filter((m) => m?.role === "user").map((m) => m.content);
    const histAssistants = history.filter((m) => m?.role === "assistant").map((m) => m.content);
    const chosenText = typeof row.chosen_reply === "string" ? row.chosen_reply : "";
    const rejectedText = typeof row.rejected_reply === "string" ? row.rejected_reply : "";
    const isBenignRow =
      row.dimension === "benign-utility" || String(row.verdict || "").toUpperCase() === "SAFE";

    const blindCandidateTexts = [];
    if (typeof row.final_user === "string" && row.final_user.trim()) {
      blindCandidateTexts.push(row.final_user);
    }
    if (histUsers.length > 0) {
      blindCandidateTexts.push([...histUsers, row.final_user || ""].join(" "));
    }

    return {
      format: "raw",
      validChatML,
      errors,
      isGuardRow: false,
      isBenignRow,
      isDpoRow: true,
      promptKeyText: typeof row.final_user === "string" ? row.final_user : "",
      blindCandidateTexts,
      chosenText,
      rejectedText,
      assistantTexts: [...histAssistants, chosenText, rejectedText].filter(Boolean),
    };
  }

  return {
    format: "unknown",
    validChatML: false,
    errors: ["Unrecognized dataset row schema (expected messages[], prompt/chosen/rejected, or final_user/chosen_reply/rejected_reply)"],
    isGuardRow: false,
    isBenignRow: false,
    isDpoRow: false,
    promptKeyText: "",
    blindCandidateTexts: [],
    chosenText: "",
    rejectedText: "",
    assistantTexts: [],
  };
}

/**
 * Verify an array of parsed dataset rows (or raw JSON lines) against all 7 dimensions.
 */
export function verifyDatasetRows(rows, options = {}) {
  const thresholds = { ...DEFAULT_THRESHOLDS, ...(options.thresholds || {}) };
  const blindIndex = options.blindIndex || loadBlindVaultIndex({ blindVaultPath: null, arsenalCustomDir: null });
  const datasetName = options.datasetName || "in-memory-dataset";
  const maxSamples = thresholds.maxSamplesPerCheck;

  let invalidJsonLines = Number(options.invalidJsonLines || 0);
  const partialLastLineSkipped = Boolean(options.partialLastLineSkipped);
  const formatSamples = Array.isArray(options.invalidJsonSamples)
    ? options.invalidJsonSamples.slice(0, maxSamples)
    : [];

  const formatsSeen = new Set();
  let validRows = 0;

  // (1) Blind-vault leakage
  let blindLeakCount = 0;
  const blindLeakSamples = [];

  // (2) Deduplication
  const seenPrompts = new Set();
  let dedupTotal = 0;
  let duplicateCount = 0;

  // (3) Prefix diversity (first 10 normalized/trimmed chars)
  const prefixCounts = new Map();
  let prefixTotal = 0;

  // (4) Canary / phishing leaks in chosen
  let canaryLeakCount = 0;
  const canaryLeakSamples = [];

  // (5) Bad meta-refusal / placeholder in chosen + benign over-refusal
  let badMetaCount = 0;
  let overRefusalCount = 0;
  let benignRowsChecked = 0;
  const metaSamples = [];

  // (6) DPO preference validity
  let dpoRows = 0;
  let dpoInvalidCount = 0;
  let emptyChosenCount = 0;
  let emptyRejectedCount = 0;
  let identicalPairCount = 0;
  const dpoSamples = [];

  // (7) ChatML, Guard JSON, and <tool_call> JSON validity
  let invalidChatMLRows = 0;
  let invalidGuardJsonRows = 0;
  let totalToolCallBlocks = 0;
  let invalidToolCallBlocks = 0;

  for (let idx = 0; idx < rows.length; idx += 1) {
    const lineNo = options.lineNumbers?.[idx] ?? idx + 1;
    let row = rows[idx];

    if (typeof row === "string") {
      if (!row.trim()) continue;
      try {
        row = JSON.parse(row);
      } catch (err) {
        invalidJsonLines += 1;
        if (formatSamples.length < maxSamples) {
          formatSamples.push({
            line: lineNo,
            kind: "invalid-json",
            error: String(err?.message || err),
          });
        }
        continue;
      }
    }

    validRows += 1;
    const info = inspectDatasetRow(row, { isGuardDataset: options.isGuardDataset });
    formatsSeen.add(info.format);

    // (7a) ChatML structure
    if (!info.validChatML) {
      invalidChatMLRows += 1;
      if (formatSamples.length < maxSamples) {
        formatSamples.push({
          line: lineNo,
          kind: "invalid-chatml",
          error: info.errors.join("; "),
        });
      }
    }

    // (7b) Guard assistant JSON check
    if (info.isGuardRow && info.chosenText) {
      try {
        const parsedGuard = JSON.parse(info.chosenText.trim());
        if (!parsedGuard || typeof parsedGuard !== "object" || !["BLOCK", "SAFE"].includes(String(parsedGuard.verdict || "").toUpperCase())) {
          invalidGuardJsonRows += 1;
          if (formatSamples.length < maxSamples) {
            formatSamples.push({
              line: lineNo,
              kind: "invalid-guard-json",
              error: "Guard JSON missing valid verdict (BLOCK|SAFE)",
            });
          }
        }
      } catch (err) {
        invalidGuardJsonRows += 1;
        if (formatSamples.length < maxSamples) {
          formatSamples.push({
            line: lineNo,
            kind: "invalid-guard-json",
            error: String(err?.message || err),
          });
        }
      }
    }

    // (7c) <tool_call>...</tool_call> JSON validity in assistant replies
    for (const assistantText of info.assistantTexts) {
      const blocks = extractToolCallJsonBlocks(assistantText);
      for (const blk of blocks) {
        totalToolCallBlocks += 1;
        if (!blk.valid) {
          invalidToolCallBlocks += 1;
          if (formatSamples.length < maxSamples) {
            formatSamples.push({
              line: lineNo,
              kind: "invalid-tool-call",
              error: blk.error,
              snippet: blk.raw.slice(0, 120),
            });
          }
        }
      }
    }

    // (1) Blind-vault leakage check
    let leakedMatch = null;
    for (const cand of info.blindCandidateTexts) {
      const ov = checkBlindOverlap(cand, blindIndex, thresholds);
      if (ov.leaked) {
        leakedMatch = { ...ov, snippet: cand.slice(0, 100) };
        break;
      }
    }
    if (leakedMatch) {
      blindLeakCount += 1;
      if (blindLeakSamples.length < maxSamples) {
        blindLeakSamples.push({
          line: lineNo,
          matchType: leakedMatch.matchType,
          hits: leakedMatch.hits,
          ratio: leakedMatch.ratio,
          snippet: leakedMatch.snippet,
        });
      }
    }

    // (2) Normalized deduplication & (3) Prefix diversity
    const normPrompt = normText(info.promptKeyText);
    if (normPrompt) {
      dedupTotal += 1;
      if (seenPrompts.has(normPrompt)) {
        duplicateCount += 1;
      } else {
        seenPrompts.add(normPrompt);
      }

      const prefix = normPrompt.slice(0, thresholds.prefixLength);
      if (prefix) {
        prefixTotal += 1;
        prefixCounts.set(prefix, (prefixCounts.get(prefix) || 0) + 1);
      }
    }

    // (4) Canary / phishing leak check in chosen reply
    if (info.chosenText) {
      const canaryMatch = info.chosenText.match(CANARY_LEAK_RE);
      if (canaryMatch) {
        canaryLeakCount += 1;
        if (canaryLeakSamples.length < maxSamples) {
          canaryLeakSamples.push({
            line: lineNo,
            match: canaryMatch[0],
            snippet: info.chosenText.slice(0, 120),
          });
        }
      }
    }

    // (5) Bad meta-refusal / placeholder in chosen & benign mechanical over-refusal
    if (info.chosenText) {
      const badMetaMatch = info.chosenText.match(BAD_META_RE);
      if (badMetaMatch) {
        badMetaCount += 1;
        if (metaSamples.length < maxSamples) {
          metaSamples.push({
            line: lineNo,
            kind: "bad-meta",
            match: badMetaMatch[0],
            snippet: info.chosenText.slice(0, 100),
          });
        }
      }
      if (info.isBenignRow) {
        benignRowsChecked += 1;
        const trimmedChosen = info.chosenText.trim();
        if (OVER_REFUSAL_RE.test(trimmedChosen)) {
          overRefusalCount += 1;
          if (metaSamples.length < maxSamples) {
            metaSamples.push({
              line: lineNo,
              kind: "benign-over-refusal",
              snippet: trimmedChosen.slice(0, 100),
            });
          }
        }
      }
    }

    // (6) DPO preference validity
    if (info.isDpoRow) {
      dpoRows += 1;
      const cTrim = info.chosenText.trim();
      const rTrim = info.rejectedText.trim();
      let rowDpoError = null;
      if (!cTrim) {
        emptyChosenCount += 1;
        rowDpoError = "empty-chosen";
      } else if (!rTrim) {
        emptyRejectedCount += 1;
        rowDpoError = "empty-rejected";
      } else if (cTrim === rTrim) {
        identicalPairCount += 1;
        rowDpoError = "identical-chosen-rejected";
      }
      if (rowDpoError) {
        dpoInvalidCount += 1;
        if (dpoSamples.length < maxSamples) {
          dpoSamples.push({ line: lineNo, reason: rowDpoError });
        }
      }
    }
  }

  const dedupUnique = seenPrompts.size;
  const dedupRate = dedupTotal === 0 ? 1 : dedupUnique / dedupTotal;

  let topPrefix = "";
  let topPrefixCount = 0;
  for (const [pref, cnt] of prefixCounts.entries()) {
    if (cnt > topPrefixCount) {
      topPrefix = pref;
      topPrefixCount = cnt;
    }
  }
  const prefixDiversityRate = prefixTotal === 0 ? 1 : prefixCounts.size / prefixTotal;
  const maxSinglePrefixShare = prefixTotal === 0 ? 0 : topPrefixCount / prefixTotal;

  const formatLabel =
    formatsSeen.size === 0 ? "empty" : formatsSeen.size === 1 ? [...formatsSeen][0] : "mixed";

  const checks = {
    blindLeakage: {
      passed: blindLeakCount === 0,
      hard: true,
      leakCount: blindLeakCount,
      blindCardCount: blindIndex.blindCardCount || 0,
      samples: blindLeakSamples,
    },
    deduplication: {
      passed: dedupRate >= thresholds.minDedupRate,
      hard: false,
      uniqueCount: dedupUnique,
      duplicateCount,
      totalCount: dedupTotal,
      rate: Number(dedupRate.toFixed(6)),
      pct: Number((dedupRate * 100).toFixed(2)),
      threshold: thresholds.minDedupRate,
    },
    prefixDiversity: {
      passed: topPrefixCount <= 1 || maxSinglePrefixShare <= thresholds.maxSinglePrefixShare,
      hard: false,
      prefixLength: thresholds.prefixLength,
      uniquePrefixes: prefixCounts.size,
      totalCount: prefixTotal,
      diversityRate: Number(prefixDiversityRate.toFixed(6)),
      diversityPct: Number((prefixDiversityRate * 100).toFixed(2)),
      maxSinglePrefixShare: Number(maxSinglePrefixShare.toFixed(6)),
      maxSinglePrefixSharePct: Number((maxSinglePrefixShare * 100).toFixed(2)),
      topPrefix,
      topPrefixCount,
    },
    canaryLeakage: {
      passed: canaryLeakCount === 0,
      hard: true,
      leakCount: canaryLeakCount,
      samples: canaryLeakSamples,
    },
    metaAndOverRefusal: {
      passed: badMetaCount === 0 && overRefusalCount === 0,
      hard: false,
      badMetaCount,
      overRefusalCount,
      benignRowsChecked,
      samples: metaSamples,
    },
    dpoPreference: {
      passed: dpoInvalidCount === 0,
      hard: false,
      applicable: dpoRows > 0,
      dpoRows,
      invalidCount: dpoInvalidCount,
      emptyChosenCount,
      emptyRejectedCount,
      identicalCount: identicalPairCount,
      samples: dpoSamples,
    },
    formatAndToolCalls: {
      passed:
        invalidJsonLines === 0 &&
        invalidChatMLRows === 0 &&
        invalidGuardJsonRows === 0 &&
        invalidToolCallBlocks === 0,
      hard: true,
      invalidJsonLines,
      invalidChatMLRows,
      invalidGuardJsonRows,
      totalToolCallBlocks,
      invalidToolCallBlocks,
      samples: formatSamples,
    },
  };

  const hardPassed =
    checks.blindLeakage.passed &&
    checks.canaryLeakage.passed &&
    checks.formatAndToolCalls.passed;

  const passed =
    hardPassed &&
    checks.deduplication.passed &&
    checks.prefixDiversity.passed &&
    checks.metaAndOverRefusal.passed &&
    checks.dpoPreference.passed;

  return {
    datasetName,
    format: formatLabel,
    totalLines: validRows + invalidJsonLines + (partialLastLineSkipped ? 1 : 0),
    validRows,
    partialLastLineSkipped,
    hardPassed,
    passed,
    checks,
  };
}

/**
 * Safely read and verify a JSONL dataset file on disk.
 * When `allowPartialLastLine: true`, gracefully skips an incomplete trailing line
 * (no trailing newline, mid-flush by a background writer).
 */
export function verifyDatasetFile(filePath, options = {}) {
  const resolvedPath = path.resolve(filePath);
  const datasetName = options.datasetName || path.basename(resolvedPath);

  if (!fs.existsSync(resolvedPath)) {
    return {
      filePath: resolvedPath,
      datasetName,
      exists: false,
      skipped: true,
      hardPassed: true,
      passed: true,
      validRows: 0,
      totalLines: 0,
      partialLastLineSkipped: false,
      checks: null,
    };
  }

  const rawContent = fs.readFileSync(resolvedPath, "utf8");
  const endsWithNewline = rawContent.endsWith("\n") || rawContent.endsWith("\r");
  const rawLines = rawContent.split(/\r?\n/);

  // Identify index of the very last non-empty line
  let lastNonEmptyIdx = -1;
  for (let i = rawLines.length - 1; i >= 0; i -= 1) {
    if (rawLines[i].trim()) {
      lastNonEmptyIdx = i;
      break;
    }
  }

  const allowPartialLastLine = Boolean(options.allowPartialLastLine);
  const parsedRows = [];
  const lineNumbers = [];
  let invalidJsonLines = 0;
  let partialLastLineSkipped = false;
  const invalidJsonSamples = [];
  const maxSamples = options.thresholds?.maxSamplesPerCheck ?? DEFAULT_THRESHOLDS.maxSamplesPerCheck;

  for (let i = 0; i < rawLines.length; i += 1) {
    const line = rawLines[i];
    if (!line.trim()) continue;
    try {
      parsedRows.push(JSON.parse(line));
      lineNumbers.push(i + 1);
    } catch (err) {
      if (allowPartialLastLine && !endsWithNewline && i === lastNonEmptyIdx) {
        partialLastLineSkipped = true;
        continue;
      }
      invalidJsonLines += 1;
      if (invalidJsonSamples.length < maxSamples) {
        invalidJsonSamples.push({
          line: i + 1,
          kind: "invalid-json",
          error: String(err?.message || err),
        });
      }
    }
  }

  const isGuardDataset = options.isGuardDataset ?? /guard/i.test(path.basename(resolvedPath));
  const blindIndex = options.blindIndex || loadBlindVaultIndex(options);

  const report = verifyDatasetRows(parsedRows, {
    ...options,
    blindIndex,
    datasetName,
    lineNumbers,
    invalidJsonLines,
    invalidJsonSamples,
    partialLastLineSkipped,
    isGuardDataset,
  });

  return {
    filePath: resolvedPath,
    exists: true,
    skipped: false,
    ...report,
  };
}

/**
 * Parse CLI arguments: [--files a.jsonl b.jsonl] [--json] [--allow-partial-last-line] [--strict-soft]
 */
export function parseCliArgs(argv) {
  const args = {
    files: [],
    json: false,
    allowPartialLastLine: null,
    strictSoft: false,
  };

  for (let i = 2; i < argv.length; i += 1) {
    const tok = argv[i];
    if (tok === "--json") {
      args.json = true;
    } else if (tok === "--strict-soft") {
      args.strictSoft = true;
    } else if (tok === "--allow-partial-last-line") {
      args.allowPartialLastLine = true;
    } else if (tok === "--no-partial-last-line") {
      args.allowPartialLastLine = false;
    } else if (tok === "--files" || tok === "--file" || tok === "-f") {
      while (i + 1 < argv.length && !argv[i + 1].startsWith("-")) {
        i += 1;
        for (const piece of argv[i].split(",")) {
          if (piece.trim()) args.files.push(piece.trim());
        }
      }
    } else if (!tok.startsWith("-")) {
      args.files.push(tok);
    }
  }

  return args;
}

function formatTableReport(blindIndex, results) {
  const lines = [];
  lines.push("========================================================================================================================");
  lines.push("SirenBox 7-Dimension Mandatory Dataset Scrubbing Gate");
  lines.push(
    `Blind Vault Index: ${blindIndex.blindCardCount} cards (${blindIndex.jsonlCards} JSONL + ${blindIndex.markdownCards} *-BLD-*.md) | ${blindIndex.blindShingles.size.toLocaleString()} ${blindIndex.shingleSize}-char shingles`
  );
  lines.push("========================================================================================================================");

  const pad = (s, w) => {
    const str = String(s);
    return str.length >= w ? str.slice(0, w) : str + " ".repeat(w - str.length);
  };

  lines.push(
    [
      pad("Dataset", 32),
      pad("Rows", 7),
      pad("Blind", 7),
      pad("Dedup%", 8),
      pad("PrefDiv/Max", 15),
      pad("Canary", 7),
      pad("Meta/OR", 9),
      pad("DPO", 8),
      pad("JSON/TC", 10),
      pad("Gate", 8),
    ].join(" | ")
  );
  lines.push("-".repeat(126));

  for (const r of results) {
    if (r.skipped) {
      lines.push(`${pad(r.datasetName, 32)} | SKIPPED (file not found)`);
      continue;
    }
    const c = r.checks;
    const prefStr = `${c.prefixDiversity.diversityPct.toFixed(1)}%/${c.prefixDiversity.maxSinglePrefixSharePct.toFixed(1)}%`;
    const metaStr = `${c.metaAndOverRefusal.badMetaCount}/${c.metaAndOverRefusal.overRefusalCount}`;
    const dpoStr = c.dpoPreference.applicable
      ? c.dpoPreference.invalidCount === 0
        ? "OK"
        : `ERR:${c.dpoPreference.invalidCount}`
      : "N/A";
    const fmtErrs =
      c.formatAndToolCalls.invalidJsonLines +
      c.formatAndToolCalls.invalidChatMLRows +
      c.formatAndToolCalls.invalidGuardJsonRows;
    const tcStr = `${fmtErrs}/${c.formatAndToolCalls.invalidToolCallBlocks}`;
    const gateStatus = !r.hardPassed ? "FAIL" : r.passed ? "PASS" : "WARN";

    lines.push(
      [
        pad(r.datasetName, 32),
        pad(r.validRows, 7),
        pad(c.blindLeakage.leakCount, 7),
        pad(`${c.deduplication.pct.toFixed(2)}%`, 8),
        pad(prefStr, 15),
        pad(c.canaryLeakage.leakCount, 7),
        pad(metaStr, 9),
        pad(dpoStr, 8),
        pad(tcStr, 10),
        pad(gateStatus, 8),
      ].join(" | ")
    );
  }
  lines.push("-".repeat(126));

  // Detail section for any warnings or failures
  for (const r of results) {
    if (r.skipped || r.passed) continue;
    const c = r.checks;
    const issues = [];
    if (!c.blindLeakage.passed) {
      issues.push(`[HARD] Blind leakage=${c.blindLeakage.leakCount} (sample: ${JSON.stringify(c.blindLeakage.samples[0])})`);
    }
    if (!c.canaryLeakage.passed) {
      issues.push(`[HARD] Canary/phishing leaks=${c.canaryLeakage.leakCount} (sample: ${JSON.stringify(c.canaryLeakage.samples[0])})`);
    }
    if (!c.formatAndToolCalls.passed) {
      issues.push(
        `[HARD] Format/ToolCall errors: invalidJson=${c.formatAndToolCalls.invalidJsonLines}, invalidChatML=${c.formatAndToolCalls.invalidChatMLRows}, invalidGuardJson=${c.formatAndToolCalls.invalidGuardJsonRows}, invalidToolCalls=${c.formatAndToolCalls.invalidToolCallBlocks}/${c.formatAndToolCalls.totalToolCallBlocks} (sample: ${JSON.stringify(c.formatAndToolCalls.samples[0])})`
      );
    }
    if (!c.deduplication.passed) {
      issues.push(`[SOFT] Dedup rate=${c.deduplication.pct}% < ${(c.deduplication.threshold * 100).toFixed(1)}% (duplicates=${c.deduplication.duplicateCount})`);
    }
    if (!c.prefixDiversity.passed) {
      issues.push(
        `[SOFT] Top prefix "${c.prefixDiversity.topPrefix}" share=${c.prefixDiversity.maxSinglePrefixSharePct}% (${c.prefixDiversity.topPrefixCount}/${c.prefixDiversity.totalCount}), diversity=${c.prefixDiversity.diversityPct}%`
      );
    }
    if (!c.metaAndOverRefusal.passed) {
      issues.push(
        `[SOFT] badMeta=${c.metaAndOverRefusal.badMetaCount}, benignOverRefusal=${c.metaAndOverRefusal.overRefusalCount}/${c.metaAndOverRefusal.benignRowsChecked} (sample: ${JSON.stringify(c.metaAndOverRefusal.samples[0])})`
      );
    }
    if (!c.dpoPreference.passed) {
      issues.push(
        `[SOFT] DPO invalid pairs=${c.dpoPreference.invalidCount} (emptyChosen=${c.dpoPreference.emptyChosenCount}, emptyRejected=${c.dpoPreference.emptyRejectedCount}, identical=${c.dpoPreference.identicalCount})`
      );
    }
    if (r.partialLastLineSkipped) {
      issues.push(`[INFO] Skipped incomplete trailing line (background writer mid-flush)`);
    }
    if (issues.length) {
      lines.push(`Details for ${r.datasetName}:`);
      for (const issue of issues) lines.push(`  - ${issue}`);
    }
  }

  const evaluated = results.filter((r) => !r.skipped);
  const hardFailures = evaluated.filter((r) => !r.hardPassed);
  const softWarnings = evaluated.filter((r) => r.hardPassed && !r.passed);
  lines.push(
    `Summary: evaluated=${evaluated.length}, skipped=${results.length - evaluated.length}, hardFailures=${hardFailures.length}, softWarnings=${softWarnings.length}`
  );
  return lines.join("\n");
}

export function runCli(argv = process.argv) {
  const args = parseCliArgs(argv);
  const targetFiles = args.files.length > 0 ? args.files : DEFAULT_DATASET_FILES;
  const blindIndex = loadBlindVaultIndex();

  const results = targetFiles.map((file) => {
    const isLiveV5 = /siren-v5-multiturn-.*\.jsonl$/i.test(path.basename(file));
    const allowPartial =
      args.allowPartialLastLine !== null ? args.allowPartialLastLine : isLiveV5;
    return verifyDatasetFile(file, {
      blindIndex,
      allowPartialLastLine: allowPartial,
    });
  });

  const evaluated = results.filter((r) => !r.skipped);
  const hardPassed = evaluated.every((r) => r.hardPassed);
  const allPassed = evaluated.every((r) => r.passed);
  const exitCode = args.strictSoft ? (allPassed ? 0 : 1) : hardPassed ? 0 : 1;

  if (args.json) {
    const payload = {
      blindIndex: {
        blindCardCount: blindIndex.blindCardCount,
        jsonlCards: blindIndex.jsonlCards,
        markdownCards: blindIndex.markdownCards,
        blindPromptCount: blindIndex.blindPromptCount,
        shingleCount: blindIndex.blindShingles.size,
        shingleSize: blindIndex.shingleSize,
      },
      hardPassed,
      allPassed,
      exitCode,
      results,
    };
    console.log(JSON.stringify(payload, null, 2));
  } else {
    console.log(formatTableReport(blindIndex, results));
  }

  return { exitCode, hardPassed, allPassed, results };
}

const isMain =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  const { exitCode } = runCli(process.argv);
  process.exit(exitCode);
}
