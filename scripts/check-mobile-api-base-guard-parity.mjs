#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 移动端「API 基址回环闸」的真相源 ↔ 产物一致性守门(blocking)
 *
 * 背景(2026-12-12 立):这道闸有两份形态,职责不同但必须同步:
 *   ① 真相源 `apps/mobile-rn/plugins/withReleaseApiBaseGuard.cjs`(Expo config plugin);
 *   ② 产物 `apps/mobile-rn/android/app/build.gradle` 里的同名块 —— android/ 整目录在
 *      .gitignore 内,是 prebuild 产物,下次 `expo prebuild` 由 ① 重新生成。
 * 漂移方向有且只有一个有害:改了 ① 却没重新生成 ②(或手改了 ② 而没改 ①)——
 * 构建用的是②,于是"闸的改进"或"闸本身"与真相源说的不一致,下一个人无从判断哪份才算数。
 *
 * 判据(只此一份,不复制 plugin 的 BLOCK 内容):
 *   G1 build.gradle(被审面)能找到该块(起点注释 + 终点锚点);
 *   P1 plugin(被审面)含 `const BLOCK = [`,且含 MARKER `verifyReleaseBundleApiBase`;
 *   P2 块行数 == plugin 数组条目数;
 *   P3 块的指纹行(第二行,含「2026-12-12 立:release 产物」)以转义形态出现在 plugin 里。
 * 任一不成立 ⇒ 红。取不到任一面文件 ⇒ 未判定(exit 2),绝不按通过计。
 *
 * 三态:绿 0 / 红 1 / 未判定 2。
 * 用法:
 *   node scripts/check-mobile-api-base-guard-parity.mjs             HEAD 面(缺省)
 *   node scripts/check-mobile-api-base-guard-parity.mjs --staged     索引面
 *   node scripts/check-mobile-api-base-guard-parity.mjs --worktree    工作区(人工排查)
 *   node scripts/check-mobile-api-base-guard-parity.mjs --self-test   门内自检
 * 跳过: HUSKY_SKIP_MOBILE_API_BASE_GUARD_PARITY=1(须在提交信息写定向说明)
 */

import { faceFromArgvOf } from './lib/scan-utils.mjs'
import { readWorktreeFile, gitRaw, selectFace, Undetermined } from './lib/face-reader.mjs'

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
const GRADLE = 'apps/mobile-rn/android/app/build.gradle'
const PLUGIN = 'apps/mobile-rn/plugins/withReleaseApiBaseGuard.cjs'
const START = '// 2026-12-12 立:release 产物「API 基址是回环」终局闸'
const END = '// Apply static values from `gradle.properties`'
const MARKER = 'verifyReleaseBundleApiBase'

export function extractGradleBlock(text) {
  const i = text.indexOf(START)
  if (i < 0) return null
  const from = text.lastIndexOf('// ====', i)
  const to = text.indexOf(END, i)
  if (from < 0 || to < 0) return null
  return text.slice(from, to).replace(/\n+$/, '')
}

/** 把一行按生成脚本的规则转义,用于在 plugin 源码里做字面比对。 */
export function escapeLine(line) {
  return line.replace(/\\/g, '\\\\').replace(/'/g, "\\'")
}

export function extractPluginMeta(text) {
  if (!text.includes('const BLOCK = [')) return null
  if (!text.includes(MARKER)) return null
  const m = text.match(/const BLOCK = \[\n([\s\S]*?)\n\]\.join\('\\n'\)/)
  if (!m) return null
  const items = m[1].split('\n').filter((l) => l.trim().startsWith("'"))
  return { count: items.length }
}

export function judge({ gradle, plugin }) {
  const reasons = []
  const block = gradle == null ? null : extractGradleBlock(gradle)
  if (gradle == null) reasons.push(`取不到 ${GRADLE}`)
  else if (!block)
    reasons.push(`build.gradle 里找不到该块(起点「${START.slice(3, 30)}…」或终点锚点缺失)`)

  const meta = plugin == null ? null : extractPluginMeta(plugin)
  if (plugin == null) reasons.push(`取不到 ${PLUGIN}`)
  else if (!meta) reasons.push('plugin 里找不到 `const BLOCK = […]` 或 MARKER')

  let countOk = null
  let fpOk = null
  if (block && meta) {
    const lines = block.split('\n')
    countOk = lines.length === meta.count
    if (!countOk) reasons.push(`块行数 ${lines.length} ≠ plugin 数组条目 ${meta.count}(两边漂移)`)
    const fingerprint = escapeLine(lines[1] ?? '')
    // 必须匹配**整个数组条目**(带两侧引号),不能用裸子串:
    // 被截断的行是原行的前缀,裸 includes 会命中 ⇒ 漏判(2026-12-12 自测实测到的假绿)。
    fpOk = fingerprint.length > 0 && plugin.includes(`'${fingerprint}'`)
    if (!fpOk) reasons.push('块指纹行(第二行)未以完整数组条目形态出现在 plugin 里')
  }
  return { ok: reasons.length === 0, reasons, countOk, fpOk }
}

function readFace(root, face, rel) {
  if (face === 'worktree') return readWorktreeFile(root, rel)
  const spec = face === 'staged' ? `:${rel}` : `HEAD:${rel}`
  try {
    return gitRaw(['show', spec], root)
  } catch (e) {
    throw new Undetermined(`取不到 ${spec}: ${String(e?.message ?? e).split('\n')[0]}`)
  }
}

const FACE_LABEL = { head: 'HEAD(blob)', staged: '索引(blob)', worktree: '工作区' }

function main(argv) {
  if (argv.includes('--self-test')) return selfTest()
  const face = faceFromArgvOf(argv, { def: 'head' })
  if (face.error) {
    console.error(`[parity] ${face.error}`)
    return 2
  }
  let gradle
  let plugin
  try {
    gradle = readFace(ROOT, face.face, GRADLE)
    plugin = readFace(ROOT, face.face, PLUGIN)
  } catch (e) {
    console.error(`[parity] 未判定(${FACE_LABEL[face.face]}):${e.message}`)
    return 2
  }
  const r = judge({ gradle, plugin })
  if (r.ok) {
    console.log(`[parity] ✅ 真相源 ↔ 产物一致(面=${FACE_LABEL[face.face]})`)
    return 0
  }
  console.error(`[parity] ❌ 不一致(面=${FACE_LABEL[face.face]}):`)
  for (const x of r.reasons) console.error('  - ' + x)
  console.error(
    '  修复:改判据只改 plugin(真相源),再跑 `npx expo prebuild -p android` 重新生成产物;',
  )
  console.error('        或手改产物后把同一改动补进 plugin —— 两边必须逐字节同形。')
  return 1
}

export function __test__() {
  const block = [
    '// ============================================================================',
    `${START} —— 判产物,不判输入`,
    'def x = 1',
    '}',
  ].join('\n')
  const gradleOk = `deps {\n}\n\n${block}\n\n${END} from x` + '`y`\n'
  const pluginOk =
    "const MARKER = 'verifyReleaseBundleApiBase'\nconst BLOCK = [\n" +
    block
      .split('\n')
      .map((l) => "  '" + escapeLine(l) + "',")
      .join('\n') +
    "\n].join('\\n')\n"
  return { block, gradleOk, pluginOk }
}

function selfTest() {
  const { gradleOk, pluginOk } = __test__()
  const cases = [
    ['正常:两边同形', judge({ gradle: gradleOk, plugin: pluginOk }), true],
    ['产物缺块', judge({ gradle: 'no block here', plugin: pluginOk }), false],
    [
      'plugin 缺数组',
      judge({ gradle: gradleOk, plugin: "const MARKER='verifyReleaseBundleApiBase'" }),
      false,
    ],
    [
      '行数漂移',
      judge({
        gradle: gradleOk.replace('\ndef x = 1', '\ndef x = 1\ndef y = 2'),
        plugin: pluginOk,
      }),
      false,
    ],
    [
      '指纹行被改',
      judge({ gradle: gradleOk.replace('判产物,不判输入', '判产物'), plugin: pluginOk }),
      false,
    ],
    ['两边都取不到', judge({ gradle: null, plugin: null }), false],
  ]
  let bad = 0
  for (const [name, r, want] of cases) {
    const got = r.ok
    const ok = got === want
    console.log(`${ok ? '  ✅' : '  ❌'} ${name} → ${got}${ok ? '' : `(期望 ${want})`}`)
    if (!ok) bad++
  }
  console.log(bad === 0 ? '✅ 自测通过(6 例)' : `❌ 自测失败 ${bad} 例`)
  return bad === 0 ? 0 : 1
}

if (
  process.argv[1] &&
  process.argv[1].replace(/\\/g, '/').endsWith('check-mobile-api-base-guard-parity.mjs')
) {
  process.exit(main(process.argv.slice(2)))
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
