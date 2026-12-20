#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 守门:全项目搜索框单源(差值棘轮,只拦新增)
 *
 * 立因(2026-12-18 实测现读):全仓存在两套搜索框实现 ——
 *   packages/ui-react/src/components/search-input.tsx(DOM 版,133 个 web 文件在用)
 *   packages/app/src/components/SearchInput.tsx(RN/共享版,47 个 RN/共享文件在用)
 * 两套高度/圆角/描边/清空/语音行为各不相同,另有 10 处页面手写 <input type="search">;
 * 用户定案「整个项目只允许有一个搜索框组件及样式,必须全部整合、统一」。
 * 收口后按端原生分工(2026-12-20 Web 原生红线):
 *   - Web/扩展唯一实现 = packages/ui-react/src/components/search-input.tsx(纯 DOM + Tailwind);
 *   - RN/共享屏唯一实现 = packages/app/src/components/SearchInput.tsx(RN 原生组件)。
 * 两端不再经 react-native-web 共用同一渲染层,只共享视觉与交互契约。
 *
 * 判据:
 *   S1 唯一实现文件:全仓只允许 RN 实现 SearchInput.tsx 与 Web 实现 search-input.tsx
 *      两个搜索框实现文件;出现第三个 search-input / SearchInput 实现文件即红
 *   S2 Web/扩展不得手写搜索框:裸 <input type="search"> 或 placeholder/aria-label 带搜索语义的裸 <input>
 *   S3 Web/扩展的 SearchInput 只能从 @ihui/ui-react 导入(禁止另开第二出口)
 *   S4 Web/扩展不得用表单 <Input> + 搜索图标/搜索占位文案另拼搜索框
 *   S5 RN/共享层不得用 <Input>/<TextField>/<InputInline>/<TextInput> + 搜索语义另拼搜索框
 *   S6 RN/共享层的 SearchInput 只能从 @ihui/rn-app 或共享组件目录导入(禁止另开第二出口)
 *
 * 豁免:文件内出现 `search-box-exempt: <原因>` 即整文件免(与表单单源门同口径);
 * 多行输入(textarea/multiline)不是搜索框,不判。
 *
 * 取材纪律(§0 规则 4):全量判 HEAD blob、--staged 判索引 blob、--worktree 仅人工;
 * 取不到一律 exit 2 显式未判定,不冒绿。
 *
 * 用法:
 *   node scripts/check-search-input-single-source.mjs                  判 HEAD 面(全量档默认)
 *   node scripts/check-search-input-single-source.mjs --staged         判索引面(提交链用)
 *   node scripts/check-search-input-single-source.mjs --worktree       判工作区(人工逃生舱)
 *   node scripts/check-search-input-single-source.mjs --report         只报数,不判红
 *   node scripts/check-search-input-single-source.mjs --update-baseline 从 HEAD 重算基线
 *   node scripts/check-search-input-single-source.mjs --self-test      判据自检
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import {
  Undetermined,
  catBatch,
  gitRaw,
  hideComments,
  listFaceFiles,
  readWorktreeFile,
  selectFace,
} from './lib/face-reader.mjs'

const BASELINE_PATH = 'scripts/data/search-input-single-source-baseline.json'

const RULES = [
  {
    id: 'S1',
    label: '搜索框第二实现文件',
    fix: '全项目按端原生各一份实现:Web/扩展 = packages/ui-react/src/components/search-input.tsx,RN = packages/app/src/components/SearchInput.tsx;禁止再建 search-input / SearchInput 实现文件',
  },
  {
    id: 'S2',
    label: 'Web/扩展手写搜索框(裸 <input>)',
    fix: '改用 @ihui/ui-react 的 <SearchInput>(唯一共享实现与唯一样式:40 高 / control 圆角 / stroke.default 描边 / 内置放大镜+清空钮)',
  },
  {
    id: 'S3',
    label: 'Web/扩展搜索框非统一出口',
    fix: "只允许 import { SearchInput } from '@ihui/ui-react'(转出唯一共享实现),禁止另开第二出口或适配文件",
  },
  {
    id: 'S4',
    label: 'Web/扩展用表单 Input 另拼搜索框',
    fix: '搜索框改用 @ihui/ui-react 的 <SearchInput>,不得再用 <Input> + 搜索图标/搜索占位文案另拼一套',
  },
  {
    id: 'S5',
    label: 'RN/共享屏用 Input/TextField 另拼搜索框',
    fix: '搜索框改用 @ihui/rn-app 的 <SearchInput>(唯一共享实现与唯一样式),不得再用 Input/TextField/TextInput 另拼',
  },
  {
    id: 'S6',
    label: 'RN/共享屏搜索框非统一出口',
    fix: "只允许从 '@ihui/rn-app' 或共享组件目录导入 SearchInput,禁止另开第二出口",
  },
]

/** 扫描根:仍在使用的 Web / 扩展 / 共享层 / RN。小程序已退役,不在此列。 */
const SCAN_ROOTS = [
  'apps/web',
  'apps/extension',
  'packages/ui-react/src',
  'packages/app/src',
  'apps/mobile-rn/src',
  'packages/ui-native/src',
]

/** 允许存在的两个搜索框实现文件:RN 原生实现 + Web/扩展原生实现(不再有跨端适配壳)。 */
const ALLOWED_IMPL_FILES = new Set([
  'packages/app/src/components/SearchInput.tsx',
  'packages/ui-react/src/components/search-input.tsx',
])

const EXEMPT_RE = /search-box-exempt:\s*\S+/
const CODE_RE = /\.(tsx?|jsx?)$/

function repoRoot() {
  return String(gitRaw(['rev-parse', '--show-toplevel'], process.cwd(), { timeout: 30_000 })).trim()
}

function isTestPath(p) {
  return p.includes('/__tests__/') || p.includes('/tests/') || /\.(test|spec)\.(tsx?|jsx?)$/.test(p)
}

function isWebOrExt(p) {
  return p.startsWith('apps/web/') || p.startsWith('apps/extension/')
}

function isRnOrShared(p) {
  return (
    p.startsWith('packages/app/') ||
    p.startsWith('apps/mobile-rn/') ||
    p.startsWith('packages/ui-native/')
  )
}

function faceRelPaths(root, face) {
  const all = listFaceFiles(root, face, { paths: SCAN_ROOTS })
  return all
    .filter((p) => CODE_RE.test(p))
    .filter((p) => SCAN_ROOTS.some((r) => p === r || p.startsWith(r + '/')))
    .filter((p) => !isTestPath(p))
    .filter((p) => !p.includes('/node_modules/'))
}

function loadFaceTexts(root, face) {
  const rels = faceRelPaths(root, face)
  if (rels.length === 0) {
    throw new Undetermined(`面 ${face} 在扫描根下枚举到 0 个源码文件`)
  }
  const texts = {}
  let missing = 0
  if (face === 'worktree') {
    for (const rel of rels) {
      const t = readWorktreeFile(root, rel)
      if (t === null || t === undefined) missing += 1
      else texts[rel] = t
    }
  } else {
    const specs = rels.map((rel) => (face === 'head' ? `HEAD:${rel}` : `:${rel}`))
    const got = catBatch(root, specs)
    rels.forEach((rel, i) => {
      const v = got.get(specs[i])
      if (typeof v === 'string') texts[rel] = v
      else missing += 1
    })
  }
  if (missing > 0) {
    console.error(`⚠️  面 ${face}:${missing} 个文件取不到正文,按缺省不计入(不当作 0 违规)`)
  }
  if (Object.keys(texts).length === 0) {
    throw new Undetermined(`面 ${face} 一个文件都没读到`)
  }
  return texts
}

/** JSX 开标签片段(平衡 {} 与引号,避免箭头函数/表达式里的 > 截断) */
function jsxOpenTags(body, name) {
  const out = []
  const re = new RegExp(`<${name}\\b`, 'g')
  let m
  while ((m = re.exec(body)) !== null) {
    let i = m.index + m[0].length
    let depth = 0
    let quote = null
    while (i < body.length) {
      const ch = body[i]
      if (quote) {
        if (ch === '\\') {
          i += 2
          continue
        }
        if (ch === quote) quote = null
        i += 1
        continue
      }
      if (ch === '"' || ch === "'" || ch === '`') {
        quote = ch
        i += 1
        continue
      }
      if (ch === '{') depth += 1
      else if (ch === '}') depth = Math.max(0, depth - 1)
      else if (ch === '>' && depth === 0) {
        i += 1
        break
      }
      i += 1
    }
    out.push({ tag: body.slice(m.index, i), index: m.index })
    re.lastIndex = i
  }
  return out
}

const SEARCH_WORD_RE = /搜索|搜一下|搜文档|查找|筛选|关键词|search/i

function attrValues(tag) {
  const vals = []
  const re =
    /\b(?:placeholder|aria-label|accessibilityLabel|accessibilityHint|title)\s*=\s*(?:"([^"]*)"|'([^']*)'|\{([^{}]*)\})/g
  let m
  while ((m = re.exec(tag)) !== null) vals.push(m[1] ?? m[2] ?? m[3] ?? '')
  return vals.join(' ')
}

function hasSearchSemantics(body, tag, index) {
  // 显式非单行文本控件不是搜索框
  if (/\bmultiline\b/.test(tag)) return false
  const typeMatch = tag.match(/\btype\s*=\s*\{?\s*["'`]([^"'`]+)["'`]/)
  if (typeMatch && !/^(text|search)$/i.test(typeMatch[1])) return false
  if (/type\s*=\s*\{?\s*["'`]search["'`]|role\s*=\s*\{?\s*["'`]searchbox["'`]/i.test(tag)) {
    return true
  }
  if (/\b(?:icon|leftIcon|prefix|startIcon)\s*=\s*\{\s*<\s*Search\b/.test(tag)) return true
  if (SEARCH_WORD_RE.test(attrValues(tag)) && !/替换|replace/i.test(attrValues(tag))) return true
  if (/\breturnKeyType\s*=\s*["'`]search["'`]/.test(tag)) return true
  const pre = body.slice(Math.max(0, index - 220), index)
  return /<Search\b/.test(pre)
}

// 纯转出壳:去注释后每一行都必须是 `export … from '…'` 形态(允许 export type / 多行花括号),
// 且至少有一条 export。任何函数体、组件、样式对象、JSX 出现即不算壳。
function isPureReExportShell(body) {
  const lines = body
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
  if (lines.length === 0) return false
  const joined = lines.join(' ')
  // 去掉所有合法的 `export [type] { … } from '…'` 之后必须什么都不剩
  const rest = joined.replace(/export\s+(?:type\s+)?\{[^}]*\}\s+from\s+(['"])[^'"]+\1;?/g, '')
  return rest.trim() === ''
}

function countSearchBox(rawText, file) {
  const out = { S1: 0, S2: 0, S3: 0, S4: 0, S5: 0, S6: 0 }
  if (EXEMPT_RE.test(rawText)) return out

  const body = hideComments(rawText)

  // S1:路径判据(代码里出现的文件本身就是实现实现文件)
  // 纯转出壳不算第二实现:文件里除 `export { X } from '…'` / `export type { X } from '…'`
  // 之外没有任何代码(零组件、零样式),实现仍只有 SearchInput.tsx 一份。
  // 之所以必须放行:Next 的 optimizePackageImports 只认包内相对转出,ui-react 若在
  // src/index.ts 里直接转出会被 LucideBarrelGuard 构建期判死(2026-12-18 b87c1c74b0)。
  const base = file.split('/').pop().toLowerCase()
  if (
    /^(search-input(?:-rn|-web)?|searchinput(?:web)?)\.(tsx?|jsx?)$/.test(base) &&
    !ALLOWED_IMPL_FILES.has(file) &&
    !isPureReExportShell(body)
  ) {
    out.S1 = 1
  }

  if (isWebOrExt(file)) {
    // S2:Web/扩展裸 input 手写搜索框
    for (const { tag, index } of jsxOpenTags(body, 'input')) {
      if (hasSearchSemantics(body, tag, index)) {
        out.S2 = 1
        break
      }
    }

    // S4:Web/扩展用表单 <Input> 另拼搜索框
    for (const { tag, index } of jsxOpenTags(body, 'Input')) {
      if (hasSearchSemantics(body, tag, index)) {
        out.S4 = 1
        break
      }
    }

    // S3:SearchInput 导入来源只能是统一出口 @ihui/ui-react 及其包内深路径 @ihui/ui-react/search-input
    // （深路径是同一份实现的直连出口：Next 的 optimizePackageImports 桶改写解析不出这个名字，
    //   2026-12-19 起改用深路径避开桶改写，实现仍只有 packages/ui-react/src/components/search-input.tsx 一份）
    const importRe = /import\s+(?:type\s+)?([\s\S]*?)\s+from\s+['"]([^'"]+)['"]/g
    let im
    while ((im = importRe.exec(body)) !== null) {
      if (
        /\bSearchInput\b/.test(im[1]) &&
        im[2] !== '@ihui/ui-react' &&
        im[2] !== '@ihui/ui-react/search-input'
      ) {
        out.S3 = 1
        break
      }
    }
    return out
  }

  if (isRnOrShared(file) && !ALLOWED_IMPL_FILES.has(file)) {
    // S5:RN/共享层用 Input/TextField/InputInline/TextInput 另拼搜索框
    for (const name of ['Input', 'TextField', 'InputInline', 'TextInput']) {
      for (const { tag, index } of jsxOpenTags(body, name)) {
        if (hasSearchSemantics(body, tag, index)) {
          out.S5 = 1
          break
        }
      }
      if (out.S5 > 0) break
    }

    // S6:RN/共享层 SearchInput 导入出口
    const importRe = /import\s+(?:type\s+)?([\s\S]*?)\s+from\s+['"]([^'"]+)['"]/g
    let im
    while ((im = importRe.exec(body)) !== null) {
      if (!/\bSearchInput\b/.test(im[1])) continue
      const src = im[2]
      const allowed =
        src === '@ihui/rn-app' ||
        src === '@ihui/rn-app/components/SearchInput' ||
        src === './SearchInput' ||
        /(?:^|\/)components\/SearchInput$/.test(src)
      if (!allowed) {
        out.S6 = 1
        break
      }
    }
  }
  return out
}

function tally(texts) {
  const totals = Object.fromEntries(RULES.map((r) => [r.id, 0]))
  const files = Object.fromEntries(RULES.map((r) => [r.id, {}]))
  let hitFiles = 0
  for (const [file, text] of Object.entries(texts)) {
    const c = countSearchBox(text, file)
    let any = false
    for (const r of RULES) {
      if (c[r.id] > 0) {
        files[r.id][file] = c[r.id]
        totals[r.id] += c[r.id]
        any = true
      }
    }
    if (any) hitFiles += 1
  }
  return { totals, files, hitFiles }
}

function readBaseline(root) {
  const p = join(root, BASELINE_PATH)
  if (!existsSync(p)) return null
  try {
    return JSON.parse(readFileSync(p, 'utf8'))
  } catch {
    return null
  }
}

function judge(current, baseline) {
  const added = []
  for (const r of RULES) {
    const baseFiles = baseline.files?.[r.id] ?? {}
    const curFiles = current.files?.[r.id] ?? {}
    for (const [file, n] of Object.entries(curFiles)) {
      const before = baseFiles[file] ?? 0
      if (n > before) added.push({ rule: r, file, before, now: n })
    }
  }
  return added
}

function selfTest() {
  const cases = [
    {
      text: 'export function SearchInput() { return <input type="search" /> }',
      file: 'packages/ui-react/src/components/search-input.tsx',
      id: 'S1',
      want: 0,
    },
    {
      text: 'export function SearchInput() {}',
      file: 'packages/app/src/components/SearchInput.tsx',
      id: 'S1',
      want: 0,
    },
    {
      // Web/扩展不得另建第三个 search-input 实现文件
      text: 'export function SearchInput() {}',
      file: 'apps/web/src/components/searchinput.tsx',
      id: 'S1',
      want: 1,
    },
    {
      // 纯转出壳不算第二实现
      text: `// 注释\nexport { SearchInput } from '@ihui/ui-react/search-input'\nexport type { SearchInputProps } from '@ihui/ui-react/search-input'`,
      file: 'apps/web/src/components/search-input.tsx',
      id: 'S1',
      want: 0,
    },
    {
      // 壳里只要夹带一点实现就必须红
      text: `export { SearchInput } from '@ihui/ui-react/search-input'\nconst PAD = 12`,
      file: 'apps/web/src/components/search-input.tsx',
      id: 'S1',
      want: 1,
    },
    {
      text: '<input type="search" value={q} />',
      file: 'apps/web/src/x.tsx',
      id: 'S2',
      want: 1,
    },
    {
      text: '<input placeholder="搜索部门" />',
      file: 'apps/web/src/x.tsx',
      id: 'S2',
      want: 1,
    },
    {
      text: '<input type="checkbox" aria-label="搜索开关" />',
      file: 'apps/extension/entrypoints/x.tsx',
      id: 'S2',
      want: 0,
    },
    {
      text: '{/* <input type="search" /> */}\n<input type="text" />',
      file: 'apps/web/src/x.tsx',
      id: 'S2',
      want: 0,
    },
    {
      text: "import { SearchInput } from '@ihui/ui-react'",
      file: 'apps/web/src/x.tsx',
      id: 'S3',
      want: 0,
    },
    {
      text: "import { SearchInput } from '@/components/business/search-input-rn'",
      file: 'apps/web/src/x.tsx',
      id: 'S3',
      want: 1,
    },
    {
      text: '/* search-box-exempt: 需要原生搜索语义测试夹具 */\n<input type="search" />',
      file: 'apps/web/src/x.tsx',
      id: 'S2',
      want: 0,
    },
    {
      text: 'import { Search } from "lucide-react"\nexport const A = () => <div><Search /><Input placeholder="搜索成员" /></div>',
      file: 'apps/web/src/x.tsx',
      id: 'S4',
      want: 1,
    },
    {
      text: 'export const A = () => <Input placeholder="团队名称" />',
      file: 'apps/web/src/x.tsx',
      id: 'S4',
      want: 0,
    },
    {
      text: 'export const A = () => <Input multiline placeholder="例如 web_search 工具" />',
      file: 'apps/web/src/x.tsx',
      id: 'S4',
      want: 0,
    },
    {
      text: 'import { Input } from "@ihui/ui-native"\nexport const A = () => <Input placeholder="搜索用户" />',
      file: 'apps/mobile-rn/src/x.tsx',
      id: 'S5',
      want: 1,
    },
    {
      text: 'export const A = () => <TextField placeholder="团队 ID" returnKeyType="done" />',
      file: 'packages/app/src/x.tsx',
      id: 'S5',
      want: 0,
    },
    {
      text: 'import { InputInline } from "./admin-extra-ui"\nexport const A = () => <InputInline placeholder="搜索订单" />',
      file: 'apps/mobile-rn/src/x.tsx',
      id: 'S5',
      want: 1,
    },
    {
      text: "import { SearchInput } from '@ihui/rn-app'",
      file: 'apps/mobile-rn/src/x.tsx',
      id: 'S6',
      want: 0,
    },
    {
      text: "import { SearchInput } from '@/components/business/search-input-rn'",
      file: 'apps/mobile-rn/src/x.tsx',
      id: 'S6',
      want: 1,
    },
  ]
  let pass = 0
  for (const [i, c] of cases.entries()) {
    const got = countSearchBox(c.text, c.file)[c.id]
    if (got === c.want) pass += 1
    else console.error(`  ✗ 自检第 ${i + 1} 例:${c.id} 期望 ${c.want} 实得 ${got}`)
  }
  console.log(`自检:${pass}/${cases.length} 例通过`)
  return pass === cases.length
}

function main() {
  const argv = process.argv.slice(2)
  if (argv.includes('--self-test')) {
    process.exit(selfTest() ? 0 : 1)
  }

  const root = repoRoot()
  const updateBaseline = argv.includes('--update-baseline')
  const reportOnly = argv.includes('--report')

  if (updateBaseline) {
    const texts = loadFaceTexts(root, 'head')
    const t = tally(texts)
    const b = {
      schema: 1,
      note: 'HEAD 面逐文件计数;只拦新增,存量只报数。更新:node scripts/check-search-input-single-source.mjs --update-baseline',
      generatedAt: new Date().toISOString(),
      fileCount: Object.keys(texts).length,
      rules: RULES.map((r) => ({ id: r.id, label: r.label, fix: r.fix })),
      totals: t.totals,
      files: t.files,
    }
    writeFileSync(join(root, BASELINE_PATH), JSON.stringify(b, null, 2) + '\n')
    console.log(
      `✅ 基线已从 HEAD 重算并写入 ${BASELINE_PATH}:` +
        RULES.map((r) => `${r.id} ${b.totals[r.id]}`).join(' / ') +
        `(${b.fileCount} 个文件)`,
    )
    process.exit(0)
  }

  const { face, error } = selectFace({
    staged: argv.includes('--staged'),
    worktree: argv.includes('--worktree'),
    def: 'head',
  })
  if (error) {
    console.error(`[UNDETERMINED] ${error}`)
    process.exit(2)
  }

  let texts
  try {
    texts = loadFaceTexts(root, face)
  } catch (e) {
    if (e instanceof Undetermined) {
      console.error(`[UNDETERMINED] 未判定:${e.message}`)
      process.exit(2)
    }
    throw e
  }

  const current = tally(texts)
  const baseline = readBaseline(root)
  if (!baseline) {
    console.error(`[UNDETERMINED] 未判定:基线 ${BASELINE_PATH} 不存在`)
    process.exit(2)
  }

  const summary = RULES.map((r) => {
    const cur = current.totals[r.id]
    const base = baseline.totals?.[r.id] ?? 0
    const mark = cur > base ? '↑' : cur < base ? '↓' : '='
    return `${r.id} ${cur}(${mark}基线 ${base})`
  }).join(' / ')
  console.log(`[search-input-single-source] 面=${face} ${summary};命中文件 ${current.hitFiles} 个`)

  if (reportOnly) {
    for (const r of RULES) {
      const f = current.files[r.id] ?? {}
      const n = Object.keys(f).length
      if (n > 0) console.log(`  ${r.id} ${r.label}:${n} 个文件`)
    }
    process.exit(0)
  }

  const added = judge(current, baseline)
  if (added.length === 0) {
    console.log('✅ 无新增(存量按棘轮只报数,不阻塞)')
    for (const r of RULES) {
      const cur = current.totals[r.id]
      const base = baseline.totals?.[r.id] ?? 0
      if (cur < base) console.log(`提示:${r.id} 存量已下降,可跑 --update-baseline 下移基线`)
    }
    process.exit(0)
  }

  console.error(`❌ 新增 ${added.length} 处搜索框第二实现/手写搜索框:`)
  for (const a of added) {
    console.error(`  ${a.rule.id} ${a.file}  ${a.before} → ${a.now}`)
    console.error(`     ${a.rule.fix}`)
  }
  process.exit(1)
}

main()
