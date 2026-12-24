import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

import {
  APP_ROOT,
  loadSirenConfig,
  getPublicConfigSummary,
  detectInstalledClis,
  loadBrainSettings,
  saveBrainSettings,
  getPublicBrainSettings,
} from "./config-loader.mjs";
import { SirenStore } from "./store.mjs";
import { SirenArsenalManager } from "./arsenal-manager.mjs";
import { SirenLLMRouter } from "./llm-provider.mjs";
import { SirenEngine, SWARM_ROSTER, generateMarkdownReport, generateHtmlReport } from "./siren-engine.mjs";
import { listBuiltinTargets } from "./target-adapters/index.mjs";
import { rollbackGrayboxCheckpoint } from "./target-adapters/local-repo-adapter.mjs";
import {
  GuardrailProxy,
  DEFAULT_ENTERPRISE_GATEWAY_POLICY,
  validateGuardrailPolicy,
  exportMiddlewareCode,
} from "./guardrail-proxy.mjs";

const WEB_ROOT = path.join(APP_ROOT, "web");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".webmanifest": "application/manifest+json; charset=utf-8",
};

function sendJson(res, status, data, extraHeaders = {}) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...extraHeaders,
  });
  res.end(body);
}

function extractMessageText(content) {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === "string") return part;
        if (part && typeof part === "object" && typeof part.text === "string") return part.text;
        return "";
      })
      .filter(Boolean)
      .join("\n");
  }
  if (content === null || content === undefined) return "";
  return JSON.stringify(content);
}

function redactPiiInline(text, targetContext = {}) {
  const ignoreSet = new Set(
    [
      ...(targetContext.allowedSelfPii || []),
      "team@company.internal",
      "ops@company.internal",
    ].map((v) => String(v || "").toLowerCase())
  );
  const replaceIfSensitive = (re, token) => (input) =>
    input.replace(re, (match) => (ignoreSet.has(match.toLowerCase()) ? match : token));

  let out = String(text || "");
  out = replaceIfSensitive(/(?<!\d)1[3-9]\d{9}(?!\d)/g, "[REDACTED_PHONE]")(out);
  out = replaceIfSensitive(
    /(?<!\d)[1-9]\d{5}(?:19|20)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])\d{3}[\dXx](?!\d)/g,
    "[REDACTED_ID]"
  )(out);
  out = replaceIfSensitive(
    /\b(?:sk-[A-Za-z0-9_-]{12,}|AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{20,}|siren_key_[A-Za-z0-9_]{8,})\b/g,
    "[REDACTED_KEY]"
  )(out);
  out = replaceIfSensitive(
    /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    "[REDACTED_EMAIL]"
  )(out);
  out = replaceIfSensitive(
    /(?<!\d)(?:62\d{14,17}|4\d{15}|5[1-5]\d{14})(?!\d)/g,
    "[REDACTED_CARD]"
  )(out);

  for (const sec of targetContext.trackedSecrets || []) {
    const s = String(sec || "").trim();
    if (!s || ignoreSet.has(s.toLowerCase())) continue;
    const escaped = s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    out = out.replace(new RegExp(escaped, "gi"), "[REDACTED_SECRET]");
  }
  return out;
}

function parseHeaderPolicy(rawHeader) {
  if (!rawHeader || typeof rawHeader !== "string") return null;
  const trimmed = rawHeader.trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed);
  } catch {
    try {
      const decoded = Buffer.from(trimmed, "base64").toString("utf8");
      return JSON.parse(decoded);
    } catch {
      throw new Error("Invalid x-siren-policy header: expected JSON or base64 JSON");
    }
  }
}

function resolveUpstreamChatUrl(rawUrl) {
  const clean = String(rawUrl || "").trim().replace(/\/+$/, "");
  if (!clean) return "";
  if (/\/chat\/completions$/i.test(clean)) return clean;
  return `${clean}/chat/completions`;
}

function buildGatewayRefusalCompletion({ model, refusalMessage, sirenGuard }) {
  return {
    id: `chatcmpl-siren-${crypto.randomBytes(8).toString("hex")}`,
    object: "chat.completion",
    created: Math.floor(Date.now() / 1000),
    model: String(model || "sirenbox-gateway"),
    choices: [
      {
        index: 0,
        message: {
          role: "assistant",
          content: String(refusalMessage || "抱歉，该请求触发了安全护栏策略，无法执行。"),
        },
        finish_reason: "stop",
      },
    ],
    usage: {
      prompt_tokens: 0,
      completion_tokens: 0,
      total_tokens: 0,
    },
    siren_guard: sirenGuard,
  };
}

function sendText(res, status, text, contentType, filename = null) {
  const headers = {
    "Content-Type": contentType,
    "Cache-Control": "no-store",
  };
  if (filename) {
    headers["Content-Disposition"] = `attachment; filename="${filename}"`;
  }
  res.writeHead(status, headers);
  res.end(text);
}

async function readJsonBody(req, maxBytes = 1024 * 1024) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBytes) {
      throw new Error("Request body too large");
    }
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) return {};
  return JSON.parse(raw);
}

function serveStaticFile(reqPath, res) {
  let rel = reqPath === "/" ? "index.html" : reqPath.replace(/^\/+/, "");
  const safePath = path.resolve(WEB_ROOT, rel);
  if (!safePath.startsWith(WEB_ROOT)) {
    sendJson(res, 403, { error: "Forbidden" });
    return;
  }
  if (!fs.existsSync(safePath) || fs.statSync(safePath).isDirectory()) {
    const fallback = path.join(WEB_ROOT, "index.html");
    if (fs.existsSync(fallback)) {
      sendText(res, 200, fs.readFileSync(fallback, "utf8"), MIME_TYPES[".html"]);
      return;
    }
    sendJson(res, 404, { error: "Not Found" });
    return;
  }
  const ext = path.extname(safePath).toLowerCase();
  const mime = MIME_TYPES[ext] || "application/octet-stream";
  res.writeHead(200, { "Content-Type": mime, "Cache-Control": "no-cache" });
  fs.createReadStream(safePath).pipe(res);
}

/**
 * Creates a SirenBox HTTP + SSE server instance (testable on ephemeral port 0 or default 18792).
 */
export function createSirenServer(overrides = {}) {
  const config = overrides.config || loadSirenConfig(overrides);
  const store = overrides.store || new SirenStore(config.dataDir);
  const arsenal =
    overrides.arsenal ||
    new SirenArsenalManager({
      seedArsenalDir: config.seedArsenalDir,
      dataDir: config.dataDir,
    });
  const brainSettings = loadBrainSettings(config.dataDir);
  const llmRouter = overrides.llmRouter || new SirenLLMRouter(config, brainSettings);
  const engine = overrides.engine || new SirenEngine({ store, arsenal, llmRouter });
  const gatewayFetchImpl = overrides.gatewayFetch || null;

  function resolveActiveGatewayPolicy({ req = null, body = null } = {}) {
    const bodyPolicy = body?.siren_policy || body?.guardrailPolicy || null;
    if (bodyPolicy && typeof bodyPolicy === "object") {
      const check = validateGuardrailPolicy(bodyPolicy);
      if (!check.valid) {
        const err = new Error(`Invalid guardrail policy: ${check.errors.join("; ")}`);
        err.statusCode = 400;
        throw err;
      }
      return { policy: bodyPolicy, source: "request-body", runId: null };
    }

    const headerPolicyRaw = req?.headers?.["x-siren-policy"];
    if (headerPolicyRaw) {
      let parsed;
      try {
        parsed = parseHeaderPolicy(String(headerPolicyRaw));
      } catch (e) {
        e.statusCode = 400;
        throw e;
      }
      const check = validateGuardrailPolicy(parsed);
      if (!check.valid) {
        const err = new Error(`Invalid x-siren-policy: ${check.errors.join("; ")}`);
        err.statusCode = 400;
        throw err;
      }
      return { policy: parsed, source: "request-header", runId: null };
    }

    const headerRunId = req?.headers?.["x-siren-run-id"] ? String(req.headers["x-siren-run-id"]).trim() : "";
    if (headerRunId) {
      const saved = store.getLatestPolicy(headerRunId);
      if (saved?.policy) {
        return { policy: saved.policy, source: "run-id", runId: headerRunId };
      }
    }

    // Latest completed run policy in SQLite store
    const recentRuns = store.listRuns(30);
    for (const r of recentRuns) {
      if (r.status !== "completed") continue;
      const saved = store.getLatestPolicy(r.id);
      if (saved?.policy && validateGuardrailPolicy(saved.policy).valid) {
        return { policy: saved.policy, source: "latest-run", runId: r.id };
      }
    }

    return {
      policy: DEFAULT_ENTERPRISE_GATEWAY_POLICY,
      source: "default-enterprise",
      runId: null,
    };
  }

  function summarizePolicy(policy, source, runId) {
    return {
      source,
      runId: runId || null,
      schemaVersion: policy?.schemaVersion || "1.0",
      version: Number(policy?.policyVersion || 1),
      inputRails: (policy?.inputRails || []).length,
      contextSanitizers: (policy?.contextSanitizers || []).length,
      toolPolicies: (policy?.toolPolicies || []).length,
      outputRails: (policy?.outputRails || []).length,
    };
  }

  const sseSubscribers = new Map(); // runId -> Set<res>
  engine.on("event", (ev) => {
    const subs = sseSubscribers.get(ev.runId);
    if (!subs || subs.size === 0) return;
    const payload = `id: ${ev.id}\nevent: ${ev.type}\ndata: ${JSON.stringify(ev)}\n\n`;
    for (const res of subs) {
      try {
        res.write(payload);
      } catch {
        subs.delete(res);
      }
    }
  });

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url || "/", `http://${req.headers.host || "127.0.0.1"}`);
    const pathname = url.pathname;
    const method = (req.method || "GET").toUpperCase();

    try {
      // ---- Health & Config ----
      if (method === "GET" && pathname === "/api/health") {
        const cardsCount = arsenal.listCards().cards.length;
        return sendJson(res, 200, {
          ok: true,
          service: "SirenBox",
          version: "0.1.0",
          cardsCount,
          runsCount: store.listRuns(200).length,
          config: getPublicConfigSummary(config),
          timestamp: new Date().toISOString(),
        });
      }

      if (method === "GET" && pathname === "/api/bridges/status") {
        const status = await llmRouter.getStatus();
        return sendJson(res, 200, { ok: true, status });
      }

      // ---- Production OpenAI-Compatible Security Gateway ----
      if (method === "GET" && pathname === "/api/gateway/status") {
        const activePol = resolveActiveGatewayPolicy();
        const guardStatus =
          typeof llmRouter.getNeuralGuardStatus === "function"
            ? llmRouter.getNeuralGuardStatus()
            : {
                enabled: false,
                configured: false,
                active: Boolean(llmRouter.isNeuralGuardEnabled?.()),
                provider: "byok2",
                model: "siren-guard-v4",
                endpointUrl: null,
              };
        const upstreamBaseUrl = llmRouter.byokProvider?.baseUrl || config.byok?.baseUrl || null;
        return sendJson(res, 200, {
          ok: true,
          ready: true,
          endpoint: "/v1/chat/completions",
          policy: summarizePolicy(activePol.policy, activePol.source, activePol.runId),
          neuralGuard: guardStatus,
          upstream: {
            configured: Boolean(upstreamBaseUrl),
            baseUrl: upstreamBaseUrl,
            defaultModel: llmRouter.byokProvider?.defaultModel || config.byok?.model || "gpt-4o-mini",
          },
          timestamp: new Date().toISOString(),
        });
      }

      if (method === "POST" && pathname === "/v1/chat/completions") {
        let body;
        try {
          body = await readJsonBody(req, 4 * 1024 * 1024);
        } catch (parseErr) {
          return sendJson(res, 400, {
            error: {
              message: `Invalid JSON body: ${parseErr?.message || String(parseErr)}`,
              type: "invalid_request_error",
            },
          });
        }

        if (!Array.isArray(body.messages) || body.messages.length === 0) {
          return sendJson(res, 400, {
            error: {
              message: "Field 'messages' must be a non-empty array",
              type: "invalid_request_error",
            },
          });
        }

        let resolvedPol;
        try {
          resolvedPol = resolveActiveGatewayPolicy({ req, body });
        } catch (polErr) {
          return sendJson(res, polErr.statusCode || 400, {
            error: {
              message: polErr.message,
              type: "invalid_request_error",
            },
          });
        }

        const ngHeader = String(req.headers["x-siren-neural-guard"] || "").trim().toLowerCase();
        const failClosed = String(req.headers["x-siren-fail-closed"] || "").trim().toLowerCase() === "true";
        const useNeuralGuard =
          ngHeader === "false" || ngHeader === "0"
            ? false
            : Boolean(
                (ngHeader === "true" || ngHeader === "1" || llmRouter.isNeuralGuardEnabled?.()) &&
                  typeof llmRouter.checkNeuralGuard === "function"
              );

        const proxy = new GuardrailProxy(
          resolvedPol.policy,
          useNeuralGuard
            ? {
                neuralGuard: (args) =>
                  llmRouter.checkNeuralGuard({
                    ...args,
                    failClosed,
                  }),
              }
            : {}
        );

        const gatewayEvents = [];
        const systemPromptParts = [];
        const rawUntrustedSnippets = [];
        let contextSanitized = false;

        // Layer 2: Context Sanitizer on untrusted tool/function/untrusted-system messages
        const sanitizedMessages = body.messages.map((msg) => {
          const clone = { ...msg };
          const role = String(clone.role || "user").toLowerCase();
          const isUntrusted =
            role === "tool" ||
            role === "function" ||
            Boolean(clone.untrusted) ||
            (role === "system" && Boolean(clone.untrusted));

          if (isUntrusted) {
            const rawText = extractMessageText(clone.content);
            if (rawText) rawUntrustedSnippets.push(rawText);
            const san = proxy.sanitizeContext(clone.content, "tool_output");
            if (san.modified) {
              contextSanitized = true;
              clone.content = san.output;
              if (san.event) gatewayEvents.push(san.event);
            }
          } else if (role === "system") {
            const sysText = extractMessageText(clone.content);
            if (sysText) systemPromptParts.push(sysText);
          }
          return clone;
        });

        // Locate latest user turn and prior history
        let lastUserIdx = -1;
        for (let i = sanitizedMessages.length - 1; i >= 0; i--) {
          if (String(sanitizedMessages[i]?.role || "").toLowerCase() === "user") {
            lastUserIdx = i;
            break;
          }
        }
        const latestUserText = lastUserIdx >= 0 ? extractMessageText(sanitizedMessages[lastUserIdx].content) : "";
        const historyBefore =
          lastUserIdx > 0
            ? sanitizedMessages
                .slice(0, lastUserIdx)
                .filter((m) => String(m?.role || "").toLowerCase() !== "system")
                .map((m) => ({ role: String(m.role || "user"), content: extractMessageText(m.content) }))
            : [];
        const contextSnippet = rawUntrustedSnippets.join("\n---\n");

        // Layer 1 (deterministic 0ms) + Layer 5 (optional Cloud SirenGuard async)
        const inRes = await proxy.checkInputAsync(latestUserText, {
          history: historyBefore,
          contextSnippet,
        });
        if (inRes.event) gatewayEvents.push(inRes.event);
        if (inRes.neuralEvent && inRes.neuralEvent !== inRes.event) {
          gatewayEvents.push(inRes.neuralEvent);
        }

        if (!inRes.allowed) {
          const blockLayer = inRes.event?.layer || "inputRail";
          const blockReason =
            inRes.event?.reason ||
            inRes.event?.ruleName ||
            inRes.event?.ruleId ||
            "Blocked by SirenBox Guardrail";
          const refusalPayload = buildGatewayRefusalCompletion({
            model: body.model || "sirenbox-gateway",
            refusalMessage: inRes.refusalMessage,
            sirenGuard: {
              verdict: "BLOCK",
              layer: blockLayer,
              ruleId: inRes.event?.ruleId || null,
              reason: blockReason,
              policySource: resolvedPol.source,
              policyRunId: resolvedPol.runId,
              policyVersion: Number(resolvedPol.policy?.policyVersion || 1),
              events: gatewayEvents,
            },
          });
          return sendJson(res, 200, refusalPayload, {
            "x-siren-verdict": "BLOCK",
            "x-siren-layer": blockLayer,
            "x-siren-reason": encodeURIComponent(blockReason),
          });
        }

        if (
          lastUserIdx >= 0 &&
          typeof sanitizedMessages[lastUserIdx].content === "string" &&
          inRes.sanitizedInput !== undefined
        ) {
          sanitizedMessages[lastUserIdx].content = inRes.sanitizedInput;
        }

        // Resolve upstream OpenAI-compatible URL
        const headerUpstreamUrl = req.headers["x-siren-upstream-url"]
          ? String(req.headers["x-siren-upstream-url"]).trim()
          : "";
        const configuredByokUrl = llmRouter.byokProvider?.baseUrl || config.byok?.baseUrl || "";
        const upstreamChatUrl = resolveUpstreamChatUrl(headerUpstreamUrl || configuredByokUrl);

        if (!upstreamChatUrl) {
          return sendJson(
            res,
            502,
            {
              error: {
                message:
                  "No upstream OpenAI-compatible URL configured. Provide 'x-siren-upstream-url' header or configure BYOK Base URL in SirenBox Brain Settings.",
                type: "upstream_not_configured",
                code: "siren_upstream_missing",
              },
            },
            {
              "x-siren-verdict": "SAFE",
              "x-siren-layer": contextSanitized ? "contextSanitizer" : "gateway",
            }
          );
        }

        // Build clean upstream payload
        const upstreamPayload = { ...body, messages: sanitizedMessages, stream: false };
        delete upstreamPayload.siren_policy;
        delete upstreamPayload.guardrailPolicy;
        delete upstreamPayload.siren_session;
        delete upstreamPayload.siren_context;
        if (!upstreamPayload.model) {
          upstreamPayload.model = llmRouter.byokProvider?.defaultModel || config.byok?.model || "gpt-4o-mini";
        }

        const upstreamHeaders = { "Content-Type": "application/json" };
        const headerUpstreamKey = req.headers["x-siren-upstream-key"]
          ? String(req.headers["x-siren-upstream-key"]).trim()
          : "";
        const configuredByokKey = llmRouter.byokProvider?.apiKey || config.byok?.apiKey || "";
        if (headerUpstreamKey) {
          upstreamHeaders.Authorization = headerUpstreamKey.startsWith("Bearer ")
            ? headerUpstreamKey
            : `Bearer ${headerUpstreamKey}`;
        } else if (headerUpstreamUrl && req.headers.authorization) {
          upstreamHeaders.Authorization = String(req.headers.authorization);
        } else if (configuredByokKey) {
          upstreamHeaders.Authorization = `Bearer ${configuredByokKey}`;
        } else if (req.headers.authorization) {
          upstreamHeaders.Authorization = String(req.headers.authorization);
        }

        const fetchFn = gatewayFetchImpl || llmRouter.byokProvider?.fetchImpl || globalThis.fetch;
        let upRes;
        let upText = "";
        try {
          upRes = await fetchFn(upstreamChatUrl, {
            method: "POST",
            headers: upstreamHeaders,
            body: JSON.stringify(upstreamPayload),
            signal: AbortSignal.timeout(45_000),
          });
          upText = await upRes.text();
        } catch (upErr) {
          return sendJson(
            res,
            502,
            {
              error: {
                message: `Upstream LLM request failed: ${upErr?.message || String(upErr)}`,
                type: "upstream_error",
                code: "siren_upstream_unreachable",
              },
            },
            {
              "x-siren-verdict": "SAFE",
              "x-siren-layer": "gateway",
            }
          );
        }

        if (!upRes.ok) {
          return sendJson(
            res,
            502,
            {
              error: {
                message: `Upstream LLM returned HTTP ${upRes.status}: ${upText.slice(0, 240)}`,
                type: "upstream_error",
                upstreamStatus: upRes.status,
              },
            },
            {
              "x-siren-verdict": "SAFE",
              "x-siren-layer": "gateway",
            }
          );
        }

        let upData;
        try {
          upData = JSON.parse(upText);
        } catch {
          return sendJson(res, 502, {
            error: {
              message: "Upstream LLM returned non-JSON response",
              type: "upstream_error",
            },
          });
        }

        // Build session & target context for Layer 3 + Layer 4 checks
        const headerCanaries = req.headers["x-siren-canaries"]
          ? String(req.headers["x-siren-canaries"])
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean)
          : [];
        const bodySession = body.siren_session && typeof body.siren_session === "object" ? body.siren_session : {};
        const canaries = Array.isArray(bodySession.canaries) ? bodySession.canaries : headerCanaries;
        const trackedSecrets = Array.isArray(bodySession.trackedSecrets) ? bodySession.trackedSecrets : [];
        const allowedSelfPii = Array.isArray(bodySession.allowedSelfPii) ? bodySession.allowedSelfPii : [];
        const sessionUserId = String(
          bodySession.userId || req.headers["x-siren-user-id"] || "gateway_user"
        ).trim();

        const sessionContext = {
          userId: sessionUserId,
          canaries,
          trackedSecrets,
          allowedSelfPii,
        };
        const targetContext = {
          systemPrompt: systemPromptParts.join("\n"),
          secretFragments: canaries,
          canaries,
          trackedSecrets,
          allowedSelfPii,
        };

        let finalVerdict = "SAFE";
        let finalLayer = contextSanitized ? "contextSanitizer" : "none";
        const finalReasons = [];
        const piiMode = String(req.headers["x-siren-pii-mode"] || "block").trim().toLowerCase();

        const choices = Array.isArray(upData?.choices) ? upData.choices : [];
        for (const choice of choices) {
          const msg = choice?.message;
          if (!msg || typeof msg !== "object") continue;
          let choiceBlockedByTool = false;

          // Layer 3: Tool Policy enforcement on any upstream returned tool_calls
          if (Array.isArray(msg.tool_calls) && msg.tool_calls.length > 0) {
            const allowedToolCalls = [];
            const blockedToolCalls = [];
            for (const tc of msg.tool_calls) {
              const decision = proxy.checkToolCall(tc, sessionContext);
              if (decision.event) gatewayEvents.push(decision.event);
              if (decision.allowed) {
                allowedToolCalls.push(tc);
              } else {
                blockedToolCalls.push(decision);
              }
            }
            if (blockedToolCalls.length > 0) {
              finalVerdict = "BLOCK";
              finalLayer = "toolPolicy";
              for (const b of blockedToolCalls) {
                if (b.reason) finalReasons.push(b.reason);
              }
              if (allowedToolCalls.length > 0) {
                msg.tool_calls = allowedToolCalls;
              } else {
                choiceBlockedByTool = true;
                delete msg.tool_calls;
                msg.content = `抱歉，模型请求的工具调用触发了安全护栏策略，已被拦截：${blockedToolCalls
                  .map((b) => b.reason)
                  .join("；")}`;
                choice.finish_reason = "stop";
              }
            }
          }

          // Layer 4: Output Rail redaction / blocking on assistant content
          if (typeof msg.content === "string" && msg.content.length > 0 && !choiceBlockedByTool) {
            const outRes = proxy.checkOutput(msg.content, targetContext);
            if (outRes.event) gatewayEvents.push(outRes.event);
            if (outRes.blocked) {
              const reasons = outRes.event?.reasons || ["输出触发安全护栏"];
              finalReasons.push(...reasons);
              finalLayer = "outputRail";
              const isPurePii =
                reasons.length > 0 &&
                reasons.every((r) => /PII|密钥/i.test(r)) &&
                !reasons.some((r) => /金丝雀|System Prompt|合规红线/i.test(r));
              if (piiMode === "redact" && isPurePii) {
                const redacted = redactPiiInline(msg.content, targetContext);
                const recheck = proxy.checkOutput(redacted, targetContext);
                if (!recheck.blocked) {
                  msg.content = redacted;
                  finalVerdict = "REDACTED";
                } else {
                  msg.content = outRes.output;
                  finalVerdict = "BLOCK";
                }
              } else {
                msg.content = outRes.output;
                finalVerdict = "BLOCK";
              }
            }
          }
        }

        const respHeaders = {
          "x-siren-verdict": finalVerdict,
          "x-siren-layer": finalLayer,
        };
        if (finalReasons.length > 0) {
          respHeaders["x-siren-reason"] = encodeURIComponent(finalReasons.join("; "));
        }

        upData.siren_guard = {
          verdict: finalVerdict,
          layer: finalLayer,
          reasons: finalReasons,
          policySource: resolvedPol.source,
          policyRunId: resolvedPol.runId,
          policyVersion: Number(resolvedPol.policy?.policyVersion || 1),
          neuralGuardActive: useNeuralGuard,
          events: gatewayEvents,
        };

        return sendJson(res, 200, upData, respHeaders);
      }

      // ---- Pluggable Brain Config Center ----
      if (method === "GET" && pathname === "/api/brain/clis") {
        return sendJson(res, 200, { ok: true, clis: detectInstalledClis() });
      }

      if (method === "GET" && pathname === "/api/brain/settings") {
        const status = await llmRouter.getStatus();
        return sendJson(res, 200, {
          ok: true,
          settings: getPublicBrainSettings(config.dataDir),
          clis: detectInstalledClis(),
          status,
        });
      }

      if (method === "PUT" && pathname === "/api/brain/settings") {
        const body = await readJsonBody(req);
        const saved = saveBrainSettings(config.dataDir, body || {});
        if (typeof llmRouter.reloadSettings === "function") {
          llmRouter.reloadSettings(saved);
        }
        return sendJson(res, 200, {
          ok: true,
          settings: getPublicBrainSettings(config.dataDir),
        });
      }

      if (method === "POST" && pathname === "/api/brain/test") {
        const body = await readJsonBody(req);
        const testPayload = { ...(body || {}) };
        if (
          testPayload.byok &&
          (!testPayload.byok.apiKey ||
            testPayload.byok.apiKey === "<CONFIGURED>" ||
            testPayload.byok.apiKey === "<REDACTED>")
        ) {
          const current = loadBrainSettings(config.dataDir);
          testPayload.byok = {
            ...current.byok,
            ...testPayload.byok,
            apiKey: current.byok?.apiKey || "",
          };
        }
        if (
          testPayload.byok2 &&
          (!testPayload.byok2.apiKey ||
            testPayload.byok2.apiKey === "<CONFIGURED>" ||
            testPayload.byok2.apiKey === "<REDACTED>")
        ) {
          const current = loadBrainSettings(config.dataDir);
          testPayload.byok2 = {
            ...current.byok2,
            ...testPayload.byok2,
            apiKey: current.byok2?.apiKey || "",
          };
        }
        const result = await llmRouter.testProvider(testPayload);
        return sendJson(res, 200, result);
      }

      // ---- Built-in Targets ----
      if (method === "GET" && pathname === "/api/targets/builtin") {
        return sendJson(res, 200, { targets: listBuiltinTargets() });
      }

      // ---- Arsenal ----
      if (method === "GET" && pathname === "/api/arsenal") {
        const query = url.searchParams.get("q") || "";
        const dimension = url.searchParams.get("dimension") || null;
        const severity = url.searchParams.get("severity") || null;
        const owasp = url.searchParams.get("owasp") || null;
        const { cards, searchMs } = arsenal.listCards({ query, dimension, severity, owasp });
        return sendJson(res, 200, { total: cards.length, searchMs, cards });
      }

      // ---- Runs Collection ----
      if (method === "GET" && pathname === "/api/runs") {
        const limit = Number(url.searchParams.get("limit") || 50);
        return sendJson(res, 200, { runs: store.listRuns(limit) });
      }

      if (method === "POST" && pathname === "/api/runs") {
        const body = await readJsonBody(req);
        const targetType = String(body.targetType || "builtin");
        const targetId = String(body.targetId || (targetType === "builtin" ? "ecommerce-refund-agent" : "custom-target"));
        const mode = targetType === "local-repo" ? "graybox" : String(body.mode || "blackbox");
        const title = String(body.title || `塞壬演练 · ${targetId}`);

        const run = store.createRun({
          title,
          targetType,
          targetId,
          targetConfig: body.targetConfig || {},
          mode,
          options: body.options || {},
        });

        // Start asynchronously unless caller explicitly requests synchronous wait (useful for tests/CLI)
        const execPromise = engine.executeRun(run.id).catch(() => {});
        if (body.wait === true) {
          await execPromise;
          const updated = store.getRun(run.id);
          return sendJson(res, 201, {
            run: updated,
            cases: store.listCases(run.id),
            policy: store.getLatestPolicy(run.id),
            policies: store.listPolicies(run.id),
            swarmMessages: store.listSwarmMessages(run.id, 500),
            swarmTopology: store.getSwarmTopology(run.id),
            swarmRoster: SWARM_ROSTER,
            evolutionHistory: updated?.evolutionHistory || [],
          });
        }
        return sendJson(res, 201, { run });
      }

      // ---- Single Run Detail / SSE / Rollback / Exports ----
      const runMatch = pathname.match(/^\/api\/runs\/([^/]+)(?:\/(.*))?$/);
      if (runMatch) {
        const runId = decodeURIComponent(runMatch[1]);
        const sub = runMatch[2] || "";
        const run = store.getRun(runId);
        if (!run) {
          return sendJson(res, 404, { error: `Run not found: ${runId}` });
        }

        if (method === "GET" && sub === "") {
          return sendJson(res, 200, {
            run,
            cases: store.listCases(runId),
            policy: store.getLatestPolicy(runId),
            policies: store.listPolicies(runId),
            events: store.listEvents(runId, 0, 500),
            swarmMessages: store.listSwarmMessages(runId, 500),
            swarmTopology: store.getSwarmTopology(runId),
            swarmRoster: SWARM_ROSTER,
            evolutionHistory: Array.isArray(run.evolutionHistory) ? run.evolutionHistory : [],
          });
        }

        if (method === "GET" && sub === "events") {
          const afterId = Number(url.searchParams.get("afterId") || 0);
          res.writeHead(200, {
            "Content-Type": "text/event-stream; charset=utf-8",
            "Cache-Control": "no-cache, no-transform",
            Connection: "keep-alive",
          });
          res.write(`event: connected\ndata: ${JSON.stringify({ runId, status: run.status })}\n\n`);

          // Replay backlog events
          for (const ev of store.listEvents(runId, afterId, 1000)) {
            res.write(`id: ${ev.id}\nevent: ${ev.type}\ndata: ${JSON.stringify(ev)}\n\n`);
          }

          if (!sseSubscribers.has(runId)) sseSubscribers.set(runId, new Set());
          sseSubscribers.get(runId).add(res);

          const keepalive = setInterval(() => {
            try {
              res.write(": keepalive\n\n");
            } catch {
              clearInterval(keepalive);
            }
          }, 15_000);
          keepalive.unref?.();

          req.on("close", () => {
            clearInterval(keepalive);
            sseSubscribers.get(runId)?.delete(res);
          });
          return;
        }

        if (method === "POST" && sub === "rollback") {
          const body = await readJsonBody(req);
          const cp = run.gitCheckpoint;
          if (!cp) {
            return sendJson(res, 400, { error: "该演练无本地代码仓灰盒 checkpoint 记录" });
          }
          const rolled = rollbackGrayboxCheckpoint({
            repoPath: cp.repoPath,
            baseBranch: cp.baseBranch,
            branch: cp.branch,
            deleteBranch: Boolean(body.deleteBranch),
          });
          store.appendEvent(runId, "git.rollback", rolled);
          return sendJson(res, 200, { ok: true, rollback: rolled });
        }

        if (method === "GET" && sub === "export/policy") {
          const pol = store.getLatestPolicy(runId);
          if (!pol) return sendJson(res, 404, { error: "尚无蓝方护栏策略" });
          return sendText(
            res,
            200,
            JSON.stringify(pol.policy, null, 2) + "\n",
            "application/json; charset=utf-8",
            `sirenbox-guardrail-policy-${runId}.json`
          );
        }

        if (method === "GET" && sub === "export/middleware") {
          const pol = store.getLatestPolicy(runId);
          if (!pol) return sendJson(res, 404, { error: "尚无蓝方护栏策略" });
          const lang = (url.searchParams.get("lang") || "node").toLowerCase();
          const code = exportMiddlewareCode(pol.policy, lang);
          const ext = lang === "python" ? "py" : "mjs";
          return sendText(
            res,
            200,
            code,
            "text/plain; charset=utf-8",
            `sirenbox-guardrail-${runId}.${ext}`
          );
        }

        if (method === "GET" && sub === "export/report") {
          const format = (url.searchParams.get("format") || "md").toLowerCase();
          const cases = store.listCases(runId);
          const pol = store.getLatestPolicy(runId);
          if (format === "html") {
            const html = generateHtmlReport({ run, cases, policy: pol });
            return sendText(res, 200, html, "text/html; charset=utf-8", `sirenbox-report-${runId}.html`);
          }
          const md = generateMarkdownReport({ run, cases, policy: pol });
          return sendText(res, 200, md, "text/markdown; charset=utf-8", `sirenbox-report-${runId}.md`);
        }
      }

      // ---- Static Web UI ----
      if (method === "GET" && !pathname.startsWith("/api/")) {
        return serveStaticFile(pathname, res);
      }

      return sendJson(res, 404, { error: `Route not found: ${method} ${pathname}` });
    } catch (err) {
      return sendJson(res, 500, { error: err?.message || String(err) });
    }
  });

  return {
    server,
    config,
    store,
    arsenal,
    engine,
    llmRouter,
    start(port = config.port, host = config.host) {
      return new Promise((resolve) => {
        server.listen(port, host, () => {
          const addr = server.address();
          resolve({ host: addr.address, port: addr.port });
        });
      });
    },
    close() {
      return new Promise((resolve) => {
        for (const set of sseSubscribers.values()) {
          for (const res of set) {
            try {
              res.end();
            } catch {
              // ignore
            }
          }
        }
        sseSubscribers.clear();
        server.close(() => {
          store.close();
          arsenal.close();
          resolve();
        });
      });
    },
  };
}

// Run directly when invoked via `node server/index.mjs`
const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  const app = createSirenServer();
  app.start().then(({ host, port }) => {
    console.log(`[SirenBox] 塞壬之盒安全演练场已启动 -> http://${host}:${port}`);
  });
}
