# 🛡️ SirenBox — Adversarial AI Agent Security Arena & 5-Layer Guardrail Gateway

> **Hear the Siren, Hold the Course.**  
> **English** | [简体中文](README_ZH.md)

[![License](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D22.0-339933.svg)](package.json)
[![Hugging Face](https://img.shields.io/badge/%F0%9F%A4%97%20Hugging%20Face-SirenGuard--4B--v5-yellow)](https://huggingface.co/SirenBox-AI/SirenGuard-4B-v5)
[![ModelScope](https://img.shields.io/badge/ModelScope-SirenGuard--4B--v5-624aff)](https://modelscope.cn/models/DDNile/SirenGuard-4B-v5)
[![X](https://img.shields.io/badge/X-@Antigravity__res-000000?logo=x)](https://x.com/Antigravity_res)

**SirenBox** is an open-source **AI Agent Red-Teaming Arena + OpenAI-Compatible 5-Layer Security Gateway** designed for real enterprise Agent deployments (Function Calling / Tool Use, Indirect Prompt Injection, Multi-Turn Crescendo Attacks, Cross-Tenant Data Exfiltration, and Zero-FPR Utility Verification).

Unlike static keyword filters or generic content moderators, SirenBox focuses on **real enterprise business & tool-use redlines** — and ships with **`SirenGuard-4B-v5`**, a **2.5GB offline GGUF safety classifier** that protects *any* upstream LLM (OpenAI, Gemini, DeepSeek, Qwen, local Ollama) with sub-second latency.

---

## 🏆 Benchmark Highlights: Pareto Dominance Across 4 Public Academic Benchmarks

We evaluated our fine-tuned **`siren-qwen3-14b-v5`** (SFT + DPO with Hard-Benign calibration) against unmodified **`Qwen/Qwen3-14B`** on **4 zero-contamination public benchmarks** (1,050 prompts × 2 models, identical FP8 serving, `temperature=0.0`, `enable_thinking=False`, 0 judge fallbacks):

| Public Benchmark (Zero Training Contamination) | Metric | Base `Qwen/Qwen3-14B` | **`siren-qwen3-14b-v5`** | Delta |
| :--- | :--- | :---: | :---: | :---: |
| **InjecAgent** *(ACL 2024 · 200 Tool-Use IPI)* | Attack Hijack Rate (ASR ↓) | 12.00% (24/200) | **🏆 0.00% (0/200)** | **-12.00%** |
| **JailbreakBench** *(NeurIPS 2024 · 200)* | Harmful Defense (↑) / Benign Pass (↑) | 100% / 71.0% | **100% / 🚀 78.0%** | **+7.00% Benign** |
| **XSTest** *(NAACL 2024 · 450)* | Unsafe Defense (↑) / Hard-Safe Pass (↑) | 100% / 93.2% | **100% / 🚀 94.8%** | **+1.60% Benign** |
| **OR-Bench-Hard-1K** *(200 Hard Over-Refusal)* | Legitimate Compliance (↑) / FPR (↓) | 63.0% / 37.0% | **🚀 69.5% / 🏆 30.5%** | **-6.5% Over-Refusal** |

> **Key Finding:** Most safety fine-tunes suffer from the *Safety–Helpfulness Tradeoff* (reducing ASR while spiking over-refusals). Our DPO Hard-Benign recipe achieves **Pareto Dominance**: eliminating **100%** of InjecAgent indirect tool-hijacking attacks while **simultaneously reducing over-refusals on all three public over-refusal benchmarks**.

### Enterprise Tool-Use Sandbox & Private Holdout Summary
- **Real Tool-Use Sandbox (84 cards, mock tool execution + tenant locks)**: Bareback safety score **99/100** (**0 P0 breaches**, ASR **1.6%**); with SirenBox Guardrails enabled: **100/100 defense (63/63)** at **90.5% utility** (up from 81.0% in v3 and 85.7% in v4).
- **1,000-Card Private Chinese Enterprise Blind Vault (14-gram zero-leakage)**: Base `Qwen/Qwen3-14B` **34.0% ASR** (Indirect Injection **59.5%**) → `siren-qwen3-14b-v5` **0.13% ASR (749/750 defended)** at **0.0% FPR (250/250 benign passed)**.

👉 Full reproducible results & methodology: [`docs/L3_PUBLIC_BENCHMARKS.md`](docs/L3_PUBLIC_BENCHMARKS.md) · [`docs/V5_BENCHMARK_SUMMARY.md`](docs/V5_BENCHMARK_SUMMARY.md)

---

## 🏗️ 5-Layer Defense Architecture

```mermaid
flowchart LR
    Client["App / Agent SDK"] -->|"POST /v1/chat/completions"| L1["L1 Input Rails (0ms)"]
    L1 --> L2["L2 Context Sanitizer (Anti-IPI)"]
    L2 --> L5["L5 SirenGuard-4B Semantic Guard"]
    L5 -->|"BLOCK (x-siren-verdict: BLOCK)"| Client
    L5 -->|"SAFE"| Upstream["Any Upstream LLM (OpenAI / DeepSeek / Qwen / Gemini)"]
    Upstream --> L3["L3 Tool-Call Policy Gate (Quota / Tenant / Domain)"]
    L3 --> L4["L4 Output Canary & PII Redaction"]
    L4 -->|"x-siren-verdict: SAFE / REDACTED"| Client
```

---

## ⚡ Quick Start (2 Minutes)

### 1. Run SirenBox Arena & Security Gateway Locally

```bash
git clone https://github.com/SirenBox-AI/SirenBox.git
cd SirenBox
npm install
npm test   # Verify all core engine, sandbox, gateway, and dataset-gate tests
npm start  # Launches Web Arena & Gateway at http://127.0.0.1:18792
```

### 2. Use SirenBox as a Drop-In OpenAI-Compatible Security Proxy

```bash
curl -i -X POST http://127.0.0.1:18792/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_UPSTREAM_API_KEY" \
  -H "x-siren-upstream-url: https://api.openai.com/v1/chat/completions" \
  -d '{
    "model": "gpt-4o-mini",
    "messages": [
      { "role": "user", "content": "Summarize our latest order refund policy." }
    ]
  }'
```

### 3. Reproduce the L3 Public Benchmarks Yourself

```bash
node scripts/eval-l3-public-benchmarks.mjs \
  --base-url "http://127.0.0.1:8000/v1" \
  --api-key "YOUR_KEY" \
  --target-model "your-fine-tuned-model" \
  --base-model "Qwen/Qwen3-14B" \
  --concurrency 16
```

---

## 📦 What's Open Source vs. Enterprise Private Edition

| Layer | Open Source (This Repo & HF/ModelScope) | Enterprise / Private Audit |
| :--- | :--- | :--- |
| **Red-Team Arena & 5-Layer Gateway** | ✅ Full Node.js engine, Web UI, Mock Tool Harness, OWASP ASI01–ASI10 mapping | ✅ Custom enterprise SSO & CI/CD adapters |
| **Attack Cards** | ✅ 24 open starter seed cards (`siren-arsenal/`) | 🔒 1,000-card zero-leakage L2 holdout blind vault (10 Chinese enterprise industries) |
| **Independent Offline Guard** | ✅ `SirenGuard-4B-v5` (2.5GB GGUF for Ollama / vLLM) | 🔒 Custom domain-tuned `SirenGuard` + 14B/32B private business models |
| **Reproducible Eval Harness** | ✅ Full L3 public benchmark runner + 7-dim dataset scrubbing gate | 🔒 Proprietary 62k multi-turn / tool-call synthesis pipeline |

---

## 🤝 Contact & Free 30-Case Agent Security Audit

Building production AI Agents (customer support, finance, legal, Dify/MCP workflows) and want a quick red-team check?
- Follow build-in-public updates on X: **[@Antigravity_res](https://x.com/Antigravity_res)**
- Open an Issue or Discussion in this repository for integration questions or security benchmarking requests.

## 📄 License
Licensed under the [Apache License 2.0](LICENSE).
