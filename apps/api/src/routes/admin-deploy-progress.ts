// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * /api/admin/ops-wallboard/deploy —— 数据大屏「部署与启动进度」面板的后端。
 *
 * 只读本机运行态文件,不触库、不触发部署(路径按仓库位置现推,不写死盘符):
 *   - <DevEnv>/state/boot-progress.json    开机自检脚本(ihui-boot-guard.ps1)写的逐步状态
 *   - <DevEnv>/state/production-guard.json 每 2 分钟巡检 + 自愈动作
 *   - <DevEnv>/state/ihui-deploy-window.json  当前/最近一次部署窗口(与 deploy-window-common.ps1 同源)
 *   - <仓库>/deploy/win/.build-fail-state.json 最近一次构建失败
 *   - <仓库>/deploy/win/deploy-loop.log        最近部署事件(尾部 64KB)
 *
 * 设计边界(与后端大屏同一口径):单文件读失败只让对应块变 null,绝不拖垮整块 payload;
 * 前端必须能区分「没有部署」与「部署状态读不出」,所以每块都带 null 语义。
 */
import { errorMessage } from '@ihui/shared/utils/error-messages'
import type { FastifyPluginAsync } from 'fastify'
import { closeSync, existsSync, openSync, readFileSync, readSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { requireAdminWithoutTotp } from '../plugins/require-permission.js'
import { success } from '../utils/response.js'

const HERE = dirname(fileURLToPath(import.meta.url))

/** 取第一个真实存在的目录;环境变量指向已删目录时忽略并回落推导值。 */
function firstExistingDir(candidates: (string | undefined)[], marker?: string): string | null {
  for (const raw of candidates) {
    const dir = raw?.trim()
    if (dir && existsSync(marker ? join(dir, marker) : dir)) return dir
  }
  return null
}

const PROD_ROOT =
  firstExistingDir(
    [process.env.IHUI_PROD_ROOT, resolve(HERE, '..', '..', '..', '..')],
    join('deploy', 'win'),
  ) ?? resolve(HERE, '..', '..', '..', '..')
const STATE_DIR =
  firstExistingDir([
    process.env.IHUI_STATE_DIR,
    process.env.IHUI_DEVENV_ROOT?.trim()
      ? join(process.env.IHUI_DEVENV_ROOT.trim(), 'state')
      : undefined,
    resolve(PROD_ROOT, '..', 'state'),
  ]) ?? resolve(PROD_ROOT, '..', 'state')
const DEPLOY_WINDOW_FILE =
  process.env.IHUI_DEPLOY_WINDOW_FILE?.trim() || join(STATE_DIR, 'ihui-deploy-window.json')

const FILES = {
  boot: join(STATE_DIR, 'boot-progress.json'),
  guard: join(STATE_DIR, 'production-guard.json'),
  deployWindow: DEPLOY_WINDOW_FILE,
  buildFail: join(PROD_ROOT, 'deploy', 'win', '.build-fail-state.json'),
  deployLog: join(PROD_ROOT, 'deploy', 'win', 'deploy-loop.log'),
}

interface JsonResult<T> {
  ok: boolean
  data: T | null
  error: string | null
}

function readJson<T>(path: string, opts: { missingIsEmpty?: boolean } = {}): JsonResult<T> {
  if (!existsSync(path)) {
    return { ok: false, data: null, error: opts.missingIsEmpty ? null : '文件不存在' }
  }
  try {
    const raw = readFileSync(path, 'utf8')
    if (!raw.trim()) return { ok: false, data: null, error: '文件为空' }
    return { ok: true, data: JSON.parse(raw) as T, error: null }
  } catch (e) {
    return { ok: false, data: null, error: errorMessage(e) }
  }
}

/** 只读尾部 maxBytes,避免把几 MB 的部署日志整份读进内存。 */
function tailText(path: string, maxBytes = 64 * 1024): string {
  if (!existsSync(path)) return ''
  try {
    const size = statSync(path).size
    if (size <= 0) return ''
    const start = Math.max(0, size - maxBytes)
    const len = size - start
    const fd = openSync(path, 'r')
    try {
      const buf = Buffer.alloc(len)
      readSync(fd, buf, 0, len, start)
      return buf.toString('utf8')
    } finally {
      closeSync(fd)
    }
  } catch {
    return ''
  }
}

const PHASE_LABEL: Record<string, string> = {
  prepare: '准备',
  merge: '取源与合并',
  fetch: '取源',
  build: '构建产物',
  swap: '备份与换包',
  gate: '健康门禁',
  restart: '重启服务',
  canary: '灰度观察',
  settle: '稳定观察',
  closed: '已结束',
  rollback: '回滚',
  done: '已完成',
}

interface DeployWindow {
  schema?: number
  runId?: string
  phase?: string
  startedAt?: string
  heartbeatAt?: string
  expectedEndAt?: string
  closedAt?: string
  settleUntil?: string
  result?: string
  head?: string
  reason?: string
}

interface RecentEvent {
  at: string
  text: string
  tone: 'ok' | 'warn' | 'bad'
}

/** 部署环日志形如: `[2026-11-29 17:18:00 +08:00] [deploy] [17:17:59 +08:00] BLOCKED-DIVERGED ...` */
function parseRecentDeployEvents(raw: string): RecentEvent[] {
  const out: RecentEvent[] = []
  const lines = raw.split(/\r?\n/)
  for (const line of lines) {
    if (!line.trim()) continue
    const inner = line.match(/^\[([^\]]+)\]\s*\[deploy\]\s*(?:\[([^\]]+)\]\s*)?(.*)$/)
    if (!inner) continue
    // 外时间带完整日期+时区(2026-11-29 17:18:00 +08:00);内时间只有时分秒,
    // 前端按时间轴展示必须用外时间,否则 new Date('17:17:59 +08:00') 解析失败显示为 —。
    const at = (inner[1] ?? '').trim()
    let text = (inner[3] ?? '').trim()
    if (!text) continue
    // 过滤掉纯 git hint / 空行噪音,保留所有能回答"部署为什么没成"的行
    if (
      !/WINDOW|BLOCKED|SKIP|DEPLOY-DECISION|CANARY|切流|部署完成|部署失败|回滚|AUTO-CONVERGE|exit=|NOOP|候选|待部署|领先|落后/i.test(
        text,
      )
    ) {
      continue
    }
    text = text
      .replace(/\s+/g, ' ')
      .replace(/^hint:.*$/i, '')
      .trim()
    if (!text) continue
    const tone: RecentEvent['tone'] = /BLOCKED|fatal|失败|FAIL|回滚|ERROR/i.test(text)
      ? 'bad'
      : /SKIP|AUTO-CONVERGE|落后|分叉|等待|领先/i.test(text)
        ? 'warn'
        : 'ok'
    out.push({ at, text: text.length > 220 ? `${text.slice(0, 220)}…` : text, tone })
  }
  return out.slice(-8)
}

const adminDeployProgressRoutes: FastifyPluginAsync = async (server) => {
  // 生产监控大屏的部署进度块(只读);属日常运维监控面,走无两步验证出口。
  server.addHook('preHandler', requireAdminWithoutTotp)

  server.get('/ops-wallboard/deploy', async (_request, reply) => {
    const now = new Date()
    const boot = readJson<Record<string, unknown>>(FILES.boot)
    const guard = readJson<Record<string, unknown>>(FILES.guard)
    const win = readJson<DeployWindow>(FILES.deployWindow, { missingIsEmpty: true })
    const buildFail = readJson<{ head?: string; ts?: string }>(FILES.buildFail, {
      missingIsEmpty: true,
    })
    const recent = parseRecentDeployEvents(tailText(FILES.deployLog))

    const w = win.data
    // 活性判定:有 runId、heartbeatAt 在 10 分钟内、且 result 为空/进行中。
    let windowActive = false
    if (w?.runId && w.heartbeatAt) {
      const hb = Date.parse(w.heartbeatAt)
      windowActive = Number.isFinite(hb) && now.getTime() - hb < 10 * 60 * 1000 && !w.result
    }
    const phase = (w?.phase ?? '').toLowerCase()
    const phaseLabel = PHASE_LABEL[phase] ?? w?.phase ?? ''

    return reply.send(
      success({
        generatedAt: now.toISOString(),
        boot: boot.data,
        bootError: boot.error,
        guard: guard.data,
        guardError: guard.error,
        deploy: {
          window: w,
          readError: win.error,
          active: windowActive,
          phase: w?.phase ?? null,
          phaseLabel: phaseLabel || null,
          result: w?.result ?? null,
          reason: w?.reason ?? null,
          runId: w?.runId ?? null,
          head: w?.head ?? null,
          startedAt: w?.startedAt ?? null,
          heartbeatAt: w?.heartbeatAt ?? null,
          expectedEndAt: w?.expectedEndAt ?? null,
          closedAt: w?.closedAt ?? null,
        },
        buildFail: buildFail.data,
        buildFailError: buildFail.error,
        recentDeployEvents: recent,
      }),
    )
  })
}

export { adminDeployProgressRoutes }
