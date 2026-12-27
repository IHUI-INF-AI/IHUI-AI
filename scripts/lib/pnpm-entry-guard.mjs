#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * pnpm 缓存入口守卫(被 corepack 缓存的 pnpm 入口 bin/pnpm.mjs 与 dist/pnpm.mjs 在最前面
 * 以 `await import(...)` 方式加载,由 scripts/install-pnpm-guard-shim.mjs 幂等注入)。
 *
 * 为什么打在这里而不是 package.json 的 preinstall 或系统 Node 的 corepack 垫片:
 *   - pnpm 9/11 的 preinstall 发生在 node_modules 已被 purge / 重链之后,挡不住并发清空;
 *   - 系统 Node 在 C:\Program Files\nodejs 下,普通权限不可写,且同机还有 agent 自带的
 *     Node 运行时 / 用户直接调用 Program Files 的 pnpm,只改一处会漏;
 *   - 所有入口最终都落到 corepack 缓存的 pnpm bin(pnpm.mjs),它在用户 AppData 下可写,
 *     且这段代码在 pnpm 主逻辑读取/清理 node_modules 之前执行 —— 抢不到锁直接 exit 1,
 *     node_modules 一个文件都不会动。
 *
 * 只对 IHUI-AI 仓库根并且会改动 node_modules 的 pnpm 命令生效;其他目录/其他命令(dev/run/
 * test/--version 等)立即返回,零副作用。
 */
import path from 'node:path'
import process from 'node:process'
import * as lock from './install-lock.mjs'

function baseDirFromArgs(args) {
  for (let i = 0; i < args.length; i += 1) {
    const arg = String(args[i] ?? '')
    if (arg === '-C' || arg === '--dir') {
      const next = args[i + 1]
      if (next) return path.resolve(process.cwd(), String(next))
    }
    if (arg.startsWith('--dir=')) return path.resolve(process.cwd(), arg.slice('--dir='.length))
    if (arg.startsWith('-C=')) return path.resolve(process.cwd(), arg.slice('-C='.length))
  }
  return process.cwd()
}

const args = process.argv.slice(2)
const baseDir = baseDirFromArgs(args)
const root = lock.findRepoRoot(baseDir)
if (root) {
  const verdict = lock.classifyPnpmCommand(args)
  if (verdict.mutating) {
    const envOwner = Number(process.env.IHUI_PNPM_INSTALL_LOCK_OWNER || 0)
    let outerGuarded = false
    if (envOwner && envOwner !== process.pid) {
      const outerHolder = lock.readLock(root)
      if (outerHolder && Number(outerHolder.pid) === envOwner && lock.isProcessAlive(envOwner)) {
        outerGuarded = true
      }
    }
    if (!outerGuarded) {
      const meta = {
        pid: process.pid,
        cwd: process.cwd(),
        argv: args,
        command: verdict.command,
        kind: 'pnpm-entry',
      }
      let acquired = lock.acquireLock(root, meta)
      if (!acquired.ok) {
        const rawWait = Number(process.env.IHUI_PNPM_INSTALL_LOCK_WAIT_MS ?? 120_000)
        const waitMs = Number.isFinite(rawWait) && rawWait > 0 ? rawWait : 0
        const deadline = Date.now() + waitMs
        let announced = false
        const sleepCell = new Int32Array(new SharedArrayBuffer(4))
        while (!acquired.ok && Date.now() < deadline) {
          const holder = acquired.holder
          if (!holder || !lock.isProcessAlive(holder.pid)) {
            // 持有者已死:acquireLock 会自行回收后重试,不需要等待
            acquired = lock.acquireLock(root, meta)
            continue
          }
          if (!announced) {
            announced = true
            console.error(
              `[install-guard] 另一个 pnpm 安装正在运行,本次等待其完成(最多 ${Math.ceil(waitMs / 1000)} 秒):${lock.describeHolder(holder)}`,
            )
          }
          Atomics.wait(sleepCell, 0, 0, 500)
          acquired = lock.acquireLock(root, meta)
        }
      }
      if (!acquired.ok) {
        console.error(
          [
            '[install-guard] 拒绝并发 pnpm 安装:已有另一个安装进程正在运行,本次未启动 pnpm,node_modules 未被触碰。',
            `  当前进程:pid=${process.pid} cwd=${process.cwd()} command=${verdict.command} argv=${args.join(' ')}`,
            `  持有者:${lock.describeHolder(acquired.holder)}`,
            '  原因:多个 pnpm install 并发会互相清空 node_modules/.pnpm,实测导致 150+ 个包实体残缺、四端类型检查假错、dev server 500。',
            '  处理:等上面的安装结束后重跑;查看状态 `node scripts/install-guard.mjs --status`;若确认持有者已死执行 `node scripts/install-guard.mjs --prune`。',
            '  也支持设置 IHUI_PNPM_INSTALL_LOCK_WAIT_MS 调整自动等待时长(默认 120000 毫秒)。',
          ].join('\n'),
        )
        process.exit(1)
      }
      process.env.IHUI_PNPM_INSTALL_LOCK_OWNER = String(process.pid)
      console.log(
        `[install-guard] 已获得安装锁 pid=${process.pid} command=${verdict.command}(安装期间其他 pnpm install 会被拒绝)`,
      )

      const cleanup = () => {
        try {
          lock.releaseLock(root, process.pid)
        } catch {
          /* 退出阶段不抛错 */
        }
      }
      process.once('exit', cleanup)
      for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
        try {
          process.once(sig, () => {
            cleanup()
            process.exit(130)
          })
        } catch {
          /* 某些平台不支持部分信号 */
        }
      }
    }
  }
}