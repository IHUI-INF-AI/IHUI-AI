// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 抖音 CLI 登录态按 IHUI 用户隔离。
 *
 * CLI 默认把凭据写进系统用户级存储，同一台机器上的所有 IHUI 用户会共用同一个抖音号。
 * 这里给每个用户分配独立的 DOUYIN_OPEN_CLI_AUTH_DIR（CLI 官方支持的文件存储），
 * 登录、查询、退出都复用同一目录，避免串号。
 *
 * 迁移兼容：DOUYIN_OPEN_CLI_SHARED_USER_ID 指定的用户继续使用 CLI 默认存储，
 * 用于承接升级前已经扫码的机主账号；其他用户一律走独立目录。
 */
import { mkdirSync, readdirSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const USER_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/

export function resolveDouyinAuthRoot(): string {
  const storeRoot = process.env.IHUI_STORE_ROOT?.trim() || path.join(os.homedir(), '.ihui')
  return path.join(path.resolve(storeRoot), 'douyin-cli-auth')
}

export function sharedDouyinUserId(): string | null {
  const value = process.env.DOUYIN_OPEN_CLI_SHARED_USER_ID?.trim() || ''
  return USER_ID_PATTERN.test(value) ? value : null
}

/**
 * 返回该用户应使用的 CLI 凭据目录；null 表示沿用 CLI 默认存储（仅迁移用户）。
 * create=false 用于只读状态查询：目录不存在时 CLI 会返回 missing，不必为每个访客落空目录。
 */
export function resolveDouyinAuthDir(userId: string, create = true): string | null {
  const id = userId.trim()
  if (!USER_ID_PATTERN.test(id)) {
    throw new Error('无效的用户 ID，无法定位抖音登录态')
  }
  if (sharedDouyinUserId() === id) return null

  const dir = path.join(resolveDouyinAuthRoot(), id)
  if (create) mkdirSync(dir, { recursive: true, mode: 0o700 })
  return dir
}

/** 定时快照用：列出已经拥有独立登录目录的用户，外加迁移用户。 */
export function listDouyinAuthUserIds(): string[] {
  const ids = new Set<string>()
  const shared = sharedDouyinUserId()
  if (shared) ids.add(shared)

  try {
    for (const entry of readdirSync(resolveDouyinAuthRoot(), { withFileTypes: true })) {
      if (!entry.isDirectory() || !USER_ID_PATTERN.test(entry.name)) continue
      // 只把真正写过凭据（或 pending 文件）的目录纳入定时采样；
      // 仅在页面打开过 status 的用户会留下空目录，不必每 6 小时 spawn 一次 CLI。
      try {
        const dir = path.join(resolveDouyinAuthRoot(), entry.name)
        const files = readdirSync(dir, { withFileTypes: true })
        // CLI 退出后可能留下空的 locks/ 子目录；只有直接文件（票据/待确认 JSON）才算登录过。
        if (files.some((file) => file.isFile())) ids.add(entry.name)
      } catch {
        // 目录刚好被删除/无权访问：跳过这一个用户。
      }
    }
  } catch {
    // 目录尚未创建 = 还没有独立登录的用户，不是错误。
  }
  return [...ids]
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
