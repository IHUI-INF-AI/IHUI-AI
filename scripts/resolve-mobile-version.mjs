#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * resolve-mobile-version.mjs — 移动端版本号的自动派生器
 *
 * 立这一步的因(2026-10-17,李总问「安卓界面的版本号会不会随每次更新自动更新」):
 *   RN 设置页显示的 APP_VERSION 取自 apps/mobile-rn/package.json 的 version(当时 0.0.5)。
 *   它确实是**单一真相源**(历史上 SettingsScreen 写死 1.0.2、SharedDemoScreen 写死 1.0.0
 *   的三处互相打架已收敛到这里),但 ——
 *
 *     单一真相源 ≠ 自动更新。
 *
 *   源本身还是人敲的数字:不改 package.json,发一百次 APK 界面都还是同一个串。
 *
 *   同一个病在桌面一侧以更厉害的形态实测发生过:依赖「CI 把快照 push 回 main」的那条
 *   自动链被分支保护恒拒(GITHUB_TOKEN 推送不触发 workflow run ⇒ required status check
 *   永远缺席 ⇒ GH006),线上下载页停在 0.1.54 四天无人察觉。教训是同一条:
 *   **凡是"要人记得改一下"的版本号,结局一定是漂移**。
 *
 * 派生规则(无状态、幂等):
 *   构建号 versionCode —— UTC YYMMDDHH,由 apps/mobile-rn/app.config.js 的
 *     resolveBuildNumber() 实现,本文件不碰它。**严格递增由它承担**:Android 覆盖安装
 *     判的是它,grep 不降级。
 *   显示号 versionName —— 只允许两个点、三段、末位个位数(2026-12-05 机主定档):
 *     nightly 直接取 `<package.json 的 version>`(例 `1.28.5`),**不再拼日期戳**;
 *     release 取 tag 里的语义版本(例 `1.28.6`)。
 *     历史形态 `<base>.<UTC YYYYMMDD>`(0.0.5.20261017)与四段产物
 *     `1.28.6.2026120101` 已按定档废止 —— 后者曾原样出现在手机更新卡上。
 *
 *   为什么"每次构建必须涨"改由 versionCode 承担而不是显示号:日期戳那截本来就是为主线
 *   并行重写、计数会缩的历史事故兜底(2026-10-12 实测:CI 包 vc=1 覆盖手机上 vc=4 时
 *   install -r 连拒);versionCode 的 UTC 时钟天然单调,显示号不需要跟着动。同号重构建
 *   不产生更新提示,是既有语义(版本号变了才叫新版本)。
 *
 * 用法:
 *   node scripts/resolve-mobile-version.mjs --base 0.0.5             # 打印派生版本
 *   node scripts/resolve-mobile-version.mjs --app mobile-rn           # 自动读该端 package.json
 *   node scripts/resolve-mobile-version.mjs --app mobile-rn --kind release --tag v0.1.74
 *   node scripts/resolve-mobile-version.mjs --app mobile-rn --emit github  # 输出 GITHUB_ENV 行
 */
import { readFileSync } from 'node:fs'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const PROJECT_ROOT = resolve(__dirname, '..')

// 2026-12-05:原 utcStamp(UTC YYYYMMDD)随 nightly 日期戳一起废止 —— 显示号定档为
// X.Y.Z 三段,日期语义没有消费方了;保留半份实现只会让下一个人以为还有人在用。

/** 从发布 tag 里取语义版本:`v0.1.74` / `mobile-v0.1.74` / `0.1.74` 都命中;取不到返回 null */
export function extractVersionFromTag(tag) {
  if (!tag) return null
  const m = String(tag).match(/(\d+\.\d+\.\d+)/)
  return m && m[1] ? m[1] : null
}

/**
 * 纯判据:由基准 semver + 构建时刻派生显示版本号。
 *
 * 为什么要留 `base` 而不是全自动生成一个号:`base` 承载"市场版本"语义(0.0.5 → 1.0 是里程碑),
 * 由人按节奏推进。
 *
 * 2026-12-05 机主定档:**对外版本号只允许两个点、三段、末位个位数**(如 1.28.6)。
 *   历史上这里给 nightly 拼过 `<base>.<UTC YYYYMMDD>` 日期尾巴(0.0.5.20261017),2026-11-30
 *   的实际产物甚至长成 `1.28.6.2026120101` 并原样上了手机更新卡 —— 一条用户看得到、
 *   谁也没批准的形态。按定档收口:
 *     - nightly:直接返回 base 三段号(1.28.5)。"每次构建必须严格大于上一版"改由
 *       versionCode(UTC YYMMDDHH,app.config.js 派生)承担 —— 它才是 Android 覆盖安装
 *       的判据;显示号同号不阻碍安装,也不产生任何用户可见的脏串。
 *     - release:仍取 tag 里的语义版本(发布号由人推进)。
 *   末位到 9 的进位(1.28.9 → 1.29.0)由发布腿 mobile-auto-release.ps1 与服务端
 *   POST/PUT /api/app-version 的硬校验共同把守,本文件不做状态性递增。
 *
 * 2026-10-17 补第二格(**发布 tag 优先**):`kind='release'` 时若给了 tag,版本号取 tag 里的
 *   语义版本而不是 package.json 的 base。原因是实测出来的不一致 —— APK 的 release tag 是
 *   `v0.1.74`(仓库级版本),而 base 是 package.json 的 0.0.5;不修的话**下载页显示 0.1.74、
 *   装到手机上 App 内显示 0.0.5**,正是本轮要消灭的那类"两个号对不上"。
 *   ⇒ 对外发布的构建,版本号必须与发布它的那个 tag 同源。
 *
 * @param {{ base?: string|null, tag?: string|null, at?: Date, kind?: 'nightly'|'release' }} p
 * @returns {string} nightly 例 `1.28.5`;release 例 `0.1.74`
 */
export function resolveMobileVersion({ base, tag, at = new Date(), kind = 'nightly' } = {}) {
  const cleaned = String(base ?? '').trim()
  if (kind === 'release') {
    return extractVersionFromTag(tag) ?? (cleaned || '0.0.0')
  }
  if (!cleaned) return '0.0.0'
  // at 参数保留在签名里:调用方(CI/GITHUB_ENV)不必改,且未来若要恢复日期语义仍有入口。
  void at
  return cleaned
}

/** 读取某个 app 的 package.json version */
export function readAppVersion(app) {
  const pkgPath = join(PROJECT_ROOT, 'apps', app, 'package.json')
  return JSON.parse(readFileSync(pkgPath, 'utf-8')).version
}

/** @param {string[]} argv */
export function parseArgs(argv) {
  const out = { app: null, base: null, emit: 'stdout', kind: 'nightly', tag: null }
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    if (a === '--app') out.app = argv[++i]
    else if (a === '--base') out.base = argv[++i]
    else if (a === '--emit') out.emit = argv[++i]
    else if (a === '--kind') out.kind = argv[++i]
    else if (a === '--tag') out.tag = argv[++i]
    else if (a === '--help' || a === '-h') out.help = true
    else return { error: `未知参数: ${a}` }
  }
  if (out.kind !== 'nightly' && out.kind !== 'release') {
    return { error: `--kind 只接受 nightly|release,收到 '${out.kind}'` }
  }
  return out
}

/** 计算当次构建要用的版本号并产出输出行(IO 与判据分离,便于测试) */
export function mainCore({
  app,
  base,
  emit = 'stdout',
  kind = 'nightly',
  tag = null,
  at = new Date(),
} = {}) {
  let resolvedBase = base
  if (!resolvedBase && app) {
    try {
      resolvedBase = readAppVersion(app)
    } catch (e) {
      return {
        error: `读不到 apps/${app}/package.json: ${e instanceof Error ? e.message : String(e)}`,
      }
    }
  }
  const version = resolveMobileVersion({ base: resolvedBase, tag, at, kind })
  if (emit === 'github') {
    return {
      version,
      lines: [
        `IHUI_MOBILE_VERSION=${version}`,
        // EXPO_PUBLIC_ 前缀才会被 metro/babel 内联进 JS bundle(App 界面读取的那个值)。
        // 必须与原生 versionName **同一次计算** —— 分开算就会出现"原生号 vs 界面号"两个码,
        // 那正是本文件存在的理由。
        `EXPO_PUBLIC_IHUI_MOBILE_VERSION=${version}`,
      ],
    }
  }
  return { version, lines: [version] }
}

const HELP_TEXT = `用法:
  node scripts/resolve-mobile-version.mjs --base 0.0.5
  node scripts/resolve-mobile-version.mjs --app mobile-rn
  node scripts/resolve-mobile-version.mjs --app mobile-rn --kind release --tag v0.1.74
  node scripts/resolve-mobile-version.mjs --app mobile-rn --emit github
`

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href

if (isDirectRun) {
  const args = parseArgs(process.argv.slice(2))
  if (args.error) {
    console.error(args.error)
    process.exit(2)
  }
  if (args.help) {
    console.log(HELP_TEXT)
    process.exit(0)
  }
  const r = mainCore(args)
  if (r.error) {
    console.error(r.error)
    process.exit(1)
  }
  console.log(r.lines.join('\n'))
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
