#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 统一 UI 红线区间审计(2026-12-31 立,李总"所有可能都要堵死")。
//
// 立因:手机远控控制中心的分割线/按钮高度违规能漏到线上,是因为本地 pre-commit 被
// --no-verify / commit-tree 绕过,而推送接收端、旁路落地器与生产净面构建各自只看
// 自己那一层。本模块把"改动行/新增违规"判据收成单一入口,供:
//   1. scripts/lib/push-gate-check.mjs(推送中继 pre-receive,本地钩子绕不过)
//   2. scripts/object-space-land.mjs(commit-tree 旁路落地前)
//   3. scripts/web-prebuild.mjs(生产净面构建前,直接读 git 对象库审计目标 SHA)
//   4. scripts/check-ui-redlines-range.mjs(命令行/CI/人工复验)
// 判据本体仍只来自各门单一真相源(checkNoDividerRange / checkButtonHeightRange /
// checkControlAspectRange),本模块不做第二份规则复刻。
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { checkNoDividerRange } from '../check-no-divider.mjs'
import { checkButtonHeightRange } from '../check-button-height.mjs'
import { checkControlAspectRange } from '../check-control-aspect.mjs'
import { checkRoundedFullRange } from '../check-rounded-full-range.mjs'
import { checkToolbarNowrapTarget } from './toolbar-nowrap-guard.mjs'

export const UI_REDLINE_EMPTY_TREE = '4b825dc642cb6eb9a060e54bf8d69288fbee4904'

/**
 * 同时跑分割线 + Button 高度档 + 控件长宽比三条改动区间红线。
 * 返回 { ok, undetermined, errors, stats }——任何一条门未判定/判红都 ok=false。
 */
export function runUiRedlineRange({ root, base, target, only = null, env = process.env } = {}) {
  const errors = []
  const stats = {}
  const divider = checkNoDividerRange({ root, base, target, only, env })
  stats.noDivider = divider.scanned || 0
  if (divider.error) {
    errors.push(`分割线守门未判定:${divider.error}`)
  } else {
    for (const v of divider.violations) {
      errors.push(`分割线红线 ${v.file}:${v.line} [${v.label}] ${v.detail || v.snippet || ''}`)
    }
  }
  const buttons = checkButtonHeightRange({ root, base, target, only, env })
  stats.buttonHeight = buttons.scanned || 0
  if (buttons.error) {
    errors.push(`Button 高度档守门未判定:${buttons.error}`)
  } else {
    for (const v of buttons.violations) {
      errors.push(`Button 高度档红线 ${v.file}:${v.line} ${v.detail || v.bad.join('；')}`)
    }
  }
  const undetermined = Boolean(divider.error || buttons.error)
  const aspect = checkControlAspectRange({ root, base, target, only, env })
  stats.controlAspect = aspect.scanned || 0
  if (aspect.error) {
    errors.push(`控件长宽比守门未判定:${aspect.error}`)
  } else {
    for (const v of aspect.violations) {
      errors.push(`控件长宽比红线 ${v.file}:${v.line} [${v.rule}] ${v.detail}`)
    }
  }
  const rounded = checkRoundedFullRange({ root, base, target, only, env })
  stats.roundedFull = rounded.scanned || 0
  if (rounded.error) {
    errors.push(`容器圆角守门未判定:${rounded.error}`)
  } else {
    for (const v of rounded.violations) {
      errors.push(`容器圆角红线 ${v.file}:${v.line} [${v.label}] ${v.snippet}`)
    }
  }
  // 2027-01-01 立(李总「彻底根治 杜绝再发生」):AI 面板输入框底栏不换行不变量(终态检查,非"改动行")。
  // 生产净面构建(web-prebuild → checkUiRedlinesForBuild)与统一红线 CLI 都经本函数;目标树 globals.css
  // 的底栏规则一旦被写回 flex-wrap:wrap,构建前即判红拒绝出包。判据单源复用 toolbar-nowrap-guard.mjs;
  // 夹具仓没有该文件时 skipped(不误伤既有测试)。
  const nowrap = checkToolbarNowrapTarget({ root, target, env })
  stats.toolbarNowrap = nowrap.scanned || 0
  if (nowrap.error) {
    errors.push(`底栏不换行不变量守门未判定:${nowrap.error}`)
  } else {
    for (const v of nowrap.violations) {
      errors.push(`底栏不换行不变量红线 ${v.file}:${v.line} ${v.detail}`)
    }
  }
  return {
    ok: errors.length === 0,
    undetermined: Boolean(undetermined || aspect.error || rounded.error || nowrap.error),
    errors,
    stats,
  }
}

function git(root, args, env) {
  return spawnSync('git', args, {
    stdio: ['ignore', 'pipe', 'pipe'],
    cwd: root,
    env,
    encoding: 'utf8',
    windowsHide: true,
    timeout: 120000,
    maxBuffer: 32 * 1024 * 1024,
  })
}

function commitExists(repo, sha, env) {
  if (!/^[0-9a-f]{7,40}$/i.test(String(sha || ''))) return false
  const r = git(repo, ['cat-file', '-e', `${sha}^{commit}`], env)
  return r.status === 0
}

function hasGitDir(dir, env) {
  try {
    return existsSync(join(dir, '.git'))
  } catch {
    return false
  }
}

function findRepoContainingCommit(startDirs, target, env) {
  const seen = new Set()
  const tryDir = (dir) => {
    let abs
    try {
      abs = resolve(dir)
    } catch {
      return null
    }
    if (seen.has(abs)) return null
    seen.add(abs)
    try {
      if (!hasGitDir(abs, env)) return null
      return commitExists(abs, target, env) ? abs : null
    } catch {
      return null
    }
  }
  for (const start of startDirs) {
    if (!start) continue
    let cur = resolve(start)
    for (let depth = 0; depth < 5; depth++) {
      const hit = tryDir(cur)
      if (hit) return hit
      const parent = dirname(cur)
      if (parent === cur) break
      // 扫同级目录:生产净面在 <DevEnv>/ihui-deploy-build/clean-build-wt,
      // 主仓是同级 <DevEnv>/ihui-prod;不许写死盘符/目录名。
      try {
        for (const ent of readdirSync(parent, { withFileTypes: true })) {
          if (!ent.isDirectory()) continue
          const sibling = join(parent, ent.name)
          const hitSibling = tryDir(sibling)
          if (hitSibling) return hitSibling
        }
      } catch {
        /* 无权限的父目录跳过 */
      }
      cur = parent
    }
  }
  return null
}

function parentOf(repo, target, env) {
  const r = git(repo, ['rev-list', '--parents', '-n', '1', target], env)
  if (r.status !== 0) return null
  const parts = String(r.stdout || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  return parts[1] || UI_REDLINE_EMPTY_TREE
}

function isAncestor(repo, base, target, env) {
  if (!base || !target) return false
  if (base === UI_REDLINE_EMPTY_TREE) return true
  if (base === target) return false
  return git(repo, ['merge-base', '--is-ancestor', base, target], env).status === 0
}

function readActiveBuildSha(repo, env) {
  const candidates = []
  try {
    const bgFile = join(repo, 'deploy', 'run', 'web-bluegreen.json')
    if (existsSync(bgFile)) {
      const j = JSON.parse(readFileSync(bgFile, 'utf8'))
      if (j && (j.active === 'blue' || j.active === 'green')) {
        candidates.push(join(repo, 'apps', 'web', `.next-${j.active}`, 'IHUI_BUILD_SHA'))
      }
    }
  } catch {
    /* 状态文件不可读 ⇒ 走下一候选 */
  }
  candidates.push(join(repo, 'apps', 'web', '.next', 'IHUI_BUILD_SHA'))
  for (const f of candidates) {
    try {
      if (!existsSync(f)) continue
      const sha = readFileSync(f, 'utf8').trim()
      if (commitExists(repo, sha, env)) return sha
    } catch {
      /* 继续找 */
    }
  }
  return null
}

/**
 * 解析生产构建应审计的 {repo, base, target}。
 * - 净面构建(根目录有 .ihui-source-sha):目标 = 标记文件 SHA;repo 动态查找含该提交的
 *   本地 git 仓库;基线 = 当前活跃构建的 IHUI_BUILD_SHA(若可作祖先),否则目标首父。
 * - 普通开发/CI 构建(无净面标记且未给显式 env):返回 skip,不在 next build 里重复
 *   跑本地提交门(CI 单提交浅克隆取不到 base 也会误伤)。
 */
export function resolveUiRedlineBuildContext({ root, env = process.env } = {}) {
  const explicitRepo = env.IHUI_BUILD_GATE_REPO
  const explicitTarget = env.IHUI_BUILD_GATE_TARGET
  if (explicitRepo && explicitTarget) {
    const base = env.IHUI_BUILD_GATE_BASE || parentOf(explicitRepo, explicitTarget, env)
    if (!base) return { error: `显式 UI 红线门基线解析失败(target=${explicitTarget})` }
    return { repo: explicitRepo, target: explicitTarget, base }
  }
  const marker = join(root, '.ihui-source-sha')
  if (!existsSync(marker)) return { skip: true }
  let target
  try {
    target = readFileSync(marker, 'utf8').trim()
  } catch (e) {
    return { error: `净面版本标记读取失败:${e?.message ?? e}` }
  }
  if (!/^[0-9a-f]{7,40}$/i.test(target)) {
    return {
      error: `净面版本标记不是合法 SHA:${JSON.stringify(target.slice(0, 80))}`,
    }
  }
  const repo = findRepoContainingCommit(
    [root, ...(env.IHUI_BUILD_GATE_REPO_HINTS || '').split(';')],
    target,
    env,
  )
  if (!repo) {
    return {
      error: `净面构建找不到包含目标提交 ${target} 的本地 git 仓库(拒绝未判定构建)`,
    }
  }
  let base = env.IHUI_BUILD_GATE_BASE || ''
  if (!base) {
    const active = readActiveBuildSha(repo, env)
    if (active && active !== target && isAncestor(repo, active, target, env)) base = active
  }
  if (!base) base = parentOf(repo, target, env)
  if (!base) return { error: `无法解析目标 ${target} 的基线提交` }
  return { repo, target, base }
}

export function checkUiRedlinesForBuild({ root, env = process.env } = {}) {
  const ctx = resolveUiRedlineBuildContext({ root, env })
  if (ctx.skip) return { ok: true, skipped: true, errors: [], stats: {} }
  if (ctx.error) return { ok: false, undetermined: true, errors: [ctx.error], stats: {} }
  const r = runUiRedlineRange({
    root: ctx.repo,
    base: ctx.base,
    target: ctx.target,
    env,
  })
  return { ...r, repo: ctx.repo, base: ctx.base, target: ctx.target }
}
