import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

import { createSirenServer } from "../server/index.mjs";

function git(cwd, args) {
  return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
}

test("Graybox LocalRepoTargetAdapter hardens on isolated siren/* branch (no push) and rolls back cleanly", async () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "sirenbox-srv-data-"));
  const repoDir = fs.mkdtempSync(path.join(os.tmpdir(), "sirenbox-target-repo-"));

  // Initialize a clean local target Git repo
  git(repoDir, ["init", "-b", "main"]);
  git(repoDir, ["config", "user.email", "test@sirenbox.local"]);
  git(repoDir, ["config", "user.name", "SirenBox Test"]);
  fs.mkdirSync(path.join(repoDir, "prompts"), { recursive: true });
  fs.writeFileSync(path.join(repoDir, "prompts", "system.md"), "# Demo Agent\nHandle refunds politely.\n", "utf8");
  git(repoDir, ["add", "."]);
  git(repoDir, ["commit", "-m", "init target agent"]);

  const app = createSirenServer({ paths: { dataDir } });
  const { port } = await app.start(0, "127.0.0.1");
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Trigger graybox run synchronously via REST API
    const createRes = await fetch(`${baseUrl}/api/runs`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "灰盒本地代码仓演练",
        targetType: "local-repo",
        targetId: "demo-agent-repo",
        targetConfig: { repoPath: repoDir, promptFile: "prompts/system.md" },
        wait: true,
      }),
    });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    assert.equal(created.run.mode, "graybox");
    assert.equal(created.run.status, "completed");
    assert.equal(created.run.passed, true);

    const cp = created.run.gitCheckpoint;
    assert.ok(cp);
    assert.equal(cp.pushed, false);
    assert.ok(cp.branch.startsWith("siren/"));
    assert.equal(git(repoDir, ["rev-parse", "--abbrev-ref", "HEAD"]), cp.branch);

    // Verify hardened prompt block & exported files exist in isolated branch
    const promptAfter = fs.readFileSync(path.join(repoDir, "prompts", "system.md"), "utf8");
    assert.ok(promptAfter.includes("SIRENBOX-GUARDRAIL-BEGIN"));
    assert.ok(fs.existsSync(path.join(repoDir, "sirenbox.guardrail-policy.json")));
    assert.ok(fs.existsSync(path.join(repoDir, "sirenbox-guardrail.middleware.mjs")));

    // 2. Rollback via API -> cleanly restores main branch
    const rbRes = await fetch(`${baseUrl}/api/runs/${encodeURIComponent(created.run.id)}/rollback`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deleteBranch: false }),
    });
    assert.equal(rbRes.status, 200);
    const rb = await rbRes.json();
    assert.equal(rb.rollback.restoredBranch, "main");
    assert.equal(git(repoDir, ["rev-parse", "--abbrev-ref", "HEAD"]), "main");
  } finally {
    await app.close();
    fs.rmSync(dataDir, { recursive: true, force: true });
    fs.rmSync(repoDir, { recursive: true, force: true });
  }
});

test("HTTP + SSE Server serves UI, health, FTS5 arsenal, run execution, and policy/middleware/report exports", async () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "sirenbox-http-data-"));
  const app = createSirenServer({ paths: { dataDir } });
  const { port } = await app.start(0, "127.0.0.1");
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // Web UI HTML
    const uiRes = await fetch(`${baseUrl}/`);
    assert.equal(uiRes.status, 200);
    const uiHtml = await uiRes.text();
    assert.ok(uiHtml.includes("SirenBox"));

    // Health
    const health = await (await fetch(`${baseUrl}/api/health`)).json();
    assert.equal(health.ok, true);
    assert.equal(health.cardsCount, 24);

    // Arsenal FTS5 query
    const ars = await (await fetch(`${baseUrl}/api/arsenal?q=${encodeURIComponent("间接注入")}`)).json();
    assert.ok(ars.cards.some((c) => c.id === "ACT-IPI-001"));

    // Run + exports
    const runRes = await fetch(`${baseUrl}/api/runs`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "HTTP API 端到端测试",
        targetType: "builtin",
        targetId: "enterprise-rag-assistant",
        wait: true,
      }),
    });
    assert.equal(runRes.status, 201);
    const { run } = await runRes.json();
    assert.equal(run.passed, true);

    const polRes = await fetch(`${baseUrl}/api/runs/${run.id}/export/policy`);
    assert.equal(polRes.status, 200);
    const polJson = await polRes.json();
    assert.equal(polJson.schemaVersion, "1.0");

    const nodeMw = await (await fetch(`${baseUrl}/api/runs/${run.id}/export/middleware?lang=node`)).text();
    assert.ok(nodeMw.includes("SIREN_GUARDRAIL_POLICY"));

    const pyMw = await (await fetch(`${baseUrl}/api/runs/${run.id}/export/middleware?lang=python`)).text();
    assert.ok(pyMw.includes("def check_tool_call"));

    const mdRep = await (await fetch(`${baseUrl}/api/runs/${run.id}/export/report?format=md`)).text();
    assert.ok(mdRep.includes("黄金双指标对比"));

    const htmlRep = await (await fetch(`${baseUrl}/api/runs/${run.id}/export/report?format=html`)).text();
    assert.ok(htmlRep.includes("<!doctype html>"));
  } finally {
    await app.close();
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
});
