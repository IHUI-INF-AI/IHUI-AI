// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * git-guardian 的 TEMP 清扫两族(2026-10-25 从 scripts/git-guardian.mjs 原样搬出)。
 *
 * 搬出动因:守门 103 的 C1 单文件行数上限(6000,无豁免通道)—— git-guardian.mjs 6074 行
 * 判红(越线提交是机主 2026-10-24 的守护增强,已在 origin)。按"不得为消红改阈值"的
 * 设计前提,唯一正解是拆文件。本族是尾部自含单元:判据、常量、调度同住,无外部消费者
 * 按函数名 import(唯一直接 import 方是镜像测试,经主文件原路径再导出覆盖)。
 *
 * 零改动承诺:判据/阈值/节流窗口/文案/返回值形状一字不动。与搬出有关的只有三处:
 *  ① 兄弟脚本路径上跳一级:两把尺子(scrub-temp-fixtures.mjs / check-temp-landing.mjs)
 *     同住 scripts/,函数搬到 lib/ 后须 join(..., '..', <尺子>) 才指得回原位;漏了这一跳
 *     就是"清扫器不在位"恒真 ⇒ 静默永不清扫(判据在、工具在、没人跑 —— 本仓最贵的失效型)。
 *  ② WORKTREE 本模块自取(resolveWorktree(),与主文件共用同一个共享解析函数、同一返回值):
 *     叶子模块纪律 —— 不反向 import 主文件(那会与主文件的 import 形成环)。
 *  ③ logger 默认值绑定 lib/git-guardian-log.mjs 的 log(随同批搬出):主文件三处挂点与
 *     两套镜像测试均显式传 logger,漏传即 TypeError,不静默。
 *
 * 挂点仍住在主文件(健康轮次早退之前 + !CHECK_ONLY;daemon tick 同格),本文件只放实现。
 * 块内头注里"本文件健康轮次"等是搬出前的原文,调度点以主文件为准(镜像测试的挂点锁
 * 读的也是主文件那一份)。
 */

import { join } from 'node:path'

import { resolveWorktree } from './gitdir.mjs'

const WORKTREE = resolveWorktree()

/**
 * TEMP 夹具清扫的调度层(G-1058525,2026-10-04 立)。
 *
 * 为什么要有这一层:`scripts/scrub-temp-fixtures.mjs` 的判据与保护面都是对的
 * (落点按**当前生效的** `tmpdir()` 现取、只认本项目命名、账龄闸、跳过重解析点与凭据/备份保护区、
 * 真删必须显式 `--apply`),镜像测试也在,`package.json` 里还有 `pnpm scrub:temp` ——
 * **但它没有任何调度器**:唯一入口要人记得手跑。实测后果就在本轮量到:
 * 这台机的活 TEMP 已经是 `D:\tmp`(HKCU TEMP 现读值,与 §26 文档写的 `D:\DevEnv\Temp` 不一致),
 * 顶层 6410 条目 / 4668 目录 / 900.7MB,其中本项目命名的条目被清扫器判为"账龄未到 362"——
 * 也就是说**只要没人手跑,它们过 7 天就永久留着**,而守门 92 每次都只报一个 ⚠️。
 * 这正是本仓记过最多次的那一型:判据在、工具在、无人调度 ⇒ 账面绿而事实累积(守门 64/70/81/115/138 同族)。
 *
 * 三条不可漂的写法:
 *  ① 挂点 = **健康轮次早退之前 + `!CHECK_ONLY`**(本文件已两次踩过"挂进 CHECK_ONLY 路径等于永不执行");
 *  ② 清扫器自己的名字白名单/账龄/保护区判据**不在本层重抄一遍** —— 本层只负责"什么时候跑 + 把结论落到日志",
 *     两处各写一份"什么算我们的残留"必漂移(§"两处算同一件事"同一条禁令);
 *  ③ 动作失败不改守护退出码、也不发信:它不是判据红,是一次没做成的清理。但**必须留一行 ⚠️**,
 *     因为"这一层根本没跑"与"跑了没候选"在日志里必须不同形。
 */
const TEMP_SCRUB_TICK = join(WORKTREE, '.ihui-agent', 'state', 'temp-scrub-tick.iso')
const TEMP_SCRUB_INTERVAL_MS = Number(
  process.env.IHUI_TEMP_SCRUB_INTERVAL_MS || 24 * 60 * 60 * 1000,
)
const TEMP_SCRUB_MIN_AGE_DAYS = Number(process.env.IHUI_TEMP_SCRUB_MIN_AGE_DAYS || 7)
/**
 * 2026-10-30:整轮实测 783 秒(7 个根并集;`D:\caches\Temp` 的 3.2 万枚 qoder 面包屑冷缓存逐枚
 * 读内容占 5 分钟),旧上限 300 秒让这一格**每轮必被掐死**(连续三次 ETIMEDOUT ⇒ 从未真删过一条)。
 */
const TEMP_SCRUB_TIMEOUT_MS = Number(process.env.IHUI_TEMP_SCRUB_TIMEOUT_MS || 1_200_000)
/** 没跑成只冷却 1 小时就重试;旧实现"失败也写 24h 戳"让一次超时瞎一整天。 */
const TEMP_SCRUB_RETRY_MS = Number(process.env.IHUI_TEMP_SCRUB_RETRY_MS || 60 * 60 * 1000)

/** 节流判定(纯函数):取不到戳 ⇒ 视为**该跑了**(与 `orphanAuditDue` 同一条失效方向)。 */
export function tempScrubDue(nowMs, tickMs, intervalMs = TEMP_SCRUB_INTERVAL_MS) {
  if (!Number.isFinite(tickMs)) return true
  return nowMs - tickMs >= intervalMs
}

/** 从清扫器的人类报告里取三个数(不重抄判据,只读它已经大声报出来的结论)。 */
export function parseScrubReport(text) {
  const s = String(text || '')
  // 清扫器现在按"多根并集"跑,每个根各打一行明细、最后一行打汇总。
  // 取首条匹配会只读到**第一个根**的数字 ⇒ 把"另一个根还有 18 GB"读成"只剩这一点"。
  // 所以汇总行优先,且只在它存在时才覆盖;没有汇总行(旧输出/崩在半路)照旧走明细正则。
  const agg = /^汇总 ·.*$/m.exec(s)
  if (agg) {
    const cand = /候选 (\d+)/.exec(agg[0])
    const del = /已删 (\d+) 条 \/ 失败 (\d+) 条/.exec(agg[0])
    const err = /取不到 (\d+)/.exec(agg[0])
    const root = /root=(\S+)/.exec(s)
    return {
      candidates: cand ? Number(cand[1]) : null,
      deleted: del ? Number(del[1]) : null,
      failed: del ? Number(del[2]) : null,
      root: root ? root[1] : null,
      aggregate: true,
      unreadableRoots: err ? Number(err[1]) : 0,
    }
  }
  const cand = /候选 (\d+)/.exec(s)
  const del = /已删 (\d+) 条 \/ 失败 (\d+)/.exec(s)
  const root = /root=(\S+)/.exec(s)
  return {
    candidates: cand ? Number(cand[1]) : null,
    deleted: del ? Number(del[1]) : null,
    failed: del ? Number(del[2]) : null,
    root: root ? root[1] : null,
    aggregate: false,
    unreadableRoots: 0,
  }
}

/**
 * 活 TEMP 落点回潮哨兵的**唯一调度器**(尺子本体 = `scripts/check-temp-landing.mjs`)。
 *
 * 为什么必须补这一格(2026-10-17):那份尺子的文件头早就写下"派生出面的唯一调度器 =
 * 本文件健康轮次 `!CHECK_ONLY` 巡检格(auditTempLanding())",而这个函数**从来不存在** ——
 * 判据、声明表、镜像测试全在,脚本却没有任何人调度 ⇒ 典型"造好没装车"。它的失效形态与
 * 元运维巡检同一类:安静(不是报错,是根本不跑)。
 *
 * 为什么不能进提交链:它读的是**本机注册表 + 本机进程环境**(TEMP/TMP 指向哪),提交者
 * 结构上满足不了 ⇒ 挂 blocking 就是每台每次被逼 `--no-verify`,连带废掉全部守门(§12e/§12f)。
 * 它的文件头也是这么定级的(warn/告警档)。
 *
 * 三态纪律:尺子 exit 3 / JSON 取不到 / 字段缺失 ⇒ 写日志点名、**不发信**(发一封"我什么都
 * 没量到"是把噪音冒充成告警);只有真 drift 或近窗内仍在往旧落点写 >0 才喊人。
 * 节流 24h:落点配置一天也不会变两次,每 2 分钟读一遍注册表纯属白烧。
 */
const TEMP_LANDING_INTERVAL_MS = Number(
  process.env.IHUI_TEMP_LANDING_INTERVAL_MS || 24 * 60 * 60 * 1000,
)
const TEMP_LANDING_TIMEOUT_MS = 60_000
const TEMP_LANDING_TICK = join(WORKTREE, '.ihui-agent', 'state', 'temp-landing-tick.ts')
