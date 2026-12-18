// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 修一条会周期性把 web 构建弄死的依赖边（2026-12-13 立）。
//
// 现象：`next build` 在 `@lobehub/ui` 的 Collapse/Select 处报
//   Attempted import error: 'ChevronDown' is not exported from
//   '__barrel_optimize__?names=ChevronDown!=!lucide-react'
//
// 根因：Next 16.4.6 的桶优化（experimental.optimizePackageImports）会把 lucide-react
// **硬并入默认清单**（next/dist/server/config.js 里 `new Set([...user, 'lucide-react', ...])`），
// 用户在 next.config 里删掉这条没有任何作用；而它的桶分析对 lucide-react 1.x 的导出表
// 取不到 ChevronDown / ChevronDownIcon（1.x 改了导出形态），于是编译直接失败。
// 本仓的应用代码用 1.37（apps/web 与 packages/ui-react 的显式依赖），不能动；
// 但 `@lobehub/ui` 只是把 lucide 当图标库用（peer ^1.24），降到 0.5x 完全兼容。
//
// 做法：把 `.pnpm/@lobehub+ui@*/node_modules/lucide-react` 这条链接指到仓库里已有的
// lucide-react 0.5x 副本。pnpm install 会把它重指回 1.x，所以挂进 prebuild 每次自愈。
// 找不到 0.5x 副本时不猜、不改、只告警（构建会照旧报错，报错信息指回本文件）。
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(here, '../../..')
const pnpmDir = path.join(repoRoot, 'node_modules', '.pnpm')

const LEGACY_MAJOR = '0.'
const TARGET = 'lucide-react'

function safeReadVersion(dir) {
  try {
    return JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')).version
  } catch {
    return null
  }
}

function listDirs(prefix) {
  try {
    return fs
      .readdirSync(pnpmDir, { withFileTypes: true })
      .filter((d) => d.isDirectory() && d.name.startsWith(prefix))
      .map((d) => d.name)
  } catch {
    return []
  }
}

if (!fs.existsSync(pnpmDir)) {
  console.log('[lucide-pin] 没有 node_modules/.pnpm，跳过（尚未安装依赖）')
  process.exit(0)
}

// 1. 找所有 @lobehub/ui 的安装位
const lobehubDirs = listDirs('@lobehub+ui@')
if (lobehubDirs.length === 0) {
  console.log('[lucide-pin] 没有 @lobehub/ui，跳过')
  process.exit(0)
}

// 2. 找仓库里已存在的 lucide-react 0.5x 副本（优先最高版本）
const legacyCandidates = listDirs(`${TARGET}@${LEGACY_MAJOR}`)
  .map((name) => {
    const dir = path.join(pnpmDir, name, 'node_modules', TARGET)
    return { name, dir, version: safeReadVersion(dir) }
  })
  .filter((x) => x.version && x.version.startsWith(LEGACY_MAJOR))
  .sort((a, b) => (a.version < b.version ? 1 : -1))

if (legacyCandidates.length === 0) {
  console.warn(
    '[lucide-pin] 仓库里没有 lucide-react 0.5x 副本，无法自愈。\n' +
      '  next build 会在 @lobehub/ui 处报 ChevronDown 未导出 —— 先 `pnpm add -D lucide-react@0.562.0` 之类补一份再重跑。',
  )
  process.exit(0)
}
const target = legacyCandidates[0]

let changed = 0
for (const name of lobehubDirs) {
  const link = path.join(pnpmDir, name, 'node_modules', TARGET)
  if (!fs.existsSync(link)) continue
  const current = safeReadVersion(link)
  if (current && !current.startsWith(LEGACY_MAJOR)) {
    try {
      fs.rmSync(link, { recursive: false, force: false })
    } catch (e) {
      // 目录而非链接：不动（说明 pnpm 把实体装在这里，属罕见形态）
      console.warn(`[lucide-pin] ${name} 的 lucide-react 是实体目录(${e.code})，跳过`)
      continue
    }
    fs.symlinkSync(target.dir, link, process.platform === 'win32' ? 'junction' : 'dir')
    changed++
    console.log(`[lucide-pin] ${name}: lucide-react ${current} -> ${target.version}`)
  }
}

console.log(
  changed > 0
    ? `[lucide-pin] 已把 ${changed} 处 @lobehub/ui 的 lucide-react 指到 ${target.version}（Next 桶优化兼容）`
    : `[lucide-pin] 无需改动（已指向 ${target.version} 或没有可改的链接）`,
)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
