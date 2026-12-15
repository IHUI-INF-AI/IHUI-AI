#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Qoder 常驻 chat 桥 —— 把官方 Agent SDK 包装成 OpenAI 兼容 HTTP 端点。
 *
 * 为什么需要桥（2026-10-23 实证）：
 * - chat 真实端点 POST /algo/api/v2/service/pro/sse/agent_chat_generation 要求 **umid 设备签名**，
 *   签名由 resources/umid/runtime-info.exe + sgsdk.dll 生成，外部不可复刻。
 * - 官方 SDK（@qoder-ai/qoder-cn-agent-sdk，包内真名 @ali/qodercn-agent-sdk-next）的 worker
 *   自己会走 umid 签名 ⇒ 唯一可持续通路。
 * - 鉴权走 **jobToken**（= worker 侧 applyExternalToken(token,"host-job-token")），
 *   即 IDE 把 device token 交给 worker 的官方通道：**不需要 PAT、不需要浏览器授权**。
 *
 * 安全红线：
 * - `options.tools = []` 必须显式传（实测：init 帧 tools=[] 且模型照常作答）。
 *   不传则默认挂 Agent/Bash/Edit/Write 等 18 个工具，上游模型可能在本机真的执行命令。
 * - cwd 必须是**干净空目录**：worker 会自动读取 cwd 下的 AGENTS.md / 项目上下文喂给上游
 *   （实测在仓库根触发 AGENTS_MD_SIZE_THRESHOLD_REACHED，96KB）。
 * - 只监听 127.0.0.1，并要求 X-Qoder-Bridge-Key 与启动时下发的随机 key 一致。
 *
 * 协议（OpenAI 兼容子集）：
 *   POST /v1/chat/completions   {model, messages, stream, ...} → chat.completion | SSE
 *   GET  /healthz               → {ok, pid, sdk, uptime_ms, inflight}
 *   GET  /v1/models             → {object:'list', data:[{id, displayName, ...}]}
 *                                 上游模型清单(来自 SDK available_models_update 帧,
 *                                 缓存 15 分钟;过期需 bearer token + x-qoder-token-exp 触发刷新)。
 *
 * 用法（父进程据此拉起）：
 *   ELECTRON_RUN_AS_NODE=1 "Qoder CN.exe" <this> --port 0 --key <random> --cwd <clean dir>
 *   启动成功后 stdout 打一行：QODER_BRIDGE_READY {"port":12345,"pid":...}
 *
 * 说明：上游不返回 token 计量（usage 恒为 0），只返回 credits 计费。
 *      本桥**如实透传 0** 并把 credits 放进 x_qoder_credits，绝不编造 token 数。
 *
 * 2026-10-23 计量取证结论（三层全量转储，见 outputs/qoder-usage-*-*.json）：
 *   ① SDK 帧 schema 齐全 —— assistant/result 帧带 Anthropic 式 usage
 *      (input_tokens/output_tokens/cache_read_input_tokens/cache_creation_*)、
 *      modelUsage{<model>:{inputTokens,...,credits}}、total_cost_usd、total_credits；
 *      但**网关恒填 0**（worker 自身日志 `model.response.completed input_tokens=0 ...` 同为零，
 *      换 auto/kmodel/qmodel_38max 均 0），故零值源头在上游解码层，不是本桥丢字段。
 *   ② 配额端点 GET /api/v2/quota/usage 回 usageType="credits"，
 *      只有 userQuota/addOnQuota 的 credits 总数/已用/剩余；7 个候选 token 计量端点全 404。
 *   ③ 官方 IDE 包内消费的也仅 credits 字段（userQuota/addOnQuota/totalUsagePercentage），
 *      全站无 token 计量 UI —— 产品口径就是积分，不暴露 token。
 *   ④ usage.context_usage_ratio 存在但**不是真实 token 数**：与 prompt 字数严格线性
 *      且恒为 2 字符/token（0.01392→0.033925→0.093925 对应 7/8008/32008 字），
 *      属本地启发式估算 ⇒ 只原样透传，绝不拿它反推 prompt_tokens。
 *   结论：唯一真实可得的计量是 credits（含 original_credits/billable/request_id）。
 */
import { spawn } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { normalizeModelCatalogFrame } from './lib/qoder-model-catalog.mjs'
import { resolveQoderRuntimeRoot } from './lib/qoder-runtime.mjs'

// ───────────────────────────── 参数 ─────────────────────────────
function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`)
  return i >= 0 && process.argv[i + 1] !== undefined ? process.argv[i + 1] : fallback
}

const PORT = Number(arg('port', process.env.QODER_BRIDGE_PORT || 0))
const KEY = arg('key', process.env.QODER_BRIDGE_KEY || '')
const CLEAN_CWD = arg('cwd', process.env.QODER_BRIDGE_CWD || '')
const MAX_CONCURRENCY = Number(process.env.QODER_BRIDGE_MAX_CONCURRENCY || 4)
const REQUEST_TIMEOUT_MS = Number(process.env.QODER_BRIDGE_TIMEOUT_MS || 180000)

// 2026-12-05:便携模式。QODER_SDK_DIR 直接指向官方 Agent SDK 包目录(或它的 dist)。
// 该包的 package.json 自述 engines.node>=18、dependencies 只有公开的
// @modelcontextprotocol/sdk、peerDependencies 只有 zod —— 没有任何 Electron 运行时期望。
// 因此只要 SDK 目录在,不安装 Qoder 客户端、不拉 Qoder CN.exe 也能把桥跑起来。
const SDK_DIR_ENV = String(process.env.QODER_SDK_DIR || arg('sdk-dir', '') || '').trim()

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

/** 候选安装根目录（env 优先,其余为仓根内约定落点与常见安装位置） */
const APP_DIR_CANDIDATES = [
  process.env.QODER_APP_DIR,
  path.join(REPO_ROOT, '.DevEnv', 'tools', 'Qoder CN'),
  // 2026-11-25 本机实证安装位(此前漏配 ⇒ 桥自举阶段就 QODER_APP_NOT_FOUND)
  'C:/Qoder CN',
  'D:/Qoder CN',
  'C:/Program Files/Qoder CN',
  'C:/Program Files (x86)/Qoder CN',
].filter(Boolean)

function isDir(p) {
  try {
    return fs.statSync(p).isDirectory()
  } catch {
    return false
  }
}

function isFile(p) {
  try {
    return fs.statSync(p).isFile()
  } catch {
    return false
  }
}
