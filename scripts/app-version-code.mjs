#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * app-version-code.mjs — 「版本号 → 内部安装序号」的唯一换算(2026-12-16 李总定档:
 * "对内对外也都应该只有一个版本")。
 *
 * 口径:对外展示的版本号只此一串(仓库根 app-version.json,如 1.33.4);安卓的
 * versionCode / iOS buildNumber / Web buildNumber / app_versions.build_number 不再
 * 有第二套号段(时间戳 YYMMDDHH、日期码 YYYYMMDDHH、手工覆盖号一律废止),全部由
 * 同一串按位换算:
 *
 *     major*100000000 + minor*100000 + patch*1000
 *     1.33.4 → 103304000  (1 | 33 | 004 | 000)
 *     1.33.5 → 103305000 · 1.34.0 → 103400000 · 2.0.0 → 200000000
 *
 * 约束(换算式要满足 Android/Play 的硬规则):
 *   · 随版本号单调递增 —— 末位个位数规则(1.28.6 后必进位 1.29.0)保证不进位冲突;
 *   · 1.33.4 的 103,304,000 大于历史遗留最大号(真机 30000256 / 线上 26160178),
 *     老装机可正常覆盖安装,不会再被「防降级闸」拦死;
 *   · 上限 2100000000(2.1.0 刚好顶到),major 1~21、minor 0~999、patch 0~9。
 *
 * 与 apps/mobile-rn/app.config.js 的 versionToBuildCode 同式(那份必须内联 —— Expo
 * 配置在守门 scratch 里单独求值,require 不到仓内脚本);改式两处同改,镜像测试
 * scripts/tests/app-version-code.test.mjs 对两处做逐值对账。
 *
 * 用法:
 *   node scripts/app-version-code.mjs            # 读 app-version.json 打印换算结果
 *   node scripts/app-version-code.mjs --of 1.33.4
 *   node scripts/app-version-code.mjs --json
 */
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
export const ROOT = resolve(__dirname, '..')

export const VERSION_CODE_CEILING = 2100000000
export const VERSION_SHAPE = /^(\d{1,2})\.(\d{1,3})\.(\d)$/

/** 纯函数:版本号(两点三段、末位个位数)→ 内部安装序号。非法形态/超天花板一律抛错。 */
export function versionToCode(version) {
  const v = String(version ?? '').trim().replace(/^v/, '')
  const m = VERSION_SHAPE.exec(v)
  if (!m) {
    throw new Error(
      `版本号 ${JSON.stringify(version)} 不是「两点三段、末位个位数」形态(如 1.33.4),无法换算内部安装序号`,
    )
  }
  const code = Number(m[1]) * 100000000 + Number(m[2]) * 100000 + Number(m[3]) * 1000
  if (code > VERSION_CODE_CEILING) {
    throw new Error(`版本号 ${v} 换算得到 ${code},超过 Android/Play 的 versionCode 天花板 ${VERSION_CODE_CEILING}`)
  }
  return code
}

/** 读仓库根 app-version.json 的对外版本号。 */
export function readAppVersion(root = ROOT) {
  const raw = JSON.parse(readFileSync(join(root, 'app-version.json'), 'utf8'))
  const v = String(raw?.version ?? '').trim()
  if (!v) throw new Error('app-version.json 缺 version 字段')
  return v
}

function main() {
  const args = process.argv.slice(2)
  const at = args.indexOf('--of')
  const version = at >= 0 ? args[at + 1] : readAppVersion()
  if (!version) throw new Error('--of 缺版本号')
  const code = versionToCode(version)
  if (args.includes('--json')) {
    console.log(JSON.stringify({ version, code }))
  } else {
    console.log(code)
  }
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) {
  try {
    main()
  } catch (e) {
    console.error(`❌ ${e?.message ?? e}`)
    process.exit(2)
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
