// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 预设提示词弹窗里的「号池账号登录/切换」映射与结果解析（单一来源）。
 *
 * 这里只做客户端 → 号池平台映射、查询参数和桌面端返回结果解析；
 * 真正的写回由桌面端本地执行 scripts/switch-client-account.mjs，不在网页侧越权碰本机文件。
 */

export type PromptPresetPoolProvider = 'qoder' | 'minimax' | 'codex' | 'opencode' | 'zcode'

export interface PromptPresetPoolClientLink {
  /** 号池平台代码；WorkBuddy 仅用于展示「不支持写回本机」的说明 */
  provider: PromptPresetPoolProvider | 'workbuddy'
  label: string
  /** WorkBuddy 自 2026-12-29 起禁止把号池票写回本机客户端，这里显式拦在入口，不做假按钮 */
  localLoginSupported: boolean
}

const CLIENT_POOL_LINKS: Readonly<Record<string, PromptPresetPoolClientLink>> = {
  qoder: { provider: 'qoder', label: 'Qoder', localLoginSupported: true },
  'qoder-cn': { provider: 'qoder', label: 'Qoder', localLoginSupported: true },
  'minimax-code': { provider: 'minimax', label: 'MiniMax Code', localLoginSupported: true },
  codex: { provider: 'codex', label: 'Codex', localLoginSupported: true },
  opencode: { provider: 'opencode', label: 'OpenCode', localLoginSupported: true },
  zcode: { provider: 'zcode', label: 'ZCode', localLoginSupported: true },
  workbuddy: { provider: 'workbuddy', label: 'WorkBuddy', localLoginSupported: false },
  'workbuddy-ai': { provider: 'workbuddy', label: 'WorkBuddy', localLoginSupported: false },
}

export function resolvePromptPresetPoolClient(clientId: string): PromptPresetPoolClientLink | null {
  return CLIENT_POOL_LINKS[clientId] ?? null
}

/** 查询当前管理员可见的号池账号（个人池 + 运营池，同账号池管理页的 owner=all 口径）。 */
export function buildPromptPresetPoolAccountsUrl(provider: PromptPresetPoolProvider): string {
  const q = new URLSearchParams({
    page: '1',
    pageSize: '100',
    owner: 'all',
    category: 'relay',
    provider,
  })
  return `/api/admin/relay/accounts?${q.toString()}`
}

export interface PromptPresetPoolAccount {
  id: string
  uid: string
  name: string
  providerCode: string
  isEnabled?: boolean
  healthStatus?: string
}

export interface PromptPresetPoolAccountList {
  list: PromptPresetPoolAccount[]
  total: number
}

export function pickPromptPresetPoolAccounts(
  value: unknown,
  provider: PromptPresetPoolProvider,
): PromptPresetPoolAccount[] {
  const list = (value as { list?: unknown } | null)?.list
  if (!Array.isArray(list)) return []
  return list
    .filter((item): item is PromptPresetPoolAccount => {
      if (!item || typeof item !== 'object') return false
      const row = item as Partial<PromptPresetPoolAccount>
      return (
        typeof row.id === 'string' &&
        typeof row.uid === 'string' &&
        row.uid.trim().length > 0 &&
        row.providerCode === provider
      )
    })
    .map((row) => ({
      ...row,
      uid: row.uid.trim(),
      name: typeof row.name === 'string' && row.name.trim() ? row.name.trim() : row.uid.trim(),
    }))
}

export interface DesktopRelayPoolLoginResult {
  exit_code?: number
  stdout?: string
  stderr?: string
  ok?: boolean
}

export interface RelayPoolLoginOutcome {
  ok: boolean
  message: string
}

function extractLastJsonObject(text: string): Record<string, unknown> | null {
  if (!text) return null
  const lastClose = text.lastIndexOf('}')
  if (lastClose < 0) return null
  for (let start = text.indexOf('{'); start >= 0 && start < lastClose; ) {
    try {
      const parsed: unknown = JSON.parse(text.slice(start, lastClose + 1))
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>
      }
    } catch {
      // 继续找下一个 `{`（stdout 前可能带 dotenv 横幅等非 JSON 行）
    }
    start = text.indexOf('{', start + 1)
  }
  return null
}

function lastNonEmptyLine(text: string): string {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
  return lines.length ? lines[lines.length - 1] : ''
}

/** 解析桌面端写回结果：以脚本 --json 的 ok 为准，缺 JSON 时退回退出码与 stderr。 */
export function parseRelayPoolLoginResult(
  result: DesktopRelayPoolLoginResult | null | undefined,
): RelayPoolLoginOutcome {
  if (!result || typeof result !== 'object') {
    return { ok: false, message: '' }
  }
  const stdout = typeof result.stdout === 'string' ? result.stdout : ''
  const stderr = typeof result.stderr === 'string' ? result.stderr : ''
  const json = extractLastJsonObject(stdout)
  if (json && typeof json.ok === 'boolean') {
    const notes = Array.isArray(json.notes)
      ? json.notes.filter((note): note is string => typeof note === 'string' && note.trim().length > 0)
      : []
    const message =
      notes.join('；') ||
      (typeof json.error === 'string' ? json.error : '') ||
      (typeof json.message === 'string' ? json.message : '') ||
      lastNonEmptyLine(stderr)
    return { ok: json.ok, message }
  }
  if (result.exit_code === 0 && result.ok !== false) {
    return { ok: true, message: lastNonEmptyLine(stderr) || lastNonEmptyLine(stdout) }
  }
  return {
    ok: false,
    message: lastNonEmptyLine(stderr) || lastNonEmptyLine(stdout),
  }
}

/** 把 Tauri invoke 抛出的字符串 / IpcError 对象统一成可读文案。 */
export function desktopInvokeErrorText(error: unknown, fallback: string): string {
  if (typeof error === 'string' && error.trim()) {
    try {
      const parsed: unknown = JSON.parse(error)
      if (parsed && typeof parsed === 'object' && 'message' in parsed) {
        const message = (parsed as { message?: unknown }).message
        if (typeof message === 'string' && message.trim()) return message.trim()
      }
    } catch {
      // 不是 JSON，原样用
    }
    return error.trim()
  }
  if (error && typeof error === 'object') {
    const message = (error as { message?: unknown }).message
    if (typeof message === 'string' && message.trim()) return message.trim()
  }
  return fallback
}