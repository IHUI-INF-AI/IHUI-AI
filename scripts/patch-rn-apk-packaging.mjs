#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * patch-rn-apk-packaging.mjs — 把 RN release APK 的 native 库压缩打包开关幂等写入 gradle.properties。
 *
 * 为什么要有这一步(2026-12-17 立):
 *   - Gitee Release 单附件上限 100MB,超限无法作为单文件直链;旧客户端(1.34.1)升级只能走单文件,
 *     所以 APK 必须压进 100MB 以内才能给存量用户一条国内快腿。
 *   - `expo.useLegacyPackaging=true` 让 Gradle 以 deflate 压缩 `lib/arm64-v8a/*.so` 并声明
 *     extractNativeLibs=true(安装时解压到应用 lib 目录),113MB → 80MB 左右。
 *   - android/gradle.properties 是 Expo prebuild 生成物,换机/重跑 prebuild 会回模板值 false,
 *     所以与 patch-rn-okhttp-http1 / patch-rn-llama-jni-trim 同纪律:prebuild 后幂等重打。
 *
 * 用法:
 *   node scripts/patch-rn-apk-packaging.mjs          # 幂等写入(android/ 未生成时跳过 exit 0)
 *   node scripts/patch-rn-apk-packaging.mjs --check  # 只查状态:已是 true 返回 0,否则 1
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const PROPS = join(ROOT, 'apps', 'mobile-rn', 'android', 'gradle.properties')
const KEY = 'expo.useLegacyPackaging'
const TARGET_LINE = `${KEY}=true`

/** 纯函数:返回把 useLegacyPackaging 设为 true 后的文本(已存在则整行替换,缺行则追加)。 */
export function ensureLegacyPackaging(text) {
  const lines = String(text ?? '').split(/\r?\n/)
  let replaced = false
  const out = lines.map((line) => {
    if (new RegExp(`^\\s*${KEY.replace('.', '\\.')}\\s*=`).test(line)) {
      replaced = true
      return TARGET_LINE
    }
    return line
  })
  if (!replaced) {
    if (out.length > 0 && out[out.length - 1] === '') out.pop()
    out.push(TARGET_LINE, '')
  }
  return out.join('\n')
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
  const after = ensureLegacyPackaging(before)
  if (checkOnly) {
    if (before === after) {
      console.log(`[apk-packaging] 已开启 ${TARGET_LINE} ${relative(ROOT, PROPS)}`)
      return 0
    }
    console.log(`[apk-packaging] 未开启 ${TARGET_LINE} ${relative(ROOT, PROPS)}`)
    return 1
  }
  if (before === after) {
    console.log(`[apk-packaging] 已开启 ${TARGET_LINE},跳过 ${relative(ROOT, PROPS)}`)
    return 0
  }
  writeFileSync(PROPS, after, 'utf8')
  console.log(`[apk-packaging] 已开启 ${TARGET_LINE} ${relative(ROOT, PROPS)}`)
  return 0
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  process.exit(main(process.argv.slice(2)))
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
