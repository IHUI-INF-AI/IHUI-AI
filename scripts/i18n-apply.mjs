#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * i18n AI 翻译流水线 - 翻译结果应用器(零 LLM API 调用)。
 *
 * 设计理念(2026-07-24 立,与 i18n-diff.mjs 配套):
 *   - 本脚本只做"读取 AI agent 写入的翻译结果 + 应用到 locale 文件"
 *   - 翻译能力由 AI 编程 agent 自带,不调用任何 LLM API
 *   - 默认保留目标语言现有 key 顺序(只更新译文值/追加缺失键,最小 diff);
 *     显式 `--reorder` 时才按 zh-CN 基准重排,供需要统一键序时手动对齐
 *
 * 输入: .ihui-agent/tmp/i18n-translations.json
 *   {
 *     "translatedAt": "2026-07-24T...",
 *     "translatedBy": "AI agent (claude/glm/gpt)",
 *     "target": "web",                         // 2026-09-25 起:从 pending 清单原样抄,用于写前对账
 *     "messagesDir": "packages/i18n/messages/web",  // 同上
 *     "translations": {
 *       "en": { "skills.market.title": "Skills Market", ... },
 *       "ja": { ... },
 *       "ko": { ... },
 *       "zh-TW": { ... }
 *     }
 *   }
 *
 * 用法:
 *   node scripts/i18n-apply.mjs --check-first     # 单命令出路:同一次调用内先对账,再应用(= web 端)
 *   node scripts/i18n-apply.mjs                  # 应用默认路径的翻译结果(须本轮先跑过 --check,否则拒写)
 *   node scripts/i18n-apply.mjs --input <path>   # 自定义翻译结果路径
 *   node scripts/i18n-apply.mjs --check          # 只校验 parity,不写入(跑过即留本轮对账凭据)
 *   node scripts/i18n-apply.mjs --target=<端>    # 端名须与 packages/i18n/messages/ 目录名逐字相同:
 *                                                #   web / extension / miniapp-taro / shared /
 *                                                #   mobile-rn / cli / api(全部读写 .json)
 *   node scripts/i18n-apply.mjs --reorder        # 显式按 zh-CN 基准重排目标语言 key 顺序(默认保留原顺序)
 *
 * 三道防误操作的机制(2026-09-25 立):
 *   1. 未知 / 拼错的 --target → exit 2 并点名错误值 + 列出可用端,不再回落到 web。
 *      (此前 `--target=mobile-rn` 会静默改写 **web** 的语言包)
 *   2. 写前对账:翻译结果若自带 target / messagesDir(由 i18n-diff 产出),必须与 --target
 *      解析出的目录一致,不一致 → exit 2 且**一个字节都不写**。输入没带这两个字段时无法对账,
 *      会如实打一条警告说明"本轮无对账依据",而不是把"没证据"当成"对上了"。
 *   3. 参数守卫 + 陈旧载荷守卫:本脚本**不认识的参数一律 exit 2**并点名,含裸位置参数;
 *      `--help` / `-h` 只打印用法并 exit 0。立因是真实事故:`--help` 曾被当成"无参调用"
 *      直接进写盘模式,拿一份盘上遗留的旧 `i18n-translations.json` 重排改写了 web 四份
 *      语言包(各 176–214 行新增 / 35–39 删除)—— 查个用法就把别人的批次烤进主线。
 *      配套:载荷自带 `translatedAt` 早于目标语言包 mtime 时 exit 2 拒写,
 *      另有回退可见化:载荷会改写/丢掉**已翻译**的键时逐条点名(默认不拦,重译已翻键是正常维护动作;
 *      自动化/CI 要硬拦加 `--deny-overwrite`)。
 *
 * 退出码:
 *   0 = 成功应用 / check 通过 / --help
 *   1 = 翻译结果不完整(仍有 pending) 或应用失败
 *   2 = 用法错误(未识别参数、未知 --target、目录不存在、输入声明的端与 --target 不符、
 *       陈旧载荷未获显式放行)
 */
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { gitRaw } from './lib/face-reader.mjs'
import { normalizeRelDirPath as normalizeDir, exitWithErrorLines as fatalUsage } from './lib/script-utils.mjs'
import { atomicWriteFileSync } from './lib/atomic-write.mjs'
import { acquireI18nWriteLock } from './lib/i18n-write-lock.mjs'

const ROOT = process.cwd()
const isCheck = process.argv.includes('--check')
// 单命令出路(2026-10-15):写盘模式强制"本轮先对账",而 README/CONTRIBUTING/guardian-runner 三处
// 登记的出路都是**一条命令**(`pnpm i18n:apply`)。把准入落成"必须先手动跑一遍 --check"会把那条
// 已登记的出路当场变成跑不通的出路(§0.8),并给增量流水线造一道恒红门(§12e)。
// `--check-first` = 同进程内先跑同一段对账并记凭据,再进入应用 —— 对账仍然无条件发生在写之前。
const checkFirst = process.argv.includes('--check-first')
const inputIdx = process.argv.indexOf('--input')
const inputNext = inputIdx >= 0 ? process.argv[inputIdx + 1] : undefined
// G-322 同族:下一 token 若是旗标(`--input --check`)不得当路径;权威拒绝在 parseArgs(exit 2),
// 这里只是纵深防御,保证 749 行的提示也不会把 `--check` 印成"你指定的路径"。
const customInput = inputNext !== undefined && !String(inputNext).startsWith('-') ? inputNext : null
const targetArg = process.argv.find((a) => a.startsWith('--target='))
const TARGET = targetArg ? targetArg.split('=')[1] : 'web'
const TARGET_IS_EXPLICIT = targetArg !== undefined
const denyOverwrite = process.argv.includes('--deny-overwrite')
const reorderKeys = process.argv.includes('--reorder')

/**
 * 参数守卫(2026-09-25 立,起因是一起真实事故)。
 *
 * 此前本脚本**只认自己看得懂的参数,其余一律静默忽略** —— 于是
 * `node scripts/i18n-apply.mjs --help` 被当成"无参调用",直接进写盘模式,拿盘上那份
 * 陈旧的 `i18n-translations.json` 重排改写了 web 四份语言包(各 176–214 行新增 / 35–39 删除)。
 * 想查个用法就把别人的翻译批次烤进主线,这是本仓最忌讳的"工具在故障现场报绿"那一型:
 * 一次误操作的破坏面 = 一整份共享词包,而 `git status` 之前完全看不出来是谁干的。
 *
 * 三条口径:① `--help` / `-h` 只打印用法并 exit 0(且**在读任何语言包之前**);
 * ② 未识别的参数(含裸位置参数)一律 exit 2 并点名,**不降级成默认动作**;
 * ③ 拒写时盘上零变化是本函数的契约,由镜像测试用"跑完 git status 必须为空"钉死。
 */
const KNOWN_FLAGS = new Set(['check', 'check-first', 'input', 'target', 'deny-overwrite', 'allow-stale', 'reorder'])

function parseArgs(argv) {
  const out = { help: false, unknown: [], allowStaleReason: '' }
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    if (a === '--help' || a === '-h') {
      out.help = true
      continue
    }
    if (!a.startsWith('-')) {
      // 裸位置参数:历史上会被无声忽略,调用方以为"传了路径"其实没有
      out.unknown.push(a)
      continue
    }
    const name = a.replace(/^--?/, '').split(/[=\s]/)[0]
    if (KNOWN_FLAGS.has(name)) {
      if (name === 'input') {
        // 只给 --input 不给值:旧行为是"当没传",于是悄悄回落到默认路径 ——
        // 调用方以为自己在应用指定的那份文件,其实应用的是盘上遗留的另一份。
        // G-322 同族:更坏的是"值"位置其实是一枚紧邻旗标(如 `--input --check`)——
        // 旧写法无脑吃下一个 token,会把 --check/--target 当路径吞掉。口径:值必须存在且不以 '-' 开头。
        if (a === '--input') {
          const nxt = argv[i + 1]
          if (nxt !== undefined && !String(nxt).startsWith('-')) {
            i += 1
            continue
          }
          out.unknown.push('--input <缺值:值必须存在且不能以 - 开头(否则会把紧邻的 --check/--target 当路径吞掉)>')
          continue
        }
        // --input=<path> 等号形态:值在等号右,不涉"下一 token"
        continue
      }
      if (name === 'allow-stale') {
        // 放行陈旧载荷必须**带原因**(与 LIVE_SHA_ALLOW / 行内豁免同一条规矩:无原因不放行)。
        const eq = a.indexOf('=')
        const reason = eq >= 0 ? a.slice(eq + 1).trim() : ''
        if (!reason) {
          out.unknown.push('--allow-stale=<原因> <缺原因:放行陈旧载荷必须写清为什么>')
          continue
        }
        out.allowStaleReason = reason
        continue
      }
      continue
    }
    out.unknown.push(a)
  }
  return out
}

/**
 * 陈旧载荷守卫(票面修法 ③ 的前半,头注早就写了"配套:载荷 translatedAt 早于目标语言包 mtime
 * 时 exit 2 拒写",但**代码从未落地过**——那是本仓最贵的一型:文档说有的守卫其实不存在,
 * 于是"我以为它挡得住"变成零道防线。这里把它变成真判据。
 * 三态不得混(§0.3):载荷没时间标注 / 目标目录还没有文件 ⇒ 判不出,如实放行但报名;
 * 只有"载荷时刻 < 盘上最新 mtime"才是陈旧。
 */
function stalePayloadVerdict({ translatedAt, targetMtimesMs = [], allowStaleReason = '' }) {
  const times = targetMtimesMs.filter((n) => Number.isFinite(n))
  if (!translatedAt) {
    return { state: 'undetermined', refused: false, note: '载荷无 translatedAt ⇒ 不构成陈旧判据(如实报名,不冒充"对上了")' }
  }
  const at = Date.parse(String(translatedAt))
  if (!Number.isFinite(at)) {
    return { state: 'undetermined', refused: false, note: `载荷 translatedAt=${JSON.stringify(translatedAt)} 解析不出时刻 ⇒ 未判定,不冒充判过` }
  }
  if (!times.length) {
    return { state: 'undetermined', refused: false, note: '目标端还没有任何语言包文件 ⇒ 无 mtime 可比' }
  }
  const newest = Math.max(...times)
  if (at >= newest) return { state: 'fresh', refused: false, note: '', newest, at }
  if (allowStaleReason) {
    return {
      state: 'stale-allowed',
      refused: false,
      newest,
      at,
      note: `载荷早于盘上最新 mtime ${((newest - at) / 1000).toFixed(0)}s,已凭显式原因放行:${allowStaleReason}`,
    }
  }
  return {
    state: 'stale',
    refused: true,
    newest,
    at,
    note: `载荷 translatedAt(${new Date(at).toISOString()})早于目标语言包盘上最新 mtime(${new Date(newest).toISOString()})⇒ 这份载荷比盘上内容旧,写下去就是把别人的批次烤回去`,
  }
}

/** 本轮 --check 的凭据文件名:吃**载荷字节 sha256 + 端名**,换载荷或换端即失效,不许沿用上一轮的对账。 */
function checkStampName({ inputSha256, target }) {
  return `check-stamp-${String(target).replace(/[^A-Za-z0-9._-]/g, '_')}-${String(inputSha256).slice(0, 16)}.json`
}

/**
 * 「本轮没先跑过 --check 就拒写」的判据(票面修法 ③ 的后半)。
 * 为什么需要它:写盘模式的破坏性来自"没对过账就烤进主线";`--check` 才是那道对账,
 * 而它此前只是一个**可选参数** —— 没人强制,于是守卫等于装饰。
 * 状态机:absent(没跑过)/ mismatch(跑过但载荷或端不同)/ ok。
 */
function checkStampVerdict({ stamp, inputSha256, target }) {
  if (!stamp || typeof stamp !== 'object') {
    return { refused: true, state: 'absent', reason: '本轮没有为该载荷跑过 --check(没有对账凭据)' }
  }
  if (stamp.inputSha256 !== inputSha256) {
    return { refused: true, state: 'mismatch', reason: `凭据对应的是另一份载荷(记 ${String(stamp.inputSha256).slice(0, 12)}… ≠ 本次 ${String(inputSha256).slice(0, 12)}…)` }
  }
  if (stamp.target !== target) {
    return { refused: true, state: 'mismatch', reason: `凭据是 ${stamp.target} 端跑出来的,本次目标端是 ${target}` }
  }
  return { refused: false, state: 'ok', reason: '' }
}

function usageText() {
  return [
    '用法: node scripts/i18n-apply.mjs [--target=<端>] [--input <path>] [--check] [--deny-overwrite] [--allow-stale=<原因>] [--reorder]',
    '',
    '  --check                 只校验五语 parity,不写任何文件(跑过就留本轮对账凭据)',
    '  --check-first           同一次调用内先跑 --check 那段对账并记凭据,再继续应用(单命令出路)',
    '  --target=<端>           须与 packages/i18n/messages/ 下目录名逐字相同(未知值一律拒)',
    '  --input <path>          指定翻译结果 JSON(默认 .ihui-agent/tmp/i18n-translations.json)',
    '  --deny-overwrite          已有键会被改写/丢弃时直接拒写(默认只点名,不拦)',
    '  --allow-stale=<原因>      放行"载荷比盘上旧"这一守卫,**必须写原因**;无原因不算放行',
    '  --reorder               显式按 zh-CN 基准重排目标语言 key 顺序(默认保留目标语言现有顺序,最小 diff)',
    '',
    '写盘准入:① 本轮必须先对过账(先跑 --check,或直接用 --check-first;凭据吃载荷 sha256 + 端名,换一样即失效);',
    '           ② 载荷 translatedAt 早于目标语言包盘上最新 mtime ⇒ 拒写(除非 ② 用 --allow-stale 带原因放行)。',
    '退出码: 0 成功 / 1 输入或校验失败 / 2 用法错误(未识别参数、未知 --target、未对账、陈旧载荷未获放行)',
  ].join('\n')
}

const argvParsed = parseArgs(process.argv.slice(2))

/**
 * `--help` 与未识别参数的处置放在**独立函数 + isDirectRun 守卫**里,而不是裸写顶层:
 * 本文件导出了 `parseArgs` 供测试直接断言,而 ESM 顶层代码**在被 import 时同样会执行** ——
 * 裸写 `process.exit` 会让"任何带自己参数的脚本一 import 它就被打死"
 * (2026-09-25 `check-task-claims.mjs` 就是这么被 `merge-live-doc` 的顶层 exit 弄死的)。
 */
function cliPreflight() {
  if (argvParsed.help) {
    console.log(usageText())
    process.exit(0)
  }
  if (argvParsed.unknown.length) {
    console.error(
      `${C.red}❌ [i18n-apply] 未识别的参数:${argvParsed.unknown.map((x) => JSON.stringify(x)).join(' ')}${C.reset}`,
    )
    console.error(`${C.red}   已拒绝执行 —— 本轮未读任何语言包、未写任何文件。${C.reset}`)
    console.error('   为什么不再"看不见就当没有":此前 `--help` 会被当无参直接进写盘模式,')
    console.error('   拿一份陈旧载荷重排改写了四份语言包。未知参数降级成默认动作 = 误输入变实写。')
    console.error('')
    console.error(usageText())
    process.exit(2)
  }
}

// target → 目录 + 文件扩展名(与 i18n-diff.mjs 保持一致 —— 两份表必须同步改,漂移即错端写入)
// 2026-07-25 i18n 单一来源:web/miniapp-taro 翻译迁移到 packages/i18n/messages/<platform>/
// 2026-09-25 补 mobile-rn / cli / api:packages/i18n/messages/ 下实测有 7 个端目录,本表此前只
//   登记 4 个,而未知 --target 会静默回落到 web ⇒ `--target=mobile-rn` 实际改写的是
//   packages/i18n/messages/web/*.json —— 操作员以为在补 App 端翻译,盘上被动的是 web。
//   三端均为 zh-CN/en/ja/ko/zh-TW 五个 .json,与 web 同构(ext 一致,无需特殊解析)。
//   api 一并登记的理由见 i18n-diff.mjs 的 TARGET_CONFIG 注释(check-i18n-messages-exist 已把
//   它列为第 7 个语言包端;它暂无运行时消费方与 parity 守门,登记≠验收)。
const TARGET_CONFIG = {
  web: { dir: 'packages/i18n/messages/web', ext: '.json' },
  extension: { dir: 'packages/i18n/messages/extension', ext: '.json' },
  'miniapp-taro': { dir: 'packages/i18n/messages/miniapp-taro', ext: '.json' },
  shared: { dir: 'packages/i18n/messages/shared', ext: '.json' },
  'mobile-rn': { dir: 'packages/i18n/messages/mobile-rn', ext: '.json' },
  cli: { dir: 'packages/i18n/messages/cli', ext: '.json' },
  api: { dir: 'packages/i18n/messages/api', ext: '.json' },
}
const VALID_TARGETS = Object.keys(TARGET_CONFIG)

/** 目录串归一(斜杠方向 / 前导 ./ / 尾部斜杠),供"输入声明的目录 vs 本次解析的目录"对账用 */

/**
 * 解析 --target。**绝不回落到 web**(2026-09-25 的修复本体)。
 *
 * 两类判死,都发生在读任何语言包、写任何文件之前:
 *   1. 值不在 TARGET_CONFIG 里(`mobile_rn`、`Miniapp-Taro`、空值等)。
 *   2. 目标目录在磁盘上不存在。
 *
 * 与 i18n-diff.mjs 的一处**有意差异**:diff 对"未显式传 --target 且目录不存在"保留旧的
 * 优雅跳过(scripts/tests/i18n-diff.test.mjs 钉死了那条 exit 0)。本脚本做不到 —— 它无论如何
 * 都要从该目录读 zh-CN 基准并往同目录写回,目录不存在就没有可以继续的语义,因此一律判死。
 *
 * @param {string} raw      --target= 的原始值
 * @param {string} root     仓库根(沿用本脚本既有的 cwd 口径)
 * @param {boolean} explicit 调用方是否显式传了 --target(仅用于把话说准)
 * @param {(msg: string[]) => void} onFatal 判死出口
 * @returns {{target: string, cfg: {dir: string, ext: string}}}
 */
function resolveTarget(raw, root, explicit, onFatal) {
  const given = raw === undefined || raw === null ? '' : String(raw)
  const cfg = TARGET_CONFIG[given]
  if (!cfg) {
    onFatal([
      `❌ [i18n] --target=${JSON.stringify(given)} 不是受支持的端,已拒绝执行(未读任何语言包、未写任何文件)。`,
      `   可用目标(须与 packages/i18n/messages/ 下的目录名逐字相同): ${VALID_TARGETS.join(' / ')}`,
      `   拼写陷阱:连字符不是下划线、大小写敏感 —— "mobile_rn"、"Miniapp-Taro" 都会被拒。`,
      `   为什么不再容忍:此前未知 --target 会静默按 web 处理,于是打错一个字母`,
      `            就把"A 端的翻译"整份改写进"B 端的语言包",而输出看起来一切正常。`,
    ])
  }
  if (!fs.existsSync(path.join(root, cfg.dir))) {
    onFatal([
      `❌ [i18n] --target=${JSON.stringify(given)}${explicit ? '' : '(默认)'} 的语言包目录不存在: ${cfg.dir}`,
      `   可用目标: ${VALID_TARGETS.join(' / ')}`,
      `   已拒绝执行(未读任何语言包、未写任何文件)。本脚本必须从该目录读 zh-CN 基准并写回同目录。`,
    ])
  }
  return { target: given, cfg }
}

/** CLI 出口:打印到 stderr 并以用法错误码退出(exit 2,与头注一致)。 */
const TARGET_CFG = resolveTarget(TARGET, ROOT, TARGET_IS_EXPLICIT, fatalUsage).cfg

/**
 * 写前对账:翻译结果"implied 的端"必须与 --target 解析出的目录一致。
 *
 * 为什么需要它:`--target` 只能防住打错,**防不住拿错了文件** ——
 * .ihui-agent/tmp/i18n-translations.json 是全端共用同一个路径的单一产物,
 * 上一轮为 web 生成的翻译躺在那里,这一轮 `--target=mobile-rn` 一跑就把 web 的
 * 文案写进 mobile-rn。i18n-diff 现在会在 pending 清单里写下 target/messagesDir,
 * 供 agent 原样抄进翻译结果;本函数据此在写之前中止而不是静默合并。
 *
 * @returns {string[]} 问题清单(空 = 可对账且一致,或输入未声明可对账字段)
 */
function targetMismatchProblems(data, target, cfg) {
  const problems = []
  const declaredTarget = typeof data.target === 'string' ? data.target : null
  const declaredDir = typeof data.messagesDir === 'string' ? data.messagesDir : null

  if (declaredTarget !== null && !TARGET_CONFIG[declaredTarget]) {
    problems.push(
      `翻译结果自带的 target=${JSON.stringify(declaredTarget)} 不是受支持的端(可用: ${VALID_TARGETS.join(' / ')})`,
    )
  } else if (declaredTarget !== null && declaredTarget !== target) {
    problems.push(
      `翻译结果是为 target=${declaredTarget} 产出的,本次 --target=${target} —— 两端不同`,
    )
  }
  if (declaredDir !== null && normalizeDir(declaredDir) !== normalizeDir(cfg.dir)) {
    problems.push(
      `翻译结果自带 messagesDir=${declaredDir},而本次解析出的目录是 ${cfg.dir} —— 不是同一份语言包`,
    )
  }
  return problems
}

const MESSAGES_DIR = path.join(ROOT, TARGET_CFG.dir)
const TMP_DIR = path.join(ROOT, '.ihui-agent/tmp')
const DEFAULT_INPUT = path.join(TMP_DIR, 'i18n-translations.json')
const INPUT_FILE = customInput || DEFAULT_INPUT

const BASE_LANG = 'zh-CN'
const TARGET_LANGS = ['en', 'ja', 'ko', 'zh-TW']
const MESSAGE_EXT = TARGET_CFG.ext

const C = {
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m',
  dim: '\x1b[2m',
  bold: '\x1b[1m',
  reset: '\x1b[0m',
}

function loadJson(file) {
  if (!fs.existsSync(file)) return null
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch (e) {
    console.error(`${C.red}❌ JSON 解析失败: ${file}${C.reset}`)
    console.error(`   ${e.message}`)
    return null
  }
}

// 2026-07-25 miniapp-taro 迁移到 .json 后,TS 解析/序列化辅助函数已移除

// 按 dot-path 设置嵌套对象的值,自动创建中间对象
function setByPath(obj, dotPath, value) {
  const parts = dotPath.split('.')
  let cur = obj
  for (let i = 0; i < parts.length - 1; i++) {
    const k = parts[i]
    if (cur[k] === undefined || cur[k] === null || typeof cur[k] !== 'object') {
      cur[k] = {}
    }
    cur = cur[k]
  }
  cur[parts[parts.length - 1]] = value
}

// 按 zh-CN 基准的 key 顺序重排目标语言对象
// 保持 zh-CN 的 namespace 结构 + leaf 顺序,目标语言多余的 key 追加到末尾
function reorderToBase(baseObj, targetObj) {
  const baseEntries = collectLeafEntries(baseObj)
  const targetMap = new Map(collectLeafEntries(targetObj).map((e) => [e.key, e.value]))
  const reordered = {}
  for (const { key } of baseEntries) {
    if (targetMap.has(key)) {
      setByPath(reordered, key, targetMap.get(key))
    }
  }
  // 追加 target 多余的 key(base 缺失的)
  for (const [key, value] of targetMap) {
    if (!baseEntries.some((e) => e.key === key)) {
      setByPath(reordered, key, value)
    }
  }
  return reordered
}

function applyTranslations(translations, messages, { reorder = false } = {}) {
  const base = messages[BASE_LANG]
  if (!base) {
    console.error(`${C.red}❌ 基准语言 ${BASE_LANG}${MESSAGE_EXT} 不存在${C.reset}`)
    return { applied: 0, skipped: 0, errors: [] }
  }

  let applied = 0
  let skipped = 0
  const errors = []

  for (const lang of TARGET_LANGS) {
    if (!translations[lang]) {
      skipped++
      continue
    }
    if (!messages[lang]) {
      errors.push(`${lang}${MESSAGE_EXT} 不存在,跳过`)
      continue
    }

    const langTranslations = translations[lang]
    const langObj = messages[lang]

    for (const [key, value] of Object.entries(langTranslations)) {
      // 2026-07-28 升级: 支持非字符串值(数组/对象)
      // 背景: pricingPage.testimonials.items 是 6 元素对象数组、search.quickSuggestions
      //       是 8 元素数组、newsletter.benefits.items 是 5 元素对象数组。
      //       旧逻辑 typeof value !== 'string' 直接跳过,导致 10 个键无法 apply,
      //       必须手动 fs.writeFileSync 补全(P0 协作风险)。
      // collectLeafEntries 已将数组/对象当作 leaf 不递归,这里直接 setByPath 写入。
      if (value === undefined || value === null) {
        errors.push(`[${lang}] ${key}: 翻译值为 ${typeof value},跳过`)
        continue
      }
      setByPath(langObj, key, value)
      applied++
    }

    // 默认保留目标语言现有 key 顺序:setByPath 原地更新已有键、缺失键追加到末尾,
    // 避免共享/extension 等历史键序未对齐的语言包因一次小改动整文件重排产生数千行 diff。
    // 需要显式统一成 zh-CN 基准顺序时由调用方传 --reorder。
    if (reorder) {
      messages[lang] = reorderToBase(base, langObj)
    }
  }

  return { applied, skipped, errors }
}

function verifyParity(messages) {
  const baseEntries = collectLeafEntries(messages[BASE_LANG])
  const baseKeys = new Set(baseEntries.map((e) => e.key))
  const issues = []

  for (const lang of TARGET_LANGS) {
    if (!messages[lang]) continue
    const langKeys = new Set(collectLeafEntries(messages[lang]).map((e) => e.key))
    const missing = [...baseKeys].filter((k) => !langKeys.has(k))
    if (missing.length > 0) {
      issues.push({ lang, type: 'missing', count: missing.length, keys: missing.slice(0, 10) })
    }
  }

  return issues
}

/**
 * 回退守卫(内容级):把"应用这份载荷会得到什么"与"盘上现在是什么"逐键比对。
 *
 * 判定口径跟着这条流水线自己的语义走 —— **覆盖"还没翻译的中文占位"是正常动作,不能报**:
 * i18n-diff 的 pending 清单里,大量键在目标语言里的值就等于 zh-CN 源值(上一次自动回填留下
 * 的占位),把它们翻成英文正是本工具存在的理由。所以只有两种情形算回退:
 *   · dropped      —— 已有键在这次结果里消失;
 *   · overwritten  —— 已有键的值与源值不同(那是人真翻译出来的译文)却被改写。
 *
 * 为什么不用 mtime 判"载荷旧不旧":本机 5+ 会话并发写词包,"载荷生成后有人动过文件"是常态,
 * 拿 mtime 判会把合法批次天天挡掉,大家就随手带过逃生参数 —— 守卫退化成装饰。
 * 键顺序 churn 不参与比对(reorder / prettier 会动顺序,不动语义)。
 */
function regressionProblems(currentMessages, nextMessages, langs) {
  const flat = (obj, pfx = '', out = new Map()) => {
    for (const [k, v] of Object.entries(obj ?? {})) {
      const key = pfx + k
      if (v && typeof v === 'object' && !Array.isArray(v)) flat(v, `${key}.`, out)
      else out.set(key, typeof v === 'string' ? v : JSON.stringify(v))
    }
    return out
  }
  const base = flat(currentMessages[BASE_LANG])
  const problems = []
  for (const lang of langs) {
    const cur = currentMessages[lang]
    const next = nextMessages[lang]
    if (!cur || !next || lang === BASE_LANG) continue
    const curFlat = flat(cur)
    const nextFlat = flat(next)
    const changed = []
    const dropped = []
    for (const [k, v] of curFlat) {
      if (!nextFlat.has(k)) {
        dropped.push(k)
        continue
      }
      const nv = nextFlat.get(k)
      if (nv === v) continue
      // 现值 == zh-CN 源值 ⇒ 那是未翻译的占位,翻它正是这条流水线的动作,不算回退
      if (base.has(k) && base.get(k) === v) continue
      changed.push(k)
    }
    if (dropped.length)
      problems.push({
        lang,
        kind: 'dropped',
        keys: dropped,
        text: `[${lang}] 会丢掉 ${dropped.length} 个已有键:${dropped.slice(0, 6).join(', ')}${dropped.length > 6 ? ' …' : ''}`,
      })
    if (changed.length)
      problems.push({
        lang,
        kind: 'overwritten',
        keys: changed,
        text:
          `[${lang}] 会改写 ${changed.length} 个**已翻译**的键(现值与 zh-CN 源值不同,不是占位):` +
          `${changed.slice(0, 6).join(', ')}${changed.length > 6 ? ' …' : ''}`,
      })
  }
  return problems
}

function main() {
  if (!fs.existsSync(INPUT_FILE)) {
    console.error(`${C.red}❌ 翻译结果文件不存在: ${path.relative(ROOT, INPUT_FILE)}${C.reset}`)
    console.error(`   请先由 AI agent 写入翻译结果,或用 --input <path> 指定其他路径`)
    console.error(`   期望结构: { translations: { [lang]: { [key]: translatedValue } } }`)
    process.exit(1)
  }

  const translationData = loadJson(INPUT_FILE)
  if (!translationData) {
    process.exit(1)
  }

  const translations = translationData.translations
  if (!translations || typeof translations !== 'object') {
    console.error(`${C.red}❌ 翻译结果缺少 translations 字段或格式错误${C.reset}`)
    process.exit(1)
  }

  // ── 写前对账(2026-09-25):翻译结果声明的端必须与 --target 解析出的目录一致 ──
  // 放在读语言包之前:一旦不符,本轮既不读也不写,盘上零变化。
  const mismatches = targetMismatchProblems(translationData, TARGET, TARGET_CFG)
  if (mismatches.length > 0) {
    console.error(
      `${C.red}❌ [i18n-apply] 拒绝写入:输入翻译与 --target 不是同一端(极可能拿错了输入文件)${C.reset}`,
    )
    for (const p of mismatches) console.error(`   · ${p}`)
    console.error(`   本次 --target=${TARGET} → ${TARGET_CFG.dir}`)
    console.error(`${C.red}   已拒绝执行:未读任何语言包、未写任何文件。${C.reset}`)
    console.error(`   正确做法:node scripts/i18n-diff.mjs --target=${TARGET} 重新生成本端清单,`)
    console.error(`            并把 pending 清单里的 target / messagesDir 原样抄进翻译结果。`)
    process.exit(2)
  }
  if (
    typeof translationData.target !== 'string' &&
    typeof translationData.messagesDir !== 'string'
  ) {
    // 没有可对比的声明 ⇒ 如实说明"本轮无对账依据",而不是把没证据当成对上了。
    console.warn(
      `${C.yellow}⚠️ 翻译结果未声明 target / messagesDir ⇒ 写前对账无从进行,写入目录仅由 --target=${TARGET} 单侧决定${C.reset}`,
    )
  }

  // 2026-12-24:写盘模式必须先把整段「读五份语言包 → 合并翻译 → 写回」锁住。
  // 之前先把五份 JSON 读进内存再各自整文件写回;并发会话在读写窗口里补的键会被这份旧快照
  // 整份盖掉(当天同一批标签被并发覆盖四次)。--check 纯只读不占锁。
  if (!isCheck) {
    const lock = acquireI18nWriteLock({ root: ROOT, owner: `i18n-apply:${TARGET}` })
    if (!lock.ok) {
      console.error(`${C.red}❌ [i18n-apply] 未取得语言包写锁(${lock.why}),本次未读也未写任何语言包${C.reset}`)
      process.exit(2)
    }
    process.once('exit', () => {
      try {
        lock.release()
      } catch {
        /* 进程退出清理不影响已写结果 */
      }
    })
  }

  const messages = {}
  for (const entry of fs.readdirSync(MESSAGES_DIR)) {
    if (!entry.endsWith(MESSAGE_EXT)) continue
    try {
      const filePath = path.join(MESSAGES_DIR, entry)
      // 2026-07-25 miniapp-taro 迁移到 .json,所有 target 统一 JSON 解析
      messages[entry.replace(MESSAGE_EXT, '')] = JSON.parse(fs.readFileSync(filePath, 'utf8'))
    } catch {
      // 解析失败跳过
    }
  }

  if (!messages[BASE_LANG]) {
    console.error(`${C.red}❌ 基准语言 ${BASE_LANG}${MESSAGE_EXT} 不存在或解析失败${C.reset}`)
    process.exit(1)
  }

  // 回退守卫要比对的是"盘上现状 vs 这次会写成什么",所以必须在应用前先抓一份快照。
  const pristine = structuredClone(messages)

  console.log(
    `${C.bold}[i18n AI 翻译应用]${C.reset} ${
      isCheck ? '校验模式' : checkFirst ? '应用模式(--check-first:同一次调用内先对账)' : '应用模式'
    }`,
  )
  // 目标端一律先自证:即将被写的目录必须出现在输出里,否则"写对了"和"写错了端"同形。
  console.log(
    `${C.cyan}目标端:${C.reset} ${TARGET} → ${TARGET_CFG.dir}(${isCheck ? '只校验不写' : '写回目标'})`,
  )
  console.log(`翻译来源: ${translationData.translatedBy || '(未标注)'}`)
  console.log(`翻译时间: ${translationData.translatedAt || '(未标注)'}`)
  console.log('')

  // 载荷指纹:本轮 --check 的凭据与写盘模式的准入都吃它(换载荷/换端即失效,不许沿用上一轮对账)
  const inputSha256 = createHash('sha256').update(fs.readFileSync(INPUT_FILE)).digest('hex')
  const stampDir = path.join(ROOT, '.ihui-agent', 'tmp', 'i18n-apply')
  const stampFile = path.join(stampDir, checkStampName({ inputSha256, target: TARGET }))

  if (isCheck || checkFirst) {
    // 校验模式:只验证 parity,不写入;--check-first 同一份对账跑完后继续进入应用
    const issues = verifyParity(messages)
    // 对账凭据:**跑过就记**,不要求"通过"。
    //   为什么(2026-10-15 实测被一条既有用例挡下才发现):这条流水线的正常动作就是
    //   "先发现缺键 → 翻译 → 应用补上",应用之前 parity 天然是坏的;若要求 --check 必须
    //   通过才准写,就等于把增量翻译整条路堵死(那是新守卫自己引入的假红门,§12e 同型)。
    //   票面要的是"本轮先看过账"(有凭据),不是"账本已经绿"。
    try {
      fs.mkdirSync(stampDir, { recursive: true })
      fs.writeFileSync(
        stampFile,
        JSON.stringify(
          {
            inputSha256,
            target: TARGET,
            at: new Date().toISOString(),
            parity: issues.length === 0 ? 'pass' : 'fail',
            parityIssueLangs: [...new Set(issues.map((i) => i.lang))],
          },
          null,
          2,
        ) + '\n',
        'utf8',
      )
      console.log(
        `  ${C.dim}对账凭据:${path.relative(ROOT, stampFile)}(parity=${issues.length === 0 ? 'pass' : 'fail'},fail 也记 —— 见上注释)${C.reset}`,
      )
    } catch (e) {
      console.error(`${C.yellow}⚠️ 对账凭据写不出去(${e.message})⇒ 随后的写盘模式会被拒(宁可拦,不放过)${C.reset}`)
    }
    if (!isCheck) {
      // --check-first:对账已经在这一次调用里发生并记了凭据,如实报数后继续应用。
      // 缺口按增量流水线的常态处理(点名但不拦),与 `--check` 档的 exit 1 不是一回事。
      if (issues.length === 0) {
        console.log(`${C.green}✅ 本轮对账(--check-first)通过,继续应用${C.reset}`)
      } else {
        console.log(
          `${C.yellow}ℹ 本轮对账(--check-first)发现 ${issues.length} 处 parity 缺口(应用前 parity 天然坏,属常态),凭据已记,继续应用${C.reset}`,
        )
        for (const issue of issues) {
          console.log(
            `  [${issue.lang}] 待补 ${issue.count} 键: ${issue.keys.slice(0, 10).join(', ')}${issue.count > 10 ? ' ...' : ''}`,
          )
        }
      }
    } else if (issues.length === 0) {
      console.log(`${C.green}✅ parity 校验通过,所有语言 key 集合与 ${BASE_LANG} 一致${C.reset}`)
      process.exit(0)
    } else {
      console.error(`${C.red}❌ parity 校验失败:${C.reset}`)
      for (const issue of issues) {
        console.error(
          `  [${issue.lang}] 缺失 ${issue.count} 键: ${issue.keys.join(', ')}${issue.count > 10 ? ' ...' : ''}`,
        )
      }
      process.exit(1)
    }
  }

  // 应用模式:写入翻译结果
  const result = applyTranslations(translations, messages, { reorder: reorderKeys })
  console.log(
    `应用: ${C.green}${result.applied}${C.reset} 处,跳过: ${C.yellow}${result.skipped}${C.reset} 语言,错误: ${C.red}${result.errors.length}${C.reset}`,
  )

  if (result.errors.length > 0) {
    for (const err of result.errors) {
      console.error(`  ${C.red}⚠️ ${err}${C.reset}`)
    }
  }

  // ── 回退可见化(2026-09-25):这次会改写/丢掉哪些**已翻译**的键,逐条点名 ──
  // 默认**不拦**:"重新翻译一个已经翻过的键"(源文案改了 → 重译)是本流水线的正常维护动作,
  // 默认拒写会让天天合法的操作变红,大家就随手带过逃生参数 —— 守卫退化成装饰
  // (既有 16 条用例全是这个形态,实测把 exit 0 打成 2)。
  // 要硬拦的场景(自动化/CI)显式加 `--deny-overwrite`;而本次事故的真正触发点是
  // "`--help` 被当无参直接写盘",那一条由上面的参数守卫彻底堵死。
  const regressions = regressionProblems(pristine, messages, TARGET_LANGS)
  if (regressions.length) {
    const head = denyOverwrite
      ? `${C.red}❌ [i18n-apply] --deny-overwrite 生效:这份载荷会改写/丢掉已翻译的键,已拒绝写入${C.reset}`
      : `${C.yellow}⚠️ 提醒:这份载荷会改写/丢掉以下**已翻译**的键(默认放行,要拦请加 --deny-overwrite)${C.reset}`
    console.error(head)
    for (const r of regressions) console.error(`   · ${r.text}`)
    if (denyOverwrite) {
      console.error(`${C.red}   本轮未写任何文件(盘上零变化)。${C.reset}`)
      console.error(
        `   正解:node scripts/i18n-diff.mjs --target=${TARGET} 重新生成本端清单,再翻译再应用。`,
      )
      process.exit(2)
    }
  }

  // ── 写盘准入(票面修法 ③):陈旧载荷 + 本轮未对账,任一命中就一个字节都不写 ──
  const targetMtimesMs = TARGET_LANGS.map((lang) => {
    const f = path.join(MESSAGES_DIR, `${lang}${MESSAGE_EXT}`)
    try {
      return fs.statSync(f).mtimeMs
    } catch {
      return Number.NaN
    }
  })
  const stale = stalePayloadVerdict({
    translatedAt: translationData.translatedAt,
    targetMtimesMs,
    allowStaleReason: argvParsed.allowStaleReason,
  })
  let stamp = null
  try {
    stamp = JSON.parse(fs.readFileSync(stampFile, 'utf8'))
  } catch {
    stamp = null
  }
  const stampVerdict = checkStampVerdict({ stamp, inputSha256, target: TARGET })
  const refused = []
  if (stale.refused) refused.push(`陈旧载荷:${stale.note}`)
  if (stampVerdict.refused) {
    refused.push(
      `未对账:${stampVerdict.reason} —— 正解:node scripts/i18n-apply.mjs --check${customInput ? ` --input ${customInput}` : ''}${targetArg ? ` --target=${TARGET}` : ''}(或一条命令到底:把 --check 换成 --check-first,同一次调用内先对账再应用)`,
    )
  }
  if (refused.length) {
    console.error(`${C.red}❌ [i18n-apply] 写盘准入未通过,本轮**一个字节都没写**(盘上零变化):${C.reset}`)
    for (const r of refused) console.error(`   · ${r}`)
    console.error(
      `   确属陈旧但必须应用时:显式带原因重跑 —— --allow-stale="<为什么这份旧载荷是对的>"(无原因不算放行)。`,
    )
    process.exit(2)
  }
  if (stale.state === 'undetermined' || stale.state === 'stale-allowed') {
    console.log(`  ${C.yellow}ℹ 陈旧守卫如实报名:${stale.note}${C.reset}`)
  }

  // 写回 locale 文件
  let written = 0
  for (const lang of TARGET_LANGS) {
    if (!messages[lang]) continue
    if (!translations[lang]) continue
    const file = path.join(MESSAGES_DIR, `${lang}${MESSAGE_EXT}`)
    // 2026-07-25 miniapp-taro 迁移到 .json,所有 target 统一 JSON 写入
    atomicWriteFileSync(file, JSON.stringify(messages[lang], null, 2) + '\n', { encoding: 'utf8' })
    written++
    console.log(`  ${C.green}✅${C.reset} ${lang}${MESSAGE_EXT} 已更新`)
  }

  console.log('')
  console.log(`${C.dim}共写入 ${written} 个 locale 文件${C.reset}`)

  // 应用后自动校验 parity
  const issues = verifyParity(messages)
  if (issues.length > 0) {
    console.error(`${C.yellow}⚠️ 应用后仍有 parity 问题(可能翻译结果不完整):${C.reset}`)
    for (const issue of issues) {
      console.error(`  [${issue.lang}] 仍缺 ${issue.count} 键`)
    }
    console.error(
      `   ${C.dim}建议: 重新跑 node scripts/i18n-diff.mjs --target=${TARGET} 获取最新 pending 清单${C.reset}`,
    )
    process.exit(1)
  }

  console.log(`${C.green}✅ parity 校验通过${C.reset}`)
  console.log('')

  // 异常大 diff 检测(2026-07-26 工程债 #11):默认保留目标顺序时不应触发 >100 行改动
  // 原因:显式 --reorder 对齐基准,或历史键序漂移在一次性对齐时会产生大量 diff
  // 仅警告,不阻断;--strict 标志可升级为 blocking
  try {
    // 2026-10-26 G-54:git 派生收口到 face-reader(gitRaw 内部已带绝对路径 git + safe.directory
    // + core.quotepath=false + -C ROOT + windowsHide + 显式 stdio;原调用无 cwd,即 process.cwd()=ROOT)
    const diffStat = gitRaw(['diff', '--stat', '--', 'packages/i18n/messages/'], ROOT)
    const totalLine = diffStat.split('\n').slice(-2, -1)[0] || ''
    const m = totalLine.match(/(\d+)\s+insertions?\(\+\)/)
    const insertions = m ? parseInt(m[1], 10) : 0
    if (insertions > 100) {
      console.warn(
        `${C.yellow}⚠️ i18n apply 触发 ${insertions} 行 insertions(>100 阈值),可能使用了 --reorder 重排了 5 语言${C.reset}`,
      )
      console.warn(
        `${C.yellow}   建议:git diff --stat 核对是否仅预期小 diff(只新增翻译 key 即可,不应大量 reorder)${C.reset}`,
      )
    }
  } catch {
    // git 不可用时静默跳过
  }

  console.log(`${C.bold}下一步:${C.reset}`)
  console.log(
    `  1. ${C.cyan}node scripts/check-i18n-keys.mjs --target=${TARGET}${C.reset} 完整守门`,
  )
  console.log(
    `  2. ${C.cyan}node scripts/scan-i18n-zh-residue.mjs ko --staged${C.reset} 中文残留检测`,
  )
  console.log(
    `  3. ${C.cyan}node scripts/scan-i18n-zh-residue.mjs zh-TW --staged${C.reset} 简体字残留检测`,
  )

  process.exit(0)
}

// §22d 双形态入口守卫:本文件导出 parseArgs / regressionProblems 给镜像测试直接断言,
// 而 ESM 顶层代码在被 import 时同样执行 —— 裸 `main()` + 顶层 process.exit 会让
// "任何带自己参数的脚本一 import 它就被打死"(merge-live-doc 已经这样弄死过一次扫描器)。
import { pathToFileURL } from 'node:url'
import { collectLeafEntries } from './lib/i18n-tree.mjs'
const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) {
  cliPreflight()
  main()
}

export const __test__ = {
  parseArgs,
  regressionProblems,
  targetMismatchProblems,
  stalePayloadVerdict,
  checkStampVerdict,
  checkStampName,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
