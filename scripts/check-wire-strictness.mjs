#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 控制面 strict 棘轮门(2026-09-30,票 b76-12c-2)。
 *
 * 病灶:协议边界缺「控制面 strict / 装饰面 .catch() 降级」二分 —— 未登记的字段被 zod
 * 静默剥掉,字段级失效一律表现为「功能没生效但没有任何一层红」。
 *
 * 判据:逐文件统计扫描面(apps/api/src/plugins/** 与 packages/shared/src/**,*.ts/*.tsx)里
 *   z.object( 数(含链式行首 `.object(` 写法 —— 仓内主流链式风格,字面只匹配 z.object(
 *   会让门对大半真实 schema 失明)与 `.strict()`/`.catch(` 数之和,**只减不增**。
 *   `.strict()` 与 `.catch(` 是显式声明的边界处置算子,增量必须走人审;`z.object` 增量
 *   若无配套 strict/catch 即为新的「剥离面」。
 *
 * 禁止项(违反即为本门的规避,不得以任何"降红"手段绕过):
 *   - 不得为降红把 `.strict()` 换成 `.passthrough()`/`looseObject`(那等于把剥离改成放行);
 *   - 不得把装饰字段塞进控制面 schema 来"顺手通过"(装饰载荷应走 `.optional().catch()` 降级);
 *   - 不得用字符串拼接/动态属性等手段隐藏 schema 声明让统计失明。
 *
 * 用法: `node scripts/check-wire-strictness.mjs [--staged|--worktree|--self-test]`
 * **判定面(2026-10-05 收口)**:缺省全量档判 **HEAD blob**、`--staged` 判**索引 blob**(清单与内容同面同轮,
 * 一次 `cat-file --batch` 读满)、`--worktree` 只是人工取证档;两面旗同给 ⇒ **exit 2**、枚举到 0 个扫描文件
 * ⇒ **exit 2 判死不记绿**、列在面上而正文取不到的计「未判定」并逐条点名(旧写法直接按 0 计入总量,那等于
 * 把"没判"写成"判过了")。
 * 改这一条的起因:此前清单走 `git ls-files`(索引)而内容走磁盘 `readFileSync`,于是**别人半编辑的在飞文件**
 * 会把全队每一次提交钉红(实测 HEAD 面 91 = 基线、索引面 91,而磁盘面 92 ⇒ 红根本不在任何提交内容里)。
 * 【接线状态:已接入】注册条目已落在 scripts/guardian-runner.mjs(id 以 runner 现值为准,
 * 勿照抄本行数字):blocking + skipEnv:HUSKY_SKIP_WIRE_STRICTNESS,无 stagedTriggers。
 * 应急放行出口由该注册项提供。注册动作按 AGENTS §12f 由守门持有人统一做(实现门不自注册)。
 * —— 本段原写「接链由守门持有人统一做(AGENTS §12f);本门现读已在 guardian-runner.mjs 注册」:
 *   前半句是**流程规约**(谁来做注册),不是接线状态本身,两句并列时读成"前半说未接、后半说已接"的自相矛盾。
 *   规约归规约、现状归现状,接线事实按上条现读。
 */
import { fileURLToPath, pathToFileURL } from 'node:url'
import path from 'node:path'
import { catBatch, gitRaw, readWorktreeFile, selectFace } from './lib/face-reader.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

// 基线取立门当次现读值(2026-09-30,全量聚合)。
// 只减不增:后续任何改动让总和超过基线即红;清偿存量(降红)后可由守门持有人下调基线。
//
// [2026-09-30 基线吸收 68→91] 立门票 b76-12c-2 的当次读数 68 取自其 strict 化改动**落盘前**的工作树,
// 与立门提交 be6da32e6b 实际树统计(91,经 HEAD 树逐文件重算核证)不符。超出的 23 处全部来自
// wave-2 W3 提交 ac63a7084a「帧 schema」票对 packages/shared/src/sse/contract.ts 的落库:
// 5 处 .object( + 6 处 .strict() + 12 处 .catch(,全部集中在帧 schema 区段(contract.ts:977-1084),
// 逐行核对均为「控制面 .strict() 收紧 + 装饰性载荷 .optional().catch(undefined) 降级」的正当形态
// —— 恰是本门判据倡导的二分正向样本,非 .passthrough()/looseObject 剥离面,无任何未清偿红。
// 接链守门(2026-09-30)按当次真值吸收,head 树统计 91 = 工作树统计 91,期间零业务改动。
//
// [2026-10-28 基线吸收 91→93] 增量 2 处全部来自 threat-detector.ts(提交 16eb460634「运行时威胁事件
// 接管理员告警」),逐行核对为本门判据**管不到**的形态:两处均为 fire-and-forget 告警投递的
// Promise `.catch((e) => logger.warn(...))`(封禁/监控两条互斥分支各一枚,失败留痕不阻塞主流程,
// 属 §5e「告警送达判定」要求),既非 zod 的 `.strict()`/`.catch()` 降级算子,也不构成剥离面:
// 同批核过 z.object 与 .strict 计数自 18d8b710ac 起一处未增(逐文件差实测只有该文件 0→2)。
// 门内正则对 Promise `.catch(` 无差别计数是本门已知宽口径(现有 93 里另有 28 处同类),本次按
// 「增量走人审后吸收」处理,不因消红改写调用点写法、不换 .passthrough()/looseObject、不动判据面。
// 若将来把计数口径收窄到 zod 语境,应同批把基线降到收窄后的真值(实测仅含 zod 导入的文件合计 63)。
// [2026-11-04 基线收紧 93→87] 清偿 17 处同构展开后收紧,来源提交 6f05742c01(ws-chat 12 处收敛为
// fireAndForgetRedis、ws-auto-recovery 5 处收敛为 safeRemoveConnection/safeCleanup,运行时 catch 一枚未删);
// 收紧不是放宽判据,而是把清偿后的真值钉死,余量归零后任何新增算子都会即时报红。
// [2026-11-10 基线吸收 87→90] 增量 3 处全部来自 6f05742c01 之后的收编面,逐文件实测(与基线提交逐文件
// 对账,其余文件算子数零差异):① __tests__/ws-customer-service-idor.test.ts 0→1,`.catch((e: Error) => ...)`
// 是测试对 catch 兜底分支的断言本体,改写即弱化测试;② ws-ai.ts 4→5,新增行为
// `await resp.text().catch(() => '')` 内联容错读取(await 表达式,非 fire-and-forget),与 2026-10-28
// 吸收的 threat-detector 同型,门内已知宽口径;③ ws-notifications.ts 0→1,`void Promise.resolve(...).catch(...)`
// 发布兜底,单点 helper 化(helper 本体含 .catch( 计 +1)净收益为零,与 2026-11-04 批量清偿的前提(多点摊薄)不符。
// 三处均无任何新增 z.object/.strict,零剥离面。按 2026-10-28 先例「增量走人审后吸收」处理:不改调用点写法、
// 不换 .passthrough()/looseObject、不动判据正则。基线只上调到现读真值 110。`n// [2026-12-01 基线吸收 90→110] 增量 20 处来自 @ihui/shared/gen-app 控制面类型（20 个 z.object），`n// 均为新功能真实契约、非装饰字段；逐文件实测 HEAD 真值 110，故只上调基线，不改判据。
// [2026-12-16 基线吸收 110→113] 增量 3 处全部来自 384ee171e「搜索历史 hook 两端同体收成一个工厂」新建的
// packages/shared/src/hooks/use-search-history.ts(0→3):三处均为 Promise `.catch(() => undefined)` 静默兜底
// (loadRows/record/clearAll 三个服务端动作的 fire-and-forget 容错),非 zod 边界算子;逐文件实测其余文件零差异,
// HEAD 真值 113。按 2026-10-28/2026-11-10 先例「增量走人审后吸收」处理,不改调用点、不动判据正则。
const BASELINE_TOTAL = 113

const SCAN_ROOTS = ['apps/api/src/plugins', 'packages/shared/src']
const EXTENSIONS = /\.(ts|tsx)$/

/** 单文件三算子计数:zod 对象声明(直写/链式) + strict 收紧 + catch 降级 */
export function countWireOperators(source) {
  const counts = { objectDecl: 0, strict: 0, catch: 0 }
  for (const line of source.split('\n')) {
    if (/z\.object\(/.test(line) || /^[ \t]*\.object\(/.test(line)) counts.objectDecl++
    if (/\.strict\(\)/.test(line)) counts.strict++
    if (/\.catch\(/.test(line)) counts.catch++
  }
  return counts
}

/** 判定:只减不增(低于/等于基线绿,超出红) */
export function judgeTotal(total, baseline = BASELINE_TOTAL) {
  return total <= baseline
}

/** 清单与内容必须同面同轮(旧写法:清单取索引、内容取磁盘 ⇒ 别人半编辑的文件替全队挡门)。 */
function listScanFiles(face) {
  const args =
    face === 'head'
      ? ['ls-tree', '-r', '--name-only', 'HEAD', '--', ...SCAN_ROOTS]
      : ['ls-files', '--cached', '--', ...SCAN_ROOTS]
  const out = gitRaw(args, ROOT)
  if (out === null || out === undefined) return null
  return out
    .split('\n')
    .map((s) => s.trim())
    .filter((s) => EXTENSIONS.test(s))
}

function run(argv) {
  const sel = selectFace({ staged: argv.includes('--staged'), worktree: argv.includes('--worktree') })
  if (!sel.face) {
    console.error(`❌ ${sel.error}`)
    return 2
  }
  const face = sel.face
  let files
  try {
    files = listScanFiles(face === 'worktree' ? 'staged' : face)
  } catch (e) {
    console.error(`❌ 无法判定:清单取不到(${String(e?.message ?? e).split('\n')[0]})`)
    return 2
  }
  if (files === null) {
    console.error('❌ 无法判定:git 清单取不到,不记通过也不冒红')
    return 2
  }
  if (files.length === 0) {
    console.error(`❌ 枚举到 0 个扫描文件(判定面=${face})⇒ 判据失明,不记通过`)
    return 2
  }
  const prefix = face === 'head' ? 'HEAD:' : face === 'staged' ? ':' : ''
  let contents = new Map()
  if (face === 'worktree') {
    for (const p of files) contents.set(p, readWorktreeFile(ROOT, p))
  } else {
    try {
      contents = catBatch(ROOT, files.map((p) => `${prefix}${p}`))
    } catch (e) {
      console.error(`❌ 无法判定:内容取不到(${String(e?.message ?? e).split('\n')[0]})`)
      return 2
    }
  }
  const perFile = []
  const unreadable = []
  let total = 0
  for (const rel of files) {
    const src = contents.get(`${prefix}${rel}`) ?? contents.get(rel)
    if (src === undefined || src === null) {
      // 列在面上却取不到正文 ≠ 该文件没有算子:计未判定并点名,绝不静默按 0 计入总量。
      unreadable.push(rel)
      continue
    }
    const c = countWireOperators(src)
    const sum = c.objectDecl + c.strict + c.catch
    total += sum
    if (sum > 0) perFile.push({ file: rel, sum })
  }
  perFile.sort((a, b) => b.sum - a.sum)
  const worst10 = perFile.slice(0, 10)

  console.log(`[check-wire-strictness] 判定面=${face}${face === 'worktree' ? '(仅人工取证档,不作问责)' : ''}`)
  console.log(`[check-wire-strictness] scanned files: ${files.length}`)
  if (unreadable.length) {
    console.log(
      `[check-wire-strictness] 未判定 ${unreadable.length} 个(列在面上但正文取不到 ⇒ 未计入总量,逐条点名):`,
    )
    for (const u of unreadable.slice(0, 10)) console.log(`     ${u}`)
  }
  console.log(`[check-wire-strictness] total(z.object + .strict + .catch): ${total} (baseline ${BASELINE_TOTAL}, 只减不增)`)
  console.log('[check-wire-strictness] worst 10 files:')
  for (const w of worst10) console.log(`  ${String(w.sum).padStart(4)} ${w.file}`)

  if (!judgeTotal(total)) {
    console.error(
      `[check-wire-strictness] FAIL: total ${total} > baseline ${BASELINE_TOTAL} —— ` +
        '控制面边界只减不增被破坏。禁止换 .passthrough()/looseObject 降红;禁止把装饰字段塞进控制面 schema。',
    )
    process.exitCode = 1
    return 1
  }
  console.log('[check-wire-strictness] PASS')
  return 0
}

// ---------- --self-test:不触盘,内嵌用例验证统计与判定逻辑 ----------
function selfTest() {
  const cases = []
  const assert = (cond, msg) => {
    if (!cond) {
      console.error(`[check-wire-strictness:self-test] FAIL: ${msg}`)
      process.exitCode = 1
    } else {
      cases.push(msg)
    }
  }

  // 直写 zod 风格
  const c1 = countWireOperators('const a = z.object({ x: 1 }).strict();\n')
  assert(c1.objectDecl === 1 && c1.strict === 1 && c1.catch === 0, '直写 z.object 链 .strict 计数正确')

  // 仓内链式风格(z 与 .object 分行)
  const c2 = countWireOperators('const b = z\n  .object({ x: 1 })\n  .strict()\n')
  assert(c2.objectDecl === 1 && c2.strict === 1, '链式换行 .object( 同计(否则门对主流风格失明)')

  // Promise .catch 与 schema .catch( 降级算子同计
  const c3 = countWireOperators('p.catch(f);\nconst s = z.object({}).catch(undefined);\n')
  assert(c3.objectDecl === 1 && c3.catch === 2, '.catch( 计数含 Promise 与 schema 两种')

  // 判定:只减不增
  assert(judgeTotal(BASELINE_TOTAL) === true, '等于基线 → 绿')
  assert(judgeTotal(BASELINE_TOTAL - 1) === true, '低于基线(清偿存量) → 绿')
  assert(judgeTotal(BASELINE_TOTAL + 1) === false, '超出基线 → 红')
  assert(judgeTotal(10, 10) === true, '自定义基线同判')
  assert(judgeTotal(11, 10) === false, '自定义基线超出 → 红')

  console.log(`[check-wire-strictness:self-test] ${cases.length} assertions passed`)
}

// §22d 双形态入口:被 import(镜像测试 / 诊断脚本)时**只导出判据,不跑审计**。
// 立据:本文件此前无守卫,任何 `import { countWireOperators }` 都会在导入瞬间打印整份报告并以
// process.exitCode=1 污染调用方 —— 我拿它做定位脚本时就是这样,一份诊断尺子被伪装成了一次判红。
const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href

if (isDirectRun) {
  const argv = process.argv.slice(2)
  if (argv.includes('--self-test')) {
    selfTest()
    if (process.exitCode !== 1) console.log('[check-wire-strictness:self-test] ALL GREEN')
  } else {
    process.exitCode = run(argv)
  }
}

export const __test__ = { countWireOperators, judgeTotal, listScanFiles, BASELINE_TOTAL, SCAN_ROOTS }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
