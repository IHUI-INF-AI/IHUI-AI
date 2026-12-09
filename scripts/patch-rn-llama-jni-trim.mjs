#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * patch-rn-llama-jni-trim.mjs — mobile-rn 端侧 llama 后端变体最小集合幂等裁剪(2026-12-09 立)
 *
 * ## 立因(实测,非推测)
 * llama.rn@0.13.0-rc.12 默认按 arm64 编译 8 套后端变体(基准 + v8 / v8_2 / dotprod /
 * i8mm / dotprod_i8mm / dotprod_i8mm_hexagon_opencl),每套还配一个 JNI 包装 .so。
 * 上一轮 release 包实测:lib/arm64-v8a 内 llama 相关 .so 合计约 101 MiB(APK 175.1 MiB,
 * 体积基线 102.2 MiB、+30% 红线 132.8 MiB;AAB 159.4 MiB、红线 151.7 MiB),顶破体积门。
 *
 * ## 保留/剔除口径(按 llama.rn 运行时选择逻辑判,不是拍脑袋)
 * 运行时(RNLlama.java)在 arm64 上按链挑选第一个能加载的 JNI:
 *   hexagon_opencl(需 Qualcomm Adreno + Hexagon DSP) → dotprod_i8mm → dotprod →
 *   i8mm → v8_2 → v8 → 基准 rnllama_jni / rnllama。
 * 验收真机 2604FRK1EC(MediaTek MT6993):/proc/cpuinfo 含 asimddp(=dotprod)、i8mm、
 * fphp,不含 Qualcomm Hexagon/Adreno ⇒ 选中 `rnllama_v8_2_dotprod_i8mm`。
 * 故最小集合:
 *   保留:基准 `rnllama`(全机兜底) + `rnllama_v8_2_dotprod_i8mm`(当前真机选中)
 *   剔除:其余 5 套指令集变体 + 对应 5 个 JNI 包装(见 EXCLUDED_JNI / EXCLUDED_RUNTIME)
 *
 * ## 剔除落点(两道,互为兜底)
 * 1. CMake 级:`rnllamaVariants` 写入 android/gradle.properties,llama.rn build.gradle
 *    读它转成 `-DRNLLAMA_ANDROID_VARIANTS=...`,未选中变体根本不参与编译。
 * 2. 打包级:`android.packagingOptions.excludes` 列被剔除 .so 的 glob,
 *    app/build.gradle 模板自带的 packagingOptions 回读循环会把它们加进 jniLibs 排除;
 *    兜住旧 intermediates 里残留的历史 .so 被重新打包。
 *
 * 为什么写 gradle.properties 而不是生成物 build.gradle:android/ 是 Expo prebuild 生成物,
 * prebuild 会 Clearing android/ 重生成;本脚本与 patch-rn-release-signing.mjs 同纪律,
 * 在主出包脚本里 prebuild 之后幂等重打,换机/重跑 prebuild 不会丢。
 *
 * 纪律:不改体积基线、不改阈值脚本;被剔除变体在其他机型上由基准 `rnllama` 兜底加载,
 * 不会加载失败(tryLoadLibrary 逐级回退到 rnllama_jni + rnllama)。
 *
 * 用法:
 *   node scripts/patch-rn-llama-jni-trim.mjs          # 幂等写入两条裁剪配置
 *   node scripts/patch-rn-llama-jni-trim.mjs --check  # 只查状态:齐 exit 0,缺 exit 1
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const PROPS = join(ROOT, 'apps', 'mobile-rn', 'android', 'gradle.properties')

/** CMake 参与编译的变体白名单(基准兜底 + 当前真机选中的 dotprod_i8mm)。 */
const KEPT_VARIANTS = 'rnllama,rnllama_v8_2_dotprod_i8mm'

/** 被剔除的 JNI 包装 .so glob。 */
const EXCLUDED_JNI = [
  'librnllama_jni_v8.so',
  'librnllama_jni_v8_2.so',
  'librnllama_jni_v8_2_dotprod.so',
  'librnllama_jni_v8_2_i8mm.so',
  'librnllama_jni_v8_2_dotprod_i8mm_hexagon_opencl.so',
]

/** 被剔除的运行时后端 .so glob(与上面 JNI 一一对应)。 */
const EXCLUDED_RUNTIME = [
  'librnllama_v8.so',
  'librnllama_v8_2.so',
  'librnllama_v8_2_dotprod.so',
  'librnllama_v8_2_i8mm.so',
  'librnllama_v8_2_dotprod_i8mm_hexagon_opencl.so',
]

const EXCLUDED_GLOBS = [...EXCLUDED_JNI, ...EXCLUDED_RUNTIME].map((n) => `**/${n}`)

/** 要落进 gradle.properties 的两条键值。 */
const PROP_LINES = [
  { key: 'rnllamaVariants', value: KEPT_VARIANTS },
  { key: 'android.packagingOptions.excludes', value: EXCLUDED_GLOBS.join(',') },
]

/** 按 key 读取现有 properties 行(忽略注释与空行),返回 {行索引 → 原值}。 */
function parseProps(text) {
  const lines = text.split(/\r?\n/)
  const byKey = new Map()
  lines.forEach((line, idx) => {
    const t = line.trim()
    if (!t || t.startsWith('#') || t.startsWith('!')) return
    const eq = t.search(/[=:]/)
    if (eq < 0) return
    const k = t.slice(0, eq).trim()
    byKey.set(k, { idx, raw: line, value: t.slice(eq + 1).trim() })
  })
  return { lines, byKey }
}

/** 纯函数:把两条裁剪配置幂等写进 properties 文本。 */
export function trimProps(text) {
  const { lines, byKey } = parseProps(text)
  const next = [...lines]
  for (const { key, value } of PROP_LINES) {
    const existing = byKey.get(key)
    if (existing) {
      next[existing.idx] = `${key}=${value}`
    } else {
      next.push(`${key}=${value}`)
    }
  }
  return `${next.join('\n').replace(/\n+$/, '')}\n`
}

/** 纯函数:校验当前文本是否已是目标态。 */
export function isTrimmed(text) {
  const { byKey } = parseProps(text)
  return PROP_LINES.every(({ key, value }) => byKey.get(key)?.value === value)
}

function main() {
  const checkOnly = process.argv.includes('--check')
  if (!existsSync(PROPS)) {
    // android/ 尚未 prebuild:与 okhttp 注入同口径,跳过不报错(prebuild 后由主脚本重打)。
    if (checkOnly) {
      console.log('[llama-trim] android/ 未生成(还没 prebuild)⇒ 未落地')
      return 1
    }
    console.log('[llama-trim] android/ 未生成(还没 prebuild)⇒ 跳过')
    return 0
  }
  const text = readFileSync(PROPS, 'utf8')
  if (checkOnly) {
    if (isTrimmed(text)) {
      console.log('[llama-trim] 裁剪配置已落地:', PROP_LINES.map((p) => p.key).join(', '))
      return 0
    }
    console.log('[llama-trim] 裁剪配置未落地或被改动')
    return 1
  }
  if (isTrimmed(text)) {
    console.log('[llama-trim] 已落地,跳过')
    return 0
  }
  writeFileSync(PROPS, trimProps(text), 'utf8')
  console.log(`[llama-trim] 已写入 CMake 变体白名单 ${KEPT_VARIANTS};排除 ${EXCLUDED_GLOBS.length} 个多余 .so`)
  console.log(`[llama-trim] -> ${PROPS}`)
  return 0
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  process.exit(main())
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
