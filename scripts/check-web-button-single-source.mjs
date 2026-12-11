// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 门禁:Web 端按钮只许走统一基座(`@ihui/ui-react` 的 `<Button>` / `buttonVariants`)。
 *
 * 为什么要有这条门(2026-12-11 现读):
 *   `apps/web` 里 `<Button>` 3595 处(导入 1235 个文件,几乎全走 `@ihui/ui-react`),
 *   同时并存 **1922 处裸 `<button>`(770 个文件),其中 0 处接过 `buttonVariants` 基座**,
 *   1344 处自带「内边距 + 圆角 + 底色/描边 + 高度」四件套 —— 等于各自手搓了一套按钮。
 *   两套并存 ⇒ 圆角/间距/悬停/禁用/聚焦环必然逐页漂移,这就是"按钮乱七八糟"的机制根因。
 *   在此之前没有任何门拦过裸 `<button>`,所以新页面想怎么写就怎么写。
 *
 * 判据(逐文件,花括号感知解析完整开标签):
 *   裸 `<button` 且
 *     ① 标签内没有 `buttonVariants(` / `buttonVariants`(未接统一基座)
 *     ② className 文本命中「按钮外观四件套」里 ≥3 类
 *        - pad     `px-*` / `py-*` / `p-*`
 *        - radius  `rounded` / `rounded-{xs..2xl|full|none}`
 *        - surface `bg-*` / `border` / `border-*`
 *        - size    `h-*` / `py-*` / `min-h-*`
 *     ⇒ 违规(自搓按钮外观)
 *
 *   合法放行:<Button>(组件本身)、纯结构性无 className、只挂 1-2 类(<Button> 承载不了的位置)、
 *   行内 `button-exempt: <原因>`(逐行生效,必须写原因;与 AGENTS §7 豁免口径一致)。
 *   注意:图标按钮(`grid h-8 w-8 rounded-md hover:bg-*`)会命中 3 类而判红 —— 这是**故意**的:
 *   统一出路是 `<Button size="icon" variant="ghost">`,不是每处自己写 `h-8 w-8`。
 *
 * 判定档位(AGENTS §5 / §12e「恒红门禁令」):
 *   存量 1344 处不是本次提交造成的,所以缺省按「逐文件对锚点面的差值棘轮」判:
 *   锚点 = 被审面的父面(HEAD → `HEAD^`;`--staged` → `HEAD`;`--worktree` → `HEAD`)。
 *   只有「现读数 > 该文件锚点读数」才算新增 ⇒ exit 1;存量只报数,不阻塞提交链。
 *   要看距零存量还有多远走 `--full`(存量即红,人工清账用,不进提交链)。
 *
 * 用法:`node scripts/check-web-button-single-source.mjs`(判 HEAD,棘轮);
 *   `--staged`(提交门,棘轮);`--worktree`(人工排查/迁移期,棘轮);`--full`(全量档);
 *   `--list`(逐条明细);`--self-test`(固定正反样本)。
 *   取不到被审面或锚点面 ⇒ exit 2(未判定,不记绿也不冒红)。
 */
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import {
  catBatch,
  listFaceFiles,
  readWorktreeFile,
  selectFace,
  Undetermined,
} from './lib/face-reader.mjs'
import { maskComments } from './lib/code-mask.mjs'
import { compareWithAnchor, countByFile } from './lib/ratchet-by-file.mjs'

const ROOT = resolve(import.meta.dirname, '..')
const TARGETS = ['apps/web/app', 'apps/web/src']
const FILE_RE = /\.tsx$/
// 测试/快照/工作台生成器语料不算 UI 源码面;`gen-app` 是可视化搭建器的宿主壳,同样有独立约定。
const EXCLUDE_RE =
  /(\.test\.|__tests__[/\\]|[/\\]tests?[/\\]|node_modules|[/\\]dist[/\\]|\.stories\.)/
const SHAPE_RULES = {
  pad: /\bpx-\d|\bpy-\d|\bp-\d|\bpx-\[/,
  radius: /\brounded(?:-|")?|\brounded-(?:xs|sm|md|lg|xl|2xl|3xl|full|none)\b/,
  surface: /\bbg-|\bborder\b|\bborder-/,
  size: /\bh-\d|\bpy-\d|\bmin-h-|\bh-\[/,
}
const BASE_EVIDENCE = /\bbuttonVariants\b/
const EXEMPT_RE = /button-exempt:\s*(\S[^\n]*)?/
// 文件级豁免(仅整份文件属独立视觉域的场面):必须带原因 + `@YYYY-MM-DD` 复核期限,过期自动失效。
const FILE_EXEMPT_RE = /button-exempt-file:\s*(\S[^\n]*)?/
// 裸 `focus-visible:outline`(后不跟 `-`):经 cn() 被 tailwind-merge 吞掉,环永远画不出来。
// 现读全仓 382 行 / 291 文件是这个写法(多为 input/textarea 的纯字符串 className,不经 cn 侥幸能用)。
// 新写法只许 `outline-solid` / `outline-none` 等带 style 词的形态,或直接用 FOCUS_RING_CLASS / TapTarget。
const BARE_OUTLINE_RE = /\bfocus-visible:outline(?!-)/

/** 锚点面(被审面的父面),与门 332 同一口径。 */
const ANCHOR_REV = { head: 'HEAD^', staged: 'HEAD', worktree: 'HEAD' }
const FIX_HINT =
  '改用 `@ihui/ui-react` 的 <Button>(或 className={cn(buttonVariants({ variant, size }))});' +
  ' 图标按钮用 <Button size="icon" variant="ghost">;确有结构性理由的行内写 `button-exempt: <原因>`。'

/** 从 `<button` 起始位置取完整开标签(花括号/引号感知;返回原文区间与是否自闭合)。 */
function tagEnd(s, start) {
  let i = start + 1
  let quote = null
  while (i < s.length) {
    const ch = s[i]
    if (quote) {
      if (ch === quote) quote = null
      i += 1
      continue
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      quote = ch
      i += 1
      continue
    }
    if (ch === '{') {
      let depth = 0
      while (i < s.length) {
        if (s[i] === '{') depth += 1
        else if (s[i] === '}') {
          depth -= 1
          if (depth === 0) {
            i += 1
            break
          }
        }
        i += 1
      }
      continue
    }
    if (ch === '>') return { end: i, selfClosing: s[i - 1] === '/' }
    i += 1
  }
  return null
}

/** 标签内的 className 文本(字符串字面量与花括号表达式两种情况)。 */
function classTextOf(tag) {
  const out = []
  const re = /className\s*=\s*/g
  let m
  while ((m = re.exec(tag))) {
    let i = m.index + m[0].length
    const ch = tag[i]
    if (ch === '"' || ch === "'") {
      const q = ch
      i += 1
      const start = i
      while (i < tag.length && tag[i] !== q) i += 1
      out.push(tag.slice(start, i))
      continue
    }
    if (ch === '{') {
      let depth = 0
      const start = i + 1
      while (i < tag.length) {
        if (tag[i] === '{') depth += 1
        else if (tag[i] === '}') {
          depth -= 1
          if (depth === 0) break
        }
        i += 1
      }
      out.push(tag.slice(start, i))
    }
  }
  return out.join(' ')
}

function lineAt(text, idx) {
  let line = 1
  for (let i = 0; i < idx && i < text.length; i += 1) if (text[i] === '\n') line += 1
  return line
}

/** 判一个文件;sink 由调用方给,被审面与锚点面共用这一份(禁止两处各写一遍)。 */
function scanTsx(rel, text, sink) {
  const rawLines = text.split('\n')
  // 文件级豁免(2026-12-12 立,仅用于"整份文件属独立视觉域"的场面):
  // `button-exempt-file: <原因> @<复核期限 YYYY-MM-DD>`,必须带原因与期限;
  // 期限到达即失效(过期后按普通文件判),从而不会变成永久逃生舱(AGENTS §7「豁免必须会到期」)。
  if (fileExemptExpired(rel, rawLines) === 'active') return
  const masked = maskComments(text)
  if (masked.split('\n').length !== rawLines.length) throw new Error(`mask line drift ${rel}`)
  const re = /<button\b/g
  let m
  while ((m = re.exec(masked))) {
    const t = tagEnd(masked, m.index)
    if (!t) continue
    const tag = masked.slice(m.index, t.end + 1)
    if (BASE_EVIDENCE.test(tag)) continue
    const cls = classTextOf(tag)
    const hit = Object.values(SHAPE_RULES).filter((r) => r.test(cls)).length
    if (hit < 3) continue
    const line = lineAt(masked, m.index)
    if (EXEMPT_RE.test(rawLines[line - 1] ?? '') || EXEMPT_RE.test(rawLines[line - 2] ?? ''))
      continue
    sink.push({ file: rel, line, kind: 'rawButton', value: cls.trim().slice(0, 120) })
  }
}

/** 文件级豁免状态:'none' | 'active' | 'expired'。头部 40 行内找首个标记。 */
function fileExemptExpired(rel, rawLines) {
  const head = rawLines.slice(0, 40).join('\n')
  const m = head.match(FILE_EXEMPT_RE)
  if (!m) return 'none'
  const reason = (m[1] ?? '').trim()
  const due = reason.match(/@(\d{4}-\d{2}-\d{2})/)
  if (!due) return 'none' // 没写期限 ⇒ 不算豁免(必须带到期日)
  const today = new Date().toISOString().slice(0, 10)
  return due[1] >= today ? 'active' : 'expired'
}

/**
 * 裸 `focus-visible:outline` 扫描(与按钮判据同一份取材面;逐行定位,豁免标记同口径)。
 * 为什么单独成组:这 382 行不是按钮,而是 input/textarea 等聚焦控件;但同一串写法一旦进了
 * cn(),tailwind-merge 会把它吞掉 —— 新增写法必须用 `outline-solid`。
 */
function scanBareOutline(rel, text, sink) {
  const rawLines = text.split('\n')
  const lines = maskComments(text).split('\n')
  for (let i = 0; i < lines.length; i += 1) {
    if (!BARE_OUTLINE_RE.test(lines[i])) continue
    if (EXEMPT_RE.test(rawLines[i] ?? '') || EXEMPT_RE.test(rawLines[i - 1] ?? '')) continue
    sink.push({ file: rel, line: i + 1, kind: 'bareOutline', value: lines[i].trim().slice(0, 120) })
  }
}

function selfTest() {
  const cases = [
    {
      name: '自搓四件套 ⇒ 红',
      text: 'const A = () => <button className="px-3 py-2 rounded-md bg-primary text-sm">保存</button>',
      want: 1,
    },
    {
      name: '接了 buttonVariants ⇒ 放行',
      text: 'const A = () => <button className={cn(buttonVariants({ variant: "ghost" }))} />',
      want: 0,
    },
    {
      name: '无 className ⇒ 放行',
      text: 'const A = () => <button type="button" onClick={f}>x</button>',
      want: 0,
    },
    {
      name: '只挂两类 ⇒ 放行(组件承载不了的细粒度)',
      text: 'const A = () => <button className="rounded-md bg-transparent">x</button>',
      want: 0,
    },
    {
      name: '跨行标签完整识别',
      text: 'const A = () => (\n  <button\n    type="button"\n    className="flex h-9 items-center rounded-lg border px-4"\n  >\n    x\n  </button>\n)',
      want: 1,
    },
    {
      name: '行内豁免 ⇒ 放行',
      text: 'const A = () => (\n  // button-exempt: 画布内浮动工具条,须按画布坐标定位\n  <button className="px-2 py-1 rounded bg-card border" />\n)',
      want: 0,
    },
    {
      name: 'Button 组件不算裸 button',
      text: 'const A = () => <Button className="px-3 rounded bg-primary" />',
      want: 0,
    },
    {
      name: '注释里的 button 不判',
      text: '// <button className="px-3 py-2 rounded bg-primary" />\nconst a = 1',
      want: 0,
    },
    {
      name: '模板拼接 className 也识别',
      text: 'const A = () => <button className={`h-8 rounded-full border ${active ? "bg-x" : ""} px-2`} />',
      want: 1,
    },
    {
      name: '图标按钮(grid 尺寸 + 圆角 + hover 底) ⇒ 红(改 Button size=icon)',
      text: 'const A = () => <button className="grid h-8 w-8 place-items-center rounded-md hover:bg-muted" />',
      want: 1,
    },
    {
      name: '只有 px/h 两类 ⇒ 放行',
      text: 'const A = () => <button className="h-8 px-2">x</button>',
      want: 0,
    },
    {
      name: '按钮里嵌 span 不误伤',
      text: 'const A = () => <Button><span className="truncate">x</span></Button>',
      want: 0,
    },
  ]
  // 裸 outline 判据的正反样本(2026-12-11 立:twMerge 会吞掉裸 outline)
  let bad = 0
  const outlineCases = [
    {
      name: '裸 focus-visible:outline + outline-2 ⇒ 红(会被 twMerge 吞)',
      text: 'className="focus-visible:outline focus-visible:outline-2 focus-visible:outline-stroke-focus"',
      want: 1,
    },
    {
      name: 'outline-solid ⇒ 放行',
      text: 'className="focus-visible:outline-solid focus-visible:outline-2"',
      want: 0,
    },
    {
      name: 'outline-none(明确意图) ⇒ 放行',
      text: 'className="focus-visible:outline-none"',
      want: 0,
    },
    {
      name: '注释里的裸写法不判',
      text: '// focus-visible:outline focus-visible:outline-2\nconst a = 1',
      want: 0,
    },
  ]
  for (const c of outlineCases) {
    const sink = []
    scanBareOutline('self-test.tsx', c.text, sink)
    if (sink.length !== c.want) {
      bad += 1
      console.error(
        `SELF_TEST=FAIL case=${c.name} want=${c.want} got=${sink.length} ${JSON.stringify(sink)}`,
      )
    }
  }
  for (const c of cases) {
    const sink = []
    scanTsx('self-test.tsx', c.text, sink)
    if (sink.length !== c.want) {
      bad += 1
      console.error(
        `SELF_TEST=FAIL case=${c.name} want=${c.want} got=${sink.length} ${JSON.stringify(sink)}`,
      )
    }
  }
  const ratchet = [
    {
      name: '棘轮:逐文件持平不判新增',
      now: ['a.tsx', 'a.tsx'],
      base: ['a.tsx', 'a.tsx'],
      added: 0,
      stock: 2,
    },
    { name: '棘轮:存量减少不判新增', now: ['a.tsx'], base: ['a.tsx', 'a.tsx'], added: 0, stock: 1 },
    {
      name: '棘轮:文件内增加判差值',
      now: ['a.tsx', 'a.tsx', 'a.tsx'],
      base: ['a.tsx'],
      added: 2,
      stock: 1,
    },
    { name: '棘轮:锚点没有该文件则全算新增', now: ['b.tsx'], base: [], added: 1, stock: 0 },
    {
      name: '棘轮:跨文件互不抵扣',
      now: ['a.tsx', 'b.tsx'],
      base: ['a.tsx', 'a.tsx'],
      added: 1,
      stock: 1,
    },
  ]
  for (const c of ratchet) {
    const r = compareWithAnchor(
      c.now.map((file) => ({ file })),
      c.base.map((file) => ({ file })),
    )
    if (r.added !== c.added || r.stock !== c.stock) {
      bad += 1
      console.error(
        `SELF_TEST=FAIL case=${c.name} want added=${c.added}/stock=${c.stock} got added=${r.added}/stock=${r.stock}`,
      )
    }
  }
  if (bad) process.exit(1)
  console.log(`SELF_TEST=PASS (${cases.length + outlineCases.length + ratchet.length} cases)`)
  process.exit(0)
}

function hasFlag(name) {
  return process.argv.includes(name)
}

function faceTexts(face, paths) {
  if (face === 'worktree') {
    const map = new Map()
    for (const p of paths) map.set(p, readWorktreeFile(ROOT, p))
    return map
  }
  return catBatch(
    ROOT,
    paths.map((p) => (face === 'staged' ? `:${p}` : `HEAD:${p}`)),
  )
}

function specOf(face, rel) {
  return face === 'worktree' ? rel : face === 'staged' ? `:${rel}` : `HEAD:${rel}`
}

function main() {
  const picked = selectFace({
    staged: hasFlag('--staged'),
    worktree: hasFlag('--worktree'),
    def: 'head',
  })
  if (picked.error) {
    console.error(`WEB_BUTTON_SINGLE_SOURCE=UNDETERMINED ${picked.error}`)
    process.exit(2)
  }
  const face = picked.face
  const fullMode = hasFlag('--full')
  const listMode = hasFlag('--list')

  let list
  try {
    list = listFaceFiles(ROOT, face, { paths: TARGETS })
  } catch (e) {
    if (e instanceof Undetermined) {
      console.error(
        `WEB_BUTTON_SINGLE_SOURCE=UNDETERMINED 枚举被审面失败(face=${face}):${e.message}`,
      )
      process.exit(2)
    }
    throw e
  }
  const files = list.filter((p) => FILE_RE.test(p) && !EXCLUDE_RE.test(p))
  if (files.length === 0) {
    console.error(
      `WEB_BUTTON_SINGLE_SOURCE=UNDETERMINED 枚举到 0 个候选文件(face=${face}),判死不记绿`,
    )
    process.exit(2)
  }

  const texts = faceTexts(face, files)
  const judged = []
  const outlined = []
  const unjudged = []
  for (const rel of files) {
    const text = texts.get(specOf(face, rel))
    if (text === null || text === undefined) {
      unjudged.push(rel)
      continue
    }
    scanTsx(rel, text, judged)
    scanBareOutline(rel, text, outlined)
  }
  if (unjudged.length > 0) {
    console.error(
      `WEB_BUTTON_SINGLE_SOURCE=UNDETERMINED (${unjudged.length} files unreadable, face=${face})`,
    )
    for (const p of unjudged.slice(0, 20)) console.error(`  ${p}`)
    process.exit(2)
  }

  if (fullMode) {
    if (!judged.length && !outlined.length) {
      console.log(`WEB_BUTTON_SINGLE_SOURCE=PASS (全量档:0 自搓按钮 / 0 裸 outline, face=${face})`)
      process.exit(0)
    }
    if (judged.length) {
      console.error(
        `WEB_BUTTON_SINGLE_SOURCE=FAIL (全量档:${judged.length} 处自搓按钮, face=${face})`,
      )
      if (listMode) for (const v of judged) console.error(`  ${v.file}:${v.line}  ${v.value}`)
      console.error(FIX_HINT)
    }
    if (outlined.length) {
      console.error(
        `FOCUS_BARE_OUTLINE=FAIL (全量档:${outlined.length} 处裸 focus-visible:outline —— 经 cn() 会被 twMerge 吞,改成 focus-visible:outline-solid 或直接用 FOCUS_RING_CLASS/TapTarget, face=${face})`,
      )
      if (listMode) for (const v of outlined) console.error(`  ${v.file}:${v.line}  ${v.value}`)
    }
    process.exit(1)
  }

  // 棘轮:锚点 = 被审面的父面。取不到锚点面 ⇒ 未判定,绝不折成 0 基线。
  const anchorRev = ANCHOR_REV[face]
  const anchorFiles = [...new Set([...judged, ...outlined].map((v) => v.file))]
  const anchorSink = []
  const anchorOutlineSink = []
  if (anchorFiles.length > 0) {
    let anchorTexts
    try {
      anchorTexts = catBatch(
        ROOT,
        anchorFiles.map((p) => `${anchorRev}:${p}`),
      )
    } catch (e) {
      if (e instanceof Undetermined) {
        console.error(
          `WEB_BUTTON_SINGLE_SOURCE=UNDETERMINED 锚点面(${anchorRev})取不到:${e.message}`,
        )
        process.exit(2)
      }
      throw e
    }
    for (const rel of anchorFiles) {
      const text = anchorTexts.get(`${anchorRev}:${rel}`)
      // 锚点面没有该文件 ⇒ 基线 0(新文件,违规全算新增);null 只代表「该面没有此路径」。
      if (text === null || text === undefined) continue
      scanTsx(rel, text, anchorSink)
      scanBareOutline(rel, text, anchorOutlineSink)
    }
  }

  const { increased, added, stock } = compareWithAnchor(judged, anchorSink)
  const oc = compareWithAnchor(outlined, anchorOutlineSink)
  const outlineFail = oc.added > 0
  if (added === 0 && !outlineFail) {
    const top = [...countByFile(judged)].sort((a, b) => b[1] - a[1]).slice(0, 8)
    console.log(
      `WEB_BUTTON_SINGLE_SOURCE=PASS (新增 0 处;存量 ${stock} 处按文件对 ${anchorRev} 棘轮只报数,不阻塞;face=${face})`,
    )
    console.log(
      `FOCUS_BARE_OUTLINE=PASS (新增 0 处;存量 ${oc.stock} 处按文件对 ${anchorRev} 棘轮只报数;face=${face})`,
    )
    if (stock > 0) {
      console.log('  存量前 8 个文件(`--full` 看全量、`--list` 看明细):')
      for (const [file, n] of top) console.log(`  存量 ${file} ${n} 处`)
    }
    process.exit(0)
  }
  if (added > 0) {
    console.error(
      `WEB_BUTTON_SINGLE_SOURCE=FAIL (新增 ${added} 处,锚点 ${anchorRev};另有存量 ${stock} 处只报数;face=${face})`,
    )
    for (const r of increased) {
      console.error(`  ${r.file} 现 ${r.now} 处 / 锚点 ${r.anchor} 处 ⇒ 新增 ${r.added}`)
    }
    if (listMode) for (const v of judged) console.error(`  ${v.file}:${v.line}  ${v.value}`)
    console.error(FIX_HINT)
  } else {
    console.log(
      `WEB_BUTTON_SINGLE_SOURCE=PASS (新增 0 处;存量 ${stock} 处按文件对 ${anchorRev} 棘轮只报数;face=${face})`,
    )
  }
  if (outlineFail) {
    console.error(
      `FOCUS_BARE_OUTLINE=FAIL (新增 ${oc.added} 处,锚点 ${anchorRev};另有存量 ${oc.stock} 处只报数;face=${face})`,
    )
    for (const r of oc.increased) {
      console.error(`  ${r.file} 现 ${r.now} 处 / 锚点 ${r.anchor} 处 ⇒ 新增 ${r.added}`)
    }
    if (listMode) for (const v of outlined) console.error(`  ${v.file}:${v.line}  ${v.value}`)
    console.error(
      '改用 focus-visible:outline-solid,或直接引 FOCUS_RING_CLASS / <TapTarget>(裸 outline 会被 tailwind-merge 吞掉)。',
    )
  }
  process.exit(1)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.includes('--self-test')) selfTest()
  main()
}
