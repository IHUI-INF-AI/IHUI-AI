#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


/**
 * clean-turbopack-cache.mjs — Next.js Turbopack 持久化缓存卫生检查
 *
 * 背景(2026-08-27 根治):
 *   `next dev --turbopack` 的持久化缓存写入 apps/web/.next/dev/cache/turbopack/
 *   (RocksDB SSTable,单文件 256MB)。Next 16.2.12 不自动压缩/清理该缓存,
 *   数十次 dev 会话累积后实测膨胀到 34.4GB / 10758 个文件 → dev server 启动时
 *   加载 34GB 缓存库导致内存 20GB+、CPU 满载(进程 23200 实锤)。
 *   本脚本在每次 `pnpm --filter @ihui/web dev` 启动前检查,超阈值自动清理,
 *   从源头杜绝缓存失控,同时尽量避免误清(误清 = 热路由归零,退回冷编译)。
 *
 * 阈值调整记录(2026-09-12 路由提速改造):
 *   ① 3GB → 6GB(刀 D):缓存跨重启持久(turbopackFileSystemCacheForDev 默认 true),
 *      但 3GB 阈值一超就被全量清空,把攒下的热路由全部打回"冷编译 ~3s"。
 *   ② 6GB → 8GB(二次上调):预热扩容到 ~30 条后实测单次会话缓存 4984 → 6240 MB
 *      (+1256 MB),直接越过 6GB(6144 MB)阈值 → 下次重启必被清空,预热成果自我抵消。
 *      故抬到 8GB,给"30 条预热 + 日常浏览"留出安全边际。
 *   40GB 事故的成因是"全量预热 194 条路由"(194 × ~200MB + Sidebar 双份叠加),
 *   该行为已于 2026-09-04 移除(现预热 PRIORITY_ROUTES 全量 36 条,见 warm-dev-routes.mjs
 *   的 PRIORITY_ROUTES),单次数百 MB~1.5GB 量级,8GB 上限足够。
 *
 * 铁律(2026-09-03 血泪教训,禁止再犯):
 *   【严禁在 next dev 运行中清理缓存】Turbopack 进程运行时持有 .sst 文件句柄,
 *   运行中 `fs.rm` 删除 .sst 会导致 .meta 引用已删除文件 → 数据库损坏(corrupted),
 *   tokio-runtime-worker panic("Failed to restore task data") → 编译任务永久挂起,
 *   对应路由 100s 超时(实测 /wallet 中招)。清理必须且只能在 dev server
 *   【完全停止后】进行。本脚本被 `dev` 脚本以 `&&` 前置调用,天然满足此前提;
 *   任何手动清理请先 `pwsh scripts/start-dev.ps1 -Stop` 停掉所有 next dev 进程。
 *
 * 用法:
 *   node scripts/clean-turbopack-cache.mjs            # 默认:超 8GB 自动清理
 *   node scripts/clean-turbopack-cache.mjs --force    # 无条件清理
 *   node scripts/clean-turbopack-cache.mjs --check    # 只报告不清理(exit 1=需清理)
 *   node scripts/clean-turbopack-cache.mjs --threshold 2048   # 自定义阈值 MB
 *   node scripts/clean-turbopack-cache.mjs --selftest # 内置自测(临时目录模拟验证统计/清理)
 */
import { promises as fs } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

import { mkScratch, rmScratch } from './lib/scratch-dir.mjs'
import { resolvePowerShell } from './lib/pwsh-bin.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = path.resolve(__dirname, '..')
const TARGET = path.join(REPO_ROOT, 'apps', 'web', '.next', 'dev', 'cache', 'turbopack')
const DEFAULT_THRESHOLD_MB = 8192 // 8GB(2026-09-12 二次上调,见文件头"阈值调整记录")

function parseArgs(argv) {
  const args = { thresholdMB: DEFAULT_THRESHOLD_MB, force: false, check: false, selftest: false }
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--force') args.force = true
    else if (argv[i] === '--check') args.check = true
    else if (argv[i] === '--selftest') args.selftest = true
    else if (argv[i] === '--threshold' && argv[i + 1]) {
      const v = Number(argv[++i])
      if (Number.isFinite(v) && v > 0) args.thresholdMB = v
    }
  }
  return args
}

/**
 * 内置自测(2026-08-27 立):在统一临时夹具落点(mkScratch,不落 C 盘)构造假的 turbopack 缓存结构,
 * 验证「递归统计(含嵌套子目录)+ MB 换算 + 阈值判定 + 删除清理」四步正确,
 * 防 2026-08-27 单位换算 bug 之类回归。无副作用,不触碰真实 .next。
 */
async function selfTest() {
  const results = []
  const check = (name, ok, detail = '') => {
    results.push([name, ok])
    console.log(`[turbopack-cache]   ${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` (${detail})` : ''}`)
  }

  console.log('[turbopack-cache] ===== 自测开始 =====')
  const tmpRoot = mkScratch('turbocache-selftest-')
  const fakeTarget = path.join(tmpRoot, 'dev', 'cache', 'turbopack')
  const verDir = path.join(fakeTarget, 'v16.2.12')
  try {
    await fs.mkdir(verDir, { recursive: true })
    // 已知大小:1MB + 5MB + 300KB + 嵌套子目录 200B
    const sizes = [1024 * 1024, 5 * 1024 * 1024, 300 * 1024]
    for (let i = 0; i < sizes.length; i++) {
      await fs.writeFile(path.join(verDir, `0000000${i}.sst`), Buffer.alloc(sizes[i], 7))
    }
    await fs.mkdir(path.join(verDir, 'nested'))
    await fs.writeFile(path.join(verDir, 'nested', 'x.meta'), Buffer.alloc(200, 9))

    const expectedBytes = sizes.reduce((a, b) => a + b, 0) + 200
    const actualBytes = await dirSizeBytes(fakeTarget)
    check('递归统计字节', actualBytes === expectedBytes, `期望 ${expectedBytes} / 实际 ${actualBytes}`)

    const mb = toMB(actualBytes)
    check('MB 换算', mb > 1 && mb < 100, `${mb.toFixed(2)} MB`)

    // 阈值判定:默认 8GB 不触发,1MB 触发
    check('阈值判定', toMB(actualBytes) > 1, '1MB 阈值应触发')

    await fs.rm(fakeTarget, { recursive: true, force: true })
    const gone = !(await fs.access(fakeTarget).then(() => true).catch(() => false))
    check('删除清理', gone, '目录已消失')
  } finally {
    // 原语义为 best-effort 清理(清理失败不得影响自测结论),故保留吞异常。
    try {
      rmScratch(tmpRoot)
    } catch {
      /* Windows 偶发句柄占用,忽略 */
    }
  }

  const allOk = results.every(([, ok]) => ok)
  console.log(`[turbopack-cache] ===== 自测${allOk ? '全部通过' : '存在失败'} =====`)
  process.exit(allOk ? 0 : 1)
}

// 统一按字节累加,递归时父层不再换算;MB 换算只在最外层(调用处)做一次。
// 2026-08-27 修复:原实现 dirSizeMB 递归返回 MB,父层当字节累加后又除 1024²,
// 导致唯一子目录(v16.2.12)的 778MB 被除成 0.0007MB → 超阈值自动清理永久失效。
async function dirSizeBytes(dir) {
  let total = 0
  let names = []
  try {
    names = await fs.readdir(dir)
  } catch {
    // 目录不存在或不可读 → 视为 0
    return 0
  }
  for (const name of names) {
    const p = path.join(dir, name)
    try {
      const st = await fs.stat(p)
      if (st.isDirectory()) {
        total += await dirSizeBytes(p)
      } else if (st.isFile()) {
        total += st.size
      }
    } catch {
      // 文件在 stat 瞬间被删除(compaction 竞态) → 跳过,下次采样会补上
    }
  }
  return total
}

function toMB(bytes) {
  return bytes / 1024 / 1024
}

const args = parseArgs(process.argv.slice(2))

// 自测模式:不触碰真实 .next,走临时目录
if (args.selftest) {
  await selfTest()
}

const exists = await fs.access(TARGET).then(() => true).catch(() => false)

if (!exists) {
  console.log('[turbopack-cache] 缓存目录不存在,无需清理')
  process.exit(0)
}

const sizeMB = toMB(await dirSizeBytes(TARGET))
console.log(`[turbopack-cache] 缓存大小: ${sizeMB.toFixed(0)} MB / 阈值 ${args.thresholdMB} MB`)
console.log(`[turbopack-cache] 目录: ${TARGET}`)

if (args.check) {
  const needClean = args.force || sizeMB > args.thresholdMB
  console.log(`[turbopack-cache] CHECK: ${needClean ? '需要清理' : '健康'}`)
  process.exit(needClean ? 1 : 0)
}

if (args.force || sizeMB > args.thresholdMB) {
  console.log(`[turbopack-cache] 超出阈值,清理 ${sizeMB.toFixed(0)} MB ...`)
  let cleaned = false
  try {
    await fs.rm(TARGET, { recursive: true, force: true })
    cleaned = true
    console.log('[turbopack-cache] 清理完成')
  } catch (err) {
    // 文件被占用时 Windows 抛 EPERM/EBUSY。
    // 2026-09-03 强化:清理失败 exit 1 阻断 next dev,避免带病 40GB 缓存(全站 15~19s/页)。
    // 2026-10-09 根治(宿主被杀事故实证):宿主应用退出连带杀 dev 进程后,句柄残留/幻影
    // 会让首次 rm 失败 ⇒ 每次宿主重启后 web 都起不来,必须手工 --force。现加自愈:
    // 先用 CIM 查有无存活的 next/turbopack node 进程 ——
    //   ① 无活持有者 ⇒ 句柄陈旧,退避重试 3 次后走 `rd /s /q` 兜底,清掉就放行;
    //   ② 有活持有者 ⇒ 真占用,维持阻断(避免"next dev 运行中清缓存"铁律被绕),
    //     并打印持有者 PID/命令行,开发者一眼看到该停谁;
    //   ③ 判不出(查询失败) ⇒ 维持阻断(fail-closed),不冒带病缓存风险。
    console.error(`[turbopack-cache] 首次清理失败: ${err.message}`)
    const ps = spawnSync(
      resolvePowerShell(),
      ['-NoProfile', '-Command',
        "Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | Where-Object { $_.CommandLine -match 'next|turbopack' } | ForEach-Object { \"$($_.ProcessId)|$($_.CommandLine)\" }"],
      { stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8', windowsHide: true, timeout: 20_000 },
    )
    const holders = ps.status === 0
      ? ps.stdout.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
      : null
    if (holders !== null && holders.length === 0) {
      console.log('[turbopack-cache] 无存活 next/turbopack 进程 ⇒ 句柄陈旧,重试自愈 ...')
      for (let i = 1; i <= 3 && !cleaned; i++) {
        await new Promise((r) => setTimeout(r, 2000))
        try {
          await fs.rm(TARGET, { recursive: true, force: true })
          cleaned = true
        } catch {}
      }
      if (!cleaned) {
        const rd = spawnSync(
          'cmd.exe',
          ['/d', '/s', '/c', `rd /s /q "${TARGET}"`],
          { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, timeout: 120_000 },
        )
        cleaned = rd.status === 0
      }
      if (cleaned) {
        console.log('[turbopack-cache] 清理完成(陈旧句柄自愈:退避重试 + rd 兜底)')
      }
    } else if (holders !== null && holders.length > 0) {
      console.error('[turbopack-cache] 检测到存活 next/turbopack 进程(真占用,须先停掉):')
      for (const h of holders) console.error(`[turbopack-cache]   PID|cmd = ${h}`)
    } else {
      console.error('[turbopack-cache] 持有者查询失败(未判定),维持阻断(fail-closed)。')
    }
    if (!cleaned) {
      console.error('[turbopack-cache] 缓存已超阈值但无法清理,阻断启动以杜绝"带病缓存导致全站慢"。')
      console.error('[turbopack-cache] 解决:① 停掉上面列出的 next dev 进程(pwsh scripts/start-dev.ps1 -Clean);')
      console.error('[turbopack-cache]       ② 或手动 node scripts/clean-turbopack-cache.mjs --force 后重启。')
      process.exit(1)
    }
  }
} else {
  console.log('[turbopack-cache] 健康,无需清理')
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
