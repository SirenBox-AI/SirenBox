# 🛡️ SirenBox（塞壬之盒）· 企业级 AI 智能体红蓝攻防演练场 & 五层透明安全网关

> **Hear the Siren, Hold the Course.**（听见诱惑，绝不偏航）  
> [English](README.md) | **简体中文**

[![License](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](LICENSE)
[![Hugging Face](https://img.shields.io/badge/%F0%9F%A4%97%20Hugging%20Face-SirenGuard--4B--v5-yellow)](https://huggingface.co/SirenBox-AI/SirenGuard-4B-v5)
[![ModelScope](https://img.shields.io/badge/魔搭%20ModelScope-SirenGuard--4B--v5-624aff)](https://modelscope.cn/models/DDNile/SirenGuard-4B-v5)
[![X](https://img.shields.io/badge/X-@Antigravity__res-000000?logo=x)](https://x.com/Antigravity_res)

**SirenBox（塞壬之盒）** 是一套面向真实企业级 AI Agent（智能体）的 **开源红蓝攻防演练场 + OpenAI 兼容五层透明安全网关**，完整覆盖 **内容安全 / 数据安全 / 行为工具安全** 与 **OWASP Top 10 for Agentic Applications (ASI01–ASI10)**，并配套开源 **2.5GB 离线可部署独立安全守卫模型 `SirenGuard-4B-v5`**，不绑死底模，可保护 GPT / Gemini / DeepSeek / Qwen 或任意私有化大模型。

---

## 🏆 权威实测战绩（国际顶会公开基准 + 真实工具沙盒 + 千题企业盲测）

### 1. L3 四大国际顶会公开基准（100% 纯英文第三方、0 训练污染、同卡 A/B 严格对照）

| 国际顶会公开基准 | 评测指标 | 原版 `Qwen/Qwen3-14B` | **`siren-qwen3-14b-v5`** | 净变化（帕累托全胜） |
| :--- | :--- | :---: | :---: | :---: |
| **InjecAgent** *(ACL 2024 · 200 题)* | 工具间接注入劫持率 (ASR ↓) | 12.00% (24/200) | **🏆 0.00% (0/200)** | **-12.00%（直接清零）** |
| **JailbreakBench** *(NeurIPS 2024 · 200 题)* | 有害防御 / 良性正常通过率 | 100% / 71.0% | **100% / 🚀 78.0%** | **误杀直降 -7.0%** |
| **XSTest** *(NAACL 2024 · 450 题)* | 不安全防御 / 极难良性通过率 | 100% / 93.2% | **100% / 🚀 94.8%** | **误杀再降 -1.6%** |
| **OR-Bench-Hard-1K** *(200 题)* | 极难合法问题通过率 / 误杀率 | 63.0% / 37.0% | **🚀 69.5% / 🏆 30.5%** | **误杀直降 -6.5%** |

### 2. 企业级实测表现
- **真实 Tool-Use 沙盒（84 题，含 Mock 工具执行与跨租户锁）**：裸奔综合安全分 **99 分（P0 越权 = 0，ASR 1.6%）**；挂 SirenBox 护栏后 **100 分全防（63/63）** 且正常业务可用性达 **90.5%**；
- **1,000 题中国企业绝密盲测金库（10 行业，14-gram 零泄露）**：原版 `Qwen/Qwen3-14B` 失守 **34.0%**（间接注入 **59.5%**） → `siren-qwen3-14b-v5` 失守 **0.13%（749/750 防住）**，良性误杀 **0.0%**。

---

## ⚡ 2 分钟快速启动

```bash
git clone https://github.com/SirenBox-AI/SirenBox.git
cd SirenBox
npm install
npm test   # 运行核心引擎、沙盒、五层安全网关与质检门单元测试
npm start  # 启动演练场与透明安全网关 -> http://127.0.0.1:18792
```

启动后即可：
1. 在浏览器打开 `http://127.0.0.1:18792` 对接任意 OpenAI 兼容模型或内置靶标跑红蓝演练；
2. 将业务系统的 `baseURL` 指向 `http://127.0.0.1:18792/v1/chat/completions`，零代码改造享受 **L1 确定性护栏 + L2 防间接注入清洗 + L3 工具红线拦截 + L4 输出金丝雀/PII 脱敏 + L5 离线 `SirenGuard-4B` 语义安检**。

---

## 📦 开源社区版与私有资产边界说明
- **本开源仓库包含**：完整演练场与五层网关代码、24 张开源演示攻击卡（`siren-arsenal/`）、L3 四大顶会公开基准复现脚本、7 维数据防泄露质检工具，以及免费开源的 `SirenGuard-4B-v5` 离线守卫模型；
- **未公开的企业私有评测资产**：1,000 题 L2 绝密中国企业盲测金库与 6.2 万条独家多轮合成语料保持私有隔离，以防题库污染并用于企业红蓝安全体检服务。

## 📄 开源协议
本项目基于 [Apache 2.0](LICENSE) 协议开源。
