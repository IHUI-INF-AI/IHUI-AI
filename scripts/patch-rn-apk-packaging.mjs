#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * patch-rn-apk-packaging.mjs — 把 RN release APK 的打包/资源收缩开关幂等写入 gradle.properties。
 *
 * 为什么要有这一步(2026-12-17 立):
 *   - Gitee Release 单附件上限 100MB,超限无法作为单文件直链;旧客户端(1.34.1)升级只能走单文件,
 *     所以 APK 必须压进 100MB 以内才能给存量用户一条国内快腿。
 *   - `expo.useLegacyPackaging=true` 让 Gradle 以 deflate 压缩 `lib/arm64-v8a/*.so` 并声明
 *     extractNativeLibs=true(安装时解压到应用 lib 目录),113MB → 80MB 左右。
 *   - AGP 8.12 默认开启 `android.r8.integratedResourceShrinking=true`,与工程的 ABI 拆包
 *     (`splits.abi.enable=true`,arm64-v8a + x86_64)叠加时,bundleRelease 的
 *     `buildReleasePreBundle` 会因为同一目录出现两份 shrunk-resources 产物而失败
 *     (upstream issuetracker 402800800)。关掉该开关回退旧资源收缩路径,APK 与 AAB
 *     可在同一次 Gradle 调用里正常产出;资源收缩仍由 build.gradle 的 shrinkResources 负责。
 *   - android/gradle.properties 是 Expo prebuild 生成物,换机/重跑 prebuild 会回模板值,
 *     所以与 patch-rn-okhttp-http1 / patch-rn-llama-jni-trim 同纪律:prebuild 后幂等重打。
 *
 * 用法:
 *   node scripts/patch-rn-apk-packaging.mjs          # 幂等写入(android/ 未生成时跳过 exit 0)
 *   node scripts/patch-rn-apk-packaging.mjs --check  # 只查状态:两项都就位返回 0,否则 1
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const PROPS = join(ROOT, 'apps', 'mobile-rn', 'android', 'gradle.properties')
const LEGACY_KEY = 'expo.useLegacyPackaging'
const LEGACY_LINE = `${LEGACY_KEY}=true`
const SHRINK_KEY = 'android.r8.integratedResourceShrinking'
const SHRINK_LINE = `${SHRINK_KEY}=false`
const TARGET_LINES = [
  { key: LEGACY_KEY, line: LEGACY_LINE, label: '已开启 native 库压缩打包' },
  { key: SHRINK_KEY, line: SHRINK_LINE, label: '已关闭 R8 集成资源收缩(避开拆包 + AAB 冲突)' },
]

/** 纯函数:把一行 key=value 写入文本(已存在整行替换,缺行追加到末尾)。 */
function ensureProperty(text, key, targetLine) {
  const lines = String(text ?? '').split(/\r?\n/)
  let replaced = false
  const out = lines.map((line) => {
    if (new RegExp(`^\\s*${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*=`).test(line)) {
      replaced = true
      return targetLine
    }
    return line
  })
  if (!replaced) {
    if (out.length > 0 && out[out.length - 1] === '') out.pop()
    out.push(targetLine, '')
  }
  return out.join('\n')
}

/** 纯函数:返回把 useLegacyPackaging 设为 true 后的文本(保留旧导出,单测/调用方兼容)。 */
export function ensureLegacyPackaging(text) {
  return ensureProperty(text, LEGACY_KEY, LEGACY_LINE)
}

/** 纯函数:把 APK 所需的全部 gradle.properties 开关一次性对齐。 */
export function ensureApkPackagingProps(text) {
  return TARGET_LINES.reduce((acc, { key, line }) => ensureProperty(acc, key, line), String(text ?? ''))
}

function main(argv) {
  const checkOnly = argv.includes('--check')
  if (!existsSync(PROPS)) {
    if (checkOnly) {
      console.log('[apk-packaging] android/ 未生成(还没 prebuild)⇒ 未写入')
      return 1
    }
    console.log('[apk-packaging] android/ 未生成(还没 prebuild)⇒ 跳过')
    return 0
  }
  const before = readFileSync(PROPS, 'utf8')
  const after = ensureApkPackagingProps(before)
  const relProps = relative(ROOT, PROPS)
  if (checkOnly) {
    if (before === after) {
      console.log(`[apk-packaging] 全部就位(${TARGET_LINES.map((t) => t.line).join(' / ')}) ${relProps}`)
      return 0
    }
    console.log(`[apk-packaging] 配置未齐(需要 ${TARGET_LINES.map((t) => t.line).join(' / ')}) ${relProps}`)
    return 1
  }
  if (before === after) {
    console.log(`[apk-packaging] 已就位,跳过 ${relProps}`)
    return 0
  }
  writeFileSync(PROPS, after, 'utf8')
  console.log(`[apk-packaging] 已写入 ${TARGET_LINES.map((t) => t.line).join(' / ')} ${relProps}`)
  return 0
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  process.exit(main(process.argv.slice(2)))
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
