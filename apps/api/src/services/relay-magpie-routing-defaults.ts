// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‌​​​​‌‍‍​‌​​‌​​​‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌‌​‌‌‌‍‌‍​‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌​​​‌​​‍‌​‌‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌‌‍‍‍‌‌‌​​‍​‌‌‌​​​‍‌‌​‌‌‌​‍‌‍‌​‌‌​‌‍‌‍‍‌‌​‌‌‌‍‌‍​‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌‌‍‌​‌‌‌​‌‍‌​⁠

/**
 * Magpie Management API「路由组默认值」存储（2026-12-21，对标路由组 defaults）。
 *
 * 落盘 `IHUI_MAGPIE_ADMIN_DIR/routing-defaults.json`：所有未显式覆盖的路由组共用
 * 的 sink（限流账号后置）、firstToken（首 token 观察窗口）与 patience（等待首 token 秒数）。
 */
import { promises as fs } from 'node:fs'
import path from 'node:path'
import { MagpieAdminError } from './relay-magpie-admin-auth.js'
import { magpieAdminDir } from './relay-magpie-account-groups.js'

export interface MagpieRoutingDefaults {
  sink: boolean
  firstToken: number
  patience: number
}

const DEFAULTS: MagpieRoutingDefaults = { sink: false, firstToken: 0, patience: 0 }

function storePath(): string {
  return path.join(magpieAdminDir(), 'routing-defaults.json')
}

function clampInt(value: unknown, field: 'firstToken' | 'patience'): number {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n) || n < 0 || n > 86_400) {
    throw new MagpieAdminError(`${field} 必须是 0–86400 的整数`, 400, 'invalid_routing_defaults')
  }
  return Math.floor(n)
}

export async function readRoutingDefaults(): Promise<MagpieRoutingDefaults> {
  try {
    const parsed = JSON.parse(await fs.readFile(storePath(), 'utf8')) as Record<string, unknown>
    return {
      sink: Boolean(parsed.sink),
      firstToken: clampInt(parsed.firstToken ?? 0, 'firstToken'),
      patience: clampInt(parsed.patience ?? 0, 'patience'),
    }
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code
    if (code === 'ENOENT') return { ...DEFAULTS }
    if (err instanceof SyntaxError || err instanceof MagpieAdminError) {
      throw new MagpieAdminError(
        '路由组默认值存储文件损坏，无法解析',
        500,
        'routing_defaults_store_corrupt',
      )
    }
    throw err
  }
}

export async function updateRoutingDefaults(
  patch: Record<string, unknown>,
): Promise<MagpieRoutingDefaults> {
  const current = await readRoutingDefaults()
  const next: MagpieRoutingDefaults = {
    sink: patch.sink === undefined ? current.sink : Boolean(patch.sink),
    firstToken:
      patch.firstToken === undefined
        ? current.firstToken
        : clampInt(patch.firstToken, 'firstToken'),
    patience:
      patch.patience === undefined ? current.patience : clampInt(patch.patience, 'patience'),
  }
  const dir = magpieAdminDir()
  await fs.mkdir(dir, { recursive: true })
  const target = storePath()
  const temp = `${target}.${process.pid}.${Date.now()}.tmp`
  await fs.writeFile(temp, `${JSON.stringify(next, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 })
  await fs.rename(temp, target)
  return next
}
