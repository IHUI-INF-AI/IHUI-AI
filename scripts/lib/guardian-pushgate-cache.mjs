// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// push-gate 结果缓存(2026-10-16 自 guardian-executor.mjs 外置,[11e] 单文件 800 行上限的余量拉开)。
//
// 执行逻辑逐字搬入,仅把闭包引用(colors/pushGate/cliArgs/failed)改成参数传递;
// 语义不变量:命中早退在本函数内 process.exit(0)(与拆分前同位)、写入段含 mkdirSync
// 与「failed === 0 才写」守卫、TTL 10 分钟、指纹 = HEAD:apps/packages 树 hash + 脏文件内容 hash。

import { readFileSync, writeFileSync, mkdirSync, openSync, closeSync, unlinkSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { createHash } from 'node:crypto'

import { gitRaw } from './face-reader.mjs'

const PUSHGATE_CACHE_TTL_MS = 60 * 60 * 1000 // 2026-10-22 提速:指纹未变即复用,10→60 分钟(改代码才会变指纹)
const pushGateCacheFile = resolve(process.cwd(), '.ihui-agent/state/push-gate-cache.json')

function readPushGateCache() {
  try {
    return JSON.parse(readFileSync(pushGateCacheFile, 'utf8'))
  } catch {
    return null
  }
}

/** 门注册表规格串:门 id/脚本/参数任一变化 ⇒ 指纹变 ⇒ 旧缓存失效(新挂门的必经保护)。 */
function gateSpecsOf(checks) {
  return (checks ?? [])
    .map((c) => `${c.id}\u0000${c.script}\u0000${JSON.stringify(c.args ?? [])}`)
    .join('\n')
}

/**
 * 计算门检查输入的内容指纹:HEAD 全树 + 工作区**全量**脏状态(含脏文件内容)
 * + **push 门注册表规格**(门集合/参数变化必须使旧缓存失效;否则新挂的门会被老缓存放过去)。
 *
 * 2026-11-08(DG-02):脏状态路径面由 `-- apps packages` 放宽到**全仓**(`-uall`)。
 * 立因:门 47 / 门体 / 根配置(tsconfig、package.json 等)未提交的改动此前既不在
 * status 面、也不在 HEAD 树面 ⇒ 指纹不变 ⇒ 带着未提交的判据改动也能命中旧缓存跳过 push 门。
 * 同时撤掉 400 条截断:超限时返回 null(缓存 fail-closed 失效),绝不用"部分哈希"冒充全量。
 */
export function computeGateFingerprint({ gateSpecs } = {}) {
  try {
    // 派生统一走层(scripts/lib/face-reader.mjs):绝对 git + 显式 stdio/windowsHide + timeout。
    const trees = gitRaw(['rev-parse', 'HEAD:apps', 'HEAD:packages', 'HEAD^{tree}'], process.cwd(), {
      timeout: 300_000,
    }).trim()
    // -z:NUL 分隔,路径无转义歧义;rename 条目 "R  new\0old\0" 需跳过 old 段。
    // -uall:未跟踪目录按文件逐条列出(默认 `?? dir/` 看不到目录内部后续变化)。
    const statusRaw = gitRaw(
      ['status', '--porcelain', '-z', '--untracked-files=all'],
      process.cwd(),
      { timeout: 300_000 },
    )
    const h = createHash('sha1')
    h.update(trees)
    h.update(statusRaw)
    h.update('\0push-gate-specs\0')
    h.update(gateSpecs ?? '')
    const tokens = statusRaw.split('\0').filter(Boolean)
    // 2026-12-20 根治:共享工作树常有上千个未跟踪产物(本轮实测 1642 条),旧逻辑一超过 400 条
    // 就返回 null ⇒ push 门缓存永久失效,每个并发推送都重跑全套门禁、吃掉 15GB+ 内存并把部署
    // 环的可用内存压到 1GB 以下白等 15 分钟。现改为对全部脏文件内容做流式哈希(内容变了指纹
    // 必变,不丢正确性);只有极端规模(>20000 条或累计 >1GB)才 fail-closed 放弃缓存。
    if (tokens.length > 20000) return null
    let hashedBytes = 0
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i]
      if (tok.length <= 3 || tok[2] !== ' ') continue
      const xy = tok.slice(0, 2)
      try {
        const buf = readFileSync(resolve(process.cwd(), tok.slice(3)))
        hashedBytes += buf.length
        if (hashedBytes > 1024 * 1024 * 1024) return null
        h.update(tok.slice(3))
        h.update('\0')
        h.update(buf)
      } catch {
        /* 删除态/瞬时不可读文件跳过,不影响指纹整体有效性 */
      }
      if (xy.includes('R') || xy.includes('C')) i++ // 跳过 rename 的 old path 段
    }
    return h.digest('hex')
  } catch {
    return null
  }
}

/**
 * push-gate 模式的缓存命中早退(--no-cache 与 HUSKY_SKIP_PUSHGATE_CACHE=1 逃生舱保留)。
 * 命中 ⇒ 本函数内 process.exit(0)(拆分前同位语义);未命中 ⇒ 返回,继续跑批。
 */
export function pushGateCacheEarlyExit({ pushGate, cliArgs, C, checks }) {
  if (pushGate && !cliArgs.includes('--no-cache') && process.env.HUSKY_SKIP_PUSHGATE_CACHE !== '1') {
    const cache = readPushGateCache()
    const fp = computeGateFingerprint({ gateSpecs: gateSpecsOf(checks) })
    if (
      cache &&
      cache.passed === true &&
      cache.fp &&
      cache.fp === fp &&
      Date.now() - cache.ts < PUSHGATE_CACHE_TTL_MS
    ) {
      const ageMin = ((Date.now() - cache.ts) / 60000).toFixed(1)
      console.info(
        `${C.green}⚡ [push-gate] 命中缓存:内容+门集指纹 ${String(fp).slice(0, 11)} 于 ${ageMin} 分钟前已通过 push 门,跳过重复检查${C.reset}`,
      )
      console.info(`${C.dim}   (内容一致复用结果;强制重跑:HUSKY_SKIP_PUSHGATE_CACHE=1)${C.reset}`)
      process.exit(0)
    }
  }
}

const PUSHGATE_FLIGHT_LOCK = resolve(process.cwd(), '.ihui-agent/state/push-gate-flight.lock')
const PUSHGATE_FLIGHT_STALE_MS = 45 * 60 * 1000

function pidLooksAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false
  try {
    process.kill(pid, 0)
    return true
  } catch (e) {
    // Windows 上跨用户(如 SYSTEM)进程会返回 EPERM:权限不足只说明进程存在,不能当死锁回收。
    return e?.code === 'EPERM'
  }
}

/**
 * push 门单飞锁(2026-12-20 立):同一 checkout 只允许一条 push 门批处理在跑。
 * 立因:实测 09:07~09:15 同时有 4 条 push 门并发,每条都跑全量 typecheck,合计吃掉 15GB+
 * 内存,把部署环内存闸压到 1GB 以下白等 15 分钟。等待者先看缓存:持有者通过并写缓存后
 * 等待者直接命中缓存退出;持有者失败则等锁释放后自己再跑(不跳过任何门)。
 * 逃生舱 HUSKY_SKIP_PUSHGATE_SINGLEFLIGHT=1 仅限排障使用。
 */
export function acquirePushGateSingleFlight({ pushGate, cliArgs, C, checks }) {
  if (!pushGate || process.env.HUSKY_SKIP_PUSHGATE_SINGLEFLIGHT === '1') return
  mkdirSync(dirname(PUSHGATE_FLIGHT_LOCK), { recursive: true })
  let announced = false
  for (;;) {
    // 先看缓存:排在后面的等待者在持有者通过后可直接复用结果,不重复跑门。
    pushGateCacheEarlyExit({ pushGate, cliArgs, C, checks })
    try {
      const fd = openSync(PUSHGATE_FLIGHT_LOCK, 'wx')
      try {
        writeFileSync(
          fd,
          JSON.stringify({ pid: process.pid, startedAt: Date.now(), cwd: process.cwd() }),
        )
      } finally {
        closeSync(fd)
      }
      process.once('exit', () => {
        try {
          const cur = JSON.parse(readFileSync(PUSHGATE_FLIGHT_LOCK, 'utf8'))
          if (cur && cur.pid === process.pid) unlinkSync(PUSHGATE_FLIGHT_LOCK)
        } catch {
          /* 锁已被回收/清掉时静默 */
        }
      })
      if (announced) {
        console.info(`${C.dim}⚡ [push-gate] 已轮到本进程执行 push 门${C.reset}`)
      }
      return
    } catch (e) {
      if (e?.code !== 'EEXIST') return // 锁文件无法创建时不阻断推送门本身
    }
    let rec = null
    try {
      rec = JSON.parse(readFileSync(PUSHGATE_FLIGHT_LOCK, 'utf8'))
    } catch {
      /* 锁文件正在被写入/已消失,下一轮重试 */
    }
    if (rec && (!pidLooksAlive(rec.pid) || Date.now() - Number(rec.startedAt || 0) > PUSHGATE_FLIGHT_STALE_MS)) {
      try {
        unlinkSync(PUSHGATE_FLIGHT_LOCK)
      } catch {
        /* 可能已被其他等待者回收 */
      }
      continue
    }
    if (!announced) {
      announced = true
      console.info(
        `${C.dim}⏳ [push-gate] 另一条 push 门正在运行(pid=${rec?.pid ?? '?'}),排队等待其完成并复用结果${C.reset}`,
      )
    }
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 2000)
  }
}

/** push-gate 全部通过 → 写缓存(内容指纹键控,同内容短窗口内重复 push 复用)。写失败不影响放行。 */
export function writePushGateCache({ C, failed, skipped = 0, undetermined = 0, infoDegraded = 0, pushGate, checks }) {
  // BUG-19④:只看 failed===0 会把"跳过的批次"(HUSKY_SKIP_* 自跳 / 快档延后 /
  // 未判定 / info 失败)缓存成 passed,下一轮 pushGateCacheEarlyExit 命中即 exit(0) 连门都不跑。
  // 只有**全部档位都为零**的批次才是"真·全部通过",才配写 passed:true。
  const allPassed = failed === 0 && skipped === 0 && undetermined === 0 && infoDegraded === 0
  if (pushGate && allPassed) {
    try {
      mkdirSync(resolve(process.cwd(), '.ihui-agent', 'state'), { recursive: true })
      writeFileSync(
        pushGateCacheFile,
        JSON.stringify({
          fp: computeGateFingerprint({ gateSpecs: gateSpecsOf(checks) }),
          passed: true,
          ts: Date.now(),
        }),
      )
      console.info(
        `${C.dim}⚡ [push-gate] 结果已缓存(内容与门集一致时重复推送免重跑)${C.reset}`,
      )
    } catch {
      /* 缓存写失败不影响放行 */
    }
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
