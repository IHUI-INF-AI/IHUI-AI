#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/* eslint-disable no-console -- 生成器为 CLI 工具,需 console 输出诊断信息 */
/**
 * sync-app-version.mjs — 全端对外版本号的**单一真源同步器**。
 *
 * 立因(2026-11-28,李总:"app 版本号多端全部统一为 1.28 开始往上更新"):
 *   此前每一端各有一枚版本号,彼此没有任何东西驱动:
 *     · RN      —— apps/mobile-rn/package.json(0.0.12),app.json 是它的派生物;
 *     · 小程序  —— 上传时 --version 或 MINIAPP_VERSION,缺省是 0.0.<时间戳>;
 *     · Web     —— NEXT_PUBLIC_APP_VERSION 全仓无注入方,版本门恒 0.0.0 fail-open;
 *     · 桌面    —— apps/desktop/package.json(0.1.96);
 *     · 扩展    —— apps/extension/package.json(1.0.1),Chrome 清单直读它;
 *     · Capacitor —— apps/mobile-cap/package.json(0.1.0)。
 *   六个数字六套节奏,用户在不同端看到的版本号互不相认。手改一遍只是把事故按下一次,
 *   下个版本必然再漂 —— 所以真源只能有一个,其余全部是它的派生物。
 *
 * 口径:
 *   · 真源 = 仓库根 `app-version.json` 的 `version`(对外展示的版本号,两点三段、末位个位数,形如 `1.35.0`);
 *   · 语义版本与真源逐字一致;形态/天花板判据与 `scripts/app-version-code.mjs` 同源,非法即拒绝;
 *   · RN 的 `app.json` expo.version 仍由 `sync-mobile-app-json-version.mjs` 派生自
 *     package.json,本脚本先写 package.json、再调同一份纯函数写 app.json,两条派生链
 *     不会出现"两个号"。
 *
 * 稳定性:
 *   · 幂等:已一致时不写盘(不产生 mtime 变化);
 *   · 只替换 `"version": "<旧值>"` 这一处字面量,不重排 JSON(重新序列化会产出巨大 diff);
 *   · 落盘前重新解析并与期望对象深比较,替换点错位即拒绝写盘(exit 2)。
 *
 * 用法:
 *   node scripts/sync-app-version.mjs             # 写入(默认)
 *   node scripts/sync-app-version.mjs --check     # 只读校验:陈旧 exit 1
 *   node scripts/sync-app-version.mjs --json      # 机器可读结果
 *   node scripts/sync-app-version.mjs --print     # 只打印对外版本号(给发版脚本取数)
 *
 * 退出码:0 已一致 / 已写入;1 --check 发现陈旧;2 结构错误
 */
import { existsSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { deriveAppJsonVersion } from './sync-mobile-app-json-version.mjs'
import { readUtf8File as readText } from './lib/script-utils.mjs'
import { VERSION_SHAPE, versionToCode } from './app-version-code.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..')
const SOURCE_PATH = join(ROOT, 'app-version.json')

/**
 * 需要跟随真源的 package.json 清单。
 * 顺序无关;`semver: true` 表示该端工具链强制三段(补 `.0`)。
 */
const PACKAGE_TARGETS = [
  // RN:iOS CFBundleShortVersionString / Android versionName 走 app.config.js;
  // 这里的 package.json 版本是 app.json 真源 + OTA runtimeVersion 基座。
  { rel: 'apps/mobile-rn/package.json', semver: true },
  // 小程序:上传脚本的缺省版本号,以及 Taro 构建元信息。
  { rel: 'apps/miniapp-taro/package.json', semver: true },
  // Web:next.config.ts 读真源注入 NEXT_PUBLIC_APP_VERSION,package.json 同步留痕。
  { rel: 'apps/web/package.json', semver: true },
  // 桌面:electron-builder 要求三段。
  { rel: 'apps/desktop/package.json', semver: true },
  // 桌面(Tauri 壳):tauri.conf.json 的 version 是**第二处双写**,不同笔 bump 会发出
  // "包版本 ≠ 界面版本"的包(check-version-drift 的 A 维就是抓这个)。
  { rel: 'apps/desktop/src-tauri/tauri.conf.json', semver: true },
  // Capacitor:versionName 由构建期 IHUI_MOBILE_VERSION 注入,package.json 同步留痕。
  { rel: 'apps/mobile-cap/package.json', semver: true },
  // 浏览器扩展:Chrome 清单 version 直读 package.json,允许三段。
  { rel: 'apps/extension/package.json', semver: true },
]

const APP_JSON_PATH = join(ROOT, 'apps', 'mobile-rn', 'app.json')

/** 两段补 `.0`;三段原样;其它形态在读取真源时已被拒绝。 */
export function toSemver(version) {
  return /^\d+\.\d+$/.test(version) ? `${version}.0` : version
}

/**
 * 把 package.json 的顶层 version 改成 nextVersion,只动那一处字面量。
 *
 * @param {string} text package.json 原文
 * @param {string} nextVersion 目标版本
 * @returns {{ ok: boolean, changed: boolean, text: string, from: string | null, error: string | null }}
 */
export function derivePackageVersion(text, nextVersion) {
  const fail = (error) => ({ ok: false, changed: false, text, from: null, error })
  let doc
  try {
    doc = JSON.parse(text)
  } catch (err) {
    return fail(`package.json 不是合法 JSON: ${err instanceof Error ? err.message : String(err)}`)
  }
  const from = doc && typeof doc === 'object' ? doc.version : null
  if (typeof from !== 'string' || from.trim() === '') {
    return fail('package.json 缺顶层 version')
  }
  if (from === nextVersion) {
    return { ok: true, changed: false, text, from, error: null }
  }

  const needle = `"version": ${JSON.stringify(from)}`
  const at = text.indexOf(needle)
  if (at < 0) {
    return fail(`找不到与顶层 version 同形的字面量: ${needle}`)
  }

  const next =
    text.slice(0, at) + `"version": ${JSON.stringify(nextVersion)}` + text.slice(at + needle.length)

  let after
  try {
    after = JSON.parse(next)
  } catch (err) {
    return fail(`替换后无法解析(替换点错位): ${err instanceof Error ? err.message : String(err)}`)
  }
  if (after.version !== nextVersion) {
    return fail('替换后 version 不是目标值(替换点错位)')
  }
  // 除 version 外必须逐值不变
  const expected = JSON.parse(text)
  expected.version = nextVersion
  if (JSON.stringify(after) !== JSON.stringify(expected)) {
    return fail('替换后与期望对象不一致(替换点不唯一或错位)')
  }

  return { ok: true, changed: true, text: next, from, error: null }
}

/** 读真源并校验形态。 */
export function readSourceVersion(text) {
  let doc
  try {
    doc = JSON.parse(text)
  } catch (err) {
    return { ok: false, error: `app-version.json 不是合法 JSON: ${err && err.message}` }
  }
  const version = doc && typeof doc === 'object' ? doc.version : null
  const trimmed = typeof version === 'string' ? version.trim() : ''
  if (!VERSION_SHAPE.test(trimmed)) {
    return {
      ok: false,
      error: `app-version.json 的 version 非法: ${JSON.stringify(version)}(须形如 1.35.0;两点三段、末位只允许 0-9 一位,9 之后进位到次版本)`,
    }
  }
  try {
    versionToCode(trimmed)
  } catch (err) {
    return { ok: false, error: `app-version.json 的 version 非法: ${JSON.stringify(version)}(${err && err.message})` }
  }
  return { ok: true, version: trimmed }
}


/**
 * 计算全部派生结果(纯函数,镜像测试可直接 import)。
 *
 * @param {{ sourceText: string, files: Record<string, string> }} input
 * @returns {{ ok: boolean, error?: string, version?: string, semver?: string, results?: Array<{ rel: string, from: string | null, to: string, changed: boolean, text: string }> }}
 */
export function planSync({ sourceText, files }) {
  const source = readSourceVersion(sourceText)
  if (!source.ok) return { ok: false, error: source.error }
  const semver = toSemver(source.version)

  const results = []
  for (const target of PACKAGE_TARGETS) {
    const text = files[target.rel]
    if (typeof text !== 'string') {
      return { ok: false, error: `目标不在场: ${target.rel}(拒绝猜测写入位置)` }
    }
    const r = derivePackageVersion(text, semver)
    if (!r.ok) return { ok: false, error: `${target.rel}: ${r.error}` }
    results.push({ rel: target.rel, from: r.from, to: semver, changed: r.changed, text: r.text })
  }

  const appJsonText = files['apps/mobile-rn/app.json']
  if (typeof appJsonText !== 'string') {
    return { ok: false, error: '目标不在场: apps/mobile-rn/app.json' }
  }
  const appJson = deriveAppJsonVersion(appJsonText, semver)
  if (!appJson.ok) return { ok: false, error: `apps/mobile-rn/app.json: ${appJson.error}` }
  results.push({
    rel: 'apps/mobile-rn/app.json',
    from: appJson.from,
    to: semver,
    changed: appJson.changed,
    text: appJson.text,
  })

  return { ok: true, version: source.version, semver, results }
}

function loadFiles() {
  const files = {}
  for (const target of PACKAGE_TARGETS) {
    const path = join(ROOT, target.rel)
    // 部分构建上下文(例如只 COPY 清单文件的依赖预热阶段)目标不齐 ⇒ 明确跳过,
    // 不制造假失败(与 sync-mobile-app-json-version.mjs 同口径)。
    if (!existsSync(path)) return { ok: true, skipped: true, reason: `目标不在场: ${target.rel}` }
    files[target.rel] = readText(path)
  }
  if (!existsSync(APP_JSON_PATH)) {
    return { ok: true, skipped: true, reason: '目标不在场: apps/mobile-rn/app.json' }
  }
  files['apps/mobile-rn/app.json'] = readText(APP_JSON_PATH)
  return { ok: true, files }
}

function main(argv = process.argv.slice(2)) {
  const check = argv.includes('--check')
  const asJson = argv.includes('--json')
  const printOnly = argv.includes('--print')

  if (!existsSync(SOURCE_PATH)) {
    if (asJson) console.log(JSON.stringify({ ok: false, error: 'app-version.json 不在场' }))
    else console.error('[app-version] ✗ 真源不在场: app-version.json')
    return 2
  }

  const source = readSourceVersion(readText(SOURCE_PATH))
  if (!source.ok) {
    if (asJson) console.log(JSON.stringify({ ok: false, error: source.error }))
    else console.error(`[app-version] ✗ ${source.error}`)
    return 2
  }

  if (printOnly) {
    console.log(source.version)
    return 0
  }

  const loaded = loadFiles()
  if (!loaded.ok) {
    if (asJson) console.log(JSON.stringify({ ok: false, error: loaded.error }))
    else console.error(`[app-version] ✗ ${loaded.error}`)
    return 2
  }

  if (loaded.skipped) {
    if (asJson) console.log(JSON.stringify({ ok: true, skipped: true, reason: loaded.reason }))
    else console.log(`[app-version] 跳过:${loaded.reason}(部分构建上下文)`)
    return 0
  }

  const plan = planSync({ sourceText: readText(SOURCE_PATH), files: loaded.files })
  if (!plan.ok) {
    if (asJson) console.log(JSON.stringify({ ok: false, error: plan.error }))
    else console.error(`[app-version] ✗ ${plan.error}`)
    return 2
  }

  const drifted = plan.results.filter((r) => r.changed)

  if (check) {
    if (drifted.length > 0) {
      if (asJson) {
        console.log(
          JSON.stringify({
            ok: false,
            stale: true,
            version: plan.version,
            drifted: drifted.map((r) => ({ file: r.rel, from: r.from, to: r.to })),
          }),
        )
      } else {
        console.error(`[app-version] ✗ 存在陈旧派生值(真源 app-version.json = ${plan.version}):`)
        for (const r of drifted) console.error(`  · ${r.rel}: ${r.from} → ${r.to}`)
        console.error('[app-version] 修法: node scripts/sync-app-version.mjs 后随同版本改动一并提交')
      }
      return 1
    }
    if (asJson) console.log(JSON.stringify({ ok: true, stale: false, version: plan.version }))
    else console.log(`[app-version] ✓ 全端派生值一致: ${plan.version}(语义版本 ${plan.semver})`)
    return 0
  }

  for (const r of drifted) {
    writeFileSync(join(ROOT, r.rel), r.text, 'utf8')
  }

  if (asJson) {
    console.log(
      JSON.stringify({
        ok: true,
        wrote: drifted.map((r) => ({ file: r.rel, from: r.from, to: r.to })),
        version: plan.version,
        semver: plan.semver,
      }),
    )
  } else if (drifted.length === 0) {
    console.log(`[app-version] ✓ 无需写入,全端已是 ${plan.version}(语义版本 ${plan.semver})`)
  } else {
    console.log(`[app-version] ✓ 已同步全端版本号到 ${plan.version}(语义版本 ${plan.semver}):`)
    for (const r of drifted) console.log(`  · ${r.rel}: ${r.from} → ${r.to}`)
  }
  return 0
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) process.exitCode = main()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
