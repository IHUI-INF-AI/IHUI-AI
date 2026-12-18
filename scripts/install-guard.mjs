#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 安装单例守卫(install singleton guard)命令行入口。
 *
 * 锁实现单一真相源 = `scripts/lib/install-lock.cjs`;真正的并发闸门装在 pnpm 入口
 * (`scripts/pnpm-guarded-cli.cjs`,由 `scripts/install-pnpm-guard-shim.mjs` 安装到
 * Node 的 corepack/dist/pnpm.js),因为 pnpm 9/11 的 preinstall 生命周期在 node_modules
 * 已被 purge/重新链接之后才执行,单靠 preinstall 挡不住并发安装互相清空 `.pnpm`。
 *
 * 本脚本职责:
 *   --preinstall  package.json preinstall 调用:确认这次安装确实由入口守卫持锁放行
 *   --status      只读查看当前持有者
 *   --prune       回收持有者进程已死的失效锁
 *   --release     释放当前持有者的锁(通常由入口守卫进程退出时自动完成)
 *   默认           作为独立命令行工具手动抢锁(原 preinstall 语义保留)
 */
import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import * as lock from './lib/install-lock.mjs'

const REPO_ROOT = lock.findRepoRoot(import.meta.dirname) || process.cwd()
const LOCK_MARKER = path.join(REPO_ROOT, '.ihui-agent', 'state', 'install-guard', 'enforce-shim')

const envOwner = Number(process.env.IHUI_PNPM_INSTALL_LOCK_OWNER || 0)
const mode = process.argv.includes('--status')
  ? 'status'
  : process.argv.includes('--prune')
    ? 'prune'
    : process.argv.includes('--release')
      ? 'release'
      : process.argv.includes('--preinstall')
        ? 'preinstall'
        : 'acquire'

if (mode === 'status') {
  const holder = lock.readLock(REPO_ROOT)
  if (!holder) {
    console.log('[install-guard] 无持有者,可以开始安装')
    process.exit(0)
  }
  console.log(`[install-guard] 持有中 ${lock.describeHolder(holder)}`)
  process.exit(lock.isProcessAlive(holder.pid) ? 2 : 0)
}

if (mode === 'prune') {
  const result = lock.pruneStaleLock(REPO_ROOT)
  if (result.removed) {
    console.log(`[install-guard] 已回收失效锁(${result.reason}):${lock.describeHolder(result.holder)}`)
  } else if (result.holder) {
    console.log(`[install-guard] 未回收,持有者仍存活:${lock.describeHolder(result.holder)}`)
  } else {
    console.log('[install-guard] 当前没有锁文件,无需回收')
  }
  process.exit(0)
}

if (mode === 'release') {
  const owner = envOwner || Number(process.ppid) || process.pid
  const released = lock.releaseLock(REPO_ROOT, owner)
  console.log(`[install-guard] 释放 pid=${owner} 的锁 released=${released}`)
  process.exit(0)
}

if (mode === 'preinstall') {
  const holder = lock.readLock(REPO_ROOT)
  if (envOwner && holder && Number(holder.pid) === envOwner && lock.isProcessAlive(holder.pid)) {
    console.log(`[install-guard] pnpm 入口守卫已持锁 pid=${envOwner},preinstall 校验通过`)
    process.exit(0)
  }
  if (holder && lock.isProcessAlive(holder.pid)) {
    console.error(
      [
        '[install-guard] 拒绝安装:另一个安装进程正持有安装锁。',
        `  持有者:${lock.describeHolder(holder)}`,
        '  本次 pnpm 没有经过入口守卫(环境变量 IHUI_PNPM_INSTALL_LOCK_OWNER 缺失或与锁不匹配)。',
        '  处理:等对方结束后重跑,并确认使用的是 `pnpm` 命令且已运行 `node scripts/install-pnpm-guard-shim.mjs`。',
      ].join('\n'),
    )
    process.exit(1)
  }
  const enforce = fs.existsSync(LOCK_MARKER)
  if (enforce) {
    console.error(
      [
        '[install-guard] 拒绝继续:本机已启用 pnpm 入口守卫,但本次安装没有经过守卫(未持有安装锁)。',
        '  常见原因:绕过 `pnpm` 命令直接执行 pnpm.mjs/垫片被覆盖/入口守卫安装失效。',
        '  处理:重跑 `node scripts/install-pnpm-guard-shim.mjs`,之后统一用 `pnpm install`。',
      ].join('\n'),
    )
    process.exit(1)
  }
  console.log('[install-guard] 本机未启用 pnpm 入口守卫(通常为 CI/全新机器),preinstall 跳过锁校验')
  process.exit(0)
}

// acquire:作为独立命令手动抢锁(保留原语义)
const ownerPid = Number(process.ppid) || process.pid
const acquired = lock.acquireLock(REPO_ROOT, {
  pid: ownerPid,
  cwd: process.cwd(),
  argv: process.argv.slice(2),
  command: 'manual-acquire',
  kind: 'lifecycle',
})
if (!acquired.ok) {
  console.error(
    [
      '[install-guard] 拒绝并发安装:已有 install 在跑。',
      `  持有者:${lock.describeHolder(acquired.holder)}`,
      '  原因:同机多个 pnpm install 会互相清空 node_modules/.pnpm,实测造成 150+ 个包实体残缺。',
      '  下一步:等对方结束后重跑;若确认对方已死,执行 node scripts/install-guard.mjs --prune 再重试。',
    ].join('\n'),
  )
  process.exit(1)
}
console.log(`[install-guard] 已获得安装锁 ${lock.describeHolder(acquired.holder)}`)