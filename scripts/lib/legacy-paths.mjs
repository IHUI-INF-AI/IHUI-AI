// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// scripts/lib/legacy-paths.mjs — 旧机盘符路径（换机/换盘后）统一映射的单一真相源。
// 旧机约定：仓库 D:\IHUI-AI、运行时 D:\DevEnv；新机上仓库与 DevEnv 可以在任意盘的任意目录。
// 规则：原路径的盘符盘还在（比如开发机 D 盘仍在）→ 原样返回；盘不在了（单 C 盘新服务器）→ 按当前布局改写。
// 用法：import { REPO_ROOT, DEVENV_ROOT, legacyPath } from '../lib/legacy-paths.mjs'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const LIB_DIR = path.dirname(fileURLToPath(import.meta.url))
export const REPO_ROOT = path.resolve(LIB_DIR, '..', '..')

function stripTail(p) {
  return String(p).replace(/[\\/]+$/, '')
}

export function devenvRoot(env = process.env) {
  const explicit = String(env.IHUI_DEVENV_ROOT || '').trim()
  if (explicit) return stripTail(explicit)
  const parent = path.dirname(REPO_ROOT)
  const cands = []
  if (/dev/i.test(path.basename(parent))) cands.push(parent)
  cands.push('D:/DevEnv', 'C:/DevEnv')
  for (const c of cands) if (existsSync(c)) return stripTail(c)
  return 'D:/DevEnv'
}

export const DEVENV_ROOT = devenvRoot()

/** 旧机绝对路径 → 当前机器等价路径（非旧机路径原样返回）。 */
export function legacyPath(p, opts = {}) {
  const raw = String(p ?? '')
  if (!raw || process.platform !== 'win32') return raw
  const repo = stripTail(opts.repoRoot || REPO_ROOT)
  const devenv = stripTail(opts.devenvRoot || DEVENV_ROOT)
  const win = raw.replace(/\//g, '\\')
  const low = win.toLowerCase()
  const drive = /^([A-Za-z]):[\\/]/.exec(win)
  const driveAlive = !!drive && existsSync(drive[1] + ':\\')
  const joinRest = (base, rest) =>
    path.join(base, rest.replace(/^[\\/]+/, '').replace(/\\/g, path.sep))
  const isOldCRepo = low === 'c:\\ihui-ai' || low.startsWith('c:\\ihui-ai\\')
  if (driveAlive && !(isOldCRepo && !existsSync('C:\\IHUI-AI'))) return raw
  if (low === 'd:\\devenv\\ihui-prod' || low === 'd:\\ihui-ai' || isOldCRepo) return repo
  if (low.startsWith('d:\\devenv\\ihui-prod\\')) return joinRest(repo, win.slice('d:\\devenv\\ihui-prod\\'.length))
  if (low.startsWith('d:\\ihui-ai\\')) return joinRest(repo, win.slice('d:\\ihui-ai\\'.length))
  if (low.startsWith('c:\\ihui-ai\\')) return joinRest(repo, win.slice('c:\\ihui-ai\\'.length))
  if (low === 'd:\\devenv') return devenv
  if (low.startsWith('d:\\devenv\\')) return joinRest(devenv, win.slice('d:\\devenv\\'.length))
  return raw
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
