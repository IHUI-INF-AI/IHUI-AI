#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/* eslint-disable no-console -- 生成/守门脚本为 CLI 工具,需 console 输出诊断信息 */
/**
 * 语义图标六端适配器生成器 —— 从 packages/shared/src/icons/semantic-icons.ts 单一真相源派生。
 *
 * 为什么存在:
 *   语义→图标的映射此前在 web(STREAM_KIND_ICONS)、技能(27 文件散落)、miniapp(LineIcon 键)、
 *   RN(lucide-react-native 组件)各自维护,同一语义漂成多份真相。本生成器让「选哪个图标」
 *   只在 shared 一处决策,各端适配器全部机器生成,人不得手改。
 *
 * 六端载体差异(同一份 kebab 字形名派生):
 *   web / extension / ui-react : lucide-react 组件,import { PascalCase } from 'lucide-react'
 *   mobile-rn       : lucide-react-native 组件
 *   packages/app    : lucide-react-native 组件(共享 RN 屏,被多宿主复用)
 *   miniapp-taro    : LineIcon 字符串键(kebab-case 即 keys.ts 的键)
 *
 * 用法:
 *   node scripts/gen-semantic-icons.mjs            # 校验模式:重算并比对生成物,过期则 exit 1
 *   node scripts/gen-semantic-icons.mjs --write    # 写回六端生成物
 *   node scripts/gen-semantic-icons.mjs --check    # 同默认(显式)
 */
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
const SRC = join(ROOT, 'packages/shared/src/icons/semantic-icons.ts')
const PNPM = join(ROOT, 'node_modules/.pnpm')
const OUT = {
  web: join(ROOT, 'apps/web/src/lib/generated/semantic-icons.ts'),
  extension: join(ROOT, 'apps/extension/src/lib/generated/semantic-icons.ts'),
  mobile: join(ROOT, 'apps/mobile-rn/src/lib/generated/semantic-icons.ts'),
  rnApp: join(ROOT, 'packages/app/src/lib/generated/semantic-icons.ts'),
  // 第八轮补齐:ui-react 是被多端复用的共享 UI 包,却是唯一无生成物的包,
  // 其状态表(log-viewer 等)长期硬编码旧别名。纳入生成器后同走真相源。
  uiReact: join(ROOT, 'packages/ui-react/src/lib/generated/semantic-icons.ts'),
  miniapp: join(ROOT, 'apps/miniapp-taro/src/components/LineIcon/semantic-icons.ts'),
}

const HEADER = `// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// GENERATED FILE — 由 scripts/gen-semantic-icons.mjs 生成,请勿手改。
// 真相源: packages/shared/src/icons/semantic-icons.ts (改这里后跑 --write 再生六端)。
`

/** 解析真相源:抽出 type SemanticIconKey 的联合成员 + SEMANTIC_ICONS 的 key:value。 */
function parseSource() {
  const src = readFileSync(SRC, 'utf8')
  const typeBlock = /export type SemanticIconKey =([\s\S]*?)\n\n/.exec(src)
  if (!typeBlock) throw new Error('真相源缺少 SemanticIconKey 类型块')
  const keys = [...typeBlock[1].matchAll(/\|\s*'([^']+)'/g)].map((m) => m[1])

  const tableBlock = /SEMANTIC_ICONS[^=]*=\s*Object\.freeze\(\{([\s\S]*?)\}\)/.exec(src)
  if (!tableBlock) throw new Error('真相源缺少 SEMANTIC_ICONS 表')
  const entries = [...tableBlock[1].matchAll(/^\s*(\w+):\s*'([^']+)',?$/gm)].map((m) => [m[1], m[2]])

  if (keys.length !== entries.length) {
    throw new Error(`SemanticIconKey(${keys.length}) 与 SEMANTIC_ICONS(${entries.length}) 数量不一致`)
  }
  const table = Object.fromEntries(entries)
  for (const k of keys) if (!(k in table)) throw new Error(`SemanticIconKey '${k}' 在 SEMANTIC_ICONS 无映射`)
  for (const [k] of entries) if (!keys.includes(k)) throw new Error(`SEMANTIC_ICONS '${k}' 不在 SemanticIconKey 中`)
  return { keys, table }
}

/** 从 .pnpm 定位 lucide-react 包目录(避免写死版本/哈希)。 */
function lucidePkgDir() {
  const dirs = readdirSync(PNPM).filter((d) => d.startsWith('lucide-react@'))
  if (!dirs.length) throw new Error('未找到 lucide-react,先跑 pnpm install')
  const hit = dirs.find((d) => /lucide-react@1\.37\.0/.test(d))
  if (!hit) throw new Error(`lucide-react 版本不是钉住的 1.37.0,当前:${dirs.join(' , ')}`)
  return join(PNPM, hit, 'node_modules/lucide-react')
}

/** kebab-case → PascalCase(lucide 官方导出名规则,已逐字节验证)。 */
export function kebabToPascal(kebab) {
  return kebab.split('-').map((s) => s.charAt(0).toUpperCase() + s.slice(1)).join('')
}

/** 校验每个字形名都是 lucide 真实规范图标(不是不存在的名字)。 */
function verifyIcons(table, pkgDir) {
  const iconsDir = join(pkgDir, 'dist/esm/icons')
  const available = new Set(readdirSync(iconsDir).filter((f) => f.endsWith('.mjs')).map((f) => f.slice(0, -4)))
  const bad = []
  for (const [key, name] of Object.entries(table)) {
    if (!available.has(name)) bad.push(`${key} → '${name}' 不是 lucide 规范图标名`)
  }
  if (bad.length) throw new Error('字形名校验失败:\n  ' + bad.join('\n  '))
}

/** React 组件端适配表(web/extension 同构)。 */
function renderReact(keys, table, pkg) {
  const imports = [...new Set(Object.values(table).map(kebabToPascal))].sort()
  const rows = keys.map((k) => `  ${k}: ${kebabToPascal(table[k])},`).join('\n')
  const pascalRows = keys.map((k) => `  ${k}: '${kebabToPascal(table[k])}',`).join('\n')
  return `${HEADER}
/**
 * 语义图标 → ${pkg} 组件适配表。
 * 本文件由脚本生成,勿手改。语义 key 与字形名的唯一真相在 shared/icons/semantic-icons.ts。
 */
import {
${imports.map((n) => `  ${n},`).join('\n')}
} from '${pkg}'
import type { LucideIcon } from '${pkg}'
import type { SemanticIconKey } from '@ihui/shared/icons'

/** 全端唯一的语义→组件映射(生成物)。 */
export const SEMANTIC_ICON_COMPONENTS: Readonly<Record<SemanticIconKey, LucideIcon>> = {
${rows}
}

/** 按语义 key 取组件。 */
export function semanticIconComponent(key: SemanticIconKey): LucideIcon {
  return SEMANTIC_ICON_COMPONENTS[key]
}

/**
 * 语义 → lucide 组件 PascalCase 名(生成物)。
 * 供「只能传字符串图标名」的调用点(如工作流 STEP_ICONS 这类 Record<T, string>)使用,
 * 避免这些点再本地硬编码一份字形名而绕过真相源。
 */
export const SEMANTIC_ICON_PASCAL_NAMES: Readonly<Record<SemanticIconKey, string>> = {
${pascalRows}
}

/** 按语义 key 取组件 PascalCase 名。 */
export function semanticIconPascalName(key: SemanticIconKey): string {
  return SEMANTIC_ICON_PASCAL_NAMES[key]
}
`
}

/** miniapp 端适配表:kebab 字形名即 LineIcon 的 name 键。 */
function renderMiniapp(keys, table) {
  const rows = keys.map((k) => `  ${k}: '${table[k]}',`).join('\n')
  return `${HEADER}
/**
 * 语义图标 → 小程序 LineIcon name 键适配表。
 * 本文件由脚本生成,勿手改。语义 key 与字形名的唯一真相在 shared/icons/semantic-icons.ts。
 */
import type { SemanticIconKey } from '@ihui/shared/icons'
import type { IconName } from './icons'

/** 全端唯一的语义→LineIcon 键映射(生成物)。 */
export const SEMANTIC_ICON_NAMES: Readonly<Record<SemanticIconKey, IconName>> = {
${rows}
}

/** 按语义 key 取 LineIcon name。 */
export function semanticIconName(key: SemanticIconKey): IconName {
  return SEMANTIC_ICON_NAMES[key]
}
`
}

function renderAll(keys, table) {
  return {
    [OUT.web]: renderReact(keys, table, 'lucide-react'),
    [OUT.extension]: renderReact(keys, table, 'lucide-react'),
    [OUT.mobile]: renderReact(keys, table, 'lucide-react-native'),
    [OUT.rnApp]: renderReact(keys, table, 'lucide-react-native'),
    [OUT.uiReact]: renderReact(keys, table, 'lucide-react'),
    [OUT.miniapp]: renderMiniapp(keys, table),
  }
}

function main() {
  const args = process.argv.slice(2)
  const write = args.includes('--write')
  const { keys, table } = parseSource()
  const pkgDir = lucidePkgDir()
  verifyIcons(table, pkgDir)
  const rendered = renderAll(keys, table)

  let changed = 0
  for (const [path, content] of Object.entries(rendered)) {
    // 目录不存在则按需建(生成的适配表放在各端 lib/generated 下)。
    const dir = dirname(path)
    if (write && !existsSync(dir)) mkdirSync(dir, { recursive: true })
    const prev = existsSync(path) ? readFileSync(path, 'utf8') : null
    if (prev === content) continue
    changed++
    if (write) {
      writeFileSync(path, content, 'utf8')
      console.log(`  ✎ 写入 ${path.replace(ROOT + '/', '')}`)
    } else {
      console.log(`  ✗ 过期 ${path.replace(ROOT + '/', '')}`)
    }
  }

  if (write) {
    console.log(`✓ 语义图标六端适配表已生成(${Object.keys(rendered).length} 份)。`)
  } else if (changed) {
    console.error(`✗ ${changed} 份适配表过期或与真相源不一致,请跑: node scripts/gen-semantic-icons.mjs --write`)
    process.exit(1)
  } else {
    console.log('✓ 语义图标六端适配表与真相源一致。')
  }
}

// §22d 入口守卫:只在直接运行时执行(被 import 时不自跑)。
const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) {
  main()
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
